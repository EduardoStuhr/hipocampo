"""Compare hero initialization with a stationary pointer, then exercise its first move."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


def measure(browser, url, mobile=False):
    page = browser.new_page(viewport={"width": 390 if mobile else 1366, "height": 844 if mobile else 768},
                            is_mobile=mobile, has_touch=mobile)
    cdp = page.context.new_cdp_session(page)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    def instrument(route):
        response = route.fetch()
        source = response.text()
        start = "  lines.forEach(splitLineIntoCharacters)"
        end = "  window.__hipocampoHeroMotionCleanup = cleanup"
        assert start in source and end in source
        source = source.replace(start, "  performance.mark('qa-hero-start')\n" + start)
        source = source.replace(end, "  performance.measure('qa-hero-init','qa-hero-start')\n" + end)
        route.fulfill(response=response, body=source)
    page.route("**/assets/hero-motion-*.js", instrument)
    page.add_init_script("""window.letterReads = 0;
        const rect = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function() {
          if (this.classList.contains('memory-char')) ++letterReads;
          return rect.call(this);
        }""")
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("window.__hipocampoLenis && document.querySelector('#installation-title')")
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(400)
    result = page.evaluate("""() => ({
        initMs: performance.getEntriesByName('qa-hero-init')[0].duration,
        letterReadsAtRest: letterReads,
        visible: [...document.querySelectorAll('.memory-char')].some(e =>
          getComputedStyle(e).opacity === '1' && e.offsetWidth > 0)
    })""")
    assert result["visible"]
    if not mobile:
        target = page.evaluate("""() => {
            const letters = [...document.querySelectorAll('.memory-char')];
            for (const letter of letters) {
                const r = letter.getBoundingClientRect(), x = r.x+r.width/2, y = r.y+r.height/2;
                if (x > 500 && x < 800 && y > 200 && y < 550 &&
                    document.elementFromPoint(x, y)?.closest('.hipocampo-memory-field')) return {x,y}
            }
        }""")
        page.mouse.move(target["x"], target["y"])
        page.wait_for_function("""[...document.querySelectorAll('.memory-char')].some(e =>
            e.style.transform && getComputedStyle(e).transform !== 'matrix(1, 0, 0, 1, 0, 0)')""")
    page.keyboard.press("PageDown")
    page.wait_for_function("scrollY > 10")
    page.close()
    return result


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    before, after = os.environ["BEFORE_URL"], os.environ["BASE_URL"]
    rows = []
    for i in range(3):
        for url in ([before, after] if i % 2 == 0 else [after, before]):
            rows.append({"url": url, **measure(browser, url)})
    rows.append({"url": after, "mobile": True, **measure(browser, after, mobile=True)})
    Path(os.environ["OUTPUT"]).write_text(json.dumps(rows, indent=2))
    print(rows)
    browser.close()
