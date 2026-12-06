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
            page.evaluate("window.pointerMoves = 0; addEventListener('mousemove', () => pointerMoves++, { once: true })")
            x = round(viewport["width"] * (.2, .72, .97)[run % 3])
            y = round(viewport["height"] * (.41, .78, .82)[run % 3])

            def wheel(delta, point_x=x, point_y=y):
                session.send("Input.dispatchMouseEvent", {
                    "type": "mouseWheel", "x": point_x, "y": point_y,
                    "deltaX": 0, "deltaY": delta,
                })

            wheel(round(viewport["height"] * 1.35))
            page.wait_for_function("scrollY >= document.querySelector('.opening').offsetHeight")
            while not held:
                page.wait_for_timeout(10)
            held[0].continue_()
            page.wait_for_function("document.documentElement.dataset.curtainState === 'loop'")
            assert abs(stage.bounding_box()["y"]) <= 2

            page.wait_for_function("Math.abs(new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.slide')).transform).m41) > .1")
            transforms = "() => [...document.querySelectorAll('.slide')].map(el => el.style.transform).join()"
            for delta in (180, 260):
                previous = page.evaluate(transforms)
                wheel(delta)
                page.wait_for_function(f"previous => ({transforms})() !== previous", arg=previous)
            assert abs(stage.bounding_box()["y"]) <= 2
            assert page.evaluate("pointerMoves") == 0

        finally:
            context.close()
    with browser.new_context(**pw.devices["Pixel 7"]) as mobile:
        page = mobile.new_page()
        page.goto(f"{base}/fotofilmes/{slug}/", wait_until="domcontentloaded")
        page.wait_for_selector(".curtain-ready", state="attached")
        session = mobile.new_cdp_session(page)

        def swipe(start, end):
            for step in range(12):
                session.send("Input.dispatchTouchEvent", {
                    "type": "touchStart" if step == 0 else "touchMove",
                    "touchPoints": [{"x": 70, "y": start + (end - start) * step / 11}],
                })
                page.wait_for_timeout(22)
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

        docked = "document.documentElement.dataset.curtainState === 'loop'"
        for _ in range(6):
            if page.evaluate(docked):
                break
            # Gestures starting on the player controls belong to the player.
            start = page.evaluate("""() => [0.82, 0.65, 0.5].map(f => f * innerHeight)
                .find(y => !document.elementFromPoint(70, y)?.closest('.film-controls'))""")
            swipe(start, page.viewport_size["height"] * .25)
            page.wait_for_timeout(450)
        page.wait_for_function(docked)
        for _ in range(2):
            swipe(45, 320)
            assert page.evaluate(docked), "saída antes do terceiro gesto"
        swipe(45, 320)
        page.wait_for_function("scrollY === 0 && !document.querySelector('.opening-motion').paused")
        print(f"{slug}: entrada e retorno no terceiro gesto de toque no Android emulado")
    browser.close()
    print(f"{slug}: 10 primeiras entradas e continuidade com cursor fixo")
