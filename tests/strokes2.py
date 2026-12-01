import asyncio, json, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
        ctx=await b.new_context(viewport={'width':390,'height':844},permissions=['camera']);pg=await ctx.new_page();errs=[]
        await ctx.add_init_script("localStorage.setItem('kr_seen','1')")
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8777/');await pg.click('#bStart');await pg.click('#bCam');await pg.wait_for_function('KR.landmarker',timeout=90000)
        r=await pg.evaluate(open('/workspace/kickroll/tests/strokes2.js').read());print(json.dumps(r));print('errors',errs);await b.close()
asyncio.run(main())
