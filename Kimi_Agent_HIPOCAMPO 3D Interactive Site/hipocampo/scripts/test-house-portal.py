"""Render each pose twice in the same JS task, with and without doorway culling."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(os.getenv('EVIDENCE_DIR', 'artifacts/house-portal'))
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=[
        '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':414, 'height':896}, is_mobile=True, has_touch=True)
    def observe(route):
        response = route.fetch()
        source = response.text()
        if 'const wallFrames = []' in source:
            source = source.replace('const wallFrames = []', 'const wallFrames = window.testWallFrames = []')
        else:
            needle = 'const scroll = ScrollTrigger.create('
            assert needle in source
            source = source.replace(needle, 'window.testScene = {renderer, scene, camera};\n  ' + needle, 1)
        route.fulfill(response=response, body=source)
    page.route('**/assets/page3-house*.js*', observe)
    page.route('**/assets/house-interior*.js*', observe)
    page.goto(os.getenv('BASE_URL', 'http://127.0.0.1:4173/'), wait_until='domcontentloaded')
    page.wait_for_function("window.__hipocampoLenis && document.querySelector('#casa')")
    rows = []
    for p in [.04, .13, .24, .33, .42, .70, .24]:
        page.evaluate("""async p => {
          const {t:ST}=await import('/assets/index-BXEErpTi.js?v=perf-1');
          const t=ST.getById('hipocampo-house')||ST.getById('hipocampo-house-preview');
          __hipocampoLenis.scrollTo(t.start+p*(t.end-t.start),{immediate:true,force:true}); ST.update();
        }""", p)
        page.wait_for_function("p=>Math.abs(document.querySelector('#casa').houseJourney?.inspect().progress-p)<.002", arg=p, timeout=90000)
        result = page.evaluate("""()=>{
          const {renderer,scene,camera}=testScene;
          const frames=testWallFrames.map(w=>w.pivot);
          const original=frames.map(obj=>obj.visible);
          const image=()=>{renderer.render(scene,camera);return renderer.domElement.toDataURL()};
          const actual=image(), calls=renderer.info.render.calls;
          frames.forEach(obj=>obj.visible=true);
          const reference=image(), referenceCalls=renderer.info.render.calls;
          frames.forEach((obj,i)=>obj.visible=original[i]);
          return {identical:actual===reference, calls, referenceCalls, hidden:original.filter(v=>!v).length, frames:frames.length};
        }""")
        rows.append(dict(progress=p, **result))
        assert result['frames'] == 6 and result['identical'], rows
    assert any(row['referenceCalls'] > row['calls'] for row in rows), rows
    (out/'portal.json').write_text(json.dumps(rows, indent=2))
    print(json.dumps(rows))
    browser.close()
