"""Local W1 browser test with the repository's in-process provider emulator."""
import json
import os
import re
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
    page.evaluate("document.querySelectorAll('details.optional-tools').forEach(d=>d.open=true)")
    q = page.locator
    captures = os.getenv('C_SUITE_SYNTHETIC_CAPTURE_DIR')
    def capture(name, target):
        if captures:
            Path(captures).mkdir(parents=True, exist_ok=True)
            q(target).screenshot(path=str(Path(captures) / f'{width}x{height}-{name}.png'))
    q('#nav-settings').click()
    expect(q('#model')).to_have_value('')
    q('#model').select_option('fixture:free')
    expect(q('#model')).to_have_value('fixture:free')
    q('#nav-organization').click()
    q('#org').fill(f'Harbor {width}')
    q('#context').fill('Fictional shipping cooperative')
    q('#createWorkspace').click()
    expect(q('#roomName')).to_have_text(f'Harbor {width} workspace')
    q('#nav-knowledge').click()
    q('#knowledgeFile').set_input_files({'name':'Harbor forecast.txt','mimeType':'text/plain','buffer':b'Fictional harbor forecast for planning'})
    expect(q('#knowledgeFileStatus')).to_contain_text('Added Harbor forecast')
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
    # Explicit executive challenge prepares an unsent, text-only draft.
    page.once('dialog', lambda dialog: dialog.accept())
    q('#scenarioChallenge').click()
    expect(q('#chatTitle')).to_have_text('Daniel Reed')
    expect(q('#prompt')).to_have_value(re.compile('Challenge these HYPOTHETICAL'))
    assert primary in q('#prompt').input_value() and adverse in q('#prompt').input_value()
    assert not q('#artifactMode').is_checked()
    assert log.read_text() == before + 'call\nabort\ncall\ncall\n'
    q('#send').click()
    expect(q('#messages')).to_contain_text('Synthetic executive answer')
    assert log.read_text() == before + 'call\nabort\ncall\ncall\ncall\n'
    with page.expect_download() as challenge_download:
        q('#export').click()
    challenge_data=json.loads(challenge_download.value.path().read_text())
    assert len(challenge_data['artifacts']) == 1
    # Seeded historical forecast was created before its completed month.
    q('#nav-organization').click()
    q('#listWorkspaces').click()
    historical=q('#savedWorkspaces option').filter(has_text=f'Historical {width}')
    expect(historical).to_have_count(1)
    q('#savedWorkspaces').select_option(historical.get_attribute('value'))
    page.once('dialog', lambda dialog: dialog.accept())
    q('#openWorkspace').click()
    expect(q('#roomName')).to_have_text(f'Historical {width} workspace')
    q('#nav-artifacts').click()
    q('#scenarioList').click()
    expect(q('#scenarioPrimary option')).to_have_count(2)
    q('#scenarioPrimary').select_option(index=1)
    q('#scenarioView').click()
    expect(q('#scenarioResult')).to_contain_text('closing cash $70.00')
    q('#scenarioRetrospectPanel summary').click()
    q('#scenarioActualMonth').fill('1')
    q('#scenarioActualAmount').fill('-0.25')
    q('#scenarioActualSource').select_option(index=1)
    q('#scenarioActualNote').fill('Fictional evidence attestation')
    page.once('dialog', lambda dialog: dialog.accept())
    q('#scenarioActualSave').click()
    expect(q('#scenarioStatus')).to_contain_text('Principal-attested actual saved')
    expect(q('#scenarioResult')).to_contain_text('principal-attested-unverified')
    expect(q('#scenarioResult')).to_contain_text('actual -$0.25')
    expect(q('#scenarioResult')).to_contain_text('variance -$90.25')
    expect(q('#scenarioResult')).to_contain_text('closing cash $70.00')
    q('#scenarioActualMonth').fill('1')
    q('#scenarioActualAmount').fill('8.25')
    q('#scenarioActualSource').select_option(index=1)
    q('#scenarioActualNote').fill('Fictional correction')
    page.once('dialog', lambda dialog: dialog.accept())
    q('#scenarioActualSave').click()
    expect(q('#scenarioResult')).to_contain_text('actual $8.25')
    expect(q('#scenarioResult')).to_contain_text('actual -$0.25')
    assert log.read_text() == before + 'call\nabort\ncall\ncall\ncall\n'
    capture('retrospective', '#scenarioResult')
    assert not errors, errors
    page.close()
    print(width, height, 'PASS')


def voice_journey(browser, origin, log, width, height):
    # Browser UI and actual HTTP/inference-emulation workflow; speech hardware is simulated.
    page = browser.new_page(viewport=dict(width=width, height=height), service_workers='block')
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    def local_only(route):
        if route.request.url.startswith(origin + '/'):
            route.continue_()
        else:
            errors.append(route.request.url)
            route.abort()
    page.route('**/*', local_only)
    page.add_init_script("""
      const voices=Array.from({length:9},(_,i)=>({voiceURI:'local-'+i,name:'Fixture local '+i,lang:'en-US',localService:true}));
      voices.push({voiceURI:'remote',name:'Remote fixture',lang:'en-US',localService:false});
      const speech={voices,calls:[],speaking:false,pending:false,getVoices(){return this.voices},
        speak(u){if(this.speaking)throw Error('Overlap');this.calls.push({voice:u.voice.voiceURI,text:u.text,rate:u.rate});this.current=u;this.speaking=true},
        cancel(){this.speaking=false;const u=this.current;this.current=null;u?.onerror?.({error:'canceled'})},
        fail(){this.speaking=false;const u=this.current;this.current=null;u?.onerror?.({error:'not-allowed'})}};
      Object.defineProperty(window,'speechSynthesis',{value:speech});
      Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}}});
      window.fixtureSpeech=speech;
    """)
    page.goto(origin)
    page.evaluate("document.querySelectorAll('details.optional-tools').forEach(d=>d.open=true)")
    q=page.locator
    q('#nav-settings').click()
    expect(q('#model')).to_have_value('')
    q('#model').select_option('fixture:free')
    expect(q('#model')).to_have_value('fixture:free')
    q('#nav-organization').click()
    q('#org').fill(f'Voice fixture {width}')
    q('#createWorkspace').click()
    expect(q('#roomName')).to_have_text(f'Voice fixture {width} workspace')
    q('#voicePanel summary').click()
    q('#voiceLoad').click()
    expect(q('#voiceProfiles select')).to_have_count(9)
    expect(q('#voiceProfiles option[value="remote"]')).to_have_count(0)
    expect(q('#voiceEnable')).to_be_disabled()
    q('#voice-alex').select_option('local-4')
    q('#voiceConsent').check()
    q('#voiceRate').select_option('1.25')
    q('#voiceEnable').click()
    expect(q('#voiceStatus')).to_contain_text('Voice enabled')
    before=log.read_text()
    def submit(text):
        q('#prompt').fill(text)
        q('#send').click()
    submit('Fictional voice test')
    expect(q('#voiceStatus')).to_contain_text('Alex Mercer')
    assert page.evaluate('fixtureSpeech.calls')==[dict(voice='local-4',text='Synthetic executive answer',rate=1.25)]
    assert log.read_text()==before+'call\n'
    q('#voiceMute').click()
    expect(q('#voiceStatus')).to_have_text('Voice muted')
    assert not page.evaluate('fixtureSpeech.speaking')
    submit('Fictional muted reply')
    expect(q('#send')).to_be_enabled()
    assert len(page.evaluate('fixtureSpeech.calls'))==1
    q('#voiceMute').click()
    expect(q('#voiceStatus')).to_contain_text('Voice enabled')
    submit('Fictional local speech denial')
    expect(q('#voiceStatus')).to_contain_text('Alex Mercer')
    page.evaluate('fixtureSpeech.fail()')
    expect(q('#voiceStatus')).to_contain_text('Local voice failed')
    assert len(page.evaluate('fixtureSpeech.calls'))==2
    expect(q('#messages')).to_contain_text('Synthetic executive answer')
    q('#voicePanel summary').click()
    q('#voiceLoad').click()
    expect(q('#voiceProfiles select')).to_have_count(9)
    q('#voiceConsent').check()
    q('#voiceEnable').click()
    submit('Fictional stop test')
    expect(q('#voiceStatus')).to_contain_text('Alex Mercer')
    q('#voiceStop').click()
    expect(q('#voiceStatus')).to_contain_text('Voice enabled')
    assert not page.evaluate('fixtureSpeech.speaking')
    submit('Fictional navigation test')
    expect(q('#voiceStatus')).to_contain_text('Alex Mercer')
    q('#nav-artifacts').click()
    assert not page.evaluate('fixtureSpeech.speaking')
    q('#nav-consult').click()
    expect(q('#voiceConsent')).not_to_be_checked()
    expect(q('#voiceEnable')).to_be_disabled()
    submit('Fictional silent reply')
    expect(q('#send')).to_be_enabled()
    assert len(page.evaluate('fixtureSpeech.calls'))==4
    assert log.read_text()==before+'call\n'*6
    q('#voicePanel summary').click()
    captures=os.getenv('C_SUITE_SYNTHETIC_CAPTURE_DIR')
    if captures:
        Path(captures).mkdir(parents=True,exist_ok=True)
        q('#voicePanel').screenshot(path=str(Path(captures)/f'{width}x{height}-voice.png'))
    # No local voices available: explicit catalog reload identifies the blocker.
    page.evaluate("fixtureSpeech.voices=fixtureSpeech.voices.filter(v=>!v.localService)")
    q('#voiceLoad').click()
    expect(q('#voiceStatus')).to_contain_text('No local speech voice available')
    expect(q('#voiceEnable')).to_be_disabled()
    assert not errors, errors
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.close()
    print(width,height,'VOICE UI PASS (simulated speech engine)')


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
        allow = {'PATH', 'HOME', 'USERPROFILE', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'TMPDIR', 'APPDATA', 'LOCALAPPDATA', 'LANG', 'LC_ALL'}
        env = {k: v for k, v in os.environ.items() if k.upper() in allow}
        env.update(PORT=str(port), OPENROUTER_API_KEY='fictional',
                   ALLOW_PAID_MODELS='0', C_SUITE_LOCAL_VOICE='1', C_SUITE_DB_PATH=str(Path(tmp) / 'test.sqlite'),
                   C_SUITE_FIXTURE_LOG=str(log))
        # Seed two fictional historical records through the real WorkspaceStore.
        # Only fixture construction uses the internal clock seam.
        subprocess.run(['node', '--input-type=module', '-e', """
          import {WorkspaceStore} from './src/workspace-store.mjs';
          const s=new WorkspaceStore(process.env.C_SUITE_DB_PATH);
          for(const width of [1280,390]){
            const o=s.create('Historical '+width,'Fictional retrospective fixture').organization;
            s.addKnowledge(o.id,1,'Fictional statement','Fictional actual amount subject to correction');
            s.scenarios.clock=()=>new Date('2020-01-15T00:00:00Z');
            const a=value=>({value,unit:'USD-cent',provenance:'Fictional historical assumptions'});
            s.scenarios.create(o.id,1,'2020-02',{kind:'hypothetical-cashflow-v1',months:3,assumptions:{openingCash:a(10000),monthlyReceipts:a(5000),monthlyPayments:a(6000)},receiptDeclineBps:0,paymentIncreaseBps:0});
          }
          s.close();
        """],cwd=ROOT,env=env,check=True)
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
                    voice_journey(browser, origin, log, *size)
                browser.close()
        finally:
            server.terminate()
            server.wait(timeout=5)


if __name__ == '__main__':
    main()
