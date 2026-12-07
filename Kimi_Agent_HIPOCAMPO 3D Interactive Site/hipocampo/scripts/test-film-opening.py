"""Verify cold autoplay, loop rollover and the accessible fallback."""
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE = os.getenv("BASE_URL", "http://localhost:4173")
SLUG = os.getenv("FILM_SLUG", "marta-clarisse")
ROUTE = BASE.rstrip("/") + f"/fotofilmes/{SLUG}/"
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
                    const filtered = entries.filter(e => !e.target.matches('.opening'));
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
        opening_time = video.evaluate("v => v.currentTime")
        title = page.locator(".opening h1")
        assert title.evaluate("""async el => {
            await document.fonts.ready;
            return getComputedStyle(el).color === 'rgb(255, 255, 255)'
                && getComputedStyle(el).fontFamily.includes('AquilineTwo')
                && document.fonts.check('20px AquilineTwo');
        }""")
        if SLUG == "jo":
            assert title.inner_text() == "Jo"
            assert title.evaluate("""el => {
                const title = el.getBoundingClientRect();
                const hero = el.parentElement.getBoundingClientRect();
                const style = getComputedStyle(el);
                const canvas = document.createElement('canvas').getContext('2d');
                canvas.font = style.fontWeight + ' ' + style.fontSize + ' AquilineTwo';
                const ink = canvas.measureText(el.textContent);
                return style.color === 'rgb(255, 255, 255)'
                    && title.left - ink.actualBoundingBoxLeft >= hero.left
                    && title.left + ink.actualBoundingBoxRight <= hero.right
                    && title.top >= hero.top && title.bottom <= hero.bottom
                    && document.documentElement.scrollWidth <= innerWidth;
            }""")
        assert video.evaluate("v => v.muted && v.loop && v.hasAttribute('playsinline') && !v.controls")
        assert not page.get_by_role("button", name="Reproduzir vídeo de abertura").is_visible()
        assert page.evaluate("scrollY === 0")
        if fault is None:
            assert page.evaluate("window.openingInteractions === 0")
        page.wait_for_function("Number.isFinite(document.querySelector('.opening-motion').duration)")
        video.evaluate("v => { v.currentTime = v.duration - .35 }")
        page.wait_for_function("document.querySelector('.opening-motion').currentTime < 1")
        page.wait_for_function(PLAYING)
        print(SLUG, browser.browser_type.name, index, fault or "cold",
              f"OK (currentTime={opening_time:.3f}s)", flush=True)
    finally:
        context.close()


JOURNEYS = {
    "ioio": (["documento.jpg", "grupo.jpg", "carta.jpg"], 20),
    "marta-clarisse": (["oratorio.webp", "livros-sem-bordas.webp", "discos.webp", "retrato.webp", "caneca.webp"], 20),
    "jo": (["camera.jpg", "bolsa.jpg", "porta-retrato.jpg", "criancas.jpg", "casal.png"], 20),
    "neuza": (["oculos.jpg", "caixa-musical.jpg", "cinzeiro.jpg", "retrato.jpg"], 20),
    "tereza": (["camera-artesanal.jpg", "caderno.jpg", "camera-antiga.jpg", "costura.jpg", "retrato.png"], 20),
}


def test_journey(browser):
    photos, cycles = JOURNEYS[SLUG]
    count = len(photos) + 1
    context = browser.new_context(viewport={"width": 1366, "height": 768})
    try:
        page = context.new_page()
        page.goto(ROUTE)
        page.wait_for_function(PLAYING)
        assert page.locator(".aperture img").evaluate_all(
            "images => images.map(img => img.getAttribute('src').split('/').pop())"
        ) == photos
        video_file = "yolanda" if SLUG == "ioio" else SLUG
        assert page.locator(".slide video").get_attribute("src") == f"/media/{video_file}.mp4"
        assert page.locator(".credit-copy dt").count() == 5
        if SLUG in ("jo", "tereza"):
            assert page.locator(".credit-copy dt").all_text_contents() == [
                "Fotografia", "Edição de foto", "Montagem", "Narração e Captação de Som", "Grupo Idealizador",
            ]
            assert page.locator(".credit-copy dd").all_text_contents() == [
                "Heloiza Miranda", "Heitor Lopes", "Heitor Lopes", "Guilherme Brandão",
                "Beatriz Rangel e participação do grupo",
            ] + ({
                "jo": ["Clara Loureiro", "Gabriel Rafael", "Gabi Cella", "Giulia Miranda", "Joao Siqueira", "Nicolly Novais"],
                "tereza": ["Sofia Lara", "Leon d'Ávila", "Luanna Strelciunas", "Maria Clara Galasso",
                           "Henrique Oliveira Silva", "Maria Gabriela Sanchez"],
            }[SLUG])
        aligned = "document.documentElement.dataset.curtainState === 'loop'"
        active = "[...document.querySelectorAll('.slide')].findIndex(el => !el.inert)"
        page.mouse.wheel(0, 3200)
        page.wait_for_function(aligned)
        page.wait_for_function("document.querySelector('.opening-motion').paused")
        assert page.evaluate("Math.abs(document.querySelector('.stage').getBoundingClientRect().top) < 2")
        assert page.locator(".slide .film-controls").count() == 1
        for step in range(cycles * count):
            current = page.evaluate(active)
            upcoming = (current + 1) % count
            page.keyboard.press("PageDown")
            page.wait_for_function(f"({active}) === {upcoming}")
            if upcoming and step < count:
                # Offscreen slides are lazy-loaded. Check the real image
                # when its slide reaches the centre of the aperture.
                page.wait_for_function("""index => {
                    const image = document.querySelectorAll('.slide')[index].querySelector('img');
                    return image.complete && image.naturalWidth > 0;
                }""", arg=upcoming)
        current = page.evaluate(active)
        page.keyboard.press("PageUp")
        page.wait_for_function(f"({active}) === {(current - 1) % count}")
        for gesture in range(3):
            page.mouse.wheel(0, -95)
            if gesture < 2:
                page.wait_for_timeout(230)
                assert page.evaluate(aligned)
        page.wait_for_function("scrollY === 0")
        page.wait_for_function(PLAYING)
        page.mouse.wheel(0, 3200)
        page.wait_for_function(aligned)
        if SLUG in ("jo", "tereza"):
            # Spread gradual wheel input across frames, then return to the gallery
            # and enter again through the original card.
            current = page.evaluate(active)
            for _ in range(30):
                page.mouse.wheel(0, 24)
                page.wait_for_timeout(25)
            page.wait_for_function(f"({active}) !== {current}")
            assert page.evaluate(aligned)
            page.get_by_role("link", name="Voltar à galeria").click()
            page.wait_for_url(f"**/#galeria-{SLUG}")
            page.locator(f'[data-slug="{SLUG}"] .film-surface').click()
            page.wait_for_url(
                lambda url: urlsplit(url).path.rstrip("/") == f"/fotofilmes/{SLUG}",
                wait_until="commit",
            )
            page.wait_for_function(PLAYING)
            page.mouse.wheel(0, 3200)
            page.wait_for_function(aligned)
        print(f"{SLUG}: {cycles} ciclos, rolagem reversa e retorno por 3 gestos OK", flush=True)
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
        if mode == "chromium" and SLUG != "ioio":
            for fault in ("no-first-observation", "policy"):
                test_opening(browser, profiles[0], 0, fault)
        if mode == "chromium" and SLUG in JOURNEYS:
            test_journey(browser)
        if SLUG == "jo":
            page = browser.new_page(reduced_motion="reduce")
            page.goto(ROUTE, wait_until="domcontentloaded")
            page.wait_for_selector(".curtain-ready", state="attached")
            assert page.locator(".opening-motion").evaluate("v => v.paused && getComputedStyle(v).display === 'none'")
            assert page.locator(".opening img").is_visible()
            print(f"jo {mode}: movimento reduzido OK", flush=True)
        browser.close()
