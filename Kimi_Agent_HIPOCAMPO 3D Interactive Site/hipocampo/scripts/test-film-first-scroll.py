"""A cold wheel fling can precede controller download on every individual film."""
import os
from playwright.sync_api import sync_playwright

base = os.environ.get("BASE_URL", "http://127.0.0.1:4173")
slug = os.environ.get("FILM_SLUG", "ioio")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for run in range(10):
        viewport = {"width": 1366 if run % 2 else 1600, "height": 768 if run % 2 else 900}
        context = browser.new_context(viewport=viewport)
        try:
            page = context.new_page()
            session = context.new_cdp_session(page)
            session.send("Emulation.setCPUThrottlingRate", {"rate": (1, 4, 6)[run % 3]})
            held = []
            page.route("**/assets/film-curtain*.js*", lambda route: held.append(route))
            page.goto(f"{base}/fotofilmes/{slug}/", wait_until="commit")
            stage = page.locator(".stage")
            stage.wait_for(state="attached")
            page.wait_for_function("document.styleSheets.length && getComputedStyle(document.querySelector('.spread')).display === 'grid'")
            assert abs(stage.evaluate("s => s.offsetHeight - innerHeight")) <= 1, "dock changes height on mount"
            page.mouse.wheel(0, 4200)
            page.wait_for_function("scrollY >= document.querySelector('.opening').offsetHeight")
            while not held:
                page.wait_for_timeout(10)
            held[0].continue_()
            page.wait_for_function("document.documentElement.dataset.curtainState === 'loop'")
            assert abs(stage.bounding_box()["y"]) <= 2
            page.keyboard.press("PageDown")
            page.wait_for_function("!document.querySelectorAll('.slide')[1].inert")
        finally:
            context.close()
    browser.close()
    print(f"{slug}: 10 primeiras entradas com um único gesto antes do controlador")
