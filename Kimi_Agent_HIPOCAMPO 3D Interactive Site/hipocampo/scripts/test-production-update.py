"""Exercise an old build and two subsequent deploys on one origin and cache."""
import argparse
import hashlib
import json
import os
from fnmatch import fnmatchcase
from functools import lru_cache
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


class DeployServer(ThreadingHTTPServer):
    root = None


@lru_cache
def headers(root):
    rules = {}
    for block in (root / '_headers').read_text().strip().split('\n\n'):
        # Pages permits adjacent rules with no blank separator.
        for line in block.splitlines():
            if line.startswith('/'):
                rule = line
                rules[rule] = {}
            elif line.strip():
                key, value = line.strip().split(': ', 1)
                rules[rule][key] = value
    return rules


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(args[2].root), **kwargs)

    def send_head(self):
        route = urlsplit(self.path).path
        root = Path(self.directory)
        filename = Path(self.translate_path(self.path))
        if filename.is_dir():
            filename /= 'index.html'
        if filename.is_file() and filename.suffix in ('.html', '.js', '.css', '.json'):
            data = filename.read_bytes()
            tag = '"' + hashlib.sha256(data).hexdigest() + '"'
            cached = self.headers.get('If-None-Match') == tag
            self.send_response(304 if cached else 200)
            self.send_header('ETag', tag)
            self.send_header('Content-Type', self.guess_type(str(filename)))
            for key, value in self.cache_headers(route, root).items():
                self.send_header(key, value)
            if not cached:
                self.send_header('Content-Length', str(len(data)))
                self.end_headers()
                return BytesIO(data)
            self.end_headers()
            return None
        return super().send_head()

    @staticmethod
    def cache_headers(route, root):
        matched = {'Cache-Control': 'public, max-age=0, must-revalidate'}
        for pattern, values in headers(root).items():
            if fnmatchcase(route, pattern):
                matched.update(values)
        return matched

    def log_message(self, *args):
        pass


def read_diagnostics(page):
    page.wait_for_function("""() => document.querySelector('details pre')?.textContent.includes('sameBuild')""")
    return json.loads(page.locator('details pre').inner_text())


def run(browser, server, roots, mobile):
    context = browser.new_context(
        viewport={'width': 390 if mobile else 1366, 'height': 844 if mobile else 900},
        is_mobile=mobile, has_touch=mobile,
    )
    with context:
        page = context.new_page()
        url = 'http://127.0.0.1:' + str(server.server_port)
        server.root = roots[0]
        page.goto(url + '/?diagnostico', wait_until='domcontentloaded')
        old_release = page.locator('meta[name=hipocampo-release]').get_attribute('content')
        for path in ('/fotofilmes/ioio/', '/fotofilmes/neuza/'):
            page.goto(url + path, wait_until='domcontentloaded')
            page.locator('.film-controls').wait_for(state='attached')
        server.root = roots[1]
        page.goto(url + '/?diagnostico', wait_until='domcontentloaded')
        first = read_diagnostics(page)
        assert first['sameBuild'] and first['loaded']['build'] != old_release
        first_css = page.locator('link[href*="stories-letter-"]').get_attribute('href')
        server.root = roots[2]
        page.get_by_role('button', name='Atualizar diagnóstico').click()
        page.wait_for_function("""() => JSON.parse(document.querySelector('details pre').textContent).sameBuild === false""")
        assert read_diagnostics(page)['loaded'] == first['loaded']
        page.reload(wait_until='domcontentloaded')
        current = read_diagnostics(page)
        assert current['sameBuild'] and current['loaded']['build'] != first['loaded']['build']
        assert current['loaded']['resourceVersion'] != first['loaded']['resourceVersion']
        css = page.locator('link[href*="stories-letter-"]').get_attribute('href')
        assert css != first_css and (roots[2] / css.lstrip('/')).exists()
        assert current['serviceWorker'] is None
        if context.browser.browser_type.name == 'chromium':
            assert page.evaluate('caches.keys()') == []
        for slug in ('ioio', 'marta-clarisse', 'jo', 'tereza', 'neuza'):
            page.goto(url + f'/fotofilmes/{slug}/?diagnostico', wait_until='domcontentloaded')
            assert read_diagnostics(page)['loaded'] == current['loaded']
            page.locator('.film-controls').wait_for(state='attached')
        print(json.dumps({'mobile': mobile, 'old': old_release, 'next': first['loaded'], 'final': current['loaded']}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('dist', type=Path, nargs=3)
    parser.add_argument('--engine', choices=('chromium', 'webkit'), default='chromium')
    args = parser.parse_args()
    with DeployServer(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        options = {'executable_path': os.getenv('CHROMIUM_PATH')} if args.engine == 'chromium' else {}
        with getattr(pw, args.engine).launch(**options) as browser:
            for mobile in (False, True):
                run(browser, server, [root.resolve() for root in args.dist], mobile)
        server.shutdown()
