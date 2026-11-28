import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
        pg = await (await b.new_context(viewport={'width':390,'height':844})).new_page()
        await pg.goto('file:///workspace/kickroll/index.html')
        await pg.click('#bNoCam'); await pg.click('#bDemo'); await pg.wait_for_function('KR.chart',timeout=20000)
        await pg.evaluate("KR.S.off=0;KR.startPlay()")
        r=await pg.evaluate('''()=>new Promise(res=>{const ns=KR.chart.notes;const ds=[];let i=0;const t00=performance.now();const samples=[];(function loop(){const st=KR.songTime();if(samples.length<10&&st>0)samples.push([st,performance.now()]);while(i<ns.length&&ns[i].t<=st){ds.push(st-ns[i].t);KR.onKick(ns[i].lane);i++}if(i<ns.length)requestAnimationFrame(loop);else res({ds:ds.slice(0,20),samples,G:KR.G})})()})''')
        print(json.dumps(r))
        await b.close()
asyncio.run(main())
