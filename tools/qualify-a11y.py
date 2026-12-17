"""Two-viewport accessibility and responsive layout audit against the live local app."""
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
NODE = os.environ.get('C_SUITE_NODE', 'node')
VIEWS = ['organization', 'consult', 'artifacts', 'knowledge', 'archive', 'settings']

AUDIT_JS = """(viewId) => {
  const issues = [];
  const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
  if (docOverflow) {
    issues.push(`Horizontal overflow: scrollWidth=${document.documentElement.scrollWidth} > innerWidth=${window.innerWidth}`);
  }
  const visible = (el) => {
    if (!el || el.closest('[hidden]')) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const view = document.getElementById('view-' + viewId);
  const h1s = [...view.querySelectorAll('h1')].filter(visible);
  if (h1s.length !== 1) {
    issues.push(`Expected 1 visible h1 in #view-${viewId}, found ${h1s.length}`);
  }
  const headings = [...view.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible);
  let prev = 0;
  for (const h of headings) {
    const level = Number(h.tagName[1]);
    if (prev && level > prev + 1) {
      issues.push(`Heading jump h${prev} -> h${level}: ${h.textContent.trim()}`);
    }
    prev = level;
  }
  const interactive = [...document.querySelectorAll('button, input, select, textarea, a[href]')].filter(visible);
  for (const el of interactive) {
    if (el.type === 'hidden') continue;
    const aria = (el.getAttribute('aria-label') || '').trim();
    const labelledBy = el.getAttribute('aria-labelledby');
    const byText = labelledBy ? (document.getElementById(labelledBy)?.textContent || '').trim() : '';
    const wrapped = el.closest('label') ? el.closest('label').textContent.trim() : '';
    const forLabel = el.id ? (document.querySelector(`label[for="${el.id}"]`)?.textContent || '').trim() : '';
    const text = (el.tagName === 'BUTTON' || el.tagName === 'A') ? el.textContent.trim() : '';
    if (!(aria || byText || wrapped || forLabel || text)) {
      issues.push(`Missing accessible name for <${el.tagName.toLowerCase()}> id="${el.id}"`);
    }
  }
  for (const tag of ['main', 'nav', 'aside', 'footer']) {
    if (!document.querySelector(tag)) issues.push(`Missing landmark <${tag}>`);
  }
  const nav = document.querySelector('nav');
  if (nav && !(nav.getAttribute('aria-label') || nav.getAttribute('aria-labelledby'))) {
    issues.push('Missing accessible label on <nav>');
  }
  for (const [id, roles] of [
    ['error', ['alert']],
    ['consultReadiness', ['status', 'polite']],
    ['providerStatus', ['status', 'polite']],
    ['talentStatus', ['status', 'polite']],
    ['presentationDescription', ['status']]
  ]) {
    const el = document.getElementById(id);
    if (!el) { issues.push(`Missing live region #${id}`); continue; }
    const r = el.getAttribute('role') || '';
    const l = el.getAttribute('aria-live') || '';
    if (!roles.includes(r) && !roles.includes(l)) {
      issues.push(`Live region #${id} lacks expected role/aria-live`);
    }
  }
  return issues;
}"""


def main():
    if not __debug__:
        raise RuntimeError('Assertions required')
    with tempfile.TemporaryDirectory(prefix='csuite-a11y-') as tmp, socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
        sock.close()
        origin = f'http://127.0.0.1:{port}'
        allow = {'PATH', 'HOME', 'USERPROFILE', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'TMPDIR', 'APPDATA', 'LOCALAPPDATA', 'LANG', 'LC_ALL'}
        env = {k: v for k, v in os.environ.items() if k.upper() in allow}
        env.update(
            PORT=str(port),
            OPENROUTER_API_KEY='',
            OPENAI_API_KEY='',
            ANTHROPIC_API_KEY='',
            ALLOW_PAID_MODELS='0',
            C_SUITE_DB_PATH=str(Path(tmp) / 'a11y.sqlite'),
        )
        server = subprocess.Popen([NODE, 'src/server.mjs'], cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        try:
            for _ in range(100):
                if server.poll() is not None:
                    out = server.stdout.read().decode('utf-8', 'replace')
                    raise RuntimeError('Server exited during startup: ' + out)
                try:
                    with urllib.request.urlopen(origin + '/api/config', timeout=1):
                        break
                except OSError:
                    time.sleep(0.05)
            else:
                raise RuntimeError('Server startup timeout')

            with sync_playwright() as p:
                opts = {'headless': True}
                if os.environ.get('C_SUITE_CHROMIUM'):
                    opts['executable_path'] = os.environ['C_SUITE_CHROMIUM']
                browser = p.chromium.launch(**opts)
                try:
                    all_issues = []
                    for width, height in [(1280, 900), (390, 844)]:
                        page = browser.new_page(viewport={'width': width, 'height': height})
                        page.set_default_timeout(5000)
                        errors = []
                        external = []
                        page.on('pageerror', lambda e: errors.append(str(e)))
                        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else (external.append(r.request.url), r.abort()))
                        page.goto(origin, wait_until='load')
                        assert page.evaluate('({w: innerWidth, h: innerHeight})') == {'w': width, 'h': height}

                        # Keyboard Tab + Enter navigation check
                        page.locator('#nav-consult').focus()
                        page.keyboard.press('Tab')
                        expect(page.locator('#nav-artifacts')).to_be_focused()
                        page.keyboard.press('Enter')
                        expect(page.locator('#view-artifacts')).to_be_visible()
                        expect(page.locator('#nav-artifacts')).to_have_attribute('aria-pressed', 'true')

                        for view in VIEWS:
                            page.locator('#nav-' + view).click()
                            expect(page.locator('#view-' + view)).to_be_visible()
                            if view == 'organization':
                                summary = page.locator('summary', has_text='Voluntary capability')
                                summary.click()
                                expect(page.locator('#talentParticipantLabel')).to_be_visible()
                            if view == 'consult':
                                page.locator('#presentationConference').click()
                                expect(page.locator('#view-consult')).to_have_attribute('data-presentation', 'conference')
                                expect(page.locator('#presentationConference')).to_have_attribute('aria-pressed', 'true')
                                expect(page.locator('#presentationDescription')).to_contain_text('Conference view')
                                loaded = page.evaluate("() => { const imgs = [...document.querySelectorAll('.officer img')]; return imgs.length === 9 && imgs.every(i => i.complete && i.naturalWidth > 0); }")
                                if not loaded:
                                    all_issues.append(f'{width}x{height} [consult-conference]: missing or unloaded officer portraits')
                                for issue in page.evaluate(AUDIT_JS, 'consult'):
                                    all_issues.append(f'{width}x{height} [consult-conference]: {issue}')
                                page.locator('#presentationWorkspace').click()
                                expect(page.locator('#presentationWorkspace')).to_have_attribute('aria-pressed', 'true')
                            found = page.evaluate(AUDIT_JS, view)
                            for issue in found:
                                all_issues.append(f'{width}x{height} [{view}]: {issue}')

                        if errors:
                            all_issues.append(f'{width}x{height} pageerrors: {errors}')
                        if external:
                            all_issues.append(f'{width}x{height} external requests: {external}')
                        page.close()
                    if all_issues:
                        print(json.dumps({'status': 'FAIL', 'issues': all_issues}, indent=2))
                        sys.exit(1)
                    print(json.dumps({'status': 'PASS', 'viewports': [[1280, 900], [390, 844]], 'viewsChecked': len(VIEWS), 'issues': 0}))
                finally:
                    browser.close()
        finally:
            server.terminate()
            server.wait(timeout=5)


if __name__ == '__main__':
    main()
