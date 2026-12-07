import asyncio, sys, json
from playwright.async_api import async_playwright
URL='http://localhost:8777/';SH='/workspace/kickroll-ref/shots/'
AUTO="""()=>{window._auto=setInterval(()=>{const st=KR.songTime();for(const n of KR.chart.notes){if(n.done||n._a)continue;if(n.t<=st+0.003&&n.t>st-0.1){n._a=1;if(n.kind==='both'){KR.onStrike(0,true,false,0.3);setTimeout(()=>KR.onStrike(1,true,false,0.3),25)}else KR.onStrike(n.lane===2?1:0,false,false,0.1)}}},4)}"""
async def freeze_at(pg,t,wait=250):
    await pg.evaluate("(t)=>new Promise(res=>{const i=setInterval(()=>{if(KR.songTime()>=t){clearInterval(i);KR._actx.suspend().then(res)}},1)})",t)
    await pg.wait_for_timeout(wait)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2)
        await ctx.add_init_script("localStorage.setItem('kr_seen','1')")
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'Failed to load' not in m.text else None)
        await pg.goto(URL);await pg.click('#bStart');await pg.wait_for_function("KR.chart&&KR.chart.notes.length>100",timeout=30000)
        info=await pg.evaluate("({n:KR.chart.notes.filter(n=>n.t>21&&n.t<30).map(n=>[n.t,n.kind]),rests:KR.chart.rests})");print(info['rests'])
        await pg.evaluate("KR.S.off=0;KR.startPlay()");await pg.wait_for_timeout(3500)
        # steady kicks: start a bit before 38.3 (isolated both kicks), run auto-player
        notes=await pg.evaluate("KR.chart.notes.filter(n=>n.kind==='both'&&n.t>38&&n.t<45).map(n=>n.t)");print('steady',notes[:6])
        t0=notes[2]
        await pg.evaluate("KR.seek(%f)"%(t0-2.4));await pg.evaluate(AUTO)
        await freeze_at(pg,t0-0.45);await pg.screenshot(path=SH+'v7_steady_joined_bar.png')
        await pg.evaluate("KR._actx.resume()");await pg.wait_for_timeout(300)
        await freeze_at(pg,notes[3]+0.03,300);await pg.screenshot(path=SH+'v7_coach_midkick.png')
        await pg.evaluate("KR._actx.resume()");await pg.wait_for_timeout(100)
        await pg.evaluate("clearInterval(window._auto)")
        await pg.evaluate("KR.seek(60.0)");await pg.wait_for_timeout(1200)
        await pg.screenshot(path=SH+'v7_breakdown.png')
        print('errors',errs);await b.close()
asyncio.run(main())
