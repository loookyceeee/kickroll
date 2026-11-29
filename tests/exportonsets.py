import asyncio, json, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
        pg = await (await b.new_context()).new_page()
        await pg.goto('file:///workspace/kickroll/index.html'); await pg.click('#bNoCam')
        await pg.set_input_files('#file', sys.argv[1]); await pg.wait_for_function("KR.chart",timeout=120000)
        r=await pg.evaluate("()=>{const a=KR.an();return {dur:a.dur,grid:a.grid,onsets:a.onsets.map(o=>[+o.t.toFixed(4),+o.s.toFixed(3)])}}")
        json.dump(r,open(sys.argv[2],'w'))
        print(r['dur'],r['grid'],len(r['onsets']))
        await b.close()
asyncio.run(main())
