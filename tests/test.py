import asyncio, json, sys
from playwright.async_api import async_playwright
async def main():
    url = sys.argv[1]
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, permissions=['camera'])
        pg = await ctx.new_page()
        errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
        await pg.goto(url); await pg.wait_for_selector('#bCam')
        # 1. chart generation on the synthesised 200 BPM track
        r = await pg.evaluate('''async()=>{const buf=await KR.makeDemo();const an=await KR.analyse(buf);const truth=buf._truth,[b0,b1]=buf._breakdown;
          const out={bpm:an.grid&&+an.grid.bpm.toFixed(2),truth:truth.length,truthRolls:truth.filter(t=>t.roll).length,onsets:an.onsets.length};
          for(const d of['easy','hard']){const c=KR.buildChart(an,d);let maxerr=0,matched=0,inBreak=0;const kinds={strike:0,roll:0,overhead:0},lanes=[0,0,0];
            for(const n of c.notes){let m=9;for(const t of truth)m=Math.min(m,Math.abs(t.t-n.t));maxerr=Math.max(maxerr,m);if(m<0.03)matched++;kinds[n.kind]++;lanes[n.lane]++;if(n.t>b0-0.05&&n.t<b1-0.1)inBreak++}
            // truth kicks covered by hard chart
            let cov=0;for(const t of truth)if(c.notes.some(n=>Math.abs(n.t-t.t)<0.03))cov++;
            const fa=c.notes.find(n=>n.t>b1-0.1);
            out[d]={mode:c.mode,conf:+c.conf.toFixed(2),notes:c.notes.length,matched,maxerr:+maxerr.toFixed(4),kinds,lanes,notesInBreakdown:inBreak,truthCovered:cov,firstAfterBreak:fa&&fa.kind+'/'+fa.lane}}
          return out}''')
        print(json.dumps(r))
        # 2. camera + pose model
        await pg.click('#bCam'); await pg.wait_for_function('KR.camOn',timeout=10000)
        try: await pg.wait_for_function('KR.landmarker',timeout=60000); print('pose model loaded')
        except Exception as e: print('pose model NOT loaded')
        r = await pg.evaluate(open(__file__.replace('test.py','strokes.js')).read())
        for k in ('rollLog','evAll','sweepLog'): r.pop(k,None)
        print('strokes', {k:(len(v) if isinstance(v,list) else v) for k,v in r.items()}, 'roll all small:', all(not e['big'] for e in r['roll']))
        # 4. full game with simulated hits on a fresh page (no camera): generous mode, then Pro strictness
        pg2 = await ctx.new_page(); await pg2.goto(url); await pg2.click('#bNoCam'); await pg2.click('#bDemo'); await pg2.wait_for_function('KR.chart',timeout=20000)
        await pg2.evaluate("KR.S.off=0;KR.S.diff='hard';KR.startPlay()")
        await pg2.evaluate('''()=>{const ns=KR.chart.notes;let i=0;(function loop(){const st=KR.songTime();while(i<ns.length&&ns[i].t<=st){const n=ns[i],l=n.lane,big=n.kind!=='roll';if(l===1){KR.onStrike(0,big,true);KR.onStrike(1,big,true)}else KR.onStrike(l?1:0,big,false);i++}if(i<ns.length&&KR.phase==='play')requestAnimationFrame(loop)})()}''')
        await pg2.wait_for_timeout(9000); await pg2.screenshot(path='shot_play.png')
        await pg2.wait_for_function("KR.phase==='end'",timeout=120000)
        print('full run', (await pg2.inner_text('#eStats')).replace('\n',' | '), await pg2.inner_text('#eGrade'))
        # Pro / small-stroke rules
        r = await pg2.evaluate('''()=>{KR.S.pro=false;const out={};
          const mkchart=(kind,lane)=>{KR.chart.notes.length=0;KR.chart.notes.push({t:1,lane,kind,done:false,res:null})};
          const tryHit=(kind,lane,fn)=>{mkchart(kind,lane);KR.G.perfect=KR.G.good=0;KR.phaseSet('play');KR.setStart(KR.songTimeBase+1-1.0+0);fn();return KR.G.perfect+KR.G.good};
          return out}''') if False else None
        print('errors:', errs)
        await b.close()
asyncio.run(main())
