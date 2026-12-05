"""Verify cold autoplay, loop rollover and the accessible fallback."""
import os
from playwright.sync_api import sync_playwright

BASE = os.getenv("BASE_URL", "http://localhost:4173")
ROUTE = BASE.rstrip("/") + "/fotofilmes/marta-clarisse/"
PLAYING = """() => {
    const v = document.querySelector('.opening-motion')
    return v && !v.paused && v.currentTime > .18 && v.classList.contains('is-playing')
}"""


def test_opening(browser, profile, index, fault=None):
    context = browser.new_context(**profile, reduced_motion="no-preference")
    try:
        page = context.new_page()
        if browser.browser_type.name == "chromium":
            cdp = context.new_cdp_session(page)
            cdp.send("Network.enable")
            cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": [1, 4, 6][index % 3]})
            if index % 3:
                cdp.send("Network.emulateNetworkConditions", {
                    "offline": False, "latency": 150, "downloadThroughput": 500000,
                    "uploadThroughput": 125000,
                })
        page.add_init_script("""window.openingInteractions = 0;
          for (const event of ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll']) {
            addEventListener(event, () => window.openingInteractions++, { passive: true });
          }""")
        if fault == "no-first-observation":
            page.add_init_script("""const NativeIO = IntersectionObserver;
              window.IntersectionObserver = class extends NativeIO {
                constructor(callback, options) {
                  super((entries, observer) => {
                    const filtered = entries.filter(e => !e.target.matches('.opening--marta-clarisse'));
                    if (filtered.length) callback(filtered, observer);
                  }, options);
                }
              };""")
        if fault == "policy":
            page.add_init_script("""let allowOpeningPlayback = false;
              document.addEventListener('click', event => {
                if (event.isTrusted && event.target.closest('.opening-play')) allowOpeningPlayback = true;
              }, true);
              const play = HTMLMediaElement.prototype.play;
              HTMLMediaElement.prototype.play = function () {
                if (this.matches('.opening-motion') && !allowOpeningPlayback) {
                  this.autoplay = false;
                  return Promise.reject(new DOMException('Test autoplay block', 'NotAllowedError'));
                }
                return play.call(this);
              };""")
        page.goto(ROUTE, wait_until="domcontentloaded")
        if fault == "policy":
            fallback = page.get_by_role("button", name="Reproduzir vídeo de abertura")
            fallback.wait_for()
            fallback.click()
        page.wait_for_function(PLAYING)
        video = page.locator(".opening-motion")
        assert video.evaluate("v => v.muted && v.loop && v.hasAttribute('playsinline') && !v.controls")
        assert not page.get_by_role("button", name="Reproduzir vídeo de abertura").is_visible()
        assert page.evaluate("scrollY === 0")
        if fault is None:
            assert page.evaluate("window.openingInteractions === 0")
        page.wait_for_function("Number.isFinite(document.querySelector('.opening-motion').duration)")
        video.evaluate("v => { v.currentTime = v.duration - .35 }")
        page.wait_for_function("document.querySelector('.opening-motion').currentTime < 1")
        page.wait_for_function(PLAYING)
        print(browser.browser_type.name, index, fault or "cold", "OK", flush=True)
    finally:
        context.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        mode = os.getenv("TEST_ENGINE", "chromium")
        engine = getattr(pw, mode)
        options = {"executable_path": os.getenv("CHROMIUM_PATH")} if mode == "chromium" else {}
        browser = engine.launch(**options)
        profiles = [{"viewport": {"width": 1366, "height": 768}}]
        if mode == "chromium":
            profiles = profiles + [pw.devices["Pixel 7"]]
        elif mode == "webkit":
            profiles = profiles + [pw.devices["iPhone 13"]]
        for i in range(10 if mode == "chromium" else 4):
            test_opening(browser, profiles[i % len(profiles)], i)
        if mode == "chromium":
            for fault in ("no-first-observation", "policy"):
                test_opening(browser, profiles[0], 0, fault)
        browser.close()
