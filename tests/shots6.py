import asyncio, sys, json
from playwright.async_api import async_playwright
URL='http://localhost:8777/'
SH='/workspace/kickroll-ref/shots/'
VP=(390,844)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':VP[0],'height':VP[1]},device_scale_factor=2)
        pg=await ctx.new_page();errs=[]
        pg.on('pageerror',lambda e:errs.append('pageerror:'+str(e)))
        pg.on('console',lambda m:errs.append('console:'+m.text) if m.type=='error' and 'Failed to load' not in m.text else None)
        await pg.goto(URL);await pg.wait_for_timeout(2000)
        await pg.screenshot(path=SH+'v6_title.png')
        await pg.click('#bStart')
        await pg.wait_for_function("KR.chart&&KR.chart.notes.length>0",timeout=20000)
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=SH+'v6_tutorial_setup.png')
        for i,nm in enumerate(['kick','roll','rest']):
            await pg.click('#tutNext');await pg.wait_for_timeout(1250 if nm!='rest' else 900)
            await pg.screenshot(path=SH+f'v6_tutorial_{nm}.png')
        await pg.click('#tutNext');await pg.wait_for_timeout(500)
        await pg.screenshot(path=SH+'v6_menu.png')
        info=await pg.evaluate("""()=>{const n=KR.chart.notes;let best=null;for(let i=0;i<n.length-8;i++){if(n[i].t>12&&n[i].kind==='roll'&&n[i+8].t-n[i].t<2.6&&n[i+8].kind==='roll'){best=i;break}}
          const rests=KR.chart.rests,cues=KR.chart.cues;return{roll:best!==null?n[best].t:null,rests,cues:cues.length,ncues:cues.slice(0,4)}}""")
        print(info)
        await pg.evaluate("KR.S.off=0;KR.startPlay()")
        await pg.wait_for_timeout(3600)
        rt=info['roll']
        # play through to a roll, hitting notes via onStrike
        await pg.evaluate("KR.seek(%f)"%(rt-3.0))
        # auto-player: strike at note times
        await pg.evaluate("""()=>{window._auto=setInterval(()=>{const st=KR.songTime();for(const n of KR.chart.notes){if(n.done||n._a)continue;if(n.t<=st+0.01&&n.t>st-0.1){n._a=1;if(n.kind==='both'){KR.onStrike(0,true,false,0.3);KR.onStrike(1,true,false,0.3)}else KR.onStrike(n.lane===2?1:0,false,false,0.1)}}},8)}""")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=SH+'v6_cue_roll.png')
        await pg.wait_for_function("KR.songTime()>%f+0.55"%rt,timeout=8000)
        await pg.screenshot(path=SH+'v6_highway_roll.png')
        # breakdown
        r=[x for x in info['rests'] if x[2]=='REST' and x[1]-x[0]>3]
        print('rests',r)
        t=r[0][0]+1.2 if r else 78
        await pg.evaluate("KR.seek(%f)"%t);await pg.wait_for_timeout(500)
        await pg.screenshot(path=SH+'v6_breakdown.png')
        print('G',await pg.evaluate("({s:KR.G.score,c:KR.G.combo,p:KR.G.perfect,m:KR.G.miss})"))
        print('errors',errs)
        await b.close()
asyncio.run(main())
