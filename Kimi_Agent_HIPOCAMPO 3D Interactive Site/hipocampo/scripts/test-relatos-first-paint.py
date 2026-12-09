"""Verify the envelope handoff and record first-paint screenshots and browser traces."""
import json
import os
from pathlib import Path
from time import monotonic

from playwright.sync_api import sync_playwright

BASE = os.getenv('BASE_URL', 'http://127.0.0.1:4173').rstrip('/')
OUT = Path(os.getenv('ENVELOPE_EVIDENCE', 'artifacts/retorno/relatos'))
ENGINE = os.getenv('TEST_ENGINE', 'chromium')
STAGE = '.stories-correspondence'
MODULE = '**/stories-envelope-3d*.js*'
STATE = """() => {
  const stage = document.querySelector('.stories-correspondence');
  if (!stage) return null;
  const fallback = stage.querySelector('.stories-envelope-scene');
  const box = stage.getBoundingClientRect();
  const visible = getComputedStyle(fallback).visibility === 'visible';
  return { state: stage.dataset.envelopeState, visible, canvas: !!stage.querySelector('canvas'),
    onscreen: box.top < innerHeight && box.bottom > 0,
    model: stage.envelopeExperience?.getDiagnostics() };
}"""
# Read the drawing diagnostics at the first paint boundary, without asking
# Playwright to round-trip after the first frame has already been replaced.
PROBE = """() => {
  window.envelopePaints = [];
  window.envelopeHistory = [];
  addEventListener('pageshow', e => envelopeHistory.push(e.persisted));
  new MutationObserver(records => {
    if (!records.some(r => r.target.matches('.stories-correspondence'))) return;
    const stage = document.querySelector('.stories-correspondence');
    const track = stage.closest('.stories-scroll-track');
    envelopePaints.push({
      state: stage.dataset.envelopeState,
      phase: stage.closest('#relatos').dataset.letterPhase,
      y: scrollY, top: track.getBoundingClientRect().top,
      travel: track.getBoundingClientRect().height - innerHeight,
      stateAt: performance.now(), model: stage.envelopeExperience?.getDiagnostics(),
      fallbackVisible: getComputedStyle(stage.querySelector('.stories-envelope-scene')).visibility === 'visible'
    });
  }).observe(document, {subtree: true, attributes: true, attributeFilter: ['data-envelope-state']});
}"""
GOTO = """fraction => {
  const track = document.querySelector('.stories-scroll-track'), box = track.getBoundingClientRect();
  const top = scrollY + box.top + (box.height - innerHeight) * fraction;
  window.__hipocampoLenis.scrollTo(top, {immediate: true, force: true});
}"""
FRACTION = """() => {
  const track = document.querySelector('.stories-scroll-track'), box = track.getBoundingClientRect();
  return -box.top / (box.height - innerHeight);
}"""


def context_for(browser, profile):
    context = browser.new_context(**profile)
    context.add_init_script('(' + PROBE + ')()')
    return context


def open_home(page, direct):
    page.goto(BASE + ('/#relatos' if direct else '/'), wait_until='domcontentloaded')
    page.wait_for_selector(STAGE, state='attached')
    if direct:
        page.wait_for_function("Math.abs(document.querySelector('#relatos').getBoundingClientRect().top) < innerHeight * .60", polling=100, timeout=45000)
    else:
        page.keyboard.press('Escape')


def ready(page):
    deadline = monotonic() + 45
    state = page.evaluate(STATE)
    # Test-side sampling uses page evaluation so headless WebKit keeps
    # presenting frames while the trace and shader compiler are active.
    while (not state or state['state'] == 'pending') and monotonic() < deadline:
        page.wait_for_timeout(120)
        state = page.evaluate(STATE)
    assert state and state['state'] == 'ready', state
    assert state['model']['ready'] and state['canvas'] and not state['visible'], state
    return state


def first_pose(page, minimum, offset=0):
    first = page.evaluate("offset => envelopePaints.slice(offset).find(e => e.state === 'ready')", offset)
    assert first and not first['fallbackVisible'], first
    drawn = first['model']['lastDrawn']
    expected = max(0, min(1, -first['top'] / first['travel']))
    assert drawn >= minimum and abs(drawn - expected) < .035, first
    return first


def snap(page, label):
    page.screenshot(path=OUT / f'{ENGINE}-{label}.jpg', type='jpeg', quality=76, timeout=20000)


def race(browser, profile, label):
    with context_for(browser, profile) as context:
        context.tracing.start(screenshots=True, snapshots=True)
        page = context.new_page()
        held = []
        page.route(MODULE, lambda route: held.append(route))
        # The intersection observer may request the module after the hash
        # is aligned. Keep the route held, but wait for that actual request.
        with page.expect_request(MODULE):
            open_home(page, direct=True)
        deadline = monotonic() + 5
        while not held and monotonic() < deadline:
            page.wait_for_timeout(20)
        assert held, 'the import should be waiting before the first frame'
        initial = page.evaluate(STATE)
        assert initial == dict(state='pending', visible=False, canvas=False, onscreen=True, model=None), initial
        snap(page, label + '-hash-pending')
        page.keyboard.press('Escape')  # release the initial hash alignment like user input
        page.evaluate(GOTO, .65)
        page.wait_for_selector('#relatos[data-letter-phase="opening"]', state='attached')
        assert page.evaluate(STATE) == initial
        assert page.locator('.stories-introduction').evaluate("e => getComputedStyle(e).opacity") == '1'
        snap(page, label + '-mid-pending')
        for route in held:
            route.fulfill(response=route.fetch(timeout=12000))
        ready(page)
        first = first_pose(page, .60)
        assert first['model']['frames'] == 1 and first['model']['topAngle'] < -2, first
        snap(page, label + '-first-ready')
        page.set_viewport_size({'width': profile['viewport']['width'], 'height': profile['viewport']['height'] - 96})
        page.wait_for_function("document.querySelector('.stories-correspondence').envelopeExperience.getDiagnostics().height === innerHeight")
        assert not page.evaluate(STATE)['visible']
        page.wait_for_timeout(300)  # allow the existing resize refresh to finish
        page.evaluate(GOTO, .45)
        page.wait_for_function("Math.abs(document.querySelector('.stories-correspondence').envelopeExperience.getDiagnostics().lastDrawn - .45) < .03")
        count = page.evaluate('envelopePaints.length')
        # Force a real loss when supported. The fallback stays available and
        # the restored canvas samples the pose again before it becomes visible.
        could_lose = page.evaluate("""() => {
          window.envelopeTestGL = document.querySelector('.stories-envelope-canvas')
            .getContext('webgl2').getExtension('WEBGL_lose_context');
          if (!envelopeTestGL) return false;
          envelopeTestGL.loseContext();
          return true;
        }""")
        if could_lose:
            page.wait_for_selector(STAGE + '[data-envelope-state="fallback"]', state='attached')
            assert page.evaluate(STATE)['visible']
            page.evaluate(GOTO, .70)
            page.evaluate('envelopeTestGL.restoreContext()')
            ready(page)
            first_pose(page, .65, count)
        with context.expect_page() as new_tab:
            page.evaluate("open('about:blank')")
        other = new_tab.value
        other.bring_to_front()
        backgrounded = page.evaluate('document.hidden')
        other.close()
        page.bring_to_front()
        page.wait_for_function("!document.hidden")
        assert ready(page)['model']['frames'] > 0
        context.tracing.stop(path=OUT / f'{ENGINE}-{label}-race.zip')
        return {'firstFrame': first, 'contextLossExercised': could_lose,
                'documentHiddenObserved': backgrounded}


def history(browser, profile, label):
    with context_for(browser, profile) as context:
        page = context.new_page()
        open_home(page, direct=True)
        ready(page)
        page.keyboard.press('Escape')
        page.evaluate(GOTO, .94)
        page.wait_for_function(f"({FRACTION})() > .90", polling=100)
        page.wait_for_function("history.state?.hipocampoStoriesProgress > .90", polling=100)
        page.reload(wait_until='domcontentloaded')
        page.wait_for_selector(STAGE, state='attached')
        ready(page)
        first = first_pose(page, .80)
        assert page.evaluate(FRACTION) > .80, page.evaluate(FRACTION)
        # Leave the document and return at the restored position. Record
        # pageshow.persisted separately from a normal history reconstruction.
        page.goto(BASE + '/fotofilmes/ioio/', wait_until='domcontentloaded')
        page.go_back(wait_until='commit')
        page.wait_for_selector(STAGE, state='attached')
        ready(page)
        page.wait_for_function(f"({FRACTION})() > .80", polling=100)
        persisted = page.evaluate('envelopeHistory.includes(true)')
        page.go_forward(wait_until='commit')
        assert '/fotofilmes/ioio/' in page.url, page.url
        page.go_back(wait_until='commit')
        ready(page)
        page.wait_for_function(f"({FRACTION})() > .80", polling=100)
        snap(page, label + '-history')
        return {'reload': first, 'persisted': persisted}


def unavailable(browser, profile, condition):
    with context_for(browser, profile) as context:
        page = context.new_page()
        if condition == 'webgl':
            page.add_init_script("""(() => {
              const get = HTMLCanvasElement.prototype.getContext;
              HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
                if (this.matches('.stories-envelope-canvas') && kind === 'webgl2') return null;
                return get.call(this, kind, ...args);
              };
            })()""")
        elif condition == 'import':
            page.route(MODULE, lambda route: route.abort())
        else:
            page.route(MODULE, lambda route: route.fulfill(
                content_type='text/javascript',
                body="export function createEnvelopeExperience() { throw Error('QA'); }"))
        open_home(page, direct=True)
        page.wait_for_selector(STAGE + '[data-envelope-state="fallback"]', state='attached')
        state = page.evaluate(STATE)
        assert state['visible'] and not state['canvas'], state
        # Initial hash alignment runs after fonts load. Release it with user
        # input before the programmatic scroll, as in the first-paint race.
        page.evaluate('document.fonts.ready')
        page.keyboard.press('Escape')
        page.evaluate(GOTO, .45)
        page.wait_for_selector('#relatos[data-letter-phase="opening"]', state='attached')
        assert page.evaluate(STATE)['visible']
        assert page.get_by_role('heading', name='Primeira memória').count() > 0


def resources(page):
    return page.evaluate("""() => performance.getEntriesByType('resource')
      .filter(e => /stories-letter|relatos-envelope|stories-envelope-3d|index-BXEE|three.module|aquiline|SquidBoy/i.test(e.name))
      .map(e => ({url: new URL(e.name).pathname, transfer: e.transferSize,
        body: e.encodedBodySize, status: e.responseStatus, delivery: e.deliveryType}))""")


def visits(browser, profile, label):
    with context_for(browser, profile) as context:
        context.tracing.start(screenshots=True, snapshots=True)
        page = context.new_page()
        network = {}
        if ENGINE == 'chromium':
            cdp = context.new_cdp_session(page)
            cdp.send('Network.enable')
            cdp.on('Network.responseReceived', lambda event: network.update({
                event['response']['url']: {
                    'status': event['response']['status'], 'disk': event['response'].get('fromDiskCache', False),
                    'headers': {k.lower(): v for k, v in event['response']['headers'].items()
                                if k.lower() in ('cache-control', 'etag', 'age', 'cf-cache-status')}
                }
            }))
            cdp.on('Network.requestServedFromCache', lambda event: network.setdefault('cached', []).append(event['requestId']))
            cdp.send('Network.emulateNetworkConditions', dict(
                offline=False, latency=120, downloadThroughput=240000, uploadThroughput=95000))
        rows = {}
        for visit, direct in [('cold', False), ('warm', True)]:
            page.goto('about:blank')
            network.clear()
            open_home(page, direct=direct)
            if not direct:
                page.evaluate(GOTO, -.20)
                snap(page, label + '-cold-approach')
                if ENGINE == 'chromium' and not profile.get('has_touch'):
                    page.mouse.move(profile['viewport']['width'] / 2, profile['viewport']['height'] * .75)
                    page.mouse.wheel(0, profile['viewport']['height'] * .9)
                elif ENGINE == 'chromium':
                    width, height = profile['viewport']['width'], profile['viewport']['height']
                    def swipe(kind, y):
                        points = [] if kind == 'touchEnd' else [{'x': width * .12, 'y': y}]
                        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})
                    for _ in range(2):
                        if page.evaluate(FRACTION) > .05:
                            break
                        swipe('touchStart', height * .8)
                        for step in range(1, 10):
                            swipe('touchMove', height * (.8 - .065 * step))
                        swipe('touchEnd', 0)
                        page.wait_for_timeout(220)  # allow the touch momentum to reach the track
                    if page.evaluate(FRACTION) <= .05:
                        page.evaluate(GOTO, .42)  # headless profiles can drop the synthetic swipe
                else:
                    page.evaluate(GOTO, .42)  # mobile WebKit has no wheel input
                page.wait_for_function(f"({FRACTION})() > .05", polling=100)
            ready(page)
            first = first_pose(page, 0)
            snap(page, label + '-' + visit + '-ready')
            rows[visit] = {'firstFrame': first, 'resources': resources(page),
                           'network': {url: data for url, data in network.items() if url == 'cached' or
                                       any(s in url.lower() for s in ('stories-', 'relatos-envelope','index-bxee','aquiline','squid','three.module')) or url.rstrip('/') == BASE}}
        context.tracing.stop(path=OUT / f'{ENGINE}-{label}-visits.zip')
        return rows


def reduced(browser, profile):
    with browser.new_context(**profile, reduced_motion='reduce') as context:
        page = context.new_page()
        open_home(page, direct=True)
        assert page.locator('.stories-static-title').is_visible()
        assert page.get_by_role('heading', name='Experiência na oficina').count() > 0
        assert page.locator('.stories-envelope-canvas').count() == 0


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault('PW_TEST_SCREENSHOT_NO_FONTS_READY', '1')
    with sync_playwright() as pw:
        options = {}
        if ENGINE == 'chromium':
            options = dict(executable_path=os.getenv('CHROMIUM_PATH'),
                           args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
                           ignore_default_args=['--disable-back-forward-cache'])
        with getattr(pw, ENGINE).launch(**options) as browser:
            phone = {k: v for k, v in pw.devices['iPhone 11'].items() if k != 'default_browser_type'}
            phone['viewport'] = {'width': 414, 'height': 896}
            profiles = [('iPhone11', phone)]
            if ENGINE == 'chromium':
                profiles.insert(0, ('desktop', {'viewport': {'width': 1366, 'height': 768}}))
            result = {}
            for label, profile in profiles:
                result[label] = {}
                cases = [('visits', visits), ('history', history)]
                if ENGINE == 'chromium':
                    cases.insert(0, ('race', race))
                for name, check in cases:
                    print(ENGINE, label, name, flush=True)
                    result[label][name] = check(browser, profile, label)
                    (OUT / f'{ENGINE}-result.json').write_text(json.dumps(result, indent=2) + '\n')
            for failure in (('webgl', 'import', 'create') if ENGINE == 'chromium' else ('webgl',)):
                unavailable(browser, phone, failure)
            reduced(browser, phone)
            print(ENGINE, 'fallback e movimento reduzido aprovados', flush=True)
