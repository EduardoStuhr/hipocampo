"""Cold entry, continuous ring, grouped gestures and keyboard exit on the live route."""
import os

from playwright.sync_api import sync_playwright


BASE = os.getenv("BASE_URL", "http://127.0.0.1:4173")
ALIGNED = "Math.abs(document.querySelector('.stage').getBoundingClientRect().top) < 2"
ACTIVE = "Array.from(document.querySelectorAll('.slide')).findIndex(el => !el.inert)"


def assert_aligned(page):
    page.wait_for_function(ALIGNED)
    # The last two subpixels of the alignment tween still belong to entry.
    page.wait_for_function("""() => document.documentElement.dataset.curtainState === 'loop'""")


def check_entry(browser, run):
    context = browser.new_context(viewport={"width": 390 if run == 10 else 1366, "height": 844},
                                  reduced_motion="reduce" if run == 9 else "no-preference")
    try:
        page = context.new_page()
        cdp = context.new_cdp_session(page)
        cdp.send("Network.enable")
        cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": [1, 4, 6][run % 3]})
        delayed = []
        if run % 3 == 0:
            page.route("**/assets/film-curtain*.js*", lambda route: delayed.append(route))
        if run in (1, 4):
            page.goto(BASE + "/#galeria-ioio", wait_until="domcontentloaded")
            page.locator('[data-slug="ioio"] .film-surface').click()
        else:
            page.goto(BASE + "/fotofilmes/ioio", wait_until="commit")
        if run % 3 == 0:
            page.locator(".stage").wait_for(state="attached")
            while not delayed:
                page.wait_for_timeout(10)
            # Native scrolling crosses the future dock while the deferred script is in flight.
            page.evaluate("window.scrollTo(0, document.querySelector('.opening').offsetHeight + 45)")
            delayed[0].continue_()
        page.wait_for_selector(".curtain-ready", state="attached")
        if run % 3 == 1:
            for _ in range(30):
                page.mouse.wheel(0, 35)
                page.wait_for_timeout(22)
        elif run % 3 == 2:
            page.mouse.wheel(0, 3200)
        assert_aligned(page)
        page.wait_for_function("document.querySelector('.credit-copy') && document.querySelectorAll('.slide').length === 4")
        if run == 0:
            def resources():
                cdp.send("HeapProfiler.collectGarbage")
                counts = cdp.send("Memory.getDOMCounters")
                return {
                    "nodes": page.locator("*").count(),
                    "listeners": counts["jsEventListeners"],
                    "heapMiB": round(cdp.send("Runtime.getHeapUsage")["usedSize"] / 1048576, 2),
                    "timelines": page.evaluate("gsap.globalTimeline.getChildren().length"),
                }
            before = resources()
            for i in range(80):
                current = page.evaluate(ACTIVE)
                page.keyboard.press("PageDown")
                page.wait_for_function(f"({ACTIVE}) === {(current + 1) % 4}")
                assert page.evaluate(ALIGNED)
                if current == 3:
                    gap = page.evaluate("""() => {
                        const [film, , , letter] = Array.from(document.querySelectorAll('.slide'), el => el.getBoundingClientRect())
                        return film.top - letter.bottom
                    }""")
                    assert gap < 2, ("letter / film seam", gap)
            assert page.locator(".slide video").count() == 1
            page.set_viewport_size({"width": 1180, "height": 740})
            assert_aligned(page)
            for _ in range(10):
                for group in range(3):
                    for delta in (-60, -90, -85, -80):
                        page.mouse.wheel(0, delta)
                    if group < 2:
                        page.wait_for_timeout(260)
                        assert page.evaluate(ALIGNED), "A burst of wheel events counted as multiple gestures"
                page.wait_for_function("scrollY === 0")
                page.mouse.wheel(0, 3200)
                assert_aligned(page)
            after = resources()
            assert before["nodes"] == after["nodes"]
            assert after["timelines"] <= before["timelines"] + 1
            print("20 ciclos e 10 reentradas", before, after, flush=True)
        if run == 3:
            page.locator(".slide .film-controls button").first.focus()
        page.keyboard.press("Escape")
        page.wait_for_function("scrollY === 0")
        print("Ioiô", run + 1, "OK", flush=True)
    finally:
        context.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-sandbox"])
        for run in range(11):
            check_entry(browser, run)
        browser.close()
