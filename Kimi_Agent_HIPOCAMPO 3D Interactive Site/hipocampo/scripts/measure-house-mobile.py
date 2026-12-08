"""Run against a built site. Each row is one independent context or its repeat visit."""
import argparse
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright

MOVE = """async () => {
  const {t: ST} = await import('/assets/index-BXEErpTi.js?v=perf-1');
  const trigger = ST.getById('hipocampo-house');
  const frames = [];
  let last = await new Promise(requestAnimationFrame);
  for (let i = 0; i < 30; i++) {
    const p = .02 + .30 * (i < 15 ? i / 15 : (30-i) / 15);
    __hipocampoLenis.scrollTo(trigger.start + p * (trigger.end-trigger.start), {immediate:true,force:true});
    ST.update();
    const now = await new Promise(requestAnimationFrame);
    frames.push(now-last); last = now;
  }
  const canvas = document.querySelector('.page3-canvas');
  const house = document.querySelector('#casa').houseJourney.inspect();
  const resources = performance.getEntriesByType('resource');
  return {frames, calls:house.drawCalls, triangles:house.triangles, buffer:[canvas.width,canvas.height],
    heap:performance.memory?.usedJSHeapSize, longTasks:window.tasks, bar:window.bar,
    marks:performance.getEntriesByType('mark').filter(m=>m.name.startsWith('hipocampo:house')).map(m=>[m.name,m.startTime]),
    requests:resources.length, bytes:resources.reduce((n,r)=>n+r.transferSize,0),
    localHits:resources.filter(r=>r.transferSize===0 && r.decodedBodySize>0).length};
}"""

async def main(args):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),
            args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for mobile in (True, False):
            for i in range(5):
                context = await browser.new_context(viewport=dict(width=414 if mobile else 1366,height=896 if mobile else 768),
                    device_scale_factor=2 if mobile else 1,has_touch=mobile,is_mobile=mobile)
                p = await context.new_page()
                await p.add_init_script("""window.tasks=[];new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask'});
                new MutationObserver(()=>{if(!window.bar && document.querySelector('.house-preparation-bar')?.value===100)window.bar=performance.now()}).observe(document,{subtree:true,attributes:true,attributeFilter:['value']});""")
                for visit in ('cold','warm'):
                    await p.goto(args.url,wait_until='domcontentloaded')
                    await p.wait_for_function("window.__hipocampoLenis && document.querySelector('#casa')")
                    await p.evaluate("""async()=>{const{t:ST}=await import('/assets/index-BXEErpTi.js?v=perf-1');const t=ST.getById('hipocampo-house-preview')||ST.getById('hipocampo-house');__hipocampoLenis.scrollTo(t.start+.10*(t.end-t.start),{immediate:true,force:true});ST.update()}""")
                    await p.wait_for_function("document.querySelector('#casa').houseJourney && performance.getEntriesByName('hipocampo:house-first-frame').length",timeout=90000)
                    row = await p.evaluate(MOVE)
                    with Path(args.output).open('a') as f:
                        f.write(json.dumps(dict(mobile=mobile,run=i,visit=visit,**row))+'\n')
                await context.close()
        await browser.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('url')
    parser.add_argument('output')
    asyncio.run(main(parser.parse_args()))
