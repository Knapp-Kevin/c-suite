"""Real first-use browser qualification using the platform launcher and local loopback provider mocks."""
import argparse
import json
import os
import platform
import re
import socket
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

LAUNCHER = ['cmd', '/c', 'Start-C-Suite.cmd'] if os.name == 'nt' else ['node', 'tools/start-api.mjs', '--app']
ROOT = Path(__file__).resolve().parents[1]
DEFAULT_EVIDENCE_DIR = ROOT / 'docs' / 'qualification' / 'evidence' / 'first-use'


def free_port(exclude=None):
    for _ in range(10):
        with socket.socket() as s:
            s.bind(('127.0.0.1', 0))
            port = s.getsockname()[1]
            if port != exclude:
                return port
    raise RuntimeError('Unable to allocate distinct loopback port')


def git_head():
    try:
        return subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    except Exception:
        return 'unknown'


class MockProviderState:
    def __init__(self):
        self.calls = []
        self.openrouter_models = [
            {'id': 'openrouter/free', 'context_length': 128000, 'pricing': {'prompt': '0', 'completion': '0'}, 'architecture': {'input_modalities': ['text'], 'output_modalities': ['text']}},
            {'id': 'meta/llama-3.3:free', 'context_length': 64000, 'pricing': {'prompt': '0', 'completion': '0'}, 'architecture': {'input_modalities': ['text'], 'output_modalities': ['text']}},
        ]
        self.anthropic_models = {'claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'}


def make_handler(mock: MockProviderState):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args):
            return

        def do_GET(self):
            if self.path == '/or/models':
                body = json.dumps({'data': mock.openrouter_models}).encode('utf-8')
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(body)
                return
            if self.path.startswith('/ant/models/'):
                mid = self.path.split('/ant/models/', 1)[1]
                if mid in mock.anthropic_models:
                    body = json.dumps({'id': mid}).encode('utf-8')
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(body)
                else:
                    self.send_response(404)
                    self.end_headers()
                return
            self.send_response(404)
            self.end_headers()

        def do_POST(self):
            length = int(self.headers.get('Content-Length', '0'))
            payload = json.loads(self.rfile.read(length).decode('utf-8'))
            if self.path == '/or/chat/completions':
                req_model = payload.get('model')
                actual = 'meta/llama-3.3:free' if req_model == 'openrouter/free' else req_model
                mock.calls.append({'provider': 'openrouter', 'requestedModel': req_model, 'actualModel': actual})
                answer = 'OpenRouter synthetic executive guidance.'
                if '"evidenceRequests"' in payload['messages'][0]['content']:
                    answer = json.dumps({'answer': 'Synthetic first consultation', 'evidenceRequests': []})
                body = json.dumps({
                    'model': actual,
                    'choices': [{'message': {'role': 'assistant', 'content': answer}, 'finish_reason': 'stop'}],
                    'usage': {'prompt_tokens': 110, 'completion_tokens': 32, 'cost': 0},
                }).encode('utf-8')
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(body)
                return
            if self.path == '/ant/messages':
                req_model = payload.get('model')
                mock.calls.append({'provider': 'anthropic', 'requestedModel': req_model, 'actualModel': req_model})
                body = json.dumps({
                    'model': req_model,
                    'role': 'assistant',
                    'stop_reason': 'end_turn',
                    'content': [{'type': 'text', 'text': f'Anthropic ({req_model}) synthetic executive guidance.'}],
                    'usage': {'input_tokens': 140, 'output_tokens': 45},
                }).encode('utf-8')
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(body)
                return
            self.send_response(404)
            self.end_headers()

    return Handler


def start_launcher(profile_dir: Path, app_port: int, mock_port: int):
    env = {
        **os.environ,
        'C_SUITE_PROFILE_DIR': str(profile_dir),
        'C_SUITE_NO_BROWSER': '1',
        'C_SUITE_ALLOW_LOOPBACK_MOCKS': '1',
        'C_SUITE_APP_PORT': str(app_port),
        'C_SUITE_OPENROUTER_BASE_URL': f'http://127.0.0.1:{mock_port}/or',
        'C_SUITE_ANTHROPIC_BASE_URL': f'http://127.0.0.1:{mock_port}/ant',
    }
    proc = subprocess.Popen(LAUNCHER, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    origin = None
    lines = []
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        line = proc.stdout.readline()
        if not line:
            if proc.poll() is not None:
                break
            time.sleep(0.05)
            continue
        lines.append(line.strip())
        m = re.search(r'Open (http://127\.0\.0\.1:\d+) to use the workspace\.', line)
        if m:
            origin = m.group(1)
            break
    if not origin:
        stop_launcher(proc)
        raise RuntimeError(f'{LAUNCHER} did not become ready: {lines}')
    return proc, origin


def stop_launcher(proc):
    if proc and proc.poll() is None:
        if os.name == 'nt':
            subprocess.run(['taskkill', '/PID', str(proc.pid), '/T', '/F'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            proc.terminate()
        try:
            proc.wait(timeout=8)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=5)


def run_journey(browser, evidence_dir: Path, profile_dir: Path, mock: MockProviderState, mock_port: int, width: int, height: int):
    app_port = free_port()
    proc, origin = start_launcher(profile_dir, app_port, mock_port)
    context = browser.new_context(viewport={'width': width, 'height': height}, service_workers='block')
    page = context.new_page()
    page.set_default_timeout(8000)
    page.on('dialog', lambda d: d.accept())
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else (errors.append(r.request.url), r.abort()))
    q = page.locator
    screenshots = []
    workflows = []
    start_call = len(mock.calls)
    free = {'provider': 'openrouter', 'requestedModel': 'openrouter/free', 'actualModel': 'meta/llama-3.3:free'}
    opus = {'provider': 'anthropic', 'requestedModel': 'claude-opus-5-5', 'actualModel': 'claude-opus-5-5'}

    try:
        page.goto(origin)
        page.evaluate("document.querySelectorAll('details.optional-tools').forEach(d=>d.open=true)")
        # 1. Create fictional saved workspace
        q('#org').fill(f'Fictional First-Use {width}')
        q('#context').fill('Independent advisory test organization')
        q('#createWorkspace').click()
        expect(q('#roomName')).to_have_text(f'Fictional First-Use {width} workspace')
        workflows.append({'step': 'create-workspace', 'status': 'PASS'})

        # 2. Open Runtime settings & configure OpenRouter credential -> openrouter/free default
        q('#nav-settings').click()
        expect(q('#inAppCredentialsSection')).to_be_visible()
        q('#sessionKeyProvider').select_option('openrouter')
        q('#sessionKeyValue').fill('sk-or-mock-key-1')
        q('#saveSessionKey').click()
        expect(q('#model')).to_have_value('openrouter/free')
        expect(q('#paid')).not_to_be_checked()
        workflows.append({'step': 'openrouter-default-free', 'status': 'PASS'})

        # 3. Configure Anthropic + OpenAI local catalog validation, enable paid capability, assign CEO & CTO
        q('#sessionKeyProvider').select_option('openai')
        q('#sessionKeyValue').fill('sk-oa-mock-key-1')
        q('#sessionOpenaiModels').fill('[{"id":"gpt-5.2","context_length":128000,"pricing":{"prompt":"0.000002","completion":"0.000010"}}]')
        q('#saveSessionKey').click()
        expect(q('#sessionKeyStatus')).to_contain_text('OpenAI: configured in session')
        q('#removeSessionKey').click()

        q('#sessionKeyProvider').select_option('anthropic')
        q('#sessionKeyValue').fill('sk-ant-mock-key-1')
        q('#saveSessionKey').click()
        q('#sessionAllowPaid').check()
        expect(q('#paid')).not_to_be_checked()
        q('#paid').check()

        q('#routeProvider').select_option('anthropic')
        q('#loadRouteModels').click()
        expect(q('#routeModel')).to_contain_text('claude-opus-5-5')
        q('#routeOfficer').select_option('alex')
        q('#routeModel').select_option('claude-opus-5-5')
        q('#saveRoute').click()
        q('#routeOfficer').select_option('adrian')
        q('#routeModel').select_option('claude-sonnet-5-5')
        q('#saveRoute').click()

        expect(q('#routeAssignments')).to_contain_text('Alex Mercer · anthropic / claude-opus-5-5')
        expect(q('#routeAssignments')).to_contain_text('Adrian Cross · anthropic / claude-sonnet-5-5')
        expect(q('#routeAssignments')).to_contain_text('Daniel Reed · Default: openrouter / openrouter/free')
        workflows.append({'step': 'multi-provider-assignments', 'status': 'PASS'})

        # 4. Save non-secret v2 preferences
        q('#saveInferenceProfile').click()
        expect(q('#inferenceProfileStatus')).to_contain_text('Assignments saved to workspace profile')
        if width == 1280:
            shot = evidence_dir / f'{width}x{height}-settings-configured.png'
            page.screenshot(path=str(shot))
            screenshots.append(shot.relative_to(ROOT).as_posix() if shot.is_relative_to(ROOT) else shot.name)

        # 5. Direct consultation (Daniel -> openrouter/free) & Council consultation (Alex Anthropic + Daniel OpenRouter)
        q('#nav-consult').click()
        q('#evidenceMode').uncheck()
        q('.officer[data-id="daniel"]').click()
        q('#prompt').fill('Assess cash runway for this fictional test.')
        q('#providerConsent').check()
        q('#send').click()
        expect(q('#messages')).to_contain_text('openrouter / meta/llama-3.3:free', timeout=8000)

        if mock.calls[start_call:] != [free]:
            raise AssertionError(f'Unexpected direct route at {width}x{height}')
        q('#mode').select_option('council')
        q('#inviteList input[value="daniel"]').check()
        q('#prompt').fill('Council review of cash and architecture.')
        expect(q('#providerConsent')).not_to_be_checked()
        expect(q('#send')).to_be_disabled()
        q('#providerConsent').check()
        q('#send').click()
        expect(q('#messages')).to_contain_text('anthropic / claude-opus-5-5', timeout=8000)
        shot = evidence_dir / (f'{width}x{height}-consult-mixed.png' if width == 1280 else f'{width}x{height}-mobile-consult.png')
        page.screenshot(path=str(shot))
        screenshots.append(shot.relative_to(ROOT).as_posix() if shot.is_relative_to(ROOT) else shot.name)
        workflows.append({'step': 'direct-and-mixed-council', 'status': 'PASS'})

        # 6. Remove Anthropic credential -> fail-closed (consultation blocked for Alex)
        q('#nav-settings').click()
        q('#sessionKeyProvider').select_option('anthropic')
        q('#removeSessionKey').click()
        q('#nav-consult').click()
        q('#mode').select_option('direct')
        q('.officer[data-id="alex"]').click()
        expect(q('#send')).to_be_disabled()
        workflows.append({'step': 'credential-removal-fail-closed', 'status': 'PASS'})

        # 7. Reset Adrian to global default
        q('#nav-settings').click()
        q('#routeOfficer').select_option('adrian')
        q('#clearRoute').click()
        expect(q('#routeAssignments')).to_contain_text('Adrian Cross · Default: openrouter / openrouter/free')
        q('#saveInferenceProfile').click()

        # 8. Restart Start-C-Suite.cmd on a DIFFERENT loopback port -> verify workspace-scoped v2 routing survives port change!
        stop_launcher(proc)
        time.sleep(0.3)
        app_port2 = free_port(exclude=app_port)
        proc, origin2 = start_launcher(profile_dir, app_port2, mock_port)
        page.unroute('**/*')
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin2 + '/') else (errors.append(r.request.url), r.abort()))
        page.goto(origin2)
        q('#listWorkspaces').click()
        expect(q('#savedWorkspaces')).to_contain_text(f'Fictional First-Use {width}')
        q('#nav-settings').click()
        expect(q('#sessionKeyStatus')).to_contain_text('OpenRouter: not configured')
        expect(q('#routeAssignments')).to_contain_text('Alex Mercer · anthropic / claude-opus-5-5 · validation required')
        expect(q('#paid')).not_to_be_checked()
        workflows.append({'step': 'cross-port-restart-persistence', 'initialPort': app_port, 'restartPort': app_port2, 'status': 'PASS'})

        # 9. Reset to default -> reload -> verify no stale override or paid consent survives
        q('#resetInferenceDefaults').click()
        expect(q('#routeAssignments')).to_contain_text('Alex Mercer · Default: openrouter / openrouter/free')
        page.reload()
        q('#nav-settings').click()
        expect(q('#routeAssignments')).to_contain_text('Alex Mercer · Default: openrouter / openrouter/free')
        expect(q('#paid')).not_to_be_checked()
        workflows.append({'step': 'factory-reset-durability', 'status': 'PASS'})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'Horizontal overflow at {width}x{height}'
        if mock.calls[start_call:] != [free, free, opus]:
            raise AssertionError(f'Unexpected direct or council routes at {width}x{height}')
        assert not errors, f'Unexpected browser errors/external requests: {errors}'
        return {'viewport': [width, height], 'workflows': workflows, 'screenshots': screenshots, 'unauthorizedRequests': len(errors)}
    finally:
        context.close()
        stop_launcher(proc)


def check_readme(browser, profile, mock, mock_port, width, height):
    """Exercise the visible no-key instructions, then reopen after a cold restart."""
    errors = []
    initial_calls = len(mock.calls)
    for attempt in range(3):
        proc, origin = start_launcher(profile, free_port(), mock_port)
        try:
            page = browser.new_page(viewport={'width': width, 'height': height}, service_workers='block')
            page.set_default_timeout(6000)
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else (errors.append(r.request.url), r.abort()))
            page.on('dialog', lambda dialog: dialog.accept())
            page.goto(origin)
            def click(name):
                page.get_by_role('button', name=name, exact=True).click()
            q = page.locator
            if attempt == 2:
                profile_data = page.request.get(origin + '/api/voice/profile').json()
                if json.loads(profile_data['profile'])['provider'] != 'none':
                    raise AssertionError('Disabled provider did not persist')
                q('#nav-settings').click()
                expect(q('#voiceProvider')).to_have_value('none')
                expect(q('#voiceConsent')).not_to_be_checked()
                expect(q('#voiceLoad')).to_be_disabled()
                page.close()
                continue
            if attempt == 0:
                click('Workspace')
                page.get_by_label('Company name', exact=True).fill('Example Company')
                page.get_by_label('Current context', exact=True).fill('Fictional onboarding exercise')
                click('Create saved workspace')
                expect(q('#roomName')).to_have_text('Example Company workspace')
                click('Documents')
                page.get_by_text('Paste text instead', exact=True).click()
                page.get_by_label('Source title', exact=True).fill('Example operating constraint')
                page.get_by_label('Source text', exact=True).fill('This fictional company has one engineer.')
                click('Add knowledge source')
                expect(q('#knowledgeList')).to_contain_text('Example operating constraint')
            click('Workspace')
            click('List saved workspaces')
            expect(q('#savedWorkspaces option')).to_have_count(2)
            q('#savedWorkspaces').select_option(index=1)
            click('Open selected workspace')
            expect(q('#roomName')).to_have_text('Example Company workspace')
            click('Workspace')
            expect(q('#context')).to_have_value('Fictional onboarding exercise')
            click('Documents')
            expect(q('#knowledgeList')).to_contain_text('Example operating constraint')
            click('Consult')
            q('#prompt').fill('Assess the staffing constraint.')
            expect(q('#send')).to_be_disabled()
            q('#nav-settings').click()
            expect(q('#voiceProvider')).to_have_value('browser-local-speech' if attempt else 'none')
            q('#voiceProvider').select_option('none' if attempt else 'browser-local-speech')
            click('Save voice profile')
            expect(q('#voiceProfileStatus')).to_contain_text('Voice profile saved')
            page.close()
        finally:
            stop_launcher(proc)
    if errors or len(mock.calls) != initial_calls:
        raise AssertionError(f'Unexpected no-key walkthrough activity: {errors}, calls={len(mock.calls)-initial_calls}')


def check_first_consult(browser, profile, mock, port, width, height):
    """Use the README example and default evidence controls without a provider account."""
    readme = (ROOT / 'README.md').read_text(encoding='utf-8')
    question = readme.split('### Consult your first executive', 1)[1].split('   > ', 1)[1].splitlines()[0]
    errors = []
    start = len(mock.calls)
    proc, origin = start_launcher(profile, free_port(), port)
    try:
        page = browser.new_page(viewport={'width': width, 'height': height}, service_workers='block')
        page.set_default_timeout(8000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else (errors.append(r.request.url), r.abort()))
        page.goto(origin)
        q = page.locator
        q('#nav-organization').click()
        page.get_by_label('Company name', exact=True).fill('Example Company')
        page.get_by_label('Current context', exact=True).fill('Fictional onboarding exercise')
        page.get_by_role('button', name='Start unsaved session', exact=True).click()
        q('#nav-settings').click()
        q('#sessionKeyProvider').select_option('openrouter')
        q('#sessionKeyValue').fill('sk-or-mock-key-1')
        page.get_by_role('button', name='Save key for session', exact=True).click()
        expect(q('#model')).to_have_value('openrouter/free')
        q('#nav-consult').click()
        q('.officer[data-id="alex"]').click()
        expect(q('#paid')).not_to_be_checked()
        expect(q('#providerConsent')).not_to_be_checked()
        expect(q('#evidenceMode')).to_be_checked()
        q('#prompt').fill(question)
        q('#send').click()
        expect(q('#messages')).to_contain_text('Synthetic first consultation')
        expect(q('#messages')).to_contain_text('openrouter / meta/llama-3.3:free')
        page.close()
        if errors or [c['requestedModel'] for c in mock.calls[start:]] != ['openrouter/free']:
            raise AssertionError(f'Unexpected first consultation activity: {errors}')
    finally:
        stop_launcher(proc)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', default=str(DEFAULT_EVIDENCE_DIR))
    args = parser.parse_args()
    evidence_dir = Path(args.out).resolve()
    evidence_dir.mkdir(parents=True, exist_ok=True)
    mock = MockProviderState()
    mock_port = free_port()
    httpd = ThreadingHTTPServer(('127.0.0.1', mock_port), make_handler(mock))
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    viewport_results = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, executable_path=os.getenv('C_SUITE_CHROMIUM') or None)
            browser_version = browser.version
            try:
                for width, height in [(1280, 900), (390, 844)]:
                    with tempfile.TemporaryDirectory(prefix='cs-consult-') as profile:
                        check_first_consult(browser, Path(profile), mock, mock_port, width, height)
                    with tempfile.TemporaryDirectory(prefix='cs-readme-') as profile:
                        check_readme(browser, Path(profile), mock, mock_port, width, height)
                    with tempfile.TemporaryDirectory(prefix=f'cs-first-use-{width}-') as tmp:
                        viewport_results.append(run_journey(browser, evidence_dir, Path(tmp), mock, mock_port, width, height))
            finally:
                browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()
    summary = {
        'schemaVersion': 2,
        'status': 'PASS',
        'sourceCommit': git_head(),
        'launcher': LAUNCHER,
        'browserVersion': browser_version,
        'scope': 'synthetic first-use browser qualification via the recorded launcher; does not establish live model quality or provider compatibility',
        'os': {'system': platform.system(), 'release': platform.release(), 'machine': platform.machine()},
        'viewports': [r['viewport'] for r in viewport_results],
        'results': viewport_results,
        'voiceProviderRestart': ['browser-local-speech', 'none'],
        'readmeWalkthrough': {'coldRestart': True, 'inferenceCalls': 0},
        'firstConsultation': 'OpenRouter mock, default evidence settings',
        'expectedCalls': 8,
        'observedCalls': len(mock.calls),
        'models': mock.calls,
        'persistence': {'crossPortRestartPreserved': True, 'resetClearedProfile': True},
        'credentialAndPaidIsolation': {'credentialsClearedOnRestart': True, 'paidCapabilitySeparateFromTurnConsent': True},
        'unauthorizedRequests': sum(r['unauthorizedRequests'] for r in viewport_results),
    }
    assert summary['observedCalls'] == summary['expectedCalls'], f"Expected {summary['expectedCalls']} mock calls, got {summary['observedCalls']}"
    (evidence_dir / 'first-use-receipt.json').write_text(json.dumps(summary, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
