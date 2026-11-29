import asyncio, json, sys
from playwright.async_api import async_playwright
async def main():
    url = sys.argv[1]
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, permissions=['camera'])
        pg = await ctx.new_page()
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
        await pg.goto(url); await pg.wait_for_selector('#bCam')
        # 1. chart generation on the synthesised track
        r = await pg.evaluate('''async()=>{const buf=await KR.makeDemo();const an=await KR.analyse(buf);const truth=buf._truth;
          const out={bpm:an.grid&&an.grid.bpm,truth:truth.length,rolls:truth.filter(t=>t.roll).length,onsets:an.onsets.length};
          for(const d of['easy','hard']){const c=KR.buildChart(an,d);let maxerr=0,matched=0,rollN=0;
            for(const n of c.notes){let m=9,tr=null;for(const t of truth){const e=Math.abs(t.t-n.t);if(e<m){m=e;tr=t}}maxerr=Math.max(maxerr,m);if(m<0.03)matched++;if(n.kind==='roll')rollN++}
            const lanes=[0,0,0];c.notes.forEach(n=>lanes[n.lane]++);
            out[d]={mode:c.mode,conf:+c.conf.toFixed(2),notes:c.notes.length,matched,maxerr:+maxerr.toFixed(4),rollNotes:rollN,lanes,first:c.notes.slice(0,8).map(n=>n.lane).join('')}}
          return out}''')
        print(json.dumps(r))
        # 2. camera + pose model load
        await pg.click('#bCam'); await pg.wait_for_function('KR.camOn',timeout=10000)
        try: await pg.wait_for_function('KR.landmarker',timeout=60000); print('pose model loaded')
        except Exception as e: print('pose model NOT loaded')
        # 3. synthetic arm strikes through the real detector
        r = await pg.evaluate('''()=>{
          const pp=KR._pp,seen=[0,0,0],res={L:0,R:0};
          const mk=(ly,ry)=>{const a=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:1}));
            a[11]={x:.6,y:.3,z:0,visibility:1};a[12]={x:.4,y:.3,z:0,visibility:1};a[23]={x:.57,y:.6,z:0,visibility:1};a[24]={x:.43,y:.6,z:0,visibility:1};
            a[15]={x:.62,y:.3+ly,z:0,visibility:1};a[16]={x:.38,y:.3+ry,z:0,visibility:1};return a};
          let t=1000;pp.beginAcc();for(let i=0;i<40;i++){pp.processPose(mk(.3,.3),t);t+=33}
          const ok=pp.finishCalib();
          const f=()=>{for(const k of[0,2])if(KR.G.flash[k]!==seen[k]){seen[k]=KR.G.flash[k];res[k?'R':'L']++}};
          // downward drum stroke: wrist rises (y .3 -> .0) slowly then slams down 4 frames then rests
          const stroke=(side)=>{const ys=[.30,.22,.14,.08,.12,.22,.34,.40,.38,.34,.30];
            for(const y of[...ys,.3,.3,.3]){pp.processPose(side?mk(.3,y):mk(y,.3),t);t+=33;f()}};
          stroke(0);stroke(1);stroke(0);stroke(1);
          const n4={...res};
          // slow lazy arm swing: should not fire
          for(let i=0;i<60;i++){pp.processPose(mk(.3+0.1*Math.sin(i/12),.3),t);t+=33;f()}
          return {ok,n4,lazy:{L:res.L-n4.L,R:res.R-n4.R}}}''')
        print('arm strikes', r)
        # 4. full game on demo with simulated perfect hits (tap pipeline), fresh page without camera/pose load
        pg2 = await ctx.new_page(); await pg2.goto(url); await pg2.click('#bNoCam'); await pg2.click('#bDemo'); await pg2.wait_for_function('KR.chart',timeout=20000)
        await pg2.evaluate("KR.S.off=0;KR.startPlay()")
        await pg2.evaluate('''()=>{const ns=KR.chart.notes;let i=0;(function loop(){const st=KR.songTime();while(i<ns.length&&ns[i].t<=st){const l=ns[i].lane;if(l===1){KR.onStrike(0);KR.onStrike(1)}else KR.onStrike(l?1:0);i++}if(i<ns.length&&KR.phase==='play')requestAnimationFrame(loop)})()}''')
        await pg2.wait_for_timeout(9000); await pg2.screenshot(path='shot_play.png')
        await pg2.wait_for_function("KR.phase==='end'",timeout=120000)
        await pg2.screenshot(path='shot_end.png')
        print('stats', (await pg2.inner_text('#eStats')).replace('\n',' | '), await pg2.inner_text('#eGrade'))
        print('errors:', errs)
        await b.close()
asyncio.run(main())
