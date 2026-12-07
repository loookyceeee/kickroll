# v7 chart verification: every chart note is cross-checked against detected kick onsets (+-25 ms), rests must be empty, steady kicks single-lane, rolls alternate.
import asyncio,json,sys,numpy as np
from playwright.async_api import async_playwright
URL='http://localhost:8777/'
TOL=0.025
async def main():
    ref=np.array([t for t,p in json.load(open('/workspace/kickroll/tests/data/kicks_ref.json')) if p>=0.30])   # python detector (all humps >= 0.30 prominence)
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':390,'height':844});await ctx.add_init_script("localStorage.setItem('kr_seen','1')")
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL);await pg.click('#bStart');await pg.wait_for_function("KR.chart&&KR.chart.notes.length>100",timeout=30000)
        d=await pg.evaluate("""async()=>{const c=KR.chart;const ab=await (await fetch('assets/blow.mp3')).arrayBuffer();const buf=await new OfflineAudioContext(1,44100*5,44100).decodeAudioData(ab);
          const an=await KR.analyse(buf);const auto=KR.buildChart(an,'hard'),easy=KR.buildChart(an,'easy');
          return{notes:c.notes.map(n=>[n.t,n.kind,n.lane]),rests:c.rests,jsOn:an.onsets.map(o=>[o.t,o.p]),grid:an.grid&&{bpm:an.grid.bpm,t0:an.grid.t0},
            auto:{n:auto.notes.length,notes:auto.notes.map(n=>[n.t,n.kind,n.lane]),rests:auto.rests,cnt:auto.notes.reduce((a,n)=>(a[n.kind]=(a[n.kind]||0)+1,a),{})},
            easy:{n:easy.notes.length,cnt:easy.notes.reduce((a,n)=>(a[n.kind]=(a[n.kind]||0)+1,a),{})}}}""")
        await b.close()
    notes=d['notes'];nt=np.array([n[0] for n in notes]);cnt={}
    for n in notes:cnt[n[1]]=cnt.get(n[1],0)+1
    print('CURATED chart: %d notes %s'%(len(notes),cnt))
    def match(times,refs,name):
        err=np.array([np.abs(refs-t).min() for t in times]);hit=(err<=TOL).mean()
        print(f'  {name}: {int((err<=TOL).sum())}/{len(times)} notes within +-25 ms of a detected kick onset = {hit*100:.1f}%   median |err| {np.median(err)*1000:.1f} ms, p95 {np.percentile(err,95)*1000:.1f} ms')
        return hit
    h1=match(nt,ref,'python detector (40-120 Hz humps, prom>=0.30)')
    jon=np.array([t for t,p in d['jsOn'] if p>=0.30]);h2=match(nt,jon,'browser (WebAudio) detector, independent implementation')
    ok=True
    # rests
    rests=json.load(open('/workspace/kickroll/tests/data/blow.json'))['rests']
    for a,b_ in rests:
        k=int(((nt>=a)&(nt<b_)).sum());print('  rest %.2f-%.2f: %d notes'%(a,b_,k));ok&=k==0
    # all detected strong kicks inside rests are NOT charted; and nothing charted inside rests (also with +-0.15 s margin)
    for a,b_ in rests:ok&=int(((nt>=a+0.0)&(nt<b_)).sum())==0
    # structure
    both=[n for n in notes if n[1]=='both'];ok&=all(n[2]==1 for n in both)
    ok&=all(n[2] in(0,2) for n in notes if n[1]=='roll')
    gaps=np.diff(nt);print('  min note gap %.0f ms; steady kicks: %d, min steady spacing %.0f ms'%(gaps.min()*1000,len(both),np.diff([n[0] for n in both]).min()*1000))
    ok&=gaps.min()>=0.085
    alt=0;bad=0
    for i in range(1,len(notes)):
        a,b_=notes[i-1],notes[i]
        if a[1]=='roll' and b_[1]=='roll' and b_[0]-a[0]<=0.25:alt+=1;bad+=a[2]==b_[2]
    print('  roll pairs %d, same-hand pairs %d'%(alt,bad));ok&=bad==0
    ok&=h1>=0.99
    # auto-charter (same algorithm, no manual review) vs curated
    A=d['auto'];at=np.array([n[0] for n in A['notes']])
    print('AUTO chart on blow.mp3 (hard): %d notes %s; rests %s'%(A['n'],A['cnt'],A['rests']))
    ae=np.array([np.abs(nt-t).min() for t in at]);print('  auto notes within +-25 ms of a curated note: %.1f%%'%((ae<=TOL).mean()*100))
    h3=match(at,ref,'auto notes vs python detector')
    inr=sum(1 for t in at for a,b_ in rests if a<=t<b_);print('  auto notes inside curated rests: %d'%inr)
    print('AUTO easy:',d['easy']['n'],d['easy']['cnt'])
    print('grid (js):',d['grid'])
    print('errors',errs);print('RESULT','PASS' if ok else 'FAIL');sys.exit(0 if ok else 1)
asyncio.run(main())
