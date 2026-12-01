import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2);pg=await ctx.new_page()
        await ctx.add_init_script("localStorage.setItem('kr_seen','1')")
        await pg.goto('http://localhost:8777/');await pg.click('#bStart');await pg.wait_for_function("KR.chart&&KR.chart.notes.length>100")
        await pg.evaluate("()=>{KR.S.off=0;KR.startPlay();KR.seek(20.5)}")
        r=await pg.evaluate("""()=>new Promise(res=>{const ts=[];let last=performance.now(),n=0;const f=()=>{const t=performance.now();ts.push(t-last);last=t;if(++n<240)requestAnimationFrame(f);else{ts.sort((a,b)=>a-b);res({avg:ts.reduce((a,b)=>a+b)/ts.length,p95:ts[Math.floor(ts.length*0.95)],max:ts[ts.length-1]})}};requestAnimationFrame(f)})""")
        print('frame ms (software-rendered headless, 390x844@2x):',r)
        await b.close()
asyncio.run(main())
