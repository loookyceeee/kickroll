import asyncio, json, sys, collections
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8777/'
SH='/workspace/kickroll-ref/shots/'
SIM='''(mode)=>{const ns=KR.chart.notes;let i=0;window._simDone=false;
 (function loop(){const st=KR.songTime();
  while(i<ns.length&&ns[i].t<=st){const n=ns[i];i++;
    if(n.kind==='roll'){const arm=mode==='leftonly'?0:(n.lane?1:0);KR.onStrike(arm,false,false,0.06)}
    else if(mode==='solo'){KR.onStrike(0,true,false,n.dir==='up'?-0.3:0.3)}
    else if(mode==='wrongdir'){const d=n.dir==='up'?0.3:-0.3;KR.onStrike(0,true,n.kind==='over',d);KR.onStrike(1,true,n.kind==='over',d)}
    else{const d=n.dir==='up'?-0.3:0.3,ov=n.kind==='over';KR.onStrike(0,true,ov,d);KR.onStrike(1,true,ov,d)}}
  if(KR.phase==='play')requestAnimationFrame(loop);else window._simDone=true})()}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,permissions=['camera'])
        await ctx.add_init_script("localStorage.setItem('kr_seen','1')")
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append('pageerror:'+str(e)+' '+(e.stack or '')[:300]))
        pg.on('console',lambda m:errs.append('console:'+m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
        await pg.goto(URL);await pg.click('#bStart');await pg.wait_for_function("KR.chart&&KR.chart.notes.length>100",timeout=30000)
        # ---- chart sanity (curated)
        r=await pg.evaluate('''()=>{const c=KR.chart,ns=c.notes;const k=collections=>0;const cnt={both:0,roll:0,over:0};let gold=0,bad=[];
          let prev=null,prevRollArm=null;
          for(let i=0;i<ns.length;i++){const n=ns[i];cnt[n.kind]++;if(n.gold)gold++;
            if(n.kind==='roll'){const p=ns[i-1];if(p&&p.kind==='roll'&&n.t-p.t<0.28&&p.lane===n.lane)bad.push('roll same hand '+n.t)}
            else if(n.lane!==1)bad.push('steady not both '+n.t);
            if(n.kind==='both'){const p=ns.slice(0,i).reverse().find(x=>x.kind==='both'||x.kind==='over');if(p&&p.kind==='both'&&p.dir===n.dir&&0)bad.push('dir')}}
          // alternate dir between consecutive steady notes (ignoring rolls between)
          let flips=0,same=0;let last=null;for(const n of ns){if(n.kind==='both'||n.kind==='over'){const d=n.kind==='over'?'down':n.dir;if(last){if(last===d)same++;else flips++}last=d}}
          let rollRuns=0,rollRunMax=0,run=0;for(let i=0;i<ns.length;i++){if(ns[i].kind==='roll'){run++;if(!ns[i+1]||ns[i+1].kind!=='roll'||ns[i+1].t-ns[i].t>=0.28){rollRuns++;rollRunMax=Math.max(rollRunMax,run);run=0}}}
          const rests=c.sections.filter(s=>s[2]==='rest'||s[2]==='break').map(s=>[s[0],s[1],ns.filter(n=>n.t>s[0]+0.05&&n.t<s[1]-0.05).length]);
          return{bpm:c.bpm,n:ns.length,cnt,gold,bad:bad.slice(0,5),nbad:bad.length,dirFlips:flips,dirSame:same,rollRuns,rollRunMax,restNotes:rests,sections:c.sections.length}}''')
        print('CURATED',json.dumps(r))
        # ---- auto chart on the real mp3 + demo
        r=await pg.evaluate('''async()=>{const out={};
          const ab=await (await fetch('assets/blow.mp3')).arrayBuffer();const ctxa=new (window.AudioContext||window.webkitAudioContext)();const buf=await ctxa.decodeAudioData(ab);
          const an=await KR.analyse(buf);out.grid=an.grid&&{bpm:+an.grid.bpm.toFixed(2)};out.onsets=an.onsets.length;
          for(const d of['easy','hard']){const c=KR.buildChart(an,d);const cnt={both:0,roll:0,over:0};c.notes.forEach(n=>cnt[n.kind]++);out['blow_'+d]={mode:c.mode,conf:+c.conf.toFixed(2),n:c.notes.length,cnt,sec:c.sections.length}}
          const demo=await KR.makeDemo();const ad=await KR.analyse(demo);const truth=demo._truth,[b0,b1]=demo._breakdown;out.demoBpm=+ad.grid.bpm.toFixed(2);
          for(const d of['easy','hard']){const c=KR.buildChart(ad,d);const cnt={both:0,roll:0,over:0};c.notes.forEach(n=>cnt[n.kind]++);let maxerr=0,inBreak=0,bad=0;
            for(const n of c.notes){let m=9;for(const t of truth)m=Math.min(m,Math.abs(t.t-n.t));maxerr=Math.max(maxerr,m);if(n.t>b0-0.05&&n.t<b1-0.1)inBreak++;if(n.kind!=='roll'&&n.lane!==1)bad++}
            let cov=0;for(const t of truth)if(c.notes.some(n=>Math.abs(n.t-t.t)<0.03))cov++;
            let alt=0,altBad=0;for(let i=1;i<c.notes.length;i++){const a=c.notes[i-1],n=c.notes[i];if(a.kind==='roll'&&n.kind==='roll'&&n.t-a.t<0.28){alt++;if(a.lane===n.lane)altBad++}}
            out['demo_'+d]={mode:c.mode,conf:+c.conf.toFixed(2),n:c.notes.length,cnt,truth:truth.length,truthRolls:truth.filter(t=>t.roll).length,covered:cov,maxerr:+maxerr.toFixed(4),inBreak,bad,rollPairs:alt,rollSameHand:altBad,first:c.notes.slice(0,3).map(n=>n.kind)}}
          return out}''')
        print('AUTO',json.dumps(r))
        # ---- game sims (curated chart trimmed to the first 26 s)
        async def sim(mode,pro=False,either=True,shots=None,limit=26):
            await pg.evaluate("KR.enterMenu()");await pg.evaluate("KR.pickSong(KR.SONGS[0])");await pg.wait_for_function("KR.chart&&KR.chart.notes.length>100",timeout=30000)
            await pg.evaluate(f"()=>{{KR.S.off=0;KR.S.pro={str(pro).lower()};KR.S.either={str(either).lower()};const c=KR.chart;c.notes=c.notes.filter(n=>n.t<{limit});KR.startPlay()}}")
            await pg.evaluate(SIM,mode)
            if shots:
                for t,name in shots:
                    await pg.evaluate(f"KR.seek({t})") if False else None
            await pg.wait_for_function("KR.phase==='end'",timeout=120000)
            g=await pg.evaluate("({...KR.G})");tot=g['perfect']+g['yeah']+g['good']+g['miss']
            return g,tot
        for name,args in [('perfect',dict(mode='perfect')),('perfect_pro',dict(mode='perfect',pro=True,either=False)),('left_only_rolls_pro',dict(mode='leftonly',pro=True,either=False)),('solo_arm_generous',dict(mode='solo')),('solo_arm_pro',dict(mode='solo',pro=True,either=False)),('wrong_updown_pro',dict(mode='wrongdir',pro=True,either=False))]:
            g,tot=await sim(**args);print('SIM',name,json.dumps(g),'notes',tot)
        await pg.screenshot(path=SH+'09_results.png')
        print('errors',errs)
        await b.close()
asyncio.run(main())
