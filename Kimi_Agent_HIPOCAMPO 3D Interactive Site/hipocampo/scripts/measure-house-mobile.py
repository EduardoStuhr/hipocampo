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
  const before = document.querySelector('#casa').houseJourney.inspect().renderedFrames;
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
  return {frames, rendered:house.renderedFrames-before, measures:performance.getEntriesByType('measure').filter(x=>x.name.startsWith('hipocampo:')).map(x=>[x.name,x.duration]), calls:house.drawCalls, triangles:house.triangles, buffer:[canvas.width,canvas.height],
    heap:performance.memory?.usedJSHeapSize, longTasks:window.tasks, bar:window.bar,
    marks:performance.getEntriesByType('mark').filter(m=>m.name.startsWith('hipocampo:house')).map(m=>[m.name,m.startTime]),
    requests:resources.length, bytes:resources.reduce((n,r)=>n+r.transferSize,0),
    localHits:resources.filter(r=>r.transferSize===0 && r.decodedBodySize>0).length};
}"""

async def main(args):
    async with async_playwright() as pw:
        if args.webkit:
            browser = await pw.webkit.launch()
        else:
            browser = await pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),
                args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for mobile in ([True] if args.constrained else (True, False)):
            for i, delay in enumerate([0,1,3,5,10]):
                if args.run is not None and i != args.run:
                    continue
                context = await browser.new_context(viewport=dict(width=(360 if args.entry_phone else 414) if mobile else 1366,height=(800 if args.entry_phone else 896) if mobile else 768),
                    device_scale_factor=(2.625 if args.entry_phone else 2) if mobile else 1,has_touch=mobile,is_mobile=mobile)
                p = await context.new_page()
                disk, served = set(), set()
                if not args.webkit:
                    devtools = await context.new_cdp_session(p)
                    devtools.on('Network.responseReceived',lambda e: disk.add(e['requestId']) if e['response'].get('fromDiskCache') else None)
                    devtools.on('Network.requestServedFromCache',lambda e: served.add(e['requestId']))
                    await devtools.send('Network.enable')
                    if args.constrained:
                        await devtools.send('Emulation.setCPUThrottlingRate', {'rate':6 if args.entry_phone else 4})
                        await devtools.send('Network.emulateNetworkConditions',dict(offline=False,latency=150 if args.entry_phone else 90,downloadThroughput=512000 if args.entry_phone else 800000,uploadThroughput=125000))
                await p.add_init_script("""window.tasks=null;if(PerformanceObserver.supportedEntryTypes.includes("longtask")){window.tasks=[];new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask'});}
                new MutationObserver(()=>{if(!window.bar && document.querySelector('.house-preparation-bar')?.value===100)window.bar=performance.now()}).observe(document,{subtree:true,attributes:true,attributeFilter:['value']});""")
                for visit in ('cold','warm'):
                    await p.goto('about:blank')
                    disk.clear()
                    served.clear()
                    await p.goto(args.url,wait_until='domcontentloaded')
                    await p.wait_for_function("window.__hipocampoLenis && document.querySelector('#casa')")
                    if delay:
                        await p.wait_for_timeout(delay*1000)
                    await p.evaluate("""async()=>{const{t:ST}=await import('/assets/index-BXEErpTi.js?v=perf-1');const t=ST.getById('hipocampo-house-preview')||ST.getById('hipocampo-house');__hipocampoLenis.scrollTo(t.start+.10*(t.end-t.start),{immediate:true,force:true});ST.update()}""")
                    await p.wait_for_function("document.querySelector('#casa').houseJourney && performance.getEntriesByName('hipocampo:house-first-frame').length",timeout=90000)
                    row = await p.evaluate(MOVE)
                    row.update(disk=None if args.webkit else len(disk),cacheEvents=None if args.webkit else len(served), delay=delay)
                    assert row["rendered"] > 0 and row["calls"] > 0 and row["bar"] is not None, row
                    await p.evaluate("""async()=>{const{t:ST}=await import('/assets/index-BXEErpTi.js?v=perf-1');const t=ST.getById('hipocampo-house');__hipocampoLenis.scrollTo(t.end-1,{immediate:true,force:true});ST.update()}""")
                    await p.wait_for_function("document.querySelector('#casa').houseJourney.inspect().progress>.995 && !document.querySelector('#casa').houseJourney.inspect().framePending")
                    await p.evaluate("new Promise(requestAnimationFrame)")
                    row['idleFramePending'] = await p.evaluate("document.querySelector('#casa').houseJourney.inspect().framePending")
                    with Path(args.output).open('a') as f:
                        f.write(json.dumps(dict(mobile=mobile,run=i,visit=visit,**row))+'\n')
                await context.close()
        await browser.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('url')
    parser.add_argument('output')
    parser.add_argument('--constrained',action='store_true')
    parser.add_argument('--webkit',action='store_true')
    parser.add_argument('--entry-phone',action='store_true',help='360×800 DPR 2.625, CPU 6×, 150 ms, 512 kB/s. Requires Chromium.')
    parser.add_argument('--run', type=int, choices=range(5), help='Measure a single delay index (0 through 4) in each profile.')
    args = parser.parse_args()
    if args.entry_phone:
        if args.webkit:
            parser.error('--entry-phone requires Chromium throttling')
        args.constrained = True
    asyncio.run(main(args))
