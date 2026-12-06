"""Exercise a running Home and its generated film pages with Playwright.

BASE_URL, CHROMIUM_PATH and TEST_PROFILE (android, iphone, desktop, slow)
select the server, optional Chrome binary and device profile respectively.
FILM_CYCLES sets complete passes through the five films (default four).
"""
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


BASE = os.getenv("BASE_URL", "http://127.0.0.1:4173").rstrip("/")
PROFILE = os.getenv("TEST_PROFILE", "android")
SLUGS = ["ioio", "marta-clarisse", "jo", "tereza", "neuza"]
CENTER_ERROR = """slug => {
    const video = document.querySelector('[data-slug="' + slug + '"] video')
    if (!video) return Infinity
    const r = video.getBoundingClientRect()
    return Math.abs(r.top + (r.height - innerHeight) / 2)
}"""


def gesture(page, cdp, delta, steps=6):
    if cdp is None:
        page.mouse.wheel(0, delta)
        return
    x = page.viewport_size["width"] * 0.5
    y = page.viewport_size["height"] * (0.7 if delta > 0 else 0.3)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    for i in range(1, steps + 1):
        point = {"x": x, "y": y - delta * i / steps}
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [point]})
        page.wait_for_timeout(25)
    # End a measured drag at rest so a later gesture doesn't inherit a fling.
    page.wait_for_timeout(75)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})


def check_home_on_return(page, capture=False):
    # Release the gallery return anchor as a visitor starting a new scroll does.
    page.keyboard.press("Shift")
    page.evaluate("""() => {
        window.__hipocampoLenis.scrollTo(document.querySelector('#casa'), {immediate:true})
    }""")
    page.wait_for_timeout(150)
    page.evaluate("__hipocampoLenis.scrollTo(document.querySelector('#projeto'), {immediate:true})")
    heading = page.get_by_role("heading", name="O Hipocampo", exact=True)
    heading.wait_for()
    page.wait_for_function("""() => {
        const h = document.querySelector('#hipocampo-page2-title')
        const map = document.querySelector('#projeto [data-memory-map]')
        return h.getBoundingClientRect().top < innerHeight && map.dataset.memoryMapDecoded === 'true'
            && getComputedStyle(h.firstElementChild).opacity > .98
    }""")
    def screenshot(name):
        if capture and os.getenv("EVIDENCE_DIR"):
            directory = Path(os.environ["EVIDENCE_DIR"])
            directory.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(directory / (name + ".png")))
    screenshot("projeto")
    radii = []
    for fraction in (.72, .38, 0):
        radii.append(page.evaluate(r"""async fraction => {
            const {t: st} = await import('/assets/index-BXEErpTi.js?v=galeria-1')
            const pins = st.getAll().filter(t => t.vars.id === 'hipocampo-page1-page2')
            if (pins.length !== 1 || !pins[0].trigger.isConnected) throw Error('Invalid hero pin')
            const pin = pins[0]
            __hipocampoLenis.scrollTo(pin.start + fraction * (pin.end - pin.start), {immediate:true})
            st.update()
            await new Promise(requestAnimationFrame)
            return parseFloat(getComputedStyle(document.querySelector('.hipocampo-transition-circle'))
                .clipPath.match(/circle\(([^ ]+)/)[1])
        }""", fraction))
        if fraction == .72:
            screenshot("circulo")
    assert radii[0] > radii[1] > radii[2] == 0, radii
    page.wait_for_function("""() => {
        const header = document.querySelector('#root > header')
        const logo = header.querySelector(':scope > a')
        const r = logo.getBoundingClientRect()
        return !header.inert && getComputedStyle(logo).opacity > .99 && r.top >= 0
            && logo.contains(document.elementFromPoint(r.left + r.width/2, r.top + r.height/2))
    }""")
    screenshot("abertura")


def check_house(page):
    page.locator("#casa").evaluate('''el => {
        const r = el.getBoundingClientRect()
        __hipocampoLenis.scrollTo(scrollY + r.top + (r.height - innerHeight)/2, {immediate:true})
    }''')
    page.wait_for_function("document.querySelector('#casa').houseJourney?.inspect().prepared", timeout=75000)
    for progress in (0.35, 0.67, 0.4):
        page.evaluate("""async p => {
            const {t:st} = await import('/assets/index-BXEErpTi.js?v=galeria-1')
            const trigger = st.getById('hipocampo-house')
            window.__hipocampoLenis.scrollTo(trigger.start + p * (trigger.end-trigger.start), {immediate:true})
        }""", progress)
        page.wait_for_function("""p => {
            const state = document.querySelector('#casa').houseJourney.inspect()
            return state.visible && state.renderedFrames > 0 && Math.abs(state.progress - p) < .035
        }""", arg=progress, timeout=20000)


def run(p):
    webkit = PROFILE == "iphone"
    desktop = PROFILE == "desktop"
    proxy = {"server": os.environ["BROWSER_PROXY"], "bypass": "localhost,127.0.0.1"} if os.getenv("BROWSER_PROXY") else None
    if webkit:
        browser = p.webkit.launch(proxy=proxy, executable_path=os.getenv("WEBKIT_PATH"))
    else:
        browser = p.chromium.launch(proxy=proxy, executable_path=os.getenv("CHROMIUM_PATH"),
                                    ignore_default_args=["--disable-back-forward-cache"],
                                    args=["--enable-unsafe-swiftshader"])
    device = {"viewport": {"width": 1366, "height": 768}} if desktop else p.devices["iPhone 13" if webkit else "Pixel 7"]
    context = browser.new_context(**device, ignore_https_errors=bool(proxy))
    context.add_init_script("addEventListener('pageshow', e => window.fromPageCache = e.persisted)")
    page = context.new_page()
    if webkit:
        page.set_default_timeout(120000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    external_media_errors = set()
    def record_console(message):
        if message.type != "error":
            return
        url = message.location["url"]
        if urlsplit(url).hostname == "images.unsplash.com" and "Failed to load resource" in message.text:
            external_media_errors.add(url)
        else:
            errors.append(f"{message.text} {url}")
    page.on("console", record_console)
    cdp = None if webkit else context.new_cdp_session(page)
    if PROFILE == "slow":
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    page.goto(BASE + "/", wait_until="domcontentloaded")
    page.wait_for_function("window.__hipocampoLenis && document.querySelector('#fotofilmes .film-surface')")
    runtimes = page.evaluate("""() => [...new Set(performance.getEntriesByType('resource')
        .filter(r => new URL(r.name).pathname.startsWith('/assets/index-BXEErpTi')).map(r => r.name))]""")
    assert len(runtimes) == 1, runtimes
    action = "click" if desktop else "tap"
    snapshots = []
    total = len(SLUGS) * int(os.getenv("FILM_CYCLES", "4"))
    for i in range(total):
        slug = SLUGS[i % len(SLUGS)]
        panel = page.locator(f'[data-slug="{slug}"]')
        # Approach a different stop without navigating to a fragment. The
        # history entry must be set by the real title or surface activation.
        if desktop:
            page.keyboard.press("Shift")  # release any pending desktop snap
        page.evaluate("""slug => {
            const el = document.getElementById('galeria-' + slug)
            const player = el.matches('article') && el.querySelector('video')
            const r = (player || el).getBoundingClientRect()
            __hipocampoLenis.scrollTo(scrollY + r.top + (player ? (r.height - innerHeight)/2 : 0), {immediate:true})
        }""", slug)
        if desktop:
            page.wait_for_function("slug => !document.querySelector('[data-slug=' + slug + ']').inert", arg=slug)
        if i == 0 and os.getenv("REQUIRE_BFCACHE"):
            page.wait_for_load_state("load")
        entry = panel.locator((".film-explore", "h3 a", ".film-surface")[i % 3])
        getattr(entry, action)()
        page.wait_for_url(lambda url: urlsplit(url).path.rstrip("/") == "/fotofilmes/" + slug)
        if slug in ("ioio", "marta-clarisse"):
            page.wait_for_selector("html.curtain-ready", state="attached")
            if i == 0:
                page.wait_for_function("document.querySelector('.opening-motion').currentTime > 0", timeout=15000)
            if webkit:
                page.locator(".stage").evaluate("el => el.scrollIntoView({block:'start'})")
            else:
                page.mouse.wheel(0, 3200)
            page.wait_for_function("Math.abs(document.querySelector('.stage').getBoundingClientRect().top) < 2")
            page.wait_for_timeout(450)
            original = page.locator(".slide:not([inert])").inner_html()
            if slug == "ioio":
                if webkit:
                    page.keyboard.press("PageDown")
                else:
                    gesture(page, cdp if not desktop else None, 320)
                page.wait_for_function("s => document.querySelector('.slide:not([inert])').innerHTML !== s", arg=original)
        if slug == "marta-clarisse":
            page.locator(".stage video").evaluate("async video => {video.muted = true; await video.play()}")
            page.wait_for_function("document.querySelector('.stage video').currentTime > .25")
        page.evaluate("""addEventListener('pagehide', () => {
            const probe = new WheelEvent('wheel', { deltaY: 3000, cancelable: true })
            sessionStorage.setItem('film-exit-clean', String(window.dispatchEvent(probe)
                && [...document.querySelectorAll('main video')].every(v => v.paused)))
        }, { once: true })""")
        if i % 2:
            page.go_back(wait_until="commit")
        else:
            getattr(page.get_by_role("link", name="Voltar à galeria"), action)()
        # A bfcache restore delivers pageshow without a second load event.
        page.wait_for_function("slug => location.hash === '#galeria-' + slug && typeof window.fromPageCache === 'boolean'", arg=slug)
        print("pageshow", slug, page.evaluate("window.fromPageCache"), flush=True)
        page.wait_for_function(f"slug => ({CENTER_ERROR})(slug) < 3", arg=slug)
        page.wait_for_timeout(550)
        error = page.evaluate(CENTER_ERROR, slug)
        assert error < 3, (slug, error)
        assert page.evaluate("sessionStorage.getItem('film-exit-clean')") == "true"
        assert page.evaluate("!__hipocampoLenis.isStopped && !document.documentElement.classList.contains('mobile-scroll-locked')")
        counts = page.evaluate("""async () => {
            const {n:g, t:st} = await import('/assets/index-BXEErpTi.js?v=galeria-1')
            const triggers = st.getAll()
            return {cached: window.fromPageCache, triggers: triggers.length,
                timelines: g.globalTimeline.getChildren(true, false, true).length,
                pins: document.querySelectorAll('.pin-spacer').length,
                houseCanvases: document.querySelectorAll('#casa .page3-canvas').length,
                house: document.querySelector('#casa').dataset.houseState}
        }""")
        if cdp:
            window_id = cdp.send("Runtime.evaluate", {"expression": "window", "objectGroup": "film-input-audit"})["result"]["objectId"]
            try:
                listeners = cdp.send("DOMDebugger.getEventListeners", {"objectId": window_id})["listeners"]
                inputs = [x for x in listeners if x["type"] in ("wheel", "touchstart", "touchmove", "touchend")]
                # Chromium lists isolated worlds too. Playwright installs a
                # touchstart/touchend hit-test interceptor when it binds a frame.
                # Report those separately so only site-owned inputs are compared.
                counts["testInterceptors"] = sum("_hitTargetInterceptor" in x["handler"]["description"] for x in inputs)
                counts["input"] = len(inputs) - counts["testInterceptors"]
                if i in (0, total - 1):
                    print("Input handlers", [(x["type"], x["handler"]["description"][:90]) for x in inputs], flush=True)
            finally:
                cdp.send("Runtime.releaseObjectGroup", {"objectGroup": "film-input-audit"})
        print(PROFILE, i+1, slug, round(error, 2), counts, flush=True)
        assert counts["houseCanvases"] <= 1, counts
        snapshots.append({**counts, "slug": slug})
        if desktop:
            before = page.evaluate("scrollY")
            page.mouse.wheel(0, 460)
            page.wait_for_function("y => scrollY > y + 20", arg=before)
            page.mouse.wheel(0, -460)
            page.wait_for_timeout(200)
            page.wait_for_function("!__hipocampoLenis.isScrolling")
        else:
            for delta, steps in ((185, 12), (-260, 4), (130, 5)):
                before = page.evaluate("scrollY")
                if webkit:
                    page.keyboard.press("ArrowDown" if delta > 0 else "ArrowUp")
                else:
                    gesture(page, cdp, delta, steps)
                page.wait_for_function("([y,d]) => (scrollY-y)*Math.sign(d)>5", arg=[before, delta])
                page.wait_for_timeout(110)
        check_home_on_return(page, capture=i == 0)
    if os.getenv("REQUIRE_BFCACHE"):
        assert any(s["cached"] for s in snapshots), "No native persisted pageshow observed"
    # Compare like-for-like after lazy sections reach the same lifecycle state.
    for slug, state in {(s["slug"], s["house"]) for s in snapshots}:
        group = [s for s in snapshots if s["slug"] == slug and s["house"] == state]
        for key in ("input", "triggers", "timelines", "pins"):
            if key in group[0]:
                values = [s[key] for s in group]
                assert max(values) - min(values) <= 1, (key, values)
    page.keyboard.press("Shift")
    check_house(page)
    print(PROFILE, "3D camera advanced and reversed", flush=True)
    # Also exercise the persisted lifecycle on engines that evict WebGL
    # documents. Keep the prepared renderer and the camera shutter operational.
    same_house = page.evaluate("""() => {
        const section = document.querySelector('#casa'), journey = section.houseJourney
        dispatchEvent(new PageTransitionEvent('pagehide', {persisted:true}))
        dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}))
        return section.houseJourney === journey
    }""")
    assert same_house
    page.locator(".page5-shutter").evaluate("el => el.click()")
    page.wait_for_selector("#page5-revealed-photos img", state="attached")
    page.goto(BASE + "/fotofilmes/marta-clarisse")
    getattr(page.get_by_role("link", name="Próximo fotofilme", exact=False), action)()
    getattr(page.get_by_role("link", name="Voltar à galeria"), action)()
    page.wait_for_function(f"slug => ({CENTER_ERROR})(slug) < 3", arg="jo")
    for url in sorted(external_media_errors):
        print("External image unavailable:", url, flush=True)
    assert not errors, errors
    browser.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        run(playwright)
