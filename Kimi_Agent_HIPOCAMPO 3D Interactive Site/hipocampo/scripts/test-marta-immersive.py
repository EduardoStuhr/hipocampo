"""Check the Marta, Clarisse route against a running Hipocampo server."""
import os
from playwright.sync_api import sync_playwright

BASE = os.getenv("BASE_URL", "http://localhost:4173")
ALIGNED = """document.documentElement.dataset.curtainState === 'loop' &&
    Math.abs(document.querySelector('.stage').getBoundingClientRect().top) < 2"""
INDEX = "[...document.querySelectorAll('.slide')].findIndex(slide => !slide.inert)"


def check(browser, width, height, mobile):
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    session = page.context.new_cdp_session(page)
    session.send("Network.enable")
    session.send("Network.setCacheDisabled", {"cacheDisabled": True})
    if mobile:
        session.send("Network.emulateNetworkConditions", {
            "offline": False, "latency": 150, "downloadThroughput": 500000, "uploadThroughput": 125000,
        })
    try:
        page.goto(BASE + "/fotofilmes/marta-clarisse/", wait_until="domcontentloaded")
        page.wait_for_selector(".curtain-ready", state="attached")
        assert page.locator("h1").inner_text() == "Marta, Clarisse"
        assert page.locator(".opening video").evaluate(
            """v => v.muted && v.loop && v.playsInline && !v.controls &&
                v.querySelector('source').src.endsWith('/media/marta-clarisse/abertura.mp4')""")
        assert page.locator(".slide img").evaluate_all(
            "imgs => imgs.map(img => img.src.split('/').pop())") == [
                "oratorio.webp", "livros-sem-bordas.webp", "discos.webp", "retrato.webp", "cartas.webp",
            ]
        assert page.locator(".film-controls").count() == 1
        assert page.locator(".credits dd").last.inner_text() == "Matheus Guima"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.wait_for_function("document.querySelector('.opening video').currentTime > 0")
        if mobile:
            dock = page.locator(".stage").evaluate("e => e.getBoundingClientRect().top + scrollY")
            for _ in range(int(dock / 45) + 1):
                page.mouse.wheel(0, 45)
                page.wait_for_timeout(24)
        else:
            page.mouse.wheel(0, 2800)
        page.wait_for_function(ALIGNED)
        page.wait_for_function("document.querySelector('.opening video').paused")
        assert page.locator(".stage video").evaluate("v => v.src.endsWith('/media/marta-clarisse.mp4')")
        page.wait_for_function("document.querySelector('.stage video').currentTime > 0")
        if mobile:
            pause = page.get_by_role("button", name="Pausar", exact=True)
            pause.tap()
            page.wait_for_function("document.querySelector('.stage video').paused")
            page.evaluate("document.activeElement.blur()")
        session.send("HeapProfiler.collectGarbage")
        before = session.send("Runtime.getHeapUsage")["usedSize"]
        for _ in range(12 if mobile else 120):
            index = page.evaluate(INDEX)
            page.keyboard.press("PageDown")
            page.wait_for_function(f"({INDEX}) === {(index + 1) % 6}")
        index = page.evaluate(INDEX)
        page.keyboard.press("PageUp")
        page.wait_for_function(f"({INDEX}) === {(index - 1) % 6}")
        session.send("HeapProfiler.collectGarbage")
        after = session.send("Runtime.getHeapUsage")["usedSize"]
        assert page.locator(".slide").count() == 6
        assert page.locator(".stage video").count() == 1
        page.set_viewport_size({"width": height, "height": width})
        page.wait_for_function(ALIGNED)
        for _ in range(3):
            page.mouse.wheel(0, -160)
            page.wait_for_timeout(260)
        page.wait_for_function("scrollY === 0")
        page.mouse.wheel(0, 3200)
        page.wait_for_function(ALIGNED)
        page.get_by_role("link", name="Voltar à galeria").click()
        page.wait_for_url("**/#galeria-marta-clarisse", wait_until="commit")
        assert not errors, errors
        print("mobile" if mobile else "desktop", "OK", round(before / 1048576, 2), round(after / 1048576, 2), flush=True)
    finally:
        page.context.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-sandbox"])
        check(browser, 1366, 844, False)
        check(browser, 390, 844, True)
        browser.close()
