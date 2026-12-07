"""Cold visits to the main gallery and the signature, including reverse scroll."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(os.getenv("EVIDENCE_DIR", "artifacts/retorno")) / "editorial"
OUT.mkdir(parents=True, exist_ok=True)
ENGINE = os.getenv("TEST_ENGINE", "chromium")
BASE = os.getenv("BASE_URL", "http://127.0.0.1:4173")
CONTROL = os.getenv("BASELINE_URL")


def check_mobile_entrances(page, width):
    cards = page.locator(".film-spread")
    page.keyboard.press("Escape")  # Release deep-link alignment before changing scroll position.
    page.wait_for_function("document.querySelectorAll('.film-entry').length === 5")

    def move(card, edge):
        card.evaluate("""(e, edge) => {
            const r = e.getBoundingClientRect()
            const offset = { below: r.top - innerHeight - 64, above: r.bottom + 64,
                partial: r.bottom - 12, center: r.top - (innerHeight - r.height) / 2 }[edge]
            window.__hipocampoLenis.scrollTo(scrollY + offset, { immediate:true, force:true })
        }""", edge)

    def reveal(card, direction):
        move(card, "center")
        page.wait_for_function("""slug => {
          const panel = document.querySelector(`[data-slug="${slug}"]`)
          const layer = getComputedStyle(panel.querySelector('.film-layer'))
          return layer.translate === 'none' && !panel.classList.contains('film-entry-ready')
             && getComputedStyle(panel.querySelector('.film-caption')).opacity === '1'
        }""", arg=card.get_attribute("data-slug"))
        assert card.evaluate("""e => {
          const style = getComputedStyle(e.querySelector('.film-layer'))
          return style.opacity === '1' && style.translate === 'none'
        }"""), direction

    for index in range(5):
        card = cards.nth(index)
        move(card, "below")
        card.locator("xpath=self::*[contains(@class, 'film-entry-ready')]").wait_for(state="attached")
        reveal(card, "down")
        move(card, "partial")
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
        assert "film-entry-ready" not in card.get_attribute("class")
        move(card, "above")
        card.locator("xpath=self::*[contains(@class, 'film-entry-ready')]").wait_for(state="attached")

    for index in reversed(range(1, 5)):
        card = cards.nth(index)
        move(card, "above")
        card.locator("xpath=self::*[contains(@class, 'film-entry-ready')]").wait_for(state="attached")
        reveal(card, "up")

    card = cards.nth(2)
    for index in range(10):
        move(card, "above" if index % 2 else "below")
        card.locator("xpath=self::*[contains(@class, 'film-entry-ready')]").wait_for(state="attached")
        move(card, "center")
        card.locator("xpath=self::*[not(contains(@class, 'film-entry-ready'))]").wait_for(state="attached")
    reveal(card, "after reversals")
    page.screenshot(path=str(OUT / f"{ENGINE}-{width}-reentrada.png"))
    assert page.evaluate("window.filmEntranceObservers === 1")
    page.set_viewport_size({"width": 900, "height": 460})
    page.wait_for_function("!document.querySelector('.film-entry') && window.filmEntranceObservers === 0")
    page.set_viewport_size({"width": width, "height": 844})
    page.wait_for_function("document.querySelectorAll('.film-entry').length === 5 && window.filmEntranceObservers === 1")


def visit(browser, url, width, changed, reduced=False):
    profile = "mobile" if width < 768 else "desktop"
    page = browser.new_page(viewport={"width": width, "height": 844},
                            has_touch=profile == "mobile", is_mobile=profile == "mobile",
                            reduced_motion="reduce" if reduced else "no-preference")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""window.filmEntranceObservers = 0
      const NativeObserver = IntersectionObserver
      window.IntersectionObserver = class extends NativeObserver {
        observe(target) {
          if (target.matches('.film-entry') && !this.filmEntrances) {
            this.filmEntrances = true
            window.filmEntranceObservers++
          }
          super.observe(target)
        }
        disconnect() {
          if (this.filmEntrances) {
            this.filmEntrances = false
            window.filmEntranceObservers--
          }
          super.disconnect()
        }
      }
    """)
    try:
        page.goto(url + "/#galeria-jo", wait_until="domcontentloaded")
        links = page.locator(".film-explore")
        links.first.wait_for(state="attached")
        page.locator(".team-bottom-brand").wait_for(state="attached")
        page.evaluate("document.fonts.ready")
        assert links.count() == 5
        if changed:
            for link in links.all():
                assert link.evaluate("""e => e.getAttribute('href').endsWith(e.closest('article').dataset.slug)
                    && getComputedStyle(e).fontFamily.includes('SquidBoy')
                    && getComputedStyle(e).minHeight === '48px'""")
        # Same native document positions and slow/fast deltas on both builds.
        sample = page.evaluate("""async () => {
          const track = document.querySelector('.film-track')
          const panel = track.querySelectorAll('article')[1]
          const position = scrollY + panel.getBoundingClientRect().top
          const start = position - innerHeight
          const deltas = [], tasks = []
          const obs = PerformanceObserver.supportedEntryTypes.includes('longtask')
            ? new PerformanceObserver(list => tasks.push(...list.getEntries().map(e => e.duration))) : null
          obs?.observe({type: 'longtask'})
          let prior
          for (let i = 0; i < 120; i++) {
            const t = await new Promise(requestAnimationFrame)
            if (prior !== undefined) deltas.push(t - prior)
            prior = t
            const step = i < 80 ? i * 10 : (120 - i) * 20
            window.__hipocampoLenis.scrollTo(start + step, {immediate:true, force:true})
          }
          obs?.disconnect()
          deltas.sort((a,b) => a-b)
          return {p50:deltas[59], p95:deltas[113], longTasks:obs ? tasks.length : null}
        }""")
        if changed and profile == "mobile" and not reduced:
            check_mobile_entrances(page, width)
        elif changed:
            assert page.locator(".film-entry").count() == 0
            assert page.evaluate("window.filmEntranceObservers") == 0
        if changed:
            page.screenshot(path=str(OUT / f"{ENGINE}-{profile}-galeria.png"))
            # A real navigation gesture releases the gallery deep-link anchor.
            # Programmatic scrollTo alone doesn't express that intent to the page.
            page.keyboard.press("End")
            brand = page.locator(".team-bottom-brand")
            if profile == "mobile":
                brand.evaluate("e=>window.__hipocampoLenis.scrollTo(e, {offset:-innerHeight/2, immediate:true, force:true})")
            else:
                page.mouse.move(24, 400)
                for _ in range(6):
                    bounds = brand.bounding_box()
                    if 0 <= bounds["y"] < 820:
                        break
                    page.mouse.wheel(0, round(bounds["y"] - 400))
                    page.evaluate("""async () => {
                        for (let frame=0; frame<45; frame++) {
                            await new Promise(requestAnimationFrame)
                            const y = document.querySelector('.team-bottom-brand').getBoundingClientRect().top
                            if (y >= 0 && y < innerHeight) break
                        }
                    }""")
            assert page.locator(".team-bottom-brand").evaluate(
                "e => e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0"
            ), page.locator(".team-bottom-brand").bounding_box()
            page.wait_for_selector(".signature-writing", state="attached")
            brand = page.locator(".team-bottom-brand")
            assert brand.locator("tspan").all_text_contents() == list("Hipocampo")
            page.evaluate("""async () => {
                await Promise.all(document.querySelector('.team-finale-bottom')
                    .getAnimations({subtree:true}).map(a=>a.finished))
            }""")
            assert brand.locator(".team-signature-label").evaluate("e=>getComputedStyle(e).opacity") == "1"
            page.screenshot(path=str(OUT / f"{ENGINE}-{profile}-marca.png"))
        assert not errors, errors
        return sample
    finally:
        page.close()


with sync_playwright() as pw:
    browser = getattr(pw, ENGINE).launch(executable_path=os.getenv("CHROMIUM_PATH") if ENGINE == "chromium" else None)
    for width in (390, 430, 1366):
        results = {}
        if CONTROL:
            results["main"] = visit(browser, CONTROL, width, False)
        results["pr"] = visit(browser, BASE, width, True)
        print(f"EDITORIAL {ENGINE} {width} {json.dumps(results)}", flush=True)
    visit(browser, BASE, 390, True, reduced=True)
    browser.close()
