import asyncio, json, sys
from playwright.async_api import async_playwright
JS = open(__file__.replace('strokes.py','strokes.js')).read()
async def main():
    url = sys.argv[1] if len(sys.argv)>1 else 'file:///workspace/kickroll/index.html'
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, permissions=['camera']); pg = await ctx.new_page()
        await pg.goto(url); await pg.click('#bCam'); await pg.wait_for_function('KR.camOn')
        print('strokes', json.dumps(await pg.evaluate(JS)))
        await b.close()
asyncio.run(main())
