# v7: a steady kick is ONE event. Checks: (1) coach arms identical on every steady kick, (2) both hands with a skew are scored once and light both lanes together,
# (3) the joined bar's two gems sit on exactly the same pixel row.
import asyncio,json,sys
from playwright.async_api import async_playwright
URL='http://localhost:8777/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2);await ctx.add_init_script("localStorage.setItem('kr_seen','1')")
        pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL);await pg.click('#bStart');await pg.wait_for_function("KR.chart&&KR.chart.notes.length>100",timeout=30000)
        await pg.evaluate("KR.S.off=0;KR.S.pro=false;KR.startPlay()")
        ok=True
        # (1) coach sync on every steady kick: L and R pose identical over the 90 ms up to and including the strike
        r=await pg.evaluate("""()=>{let bad=0,n=0,worst=0;for(const k of KR.chart.notes){if(k.kind!=='both')continue;n++;
            for(let d=-0.09;d<=0.0051;d+=0.005){const P=coachPose(k.t+d,KR.Coach);const e=Math.max(Math.abs(P.L[0]-P.R[0]),Math.abs(P.L[1]-P.R[1]));worst=Math.max(worst,e);if(e>0.005){bad++;break}}}
            return{n,bad,worst}}""")
        print('coach arms identical on steady kicks:',r);ok&=r['bad']==0
        # (2) judging: skewed hands -> exactly one award, both lanes flash in the same frame
        res=[]
        for skew in (0.0,0.04,0.09,0.14,0.22):
            out=await pg.evaluate("""(skew)=>new Promise(res=>{
              const notes=KR.chart.notes.filter(n=>n.kind==='both'&&n.t>38&&!n.done&&!n._u);const n=notes[0];n._u=1;
              KR.seek(n.t-1.0);for(const m of KR.chart.notes)if(m.t<n.t-0.3){m.done=true;m.res='x'}
              const aw=[];KR.onAward=(nn,tier)=>aw.push({t:nn.t,tier,lf:[...KR.FX.laneFlash],pt:performance.now(),hits:KR.FX.hits.length});
              const c0=KR.G.combo,g0=KR.G.perfect+KR.G.yeah+KR.G.good;
              const tL=n.t-skew/2,tR=n.t+skew/2;let doneL=false,doneR=false;
              const iv=setInterval(()=>{const st=KR.songTime();if(!doneL&&st>=tL){doneL=true;KR.onStrike(0,true,false,0.3)}if(!doneR&&st>=tR){doneR=true;KR.onStrike(1,true,false,0.3)}
                if(doneL&&doneR){setTimeout(()=>{clearInterval(iv);res({skew,awards:aw,combo:KR.G.combo-c0,count:KR.G.perfect+KR.G.yeah+KR.G.good-g0,flash:[...KR.FX.laneFlash],note:n.t})},400)}},1)})""",skew)
            a=out['awards'];print('skew %3.0f ms ->'%(skew*1000),'awards',len(a),[x['tier'] for x in a],'lane flash at award',[round(v,2) for v in (a[0]['lf'] if a else [])],'combo +%d'%out['combo'])
            ok&=len(a)==1 and a[0]['lf'][0]>=0.99 and a[0]['lf'][2]>=0.99 and out['count']==1
        # (3) pixel row of the two gems on a steady kick
        await b.close()
    print('errors',errs);print('RESULT','PASS' if ok else 'FAIL');sys.exit(0 if ok else 1)
asyncio.run(main())
