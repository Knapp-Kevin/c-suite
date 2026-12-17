"""Local W1 browser test with the repository's in-process provider emulator."""
import json
import os
import socket
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def journey(browser, origin, log, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height), service_workers='block')
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))

    def local_only(route):
        if route.request.url.startswith(origin + '/'):
            return route.continue_()
        errors.append(route.request.url)
        route.abort()

    page.route('**/*', local_only)
    page.goto(origin)
    q = page.locator
    captures = os.getenv('C_SUITE_SYNTHETIC_CAPTURE_DIR')
    def capture(name, target):
        if captures:
            Path(captures).mkdir(parents=True, exist_ok=True)
            q(target).screenshot(path=str(Path(captures) / f'{width}x{height}-{name}.png'))
    expect(q('#model')).to_have_value('fixture:free')
    q('#org').fill(f'Harbor {width}')
    q('#context').fill('Fictional shipping cooperative')
    q('#createWorkspace').click()
    expect(q('#roomName')).to_have_text(f'Harbor {width} workspace')
    q('#nav-knowledge').click()
    q('#knowledgeTitle').fill('Harbor forecast')
    q('#knowledgeBody').fill('Fictional harbor forecast for planning')
    q('#addKnowledge').click()
    expect(q('#knowledgeList')).to_contain_text('Principal-supplied')
    q('#nav-consult').click()

    def submit(message):
        q('#prompt').fill(message)
        if q('#providerConsent').is_enabled():
            q('#providerConsent').check()
        q('#send').click()

    before = log.read_text()
    # W2 projection shares the same roster, draft, and meeting state.
    expect(q('.officer')).to_have_count(9)
    q('#prompt').fill('Retain this fictional draft')
    q('#presentationConference').focus()
    page.keyboard.press('Enter')
    expect(q('#presentationConference')).to_be_focused()
    expect(q('#view-consult')).to_have_attribute('data-presentation', 'conference')
    expect(q('#prompt')).to_have_value('Retain this fictional draft')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert q('.officer img').evaluate_all('(images) => images.length === 9 && images.every(i => i.complete && i.naturalWidth > 0)')
    q('#presentationWorkspace').click()
    assert log.read_text() == before
    submit('HOLD_FOR_CANCEL')
    expect(q('#stopMeeting')).to_be_enabled()
    deadline = time.monotonic() + 5
    while log.read_text() == before and time.monotonic() < deadline:
        page.wait_for_timeout(25)
    expect(q('.officer[data-active-speaker="true"]')).to_have_count(1)
    expect(q('.officer[data-active-speaker="true"]')).to_contain_text('Alex')
    q('#presentationConference').click()
    expect(q('.officer[data-active-speaker="true"]')).to_contain_text('Alex')
    expect(q('#stopMeeting')).to_be_enabled()
    assert log.read_text() == before + 'call\n'
    expect(q('#conferenceStop')).to_be_enabled()
    capture('conference', '#view-consult')
    q('#conferenceStop').click()
    expect(q('#status')).to_have_text('Meeting cancelled')
    expect(q('#conferenceStop')).to_be_hidden()
    assert log.read_text() == before + 'call\nabort\n'
    q("#includeKnowledge").check()
    q('#artifactMode').check()
    submit('W1_DOCUMENT_FIXTURE harbor forecast')
    expect(q('#messages')).to_contain_text('Synthetic executive answer')
    q('#nav-artifacts').click()
    expect(q('#artifactList')).to_contain_text('Review the harbor forecast.')
    q('#nav-consult').click()
    expect(q('#view-consult')).to_have_attribute('data-presentation', 'conference')
    expect(q('#messages')).to_contain_text('Synthetic executive answer')
    q('#presentationWorkspace').click()
    q("#includeKnowledge").check()
    q('#artifactMode').uncheck()

    def drop_response(route):
        response = route.fetch()
        assert response.ok
        route.abort()

    page.route(origin + '/api/meeting', drop_response, times=1)
    submit('Test a lost response')
    expect(q('#recoverMeeting')).to_be_visible()
    messages = q('#messages').inner_text()
    records = []
    for _ in range(2):
        with page.expect_response(origin + '/api/meeting/replay'):
            q('#recoverMeeting').click()
        expect(q('#recoveryView')).to_contain_text('completed')
        expect(q('#recoverMeeting')).to_be_enabled()
        records.append(q('#recoveryView pre').inner_text())
        assert q('#messages').inner_text() == messages
    assert records[0] == records[1] and 'Synthetic executive answer' in records[0]
    with page.expect_download() as download:
        q('#export').click()
    data = json.loads(download.value.path().read_text())
    assert len(data['artifacts']) == len(data['knowledge']) == 1
    doc, source = data['artifacts'][0], data['knowledge'][0]
    assert doc['organizationId'] == data['workspace']['id']
    assert doc['officerId'] == 'alex' and doc['status'] == 'draft'
    assert doc['sourceRefs'] == [dict(kind='document', sourceId=source['id'], revision=1)]
    assert source['revision'] == 1 and source['title'] == 'Harbor forecast'
    recovered = json.loads(records[0])
    assert recovered['errors'] == [] and recovered['results'][0]['id'] == 'alex'
    assert recovered['persistence']['organizationId'] == data['workspace']['id']
    assert log.read_text() == before + 'call\nabort\ncall\ncall\n'
    # Deterministic scenario workflow stays isolated from saved advice and inference.
    q('#nav-artifacts').click()
    q('summary', has_text='Create a hypothetical scenario').click()
    q('#scenarioStart').fill('2027-01')
    q('#scenarioMonths').fill('3')
    q('#scenarioOpening').fill('100')
    q('#scenarioReceipts').fill('50')
    q('#scenarioPayments').fill('60')
    q('#scenarioBasis').fill('Fictional principal assumptions')
    q('#scenarioCreate').click()
    expect(q('#scenarioResult')).to_contain_text('closing cash $70.00')
    primary = q('#scenarioPrimary').input_value()
    q('#scenarioDecline').fill('100')
    q('#scenarioCreate').click()
    expect(q('#scenarioResult')).to_contain_text('closing cash -$80.00')
    adverse = q('#scenarioPrimary').input_value()
    assert primary != adverse
    q('#scenarioPrimary').select_option(primary)
    q('#scenarioCompare').select_option(adverse)
    q('#scenarioView').click()
    expect(q('#scenarioResult')).to_contain_text('Comparison closing cash difference: -$150.00')
    expect(q('#scenarioResult')).to_contain_text('First negative closing cash in month 2')
    expect(q('#scenarioResult')).to_contain_text('Fictional principal assumptions')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    capture('comparison', '#scenarioResult')
    with page.expect_download() as scenario_download:
        q('#scenarioExport').click()
    scenario_data = json.loads(scenario_download.value.path().read_text())
    assert scenario_data['hypothetical'] is True
    assert scenario_data['organizationId'] == data['workspace']['id']
    assert [r['result']['closingCash'] for r in scenario_data['scenarios']] == [7000, -8000]
    assert log.read_text() == before + 'call\nabort\ncall\ncall\n'
    q('#nav-organization').click()
    q('#org').fill(f'Isolated {width}')
    page.once('dialog', lambda dialog: dialog.accept())
    q('#createWorkspace').click()
    expect(q('#roomName')).to_have_text(f'Isolated {width} workspace')
    q('#nav-artifacts').click()
    expect(q('#scenarioResult')).to_be_empty()
    q('#scenarioList').click()
    expect(q('#scenarioPrimary option')).to_have_count(1)
    expect(q('#scenarioExport')).to_be_disabled()
    q('#nav-organization').click()
    q('#listWorkspaces').click()
    q('#savedWorkspaces').select_option(data['workspace']['id'])
    q('#openWorkspace').click()
    expect(q('#roomName')).to_have_text(f'Harbor {width} workspace')
    q('#nav-artifacts').click()
    q('#scenarioList').click()
    expect(q('#scenarioPrimary option')).to_have_count(3)
    q('#scenarioPrimary').select_option(primary)
    q('#scenarioCompare').select_option(adverse)
    q('#scenarioView').click()
    expect(q('#scenarioResult')).to_contain_text('Comparison closing cash difference: -$150.00')
    assert log.read_text() == before + 'call\nabort\ncall\ncall\n'
    assert not errors, errors
    page.close()
    print(width, height, 'PASS')


def main():
    if not __debug__:
        raise RuntimeError('Assertions required')
    with tempfile.TemporaryDirectory() as tmp, socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
        sock.close()
        origin = f'http://127.0.0.1:{port}'
        log = Path(tmp) / 'calls'
        log.touch()
        env = dict(PATH=os.environ['PATH'], PORT=str(port), OPENROUTER_API_KEY='fictional',
                   ALLOW_PAID_MODELS='0', C_SUITE_DB_PATH=str(Path(tmp) / 'test.sqlite'),
                   C_SUITE_FIXTURE_LOG=str(log))
        server = subprocess.Popen(['node', '--import', './tests/fixtures/replay-provider.mjs',
                                   'src/server.mjs'], cwd=ROOT, env=env)
        try:
            for _ in range(100):
                if server.poll() is not None:
                    raise RuntimeError('Server failed')
                try:
                    with urllib.request.urlopen(origin + '/api/config', timeout=1):
                        break
                except OSError:
                    time.sleep(.05)
            else:
                raise RuntimeError('Startup timeout')
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv('C_SUITE_CHROMIUM'))
                for size in [(1280, 900), (390, 844)]:
                    journey(browser, origin, log, *size)
                browser.close()
        finally:
            server.terminate()
            server.wait(timeout=5)


if __name__ == '__main__':
    main()
