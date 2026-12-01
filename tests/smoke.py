import asyncio, json, sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8777/'
SH='/workspace/kickroll-ref/shots/'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,permissions=['camera'])
        await ctx.add_init_script("localStorage.setItem('kr_seen','1')")
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append('pageerror:'+str(e)+' '+(e.stack or '')[:400]))
        pg.on('console',lambda m:errs.append('console:'+m.text) if m.type=='error' else None)
        await pg.goto(URL);await pg.wait_for_timeout(1500)
        await pg.screenshot(path=SH+'01_title.png')
        await pg.click('#bStart')
        try: await pg.wait_for_function("KR.chart&&KR.chart.notes.length>0",timeout=20000)
        except Exception as e: print('WAIT FAIL',errs,await pg.inner_text('#info')); await pg.screenshot(path=SH+'dbg.png'); raise
        await pg.wait_for_timeout(1200)
        await pg.screenshot(path=SH+'02_songselect.png')
        print('phase',await pg.evaluate('KR.phase'),'notes',await pg.evaluate('KR.chart.notes.length'))
        await pg.evaluate("KR.S.off=0;KR.startPlay()")
        await pg.wait_for_timeout(4200)
        await pg.screenshot(path=SH+'03_play_intro.png')
        print('errors so far',errs)
        await b.close()
asyncio.run(main())
