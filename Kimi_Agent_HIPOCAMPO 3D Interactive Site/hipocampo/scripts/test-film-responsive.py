"""Audit individual film text, including Aquiline ink not represented by line boxes."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

SLUGS = ('ioio', 'marta-clarisse', 'jo', 'tereza', 'neuza')
WIDTHS = ((320, 568), (360, 800), (375, 667), (390, 844), (393, 852),
          (414, 896), (430, 932), (480, 800), (768, 1024), (1024, 768),
          (1366, 768), (1920, 1080))
BASE = os.getenv('BASE_URL', 'http://127.0.0.1:4173')
OUTPUT = Path(os.getenv('TEXT_EVIDENCE', 'artifacts/retorno/film-text'))
ENGINE = os.getenv('TEST_ENGINE', 'chromium')

# Range rectangles locate lines and glyph advances. Canvas adds the actual
# swashes and descenders, which can protrude beyond the DOM advance boxes.
AUDIT = """() => {
  const errors = [];
  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > width + 1) errors.push('document scrolls horizontally');
  const range = document.createRange();
  const ctx = document.createElement('canvas').getContext('2d');
  const elements = document.querySelectorAll('.opening h1, .credit-copy :is(h2, dt, dd), nav :is(a, small), .loop-exit');
  const seen = [];
  for (const el of elements) {
    const css = getComputedStyle(el);
    const label = el.textContent.trim();
    if (!el.getClientRects().length || css.visibility !== 'visible' || +css.opacity === 0) {
      errors.push('hidden: ' + label);
      continue;
    }
    const fixedExit = el.matches('.loop-exit') && css.position === 'fixed';
    const container = el.matches('.loop-exit') ? el : el.closest('.opening, .credit-copy, nav');
    const region = container.getBoundingClientRect();
    if (fixedExit && (region.left < 0 || region.right > width + 1 ||
        region.top < 0 || region.bottom > innerHeight + 1)) {
      errors.push('fixed return link outside viewport');
    }
    const heading = el.matches('h1,h2');
    const creditOrExit = !fixedExit && el.matches('dt, dd, .loop-exit');
    if (heading) ctx.font = [css.fontWeight, css.fontSize, css.fontFamily].join(' ');
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.data.trim() || node.parentElement !== el) continue;
      range.selectNodeContents(node);
      const lines = Array.from(range.getClientRects());
      for (const line of lines) {
        const left = Math.max(0, region.left);
        const right = Math.min(width, region.right);
        if (line.left < left - 1 || line.right > right + 1 ||
            (!heading && (line.top < region.top - 1 || line.bottom > region.bottom + 1))) {
          errors.push('line outside region: ' + label);
        }
        if (creditOrExit) {
          if (seen.some(({box, owner}) => owner !== el &&
              Math.min(box.right, line.right) - Math.max(box.left, line.left) > 2 &&
              Math.min(box.bottom, line.bottom) - Math.max(box.top, line.top) > 2)) {
            errors.push('overlapping credit or exit text: ' + label);
          }
          seen.push({box: line, owner: el});
        }
      }
      if (!heading) continue;
      for (let i = 0; i < node.length; i++) {
        const char = node.data[i];
        if (!char.trim()) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const rect = range.getBoundingClientRect();
        const ink = ctx.measureText(char);
        const baseline = rect.top + ink.fontBoundingBoxAscent;
        if (rect.left - ink.actualBoundingBoxLeft < Math.max(0, region.left) - 1 ||
            rect.left + ink.actualBoundingBoxRight > Math.min(width, region.right) + 1 ||
            baseline - ink.actualBoundingBoxAscent < region.top - 1 ||
            baseline + ink.actualBoundingBoxDescent > region.bottom + 1) {
          errors.push('ink outside region: ' + label + ' (' + char + ')');
        }
      }
    }
  }
  const [cover, credit] = ['.opening','.credit-copy'].map(s => document.querySelector(s).getBoundingClientRect());
  if (cover.bottom > credit.top + 1) errors.push('cover overlaps credits');
  return [...new Set(errors)];
}"""


def verify(page, case):
    problems = page.evaluate(AUDIT)
    assert not problems, (case, problems)


def visit(page, slug):
    page.goto(f'{BASE}/fotofilmes/{slug}/', wait_until='domcontentloaded')


def settled(page):
    page.evaluate('document.fonts.ready')
    assert page.evaluate("[...document.fonts].some(f => f.family === 'AquilineTwo' && f.status === 'loaded')")
    page.locator('.film-controls').wait_for(state='attached')


def evidence(page, slug, width):
    for selector, label in [('.opening', 'capa'), ('.credit-copy', 'ficha'), ('nav', 'navegacao')]:
        page.locator(selector).screenshot(path=OUTPUT / f'{ENGINE}-{slug}-{width}-{label}.jpg',
                                          type='jpeg', quality=76)


def matrix(browser):
    for width, height in WIDTHS:
        for slug in SLUGS:
            with browser.new_context(viewport={'width': width, 'height': height},
                                     is_mobile=width <= 768, has_touch=width <= 768,
                                     reduced_motion='reduce') as context:
                page = context.new_page()
                visit(page, slug)
                settled(page)
                verify(page, (slug, width, 'primeira visita'))
                if width in (320, 414, 1366):
                    evidence(page, slug, width)
        print(ENGINE, width, 'cinco páginas aprovadas', flush=True)


def stress(browser, iphone):
    profile = {key: value for key, value in iphone.items() if key != 'default_browser_type'}
    for slug in SLUGS:
        with browser.new_context(**profile, reduced_motion='reduce') as context:
            page = context.new_page()
            # Hold the font requests while auditing the fallback on a cold page.
            pending = []
            page.route('**/*.woff2', lambda route: pending.append(route))
            visit(page, slug)
            page.wait_for_timeout(150)
            assert pending, (slug, 'nenhuma fonte foi interceptada')
            verify(page, (slug, 'fontes em trânsito'))
            for route in pending:
                route.continue_()
            page.unroute('**/*.woff2')
            settled(page)
            visit(page, slug)
            settled(page)
            verify(page, (slug, 'visita repetida'))
            for width, height in ((896, 414), (568, 230), (320, 568), (414, 796), (414, 896)):
                page.set_viewport_size({'width': width, 'height': height})
                style = page.add_style_tag(content='html { font-size: 200%; text-size-adjust: 200%; -webkit-text-size-adjust: 200%; }')
                verify(page, (slug, width, height, 'texto ampliado'))
                style.evaluate('el => el.remove()')
                verify(page, (slug, width, height, 'rotação/resize'))
            page.evaluate("window.scrollTo(0, document.querySelector('.stage').getBoundingClientRect().top + scrollY)")
            page.wait_for_function("document.documentElement.dataset.curtainState === 'loop'")
            assert page.locator('.film-time').evaluate("""e => {
                const box = e.getBoundingClientRect(); const stage = e.closest('.stage').getBoundingClientRect();
                return box.width > 0 && box.left >= stage.left - 1 && box.right <= stage.right + 1
                    && box.top >= stage.top - 1 && box.bottom <= stage.bottom + 1;
            }""")
            page.keyboard.press('Escape')
            page.wait_for_function("scrollY === 0 && document.documentElement.dataset.curtainState === 'opening'")
            verify(page, (slug, 'retorno da cortina'))
            assert page.locator('.loop-exit').get_attribute('href') == f'/#galeria-{slug}'
        print(ENGINE, slug, 'fontes, ampliação, orientação e cortina aprovadas', flush=True)


if __name__ == '__main__':
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        options = {'executable_path': os.getenv('CHROMIUM_PATH')} if ENGINE == 'chromium' else {}
        with getattr(pw, ENGINE).launch(**options) as browser:
            matrix(browser)
            stress(browser, pw.devices['iPhone 11'])
    (OUTPUT / f'{ENGINE}-result.json').write_text(json.dumps({
        'films': SLUGS, 'viewports': WIDTHS, 'freshContexts': 60, 'stressProfiles': 5,
    }, indent=2) + '\n')
