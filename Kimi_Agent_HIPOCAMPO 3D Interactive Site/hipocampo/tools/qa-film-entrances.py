"""Run with a local HIPOCAMPO server and Playwright's Chromium or WebKit."""
import argparse
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def sample(page, index, edge):
    return page.evaluate("""async ([index, edge]) => {
        const article = document.querySelectorAll('#fotofilmes .film-spread')[index]
        const rect = article.getBoundingClientRect()
        const targets = {
            below: innerHeight + 64, above: -rect.height - 64,
            fromBottom: innerHeight - 80, fromTop: 80 - rect.height,
            center: (innerHeight - rect.height) / 2,
            leavingTop: 45 - rect.height, leavingBottom: innerHeight - 45,
        }
        scrollBy({ top: rect.top - targets[edge], behavior: 'instant' })
        await new Promise(resolve => requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))))
        const style = getComputedStyle(article.querySelector('.film-layer'))
        return [parseFloat(style.translate.split(' ')[1]) || 0, Number(style.opacity)]
    }""", [index, edge])


def verify(page, index, edge, direction):
    offset, opacity = sample(page, index, edge)
    if edge in ('above', 'below'):
        valid = offset == 48 * direction
    elif edge in ('fromTop', 'fromBottom'):
        valid = 0 < offset * direction < 48
    else:
        valid = offset == 0
    assert valid and opacity == 1, (index, edge, offset, opacity)


def run(browser, profile, url):
    context = browser.new_context(**profile)
    page = context.new_page()
    page.goto(url, wait_until='commit')
    cards = page.locator('#fotofilmes .film-spread')
    cards.first.wait_for(state='attached')
    page.evaluate("document.querySelector('#fotofilmes').scrollIntoView({behavior:'instant'})")
    assert cards.count() == 5
    for _ in range(6):
        for index in range(5):
            for edge in ('below', 'fromBottom', 'center', 'leavingTop'):
                verify(page, index, edge, 1)
        for index in reversed(range(5)):
            for edge in ('above', 'fromTop', 'center', 'leavingBottom'):
                verify(page, index, edge, -1)
    for edge in ('below', 'fromBottom', 'leavingBottom'):
        verify(page, 2, edge, 1)
    for edge in ('above', 'fromTop', 'leavingTop'):
        verify(page, 2, edge, -1)
    for index, edge, direction in [(0, 'below', 1), (4, 'above', -1), (0, 'below', 1)]:
        verify(page, index, edge, direction)
    page.emulate_media(reduced_motion='reduce')
    page.wait_for_function("!document.querySelector('.film-entry')")
    assert sample(page, 2, 'fromTop') == [0, 1]
    page.emulate_media(reduced_motion='no-preference')
    page.set_viewport_size({'width': 896, 'height': 414})
    page.wait_for_function("!document.querySelector('.film-entry')")
    page.set_viewport_size({'width': 414, 'height': 896})
    page.wait_for_function("document.querySelectorAll('.film-entry').length === 5")
    verify(page, 1, 'center', 1)
    def is_film_route(url):
        return urlsplit(url).path.rstrip('/') == '/fotofilmes/marta-clarisse'

    with page.expect_navigation(url=is_film_route, wait_until='commit'):
        cards.nth(1).locator('.film-explore').tap()
    page.locator('.opening h1').wait_for(state='attached')
    assert page.locator('.film-entry').count() == 0
    context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', default='http://127.0.0.1:8443/')
    parser.add_argument('--browser', choices=['webkit', 'chromium'], default='webkit')
    parser.add_argument('--executable')
    args = parser.parse_args()
    with sync_playwright() as playwright:
        engine = getattr(playwright, args.browser)
        profile = dict(playwright.devices['iPhone 11' if args.browser == 'webkit' else 'Pixel 5'])
        profile.pop('default_browser_type', None)
        with engine.launch(executable_path=args.executable) as browser:
            run(browser, profile, args.url)
            print(f'{args.browser}: cinco fotofilmes, seis ciclos e navegação aprovados')
