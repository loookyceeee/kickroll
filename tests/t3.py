import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
        c=await b.new_context(viewport={'width':390,'height':844},permissions=['camera']);pg=await c.new_page()
        await pg.goto('file:///workspace/kickroll/index.html')
        await pg.click('#bCam'); await pg.wait_for_function('KR.camOn')
        r=await pg.evaluate('''()=>{
          const pp=KR._pp;const mk=(lx,ly,lz,rx,ry,rz)=>{const a=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:1}));
            a[23]={x:.45,y:.5,z:0,visibility:1};a[24]={x:.55,y:.5,z:0,visibility:1};a[27]={x:.45+lx,y:.5+ly,z:lz,visibility:1};a[28]={x:.55+rx,y:.5+ry,z:rz,visibility:1};return a};
          let t=1000;const kicks=[];const orig=KR.onKick;
          pp.beginAcc();for(let i=0;i<40;i++){pp.processPose(mk(0,.4,0,0,.4,0),t);t+=33}
          const ok=pp.finishCalib();
          // monkeypatch: count kicks via flash timestamps
          const f0=[...KR.G.flash];
          const res={ok,L:0,R:0};
          const seen=[0,0];
          // L foot kicks out (x -0.15, up .1) over 4 frames, hold, return; then R; then slow drift (should not fire)
          const run=(side,steps)=>{for(const s of steps){const a=side?[0,0,0,s[0],s[1],s[2]]:[s[0],s[1],s[2],0,0,0];pp.processPose(mk(a[0],.4+a[1],a[2],a[3],.4+a[4],a[5]),t);t+=33;
            for(const k of[0,1]){if(KR.G.flash[k]!==seen[k]){seen[k]=KR.G.flash[k];res[k?'R':'L']++}}}};
          const kick=[[-.02,0,0],[-.07,-.03,0],[-.13,-.06,0],[-.16,-.08,0],[-.16,-.08,0],[-.1,-.04,0],[-.02,0,0],[0,0,0],[0,0,0]];
          run(0,kick);run(1,kick.map(s=>[-s[0],s[1],s[2]]));run(0,kick);
          const before={L:res.L,R:res.R};
          for(let i=0;i<60;i++){run(0,[[-0.002*i,0,0]])} // slow drift 0.12 over 2s
          res.drift={L:res.L-before.L,R:res.R-before.R};return res}''')
        print(r)
        await b.close()
asyncio.run(main())
