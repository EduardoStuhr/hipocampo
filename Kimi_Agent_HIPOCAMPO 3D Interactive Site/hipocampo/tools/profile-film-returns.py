"""Measure repeated gallery returns and exercise native seeks and the bounded Blob fallback."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

SLUGS = ("ioio", "marta-clarisse", "jo", "tereza", "neuza")
BASE = os.getenv("BASE_URL", "http://127.0.0.1:4173")
OUT = Path(os.environ["OUTPUT"])
CYCLES = int(os.getenv("FILM_CYCLES", "20"))

BLOBS = """(() => {
    window.blobAudit = {created: [], revoked: []}
    const create = URL.createObjectURL, revoke = URL.revokeObjectURL
    URL.createObjectURL = function(blob) {
        const url = create.call(URL, blob)
        blobAudit.created.push({url, bytes: blob.size})
        return url
    }
    URL.revokeObjectURL = function(url) {
        blobAudit.revoked.push(url)
        return revoke.call(URL, url)
    }
})()"""


def seek(page, fraction):
    page.locator(".credits input[type=range]").evaluate("""(slider, fraction) => {
        slider.value = document.querySelector('.credits video').duration * fraction
        slider.dispatchEvent(new Event('input', {bubbles: true}))
    }""", fraction)
    page.wait_for_function("""f => {
        const v = document.querySelector('.credits video')
        return !v.seeking && Math.abs(v.currentTime/v.duration-f) < .015
    }""", arg=fraction)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                 args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    context.add_init_script(BLOBS)
    page = context.new_page()
    cdp = context.new_cdp_session(page)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(BASE, wait_until="domcontentloaded")
    rows = []
    for cycle in range(1, CYCLES + 1):
        for slug in SLUGS:
            page.locator(f'[data-slug="{slug}"] .film-explore').evaluate("a => { setTimeout(() => a.click(), 30) }")
            page.wait_for_url(f"**/fotofilmes/{slug}", wait_until="domcontentloaded")
            page.locator(".credits .film-controls").wait_for(state="attached")
            mode = "navigation"
            if cycle == 1 or (slug == "jo" and cycle == 2):
                video = page.locator(".credits video")
                video.evaluate("v => { v.preload = 'auto'; v.load() }")
                page.wait_for_function("document.querySelector('.credits video').readyState >= 1")
                mode = "native"
                if cycle == 2:
                    # Deterministic simulation of a target outside the native seekable range.
                    video.evaluate("v => Object.defineProperty(v, 'seekable', {get: () => ({length: 0})})")
                    mode = "forced-fallback"
                for fraction in (.65, .2):
                    seek(page, fraction)
                assert page.evaluate("blobAudit.created.length") == (1 if cycle == 2 else 0)
            page.evaluate("""addEventListener('pagehide', e => {
                sessionStorage.setItem('film-exit', JSON.stringify({
                    persisted: e.persisted, blobs: blobAudit.created.map(b => b.bytes),
                    revoked: blobAudit.created.filter(b => blobAudit.revoked.includes(b.url)).length,
                    videosPaused: [...document.querySelectorAll('video')].every(v => v.paused),
                    controls: document.querySelectorAll('.credits .film-controls').length
                }))
            }, {once:true})""")
            page.get_by_role("link", name="Voltar à galeria").evaluate("a => { setTimeout(() => a.click(), 30) }")
            page.wait_for_url(f"**/#galeria-{slug}", wait_until="domcontentloaded")
            page.wait_for_function("""document.querySelector('#installation-title') &&
                document.documentElement.dataset.editorialMotionReady === 'true' &&
                document.querySelectorAll('.film-explore').length === 5""")
            state = page.evaluate("""async () => {
                const {n:g,t:st} = await import('/assets/index-BXEErpTi.js?v=perf-1')
                const room = document.querySelector('#instalacao').installationRoom?.inspect()
                return {exit: JSON.parse(sessionStorage.getItem('film-exit')),
                    triggers: st.getAll().length, timelines: g.globalTimeline.getChildren(true,false,true).length,
                    canvases: document.querySelectorAll('canvas').length,
                    roomReady: !!room, roomFrame: room?.framePending ?? null,
                    house: document.querySelector('#casa').dataset.houseState}
            }""")
            assert state["exit"]["videosPaused"], state
            assert state["exit"]["persisted"] or (state["exit"]["controls"] == 0 and
                state["exit"]["revoked"] == len(state["exit"]["blobs"])), state
            cdp.send("HeapProfiler.collectGarbage")
            state["heapBytes"] = cdp.send("Runtime.getHeapUsage")["usedSize"]
            state["dom"] = cdp.send("Memory.getDOMCounters")
            rows.append(dict(cycle=cycle, slug=slug, mode=mode, **state))
            OUT.write_text(json.dumps(rows, indent=2))
        print("Completed", cycle, flush=True)
    assert not errors, errors
    browser.close()
