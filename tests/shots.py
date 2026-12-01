import asyncio, json, sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8777/'
SH='/workspace/kickroll-ref/shots/'
SIM='''(from)=>{const ns=KR.chart.notes;let i=ns.findIndex(n=>n.t>from);
 (function loop(){const st=KR.songTime();
  while(i>=0&&i<ns.length&&ns[i].t<=st){const n=ns[i];i++;
    if(n.kind==='roll')KR.onStrike(n.lane?1:0,false,false,0.06);
    else{const d=n.dir==='up'?-0.3:0.3,ov=n.kind==='over';KR.onStrike(0,true,ov,d);KR.onStrike(1,true,ov,d)}}
  if(KR.phase==='play')requestAnimationFrame(loop)})()}'''
async def run(w,h,tag,cam=False):
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,permissions=['camera'])
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append('pageerror:'+str(e)+' '+(e.stack or '')[:300]))
        pg.on('console',lambda m:errs.append('console:'+m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
        await pg.goto(URL);await pg.click('#bStart');await pg.wait_for_function("KR.chart&&KR.chart.notes.length>100",timeout=30000)
        if cam:
            await pg.click('#bCam');await pg.wait_for_function('KR.camOn',timeout=15000)
            try:await pg.wait_for_function('KR.landmarker',timeout=60000)
            except:print('no landmarker')
            await pg.wait_for_timeout(1500)
        await pg.screenshot(path=SH+f'{tag}_menu.png')
        await pg.evaluate("()=>{KR.S.off=0;KR.startPlay()}");await pg.wait_for_timeout(300)
        await pg.evaluate("KR.seek(18.4)");await pg.evaluate(SIM,18.4)
        await pg.wait_for_timeout(1900) # drop at 19.58 -> t=20.3
        await pg.screenshot(path=SH+f'{tag}_drop.png')
        await pg.wait_for_timeout(1100);await pg.screenshot(path=SH+f'{tag}_roll.png')
        await pg.wait_for_timeout(1500);await pg.screenshot(path=SH+f'{tag}_roll2.png')
        await pg.evaluate("KR.seek(52.0)");await pg.evaluate(SIM,52.0);await pg.wait_for_timeout(900);await pg.screenshot(path=SH+f'{tag}_steady.png')
        print(tag,'errors',errs,await pg.evaluate("({...KR.G})"))
        await b.close()
asyncio.run(run(390,844,'a'))
asyncio.run(run(390,844,'cam',True))
asyncio.run(run(844,390,'land'))
