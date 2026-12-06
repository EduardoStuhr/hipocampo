"""Observe renderer disposal on Home exit and on an explicit installation unmount path."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

PROBE = """(() => {
    window.audit = {}
    function count(proto, method, group) {
        const original = proto[method]
        proto[method] = function(...args) {
            const key = group || this.canvas.className
            const row = audit[key] ||= {}
            row[method] = (row[method] || 0) + 1
            return original.apply(this, args)
        }
    }
    for (const method of ['createTexture','deleteTexture','createBuffer','deleteBuffer'])
        count(WebGL2RenderingContext.prototype, method)
    for (const type of [ResizeObserver, IntersectionObserver, MutationObserver])
        count(type.prototype, 'disconnect', type.name)
    window.state = () => {
        const room = document.querySelector('#instalacao')?.installationRoom
        const house = document.querySelector('#casa')?.houseJourney
        return {events: structuredClone(audit), room: !!room, house: !!house,
                roomFrame: room?.inspect().framePending, houseFrame: house?.inspect().framePending,
                contexts: [...document.querySelectorAll('.page3-canvas,.installation-canvas')]
                    .map(c => ({name:c.className, lost:c.getContext('webgl2')?.isContextLost()}))}
    }
})()"""
base = os.getenv("BASE_URL", "http://127.0.0.1:4173")
rows = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    for explicit in (False, True):
        page = browser.new_page(viewport={"width": 800, "height": 680})
        page.add_init_script(PROBE)
        page.goto(base, wait_until="domcontentloaded")
        for selector, ready in (("#casa", "houseJourney"), ("#instalacao", "installationRoom")):
            page.wait_for_function("window.__hipocampoLenis && document.querySelector('#installation-title')")
            page.locator(selector).evaluate("s => __hipocampoLenis.scrollTo(s, {immediate:true, force:true})")
            page.wait_for_function(f"document.querySelector('{selector}').{ready}", timeout=90000)
        preserved = page.evaluate("""() => {
            const room = document.querySelector('#instalacao').installationRoom
            dispatchEvent(new PageTransitionEvent('pagehide', {persisted:true}))
            dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}))
            return document.querySelector('#instalacao').installationRoom === room
        }""")
        assert preserved
        before = page.evaluate("state()")
        if explicit:
            page.evaluate("document.querySelector('#instalacao').installationRoom.dispose()")
        after = page.evaluate("state()")
        page.evaluate("""addEventListener('pagehide', e => sessionStorage.setItem('qa-scenes',
            JSON.stringify({persisted:e.persisted, ...state()})), {once:true})""")
        page.goto(base + "/fotofilmes/jo", wait_until="domcontentloaded")
        exit_state = page.evaluate("JSON.parse(sessionStorage.getItem('qa-scenes'))")
        assert not exit_state["persisted"] and not exit_state["house"], exit_state
        assert before["house"] and before["room"] and (not explicit or not after["room"])
        assert not exit_state["room"] and all(c["lost"] for c in exit_state["contexts"])
        rows.append(dict(preserved=preserved, explicitRoomDispose=explicit, before=before, after=after, exit=exit_state))
        page.close()
    browser.close()
Path(os.environ["OUTPUT"]).write_text(json.dumps(rows, indent=2))
