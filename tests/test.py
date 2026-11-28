import asyncio, json, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, permissions=['camera'])
        pg = await ctx.new_page()
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
        await pg.goto(sys.argv[1])
        await pg.wait_for_selector('#bCam')
        # chart on synthesised track
        r = await pg.evaluate('''async()=>{const buf=await KR.makeDemo();const an=await KR.analyse(buf);
          const out={};for(const d of['easy','hard']){const c=KR.buildChart(an,d);
            const truth=buf._truth;let maxerr=0,matched=0;for(const n of c.notes){let m=9;for(const t of truth)m=Math.min(m,Math.abs(t-n.t));maxerr=Math.max(maxerr,m);if(m<0.03)matched++}
            out[d]={mode:c.mode,bpm:c.bpm,conf:c.conf,notes:c.notes.length,matched,maxerr,lanes:c.notes.slice(0,6).map(n=>n.lane).join('')}}
          out.truth=buf._truth.length;out.onsets=an.onsets.length;out.grid=an.grid;return out}''')
        print(json.dumps(r,indent=1))
        # camera + model
        await pg.click('#bCam')
        await pg.wait_for_function('KR.camOn',timeout=10000)
        try:
            await pg.wait_for_function('KR.landmarker',timeout=60000); print('pose model loaded')
        except Exception as e: print('pose model NOT loaded',e)
        await pg.wait_for_timeout(2500)
        print('status:', await pg.inner_text('#status'))
        # play demo with simulated perfect taps
        await pg.click('#bDemo'); await pg.wait_for_function('KR.chart',timeout=20000)
        await pg.evaluate("KR.S.off=0")
        await pg.evaluate("document.getElementById('bPlay').click()")
        await pg.wait_for_function("KR.phase==='play'||KR.phase==='prep'",timeout=5000)
        print('phase after play', await pg.evaluate('KR.phase'))
        await pg.screenshot(path='shot_prep.png')
        if await pg.evaluate("KR.phase==='prep'"):
            await pg.mouse.click(200,300)  # cancel calibration -> setup
            await pg.evaluate("KR.startPlay()")
        await pg.evaluate('''()=>{const ns=KR.chart.notes;let i=0;(function loop(){const st=KR.songTime();while(i<ns.length&&ns[i].t<=st+0.02*((i%5)-2)){KR.onKick(ns[i].lane);i++}if(i<ns.length&&KR.phase==='play')requestAnimationFrame(loop)})()}''')
        await pg.wait_for_timeout(9000)
        await pg.screenshot(path='shot_play.png')
        await pg.wait_for_function("KR.phase==='end'",timeout=90000)
        await pg.screenshot(path='shot_end.png')
        print('stats', await pg.inner_text('#eStats'), await pg.inner_text('#eGrade'))
        print('errors:', errs)
        await b.close()
asyncio.run(main())
