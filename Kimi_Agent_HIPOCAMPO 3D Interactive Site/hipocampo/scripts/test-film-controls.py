"""Exercise the visible controls and the separate navigation surface on touch layouts."""
import os
from urllib.parse import urlsplit
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, sync_playwright


def run(pw, webkit):
    engine = pw.webkit if webkit else pw.chromium
    path = os.getenv("WEBKIT_PATH" if webkit else "CHROMIUM_PATH")
    browser = engine.launch(executable_path=path)
    base = os.getenv("BASE_URL", "http://127.0.0.1:4173")
    try:
        for slug in ("ioio", "marta-clarisse", "jo", "tereza", "neuza"):
            # Each feature case exercises a direct entry and its own return.
            # Previous hash traversals must not seed the next case.
            page = browser.new_page(**pw.devices["iPhone 13" if webkit else "Pixel 7"])
            page.set_default_timeout(90000 if webkit else 30000)
            page.goto(base + "/#galeria-" + slug, wait_until="commit")
            panel = page.locator('[data-slug="' + slug + '"]')
            video = panel.locator("video")
            video.wait_for()
            bar = panel.locator(".film-controls")
            bar.get_by_role("button", name="Pausar", exact=True).wait_for()
            # The separate delayed-installation test touches this same slider while
            # its upstream chapter mounts. Here measure controls in the settled layout.
            page.locator("#installation-title").wait_for(state="attached")
            try:
                page.wait_for_function("""slug => {
                    const v = document.querySelector('[data-slug="'+slug+'"] video')
                    const r = v.getBoundingClientRect()
                    return v.currentTime > 0 && !v.paused && v.parentElement.classList.contains('has-picture')
                        && Math.abs(r.top + (r.height - innerHeight) / 2) < 3
                        && [...document.querySelectorAll('.film-screen')].filter(player => !player.paused).length === 1
                }""", arg=slug)
            except PlaywrightTimeoutError as error:
                state = video.evaluate("""v => {
                    const box = v.getBoundingClientRect();
                    return {
                        time: v.currentTime, paused: v.paused, ready: v.readyState,
                        mediaError: v.error?.code, playerState: v.parentElement.className,
                        viewport: innerHeight, scroll: scrollY, playerTop: box.top,
                        playerHeight: box.height, active: [...document.querySelectorAll('.film-screen')]
                            .filter(player => !player.paused).map(player => player.closest('article').dataset.slug)
                    };
                }""")
                raise AssertionError((slug, state)) from error
            assert panel.locator(".film-poster").evaluate("e=>getComputedStyle(e).visibility") == "hidden"
            # The installation can change document height above the gallery on a cold visit.
            # The control must stay at the same position on the visitor's screen.
            top = video.evaluate("v => v.getBoundingClientRect().top")
            bar.get_by_role("button", name="Pausar", exact=True).tap()
            bar.get_by_role("button", name="Reproduzir", exact=True).wait_for()
            progress = bar.get_by_role("slider")
            for fraction in (.65, .2):
                box = progress.bounding_box()
                progress.tap(position={"x": box["width"] * fraction, "y": box["height"] / 2})
                page.wait_for_function("""([slug,f])=>{
                    const v=document.querySelector('[data-slug="'+slug+'"] video')
                    return !v.seeking && Math.abs(v.currentTime/v.duration-f)<.06 && v.paused
                }""", arg=[slug, fraction])
            assert "/" in bar.locator(".film-time").inner_text()
            after = video.evaluate("v => v.getBoundingClientRect().top")
            assert abs(after - top) < 3, (slug, top, after)
            bar.get_by_role("button", name="Reproduzir", exact=True).tap()
            bar.get_by_role("button", name="Pausar", exact=True).wait_for()
            bar.get_by_role("button", name="Tela cheia", exact=True).tap()
            page.wait_for_function("""() => document.fullscreenElement ||
                [...document.querySelectorAll('video')].some(v => v.webkitDisplayingFullscreen) ||
                [...document.querySelectorAll('[data-film-expanded]')].some(layer => {
                    const r=layer.getBoundingClientRect()
                    return Math.abs(r.top)<2 && r.width>=innerWidth-2 && r.height>=innerHeight-2
                })""")
            if video.evaluate("v=>!!v.webkitDisplayingFullscreen"):
                video.evaluate("v=>v.webkitExitFullscreen()")
            else:
                bar.get_by_role("button", name="Sair da tela cheia", exact=True).tap()
            page.wait_for_function("!document.fullscreenElement && !document.querySelector('[data-film-expanded]')")
            panel.locator(".film-surface").tap(position={"x": 30, "y": 30})
            page.wait_for_url(lambda url: urlsplit(url).path.rstrip("/") == "/fotofilmes/" + slug, wait_until="commit")
            page.get_by_role("heading", name="Ficha técnica", exact=True).wait_for()
            page.locator(".credits .film-controls").wait_for(state="attached")
            assert page.locator(".credits .film-controls").count() == 1
            assert page.locator(".opening .film-controls").count() == 0
            if not webkit and slug == "ioio":
                # Exercise the actual Chromium traversal rejection path.
                page.evaluate("""() => navigation.addEventListener('navigate', event => {
                    if (event.navigationType === 'traverse') {
                        window.__blockedReturn = true
                        event.preventDefault()
                    }
                }, {once: true})""")
                page.evaluate("""() => window.addEventListener('pagehide', () => {
                    if (window.__blockedReturn) sessionStorage.setItem('returnFallbackTest', 'passed')
                }, {once: true})""")
            page.locator(".stage").evaluate("stage => stage.scrollIntoView({block:'start'})")
            page.wait_for_function("Math.abs(document.querySelector('.stage').getBoundingClientRect().top) < 2")
            page.get_by_role("link", name="Voltar à galeria").tap()
            page.wait_for_function("slug=>location.hash==='#galeria-'+slug", arg=slug)
            if not webkit and slug == "ioio":
                assert page.evaluate("sessionStorage.getItem('returnFallbackTest')") == "passed"
            # Let this return reach its actual viewport target before
            # starting the next film's independent navigation case.
            page.wait_for_function("""slug => {
                const film = document.querySelector('[data-slug="'+slug+'"] video')
                if (!film) return false
                const bounds = film.getBoundingClientRect()
                return bounds.bottom > 0 && bounds.top < innerHeight
            }""", arg=slug)
            print(engine.name, slug, "OK", flush=True)
            page.close()
    finally:
        browser.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        run(pw, os.getenv("TEST_PROFILE") == "iphone")
