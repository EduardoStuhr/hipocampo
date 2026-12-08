"""Measure CPU submission times in five cold touch visits, separate from the FPS runs."""
import asyncio
import json
import os
import sys
from playwright.async_api import async_playwright

PROBES = """() => {
  const groups = new Map();
  window.houseProbes = groups;
  const record = (key,elapsed) => {
    let row = groups.get(key);
    if (!row) groups.set(key,row={calls:0,totalMs:0,maxMs:0});
    row.calls++; row.totalMs += elapsed; row.maxMs = Math.max(row.maxMs,elapsed);
  };
  const proto = WebGL2RenderingContext.prototype;
  for (const name of ['texImage2D','texSubImage2D','texStorage2D','compileShader','linkProgram','fenceSync','clientWaitSync']) {
    const original = proto[name];
    proto[name] = function(...args) {
      if (!this.canvas.classList?.contains('page3-canvas')) return original.apply(this,args);
      const t = performance.now();
      try {return original.apply(this,args)} finally {record(name,performance.now()-t)}
    };
  }
  const original = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = async function() {
    const t=performance.now();
    try{return await original.call(this)} finally {record('decode-page',performance.now()-t)}
  };
}"""
async def main(url, out):
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for i in range(5):
            ctx=await b.new_context(viewport={'width':414,'height':896},is_mobile=True,has_touch=True,device_scale_factor=2)
            p=await ctx.new_page()
            await p.add_init_script('('+PROBES+')()')
            await p.goto(url,wait_until='domcontentloaded')
            await p.wait_for_function('window.__hipocampoLenis && document.querySelector("#casa")')
            await p.evaluate("""async()=>{const {t:ST}=await import('/assets/index-BXEErpTi.js?v=perf-1');const t=ST.getById('hipocampo-house-preview')||ST.getById('hipocampo-house');__hipocampoLenis.scrollTo(t.start+.10*(t.end-t.start),{immediate:true,force:true});ST.update()}""")
            await p.wait_for_function("""document.querySelector('#casa').houseJourney && performance.getEntriesByName('hipocampo:house-first-frame').length""",timeout=90000)
            data=await p.evaluate("""()=>({api:Object.fromEntries(houseProbes),phases:performance.getEntriesByType('measure').filter(e=>e.name.startsWith('hipocampo:')).map(e=>[e.name,e.duration]),marks:performance.getEntriesByType('mark').filter(e=>e.name.startsWith('hipocampo:house')).map(e=>[e.name,e.startTime]),resources:performance.getEntriesByType('resource').filter(e=>e.name.includes('/images/map/')||e.name.includes('/three.module')).map(e=>[new URL(e.name).pathname,e.duration,e.transferSize])})""")
            with open(out,'a') as f:f.write(json.dumps(data)+'\n')
            await ctx.close()
        await b.close()
asyncio.run(main(*sys.argv[1:]))
