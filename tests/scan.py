import asyncio, json, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
        pg = await (await b.new_context()).new_page()
        await pg.goto('file:///workspace/kickroll/index.html'); await pg.click('#bNoCam')
        await pg.set_input_files('#file', sys.argv[1]); await pg.wait_for_function("KR.chart",timeout=120000)
        r=await pg.evaluate('''()=>{const on=KR.an().onsets;const res=[];
          for(let bpm=130;bpm<=230;bpm+=0.25){const P=60/bpm;let re=0,im=0,ws=0;for(const o of on){const a=6.2831853*o.t/P;re+=o.s*Math.cos(a);im+=o.s*Math.sin(a);ws+=o.s}res.push([bpm,Math.hypot(re,im)/ws])}
          res.sort((a,b)=>b[1]-a[1]);const top=[];for(const r of res){if(top.every(t=>Math.abs(t[0]-r[0])>3))top.push(r.map(v=>+v.toFixed(2)));if(top.length>=6)break}
          // windowed: score of 184 vs others in 10s windows
          const win=[];for(let t0=0;t0<80;t0+=10){const sub=on.filter(o=>o.t>=t0&&o.t<t0+10);let best=[0,0];for(let bpm=130;bpm<=230;bpm+=0.5){const P=60/bpm;let re=0,im=0,ws=0;for(const o of sub){const a=6.2831853*o.t/P;re+=o.s*Math.cos(a);im+=o.s*Math.sin(a);ws+=o.s}const s=Math.hypot(re,im)/(ws||1);if(s>best[1])best=[bpm,+s.toFixed(2)]}win.push(best)}
          return {top,win}}''')
        print(json.dumps(r))
        await b.close()
asyncio.run(main())
