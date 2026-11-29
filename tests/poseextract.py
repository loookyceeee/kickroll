import asyncio, json, sys
from playwright.async_api import async_playwright
SRC=sys.argv[1]; OUT=sys.argv[2]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, permissions=['camera']); pg=await ctx.new_page()
        await pg.goto('file:///workspace/kickroll/index.html'); await pg.click('#bCam'); await pg.wait_for_function('KR.landmarker',timeout=90000)
        await pg.evaluate('window._lim='+(sys.argv[3] if len(sys.argv)>3 else 'null'))
        res = await pg.evaluate('''async(src)=>{
          const v=document.createElement('video');v.muted=true;v.playsInline=true;v.src=src;document.body.appendChild(v);v.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;opacity:0';
          await new Promise(r=>v.onloadedmetadata=r);const lm=KR._pp.lm,dur=v.duration,fps=15,out=[];let ts=100000;await lm.setOptions({runningMode:'IMAGE'});const cv=document.createElement('canvas');cv.width=v.videoWidth;cv.height=v.videoHeight;const cx=cv.getContext('2d');
          const lim=window._lim||dur;for(let t=0;t<lim;t+=1/fps){v.currentTime=t;await new Promise(r=>v.onseeked=r);ts+=70;
            let r=null;try{cx.drawImage(v,0,0);r=lm.detect(cv)}catch(e){window._err=String(e)}
            const l=r&&r.landmarks&&r.landmarks[0];
            out.push(l?[+t.toFixed(3),...[11,12,13,14,15,16,23,24].flatMap(i=>[+l[i].x.toFixed(4),+l[i].y.toFixed(4),+l[i].z.toFixed(3),+(l[i].visibility??1).toFixed(2)])]:[+t.toFixed(3)])}
          return {err:window._err,w:v.videoWidth,h:v.videoHeight,frames:out}}''', 'file://'+SRC)
        json.dump(res,open(OUT,'w'))
        print(res.get('err'));print(res['w'],res['h'],len(res['frames']),sum(1 for f in res['frames'] if len(f)>1))
        await b.close()
asyncio.run(main())
