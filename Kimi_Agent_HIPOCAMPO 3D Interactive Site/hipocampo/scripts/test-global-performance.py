"""Behavioural regressions for the performance audit, without visual snapshots.

HIPOCAMPO_QA_URL defaults to http://localhost:8872. Screenshots and measured
states are evidence only; assertions target scroll, resource and input rules.
Requires the bundled Python Playwright Chromium, not an external browser.
"""
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright

URL = os.environ.get('HIPOCAMPO_QA_URL', 'http://localhost:8872')
OUT = Path(os.environ.get('HIPOCAMPO_QA_OUTPUT', '/tmp/browser/performance-audit/regressions'))
OUT.mkdir(parents=True, exist_ok=True)

async def go(page, value):
    await page.evaluate('''async value => {
      const {t:ST}=await import('/assets/index-BXEErpTi.js?v=perf-1');
      const st=ST.getById('hipocampo-house')||ST.getById('hipocampo-house-preview');
      __hipocampoLenis.scrollTo(st.start+value*(st.end-st.start),{immediate:true,force:true});ST.update();
    }''', value)

async def run(browser, name, mobile=False, reduced=False, webgl=True, failure=False):
    context = await browser.new_context(viewport={'width':390 if mobile else 1366,'height':844 if mobile else 768}, reduced_motion='reduce' if reduced else 'no-preference')
    page = await context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    if not webgl:
        await page.add_init_script('''const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(kind,...args){return /webgl/.test(kind)?null:get.call(this,kind,...args)};''')
    if failure:
        await page.route('**/images/client-2026-11/foto-1.webp', lambda route: route.fulfill(status=503, body='Injected texture failure'))
    await page.goto(URL, wait_until='domcontentloaded')
    await page.wait_for_function("window.__hipocampoLenis&&document.querySelector('#casa')&&document.querySelector('#instalacao')")
    await page.wait_for_timeout(400)
    assert await page.locator('#casa').get_attribute('data-house-state') == 'pending', 'Home must not create the house GPU resources'
    await go(page, .63)
    if not webgl or failure:
        await page.wait_for_function("document.querySelector('#casa').dataset.houseState==='error'",timeout=60000)
        assert await page.locator('.page3-preview img').count()>10, 'failed 3D must retain the existing map artwork'
        await page.evaluate("__hipocampoLenis.scrollTo(document.querySelector('#instalacao'),{immediate:true,force:true})")
        if not webgl:
            await page.get_by_text('A sala 3D não está disponível neste navegador.').wait_for(timeout=30000)
            await page.get_by_text('explorar sem arrastar',exact=True).click()
            first=page.locator('.installation-accessible li button').first
            await first.click()
            await page.wait_for_function("document.querySelector('.installation-memory-label')?.textContent==='1 objeto na mesa de luz'")
        assert not errors,errors
        await page.screenshot(path=str(OUT/f'{name}.png'))
        await context.close()
        return {'case':name,'fallback':True,'errors':errors}
    await page.wait_for_function("document.querySelector('#casa').dataset.houseState==='ready'",timeout=120000)
    # Check the latest target after fast descent and ascent, including the first
    # frame after asynchronous setup. No callback-dependent timeline is allowed.
    states=[]
    for value in [.63,.05,.9,.22,.7]:
        await go(page,value)
        await page.wait_for_function("document.querySelector('#casa').houseJourney.inspect().visible")
        await page.wait_for_function("(()=>{const s=document.querySelector('#casa').houseJourney.inspect();return s.reduced||Math.abs(s.progress-s.target)<.00001})()")
        state=await page.locator('#casa').evaluate('(e)=>e.houseJourney.inspect()')
        if not reduced: assert abs(state['target']-value)<.001,state
        states.append(state)
    await go(page,.65)
    await page.wait_for_timeout(400)
    await page.screenshot(path=str(OUT/f'{name}-house.png'))
    await page.evaluate("window.__auditHidden=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__auditHidden});document.dispatchEvent(new Event('visibilitychange'))")
    before=await page.locator('#casa').evaluate('(e)=>e.houseJourney.inspect().renderedFrames')
    await page.wait_for_timeout(200)
    assert not await page.locator('#casa').evaluate('(e)=>e.houseJourney.inspect().framePending')
    assert await page.locator('#casa').evaluate('(e)=>e.houseJourney.inspect().renderedFrames')==before
    await page.evaluate("window.__auditHidden=false;document.dispatchEvent(new Event('visibilitychange'))")
    # A persisted pagehide must preserve the editorial DOM and Lenis. It must
    # not restore old unanimated project markup when returning from cache.
    await page.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
    await page.wait_for_function("window.__hipocampoLenis&&document.querySelector('#casa').dataset.houseState==='ready'",timeout=120000)
    assert await page.locator('[data-memory-map]').count()==1
    assert await page.locator('#projeto').get_attribute('data-page2-motion-ready')=='true'
    await go(page,.65)
    # Reload with a genuine browser scroll position, not a demo state.
    await page.reload(wait_until='domcontentloaded')
    await page.wait_for_function("window.__hipocampoLenis&&document.querySelector('#casa').dataset.houseState==='ready'",timeout=120000)
    restored=await page.locator('#casa').evaluate('(e)=>e.houseJourney.inspect()')
    if not reduced:
        actual=await page.evaluate("async()=>{const{t:ST}=await import('/assets/index-BXEErpTi.js?v=perf-1');const st=ST.getById('hipocampo-house');return Math.min(1,Math.max(0,(scrollY-st.start)/(st.end-st.start)))}")
        assert .02<actual<.98,actual
        assert abs(restored['target']-actual)<.001,restored
    await page.evaluate("__hipocampoLenis.scrollTo(document.querySelector('#instalacao'),{immediate:true,force:true})")
    await page.wait_for_function("document.querySelector('#instalacao').installationRoom",timeout=120000)
    room=page.locator('#instalacao')
    initial=await room.evaluate('(e)=>e.installationRoom.inspect()')
    await room.evaluate('(e)=>e.installationRoom.moveToTable(e.installationRoom.inspect().objects[0].id)')
    await page.wait_for_timeout(150)
    assert await room.evaluate('(e)=>e.installationRoom.inspect().objects.filter(o=>o.atTable).length')==1
    await room.evaluate('(e)=>e.installationRoom.setTopView(true)')
    assert await room.evaluate('(e)=>e.installationRoom.inspect().viewMode')=='table-top'
    await room.evaluate('(e)=>e.installationRoom.reset()')
    assert await room.evaluate('(e)=>e.installationRoom.inspect().objects.filter(o=>o.atTable).length')==0
    # Context recovery must not reload the page or lose the visitor's selection.
    await page.add_init_script('window.__loadMarker=performance.timeOrigin')
    origin=await page.evaluate('performance.timeOrigin')
    await page.evaluate("document.querySelector('.installation-canvas').dispatchEvent(new Event('webglcontextlost',{cancelable:true}))")
    await page.get_by_text('A sala 3D não está disponível neste navegador.').wait_for()
    await page.evaluate("document.querySelector('.installation-canvas').dispatchEvent(new Event('webglcontextrestored'))")
    await page.wait_for_function("!document.querySelector('#instalacao').installationRoom.inspect().contextLost")
    assert await page.evaluate('performance.timeOrigin')==origin
    await page.evaluate("__hipocampoLenis.scrollTo(document.querySelector('#fotofilmes'),{immediate:true,force:true})")
    await page.wait_for_timeout(400)
    playing=await page.locator('.film-screen').evaluate_all('(videos)=>videos.filter(v=>!v.paused).length')
    assert playing<=1
    if reduced: assert playing==0
    await page.evaluate("window.__auditHidden=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__auditHidden});document.dispatchEvent(new Event('visibilitychange'))")
    assert await page.locator('.film-screen').evaluate_all('(videos)=>videos.every(v=>v.paused)')
    await page.evaluate("window.__auditHidden=false;document.dispatchEvent(new Event('visibilitychange'))")
    assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth+1')
    assert not errors,errors
    await page.screenshot(path=str(OUT/f'{name}-gallery.png'))
    await context.close()
    return {'case':name,'rapidScrollTargets':[s['target'] for s in states],'restoredTarget':restored['target'],'installationObjects':len(initial['objects']),'drawCalls':initial['drawCalls'],'triangles':initial['triangles'],'playingVideos':playing,'errors':errors}

async def main():
    async with async_playwright() as playwright:
        browser=await playwright.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        results=[]
        for name,options in [('desktop',{}),('mobile',{'mobile':True}),('reduced',{'reduced':True}),('webgl-unavailable',{'webgl':False}),('texture-failure',{'failure':True})]:
            result=await run(browser,name,**options)
            results.append(result)
            print(json.dumps(result),flush=True)
        (OUT/'results.json').write_text(json.dumps(results,indent=2))
        await browser.close()

asyncio.run(main())