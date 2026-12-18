"""Two-viewport accessibility, Chromium AXTree, reduced-motion, and portrait-fallback audit."""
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
VIEWS = ['organization', 'consult', 'briefing', 'artifacts', 'knowledge', 'settings']

SEED_JS = """import {WorkspaceStore} from './src/workspace-store.mjs';
import {randomUUID} from 'node:crypto';
const s=new WorkspaceStore(process.env.C_SUITE_DB_PATH);
try{
 const org=s.create('A11y Fixture Org','Fictional accessibility test context').organization;
 s.addKnowledge(org.id,1,'A11y source','Fictional source body');
 const base={schemaVersion:1,officerId:'daniel',revision:1,status:'draft',evidenceStatus:'hypothetical',sources:[]};
 const items=[
  {...base,artifactId:randomUUID(),type:'document',title:'A11y document',body:'Document body'},
  {...base,artifactId:randomUUID(),type:'decision',title:'A11y decision',body:'Decision body'},
  {...base,artifactId:randomUUID(),type:'chart',title:'A11y chart',chartType:'bar',unit:'units',data:[{label:'Zero',value:0},{label:'Missing',value:null},{label:'Three',value:3}]}
 ];
 const c=s.meetingContext(org.id,1,null,0);
 s.save(org.id,1,items,new Set(['daniel']),[],{context:c,message:'A11y consultation',result:{results:[{id:'daniel',text:'A11y response'}],errors:[],receipts:[]}});
 console.log(JSON.stringify({id:org.id}));
}finally{s.close()}
"""

AUDIT_JS = """(viewId) => {
  const issues = [];
  if (document.documentElement.scrollWidth > window.innerWidth + 1) {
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
  if (h1s.length !== 1) issues.push(`Expected 1 visible h1 in #view-${viewId}, found ${h1s.length}`);
  const headings = [...view.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible);
  let prev = 0;
  for (const h of headings) {
    const level = Number(h.tagName[1]);
    if (prev && level > prev + 1) issues.push(`Heading jump h${prev} -> h${level}: ${h.textContent.trim()}`);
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
    if (!roles.includes(r) && !roles.includes(l)) issues.push(`Live region #${id} lacks expected role/aria-live`);
  }
  return issues;
}"""


def ax_nodes(cdp):
    nodes = cdp.send('Accessibility.getFullAXTree').get('nodes', [])
    return [n for n in nodes if not n.get('ignored')]


def ax_role(n):
    return (n.get('role') or {}).get('value')


def ax_name(n):
    return ((n.get('name') or {}).get('value') or '').strip()


def check_ax_common(nodes, tag, issues):
    roles = {ax_role(n) for n in nodes}
    for req in ('main', 'navigation', 'complementary', 'contentinfo'):
        if req not in roles:
            issues.append(f'{tag}: missing AX landmark "{req}"')
    h1s = [n for n in nodes if ax_role(n) == 'heading' and any(p.get('name') == 'level' and p.get('value', {}).get('value') == 1 for p in n.get('properties', [])) and ax_name(n)]
    if not h1s:
        issues.append(f'{tag}: missing named AX level-1 heading')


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
        seed = subprocess.run([NODE, '--input-type=module', '-e', SEED_JS], cwd=ROOT, env=env, capture_output=True, text=True, check=True, timeout=15)
        org = json.loads(seed.stdout)
        server = subprocess.Popen([NODE, 'src/server.mjs'], cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        try:
            for _ in range(100):
                if server.poll() is not None:
                    raise RuntimeError('Server exited during startup: ' + server.stdout.read().decode('utf-8', 'replace'))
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
                        page.emulate_media(reduced_motion='reduce')
                        cdp = page.context.new_cdp_session(page)
                        errors = []
                        external = []
                        page.on('pageerror', lambda e: errors.append(str(e)))
                        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else (external.append(r.request.url), r.abort()))
                        page.goto(origin, wait_until='load')
                        assert page.evaluate('({w: innerWidth, h: innerHeight})') == {'w': width, 'h': height}

                        # Open seeded workspace so Artifacts and Knowledge have real records
                        page.locator('#listWorkspaces').click()
                        page.locator('#savedWorkspaces').select_option(org['id'])
                        page.locator('#openWorkspace').click()
                        expect(page.locator('#view-consult')).to_be_visible()

                        # Keyboard Tab + Enter navigation check
                        page.locator('#nav-consult').focus()
                        page.keyboard.press('Tab')
                        expect(page.locator('#nav-briefing')).to_be_focused()
                        page.keyboard.press('Tab')
                        expect(page.locator('#nav-artifacts')).to_be_focused()
                        page.keyboard.press('Enter')
                        expect(page.locator('#view-artifacts')).to_be_visible()
                        expect(page.locator('#nav-artifacts')).to_have_attribute('aria-pressed', 'true')

                        for view in VIEWS:
                            page.locator('#nav-' + view).click()
                            expect(page.locator('#view-' + view)).to_be_visible()
                            if view == 'organization':
                                page.locator('#advancedWorksheets > summary').click()
                                page.locator('summary', has_text='Voluntary capability').click()
                                expect(page.locator('#talentParticipantLabel')).to_be_visible()
                            if view == 'artifacts':
                                page.locator('#scenarioWorksheet > summary').click()
                                page.locator('summary', has_text='Create a hypothetical scenario').click()
                                expect(page.locator('#scenarioStart')).to_be_visible()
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
                                nodes = ax_nodes(cdp)
                                check_ax_common(nodes, f'{width}x{height} [consult-conference]', all_issues)
                                btn_names = [ax_name(n) for n in nodes if ax_role(n) == 'button']
                                for officer_name in ('Alex Mercer', 'Daniel', 'Morgan'):
                                    if not any(officer_name in b for b in btn_names):
                                        all_issues.append(f'{width}x{height} [consult-conference]: missing AX button for {officer_name}')
                                page.locator('#presentation3d').click()
                                expect(page.locator('#view-consult')).to_have_attribute('data-presentation', 'immersive3d')
                                expect(page.locator('#presentation3d')).to_have_attribute('aria-pressed', 'true')
                                expect(page.locator('#boardroom3dCanvas')).to_have_attribute('aria-hidden', 'true')
                                expect(page.locator('#camOverview')).to_have_attribute('aria-pressed', 'true')
                                page.locator('#camFocus').click()
                                expect(page.locator('#camFocus')).to_have_attribute('aria-pressed', 'true')
                                for issue in page.evaluate(AUDIT_JS, 'consult'):
                                    all_issues.append(f'{width}x{height} [consult-3d]: {issue}')
                                nodes_3d = ax_nodes(cdp)
                                check_ax_common(nodes_3d, f'{width}x{height} [consult-3d]', all_issues)
                                page.locator('#presentationWorkspace').click()
                                expect(page.locator('#presentationWorkspace')).to_have_attribute('aria-pressed', 'true')
                            for issue in page.evaluate(AUDIT_JS, view):
                                all_issues.append(f'{width}x{height} [{view}]: {issue}')
                            nodes = ax_nodes(cdp)
                            check_ax_common(nodes, f'{width}x{height} [{view}]', all_issues)
                            if view == 'artifacts':
                                roles = [ax_role(n) for n in nodes]
                                btn_names = [ax_name(n) for n in nodes if ax_role(n) == 'button']
                                if 'table' not in roles or 'cell' not in roles:
                                    all_issues.append(f'{width}x{height} [artifacts]: missing AX table/cell for chart data')
                                if 'Approve decision' not in btn_names or 'Reject decision' not in btn_names:
                                    all_issues.append(f'{width}x{height} [artifacts]: missing AX decision approval/rejection buttons')

                        if errors:
                            all_issues.append(f'{width}x{height} pageerrors: {errors}')
                        if external:
                            all_issues.append(f'{width}x{height} external requests: {external}')
                        page.close()

                    # Conference portrait-error fallback check
                    fb = browser.new_page(viewport={'width': 1280, 'height': 900})
                    fb.set_default_timeout(5000)
                    fb_errors = []
                    fb.on('pageerror', lambda e: fb_errors.append(str(e)))
                    fb.route('**/*', lambda r: r.fulfill(status=404, body='') if r.request.url.endswith('/portraits/alex.png') else (r.continue_() if r.request.url.startswith(origin + '/') else r.abort()))
                    fb.goto(origin, wait_until='load')
                    fb.locator('#nav-consult').click()
                    fb.locator('#presentationConference').click()
                    alex_btn = fb.locator('.officer[data-id="alex"]')
                    expect(alex_btn).to_contain_text('AM')
                    expect(alex_btn).to_contain_text('Alex Mercer')
                    expect(alex_btn.locator('img')).to_have_count(0)
                    other_loaded = fb.evaluate("() => { const imgs = [...document.querySelectorAll('.officer img')]; return imgs.length === 8 && imgs.every(i => i.complete && i.naturalWidth > 0); }")
                    if not other_loaded:
                        all_issues.append('portrait-fallback: remaining 8 portraits did not load')
                    if fb_errors:
                        all_issues.append(f'portrait-fallback pageerrors: {fb_errors}')
                    fb.close()

                    if all_issues:
                        print(json.dumps({'status': 'FAIL', 'issues': all_issues}, indent=2))
                        sys.exit(1)
                    print(json.dumps({'status': 'PASS', 'viewports': [[1280, 900], [390, 844]], 'viewsChecked': len(VIEWS), 'axTreeChecked': True, 'portraitFallbackChecked': True, 'reducedMotionChecked': True, 'issues': 0}))
                finally:
                    browser.close()
        finally:
            server.terminate()
            server.wait(timeout=5)


if __name__ == '__main__':
    main()
