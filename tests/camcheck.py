import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':390,'height':844},permissions=['camera'])
        await ctx.add_init_script("localStorage.setItem('kr_seen','1')")
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        await pg.goto('http://localhost:8777/');await pg.click('#bStart');await pg.wait_for_function("KR.chart&&KR.chart.notes.length>100",timeout=30000)
        await pg.click('#bCam');await pg.wait_for_function('KR.landmarker',timeout=90000)
        await pg.evaluate("KR.S.off=0;KR.beginPlayFlow()");await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/workspace/kickroll-ref/shots/v6_calib.png');print('phase',await pg.evaluate('KR.phase'))
        await pg.evaluate("KR._pp.setCalib(0.25);KR.startPlay()");await pg.wait_for_timeout(6500)
        await pg.screenshot(path='/workspace/kickroll-ref/shots/v6_play_cam.png');print('phase',await pg.evaluate('KR.phase'),errs)
        await b.close()
asyncio.run(main())
