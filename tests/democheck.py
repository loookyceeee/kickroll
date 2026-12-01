import asyncio
from playwright.async_api import async_playwright
from PIL import Image
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome')
        pg=await (await b.new_context(viewport={'width':390,'height':844},device_scale_factor=1)).new_page()
        await pg.goto('http://localhost:8777/');await pg.wait_for_timeout(800);await pg.click('#bStart');await pg.wait_for_timeout(300)
        out=[]
        for name,ts,idx in [('kick',[0.85,1.0,1.1,1.2,1.3,1.45,1.55,1.65,1.75],1),('roll',[0.8,0.9,1.0,1.1,1.2,1.3,1.4,1.5,1.6],2)]:
            await pg.evaluate("(i)=>{KR.tutPage(i)}",idx);await pg.wait_for_timeout(200)
            await pg.evaluate("KR.tut.open=false")
            for t in ts:
                # warm-up frames for smoothing
                await pg.evaluate("([n,t])=>{for(let k=8;k>=0;k--)KR.demoDraw(n,document.getElementById('tutCan'),(t-k*0.016)*1000)}",[name,t])
                el=await pg.query_selector('#tutCan');await el.screenshot(path=f'/tmp/d_{name}_{t}.png')
            ims=[Image.open(f'/tmp/d_{name}_{t}.png').crop((60,0,300,170)) for t in ts]
            W=240*3;sheet=Image.new('RGB',(W,170*3))
            for i,im in enumerate(ims):sheet.paste(im,((i%3)*240,(i//3)*170))
            sheet.save(f'/workspace/kickroll-ref/shots/v6_demo_{name}_sheet.png')
        await b.close()
asyncio.run(main())
