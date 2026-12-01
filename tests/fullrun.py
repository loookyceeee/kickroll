import asyncio, sys
from playwright.async_api import async_playwright
CAM=len(sys.argv)>1 and sys.argv[1]=='cam'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':390,'height':844},permissions=['camera']);pg=await ctx.new_page();errs=[]
        await ctx.add_init_script("localStorage.setItem('kr_seen','1')")
        pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'Failed to load' not in m.text else None)
        await pg.goto('http://localhost:8777/');await pg.click('#bStart');await pg.wait_for_function("KR.chart&&KR.chart.notes.length>100",timeout=30000)
        if CAM:
            await pg.click('#bCam');await pg.wait_for_function('KR.landmarker',timeout=90000)
        await pg.evaluate("()=>{KR.S.off=0;KR.startPlay()}")
        for i in range(30):
            await pg.wait_for_timeout(5000)
            r=await pg.evaluate("({ph:KR.phase,st:+KR.songTime().toFixed(1),n:KR.chart.notes.length,ctx:KR._actx&&KR._actx.state})")
            print(r)
            if r['ph']!='play':break
        print('errors',errs);await b.close()
asyncio.run(main())
