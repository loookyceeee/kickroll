import asyncio, json, sys
from playwright.async_api import async_playwright
async def main():
    path=sys.argv[1]
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
        pg = await (await b.new_context(viewport={'width':390,'height':844})).new_page()
        await pg.goto('file:///workspace/kickroll/index.html'); await pg.click('#bNoCam')
        await pg.set_input_files('#file', path)
        await pg.wait_for_function("KR.chart",timeout=120000)
        r=await pg.evaluate('''async()=>{const an=KR.an();const out={dur:+an.dur.toFixed(1),bpm:an.grid&&+an.grid.bpm.toFixed(2),gridScore:an.grid&&+an.grid.score.toFixed(2),onsets:an.onsets.length};
          for(const d of['easy','hard']){const c=KR.buildChart(an,d);const k={strike:0,roll:0,overhead:0};c.notes.forEach(n=>k[n.kind]++);
            const gaps=[];for(let i=1;i<c.notes.length;i++){const g=c.notes[i].t-c.notes[i-1].t;if(g>1.5)gaps.push([+c.notes[i-1].t.toFixed(1),+c.notes[i].t.toFixed(1)])}
            // density per 5s
            const dens=[];for(let t=0;t<an.dur;t+=5)dens.push(c.notes.filter(n=>n.t>=t&&n.t<t+5).length);
            out[d]={mode:c.mode,conf:+c.conf.toFixed(2),notes:c.notes.length,kinds:k,gaps,dens}}
          return out}''')
        print(json.dumps(r))
        await b.close()
asyncio.run(main())
