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
    expect(q('#voiceLoad')).to_be_disabled()
    q('#nav-settings').click()
    q('#voiceProvider').select_option('browser-local-speech')
    q('#nav-consult').click()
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
    # A council stays silent until explicitly played, then reads in order.
    q('#voiceOnDemand').check()
    q('#voiceConsent').check()
    q('#voiceEnable').click()
    q('#mode').select_option('council')
    q('#inviteList input[value="daniel"]').check()
    submit('Fictional manual council')
    expect(q('#voicePlay')).to_be_enabled()
    assert len(page.evaluate('fixtureSpeech.calls'))==4
    expect(q('#voiceTest')).to_be_disabled()
    q('#voicePlay').press('Enter')
    expect(q('#voiceStop')).to_be_focused()
    expect(q('#voicePlay')).to_be_disabled()
    assert page.evaluate('fixtureSpeech.calls.at(-1).voice')==q('#voice-daniel').input_value()
    page.evaluate('fixtureSpeech.speaking=false;fixtureSpeech.current.onend()')
    expect(q('#voiceStatus')).to_contain_text('Alex Mercer')
    assert page.evaluate('fixtureSpeech.calls.at(-1).voice')==q('#voice-alex').input_value()
    q('#voiceStop').press('Space')
    expect(q('#voiceMute')).to_be_focused()
    assert not page.evaluate('fixtureSpeech.speaking')
    submit('Fictional discard')
    expect(q('#voicePlay')).to_be_enabled()
    q('#voiceMute').click()
    q('#voiceMute').click()
    expect(q('#voicePlay')).to_be_disabled()
    assert len(page.evaluate('fixtureSpeech.calls'))==6
    # Test the enabled queue without a provider call or any workspace content.
    calls_before_test=log.read_text()
    q('#voiceTest').press('Enter')
    expect(q('#voiceStop')).to_be_focused()
    assignments=q('#voiceProfiles select').evaluate_all('els=>els.map(e=>[e.getAttribute("aria-label").slice(0,-6),e.value])')
    assert len(assignments)==9
    for index,(name,voice) in enumerate(assignments):
        page.wait_for_function('n=>fixtureSpeech.calls.length===n',arg=7+index)
        expect(q('#voiceStatus')).to_have_attribute('aria-live','off')
        expect(q('#voiceStatus')).to_contain_text('This is '+name+'.')
        call=page.evaluate('fixtureSpeech.calls.at(-1)')
        assert call['voice']==voice and call['text']=='This is '+name+'. This is a local voice test.'
        page.evaluate('fixtureSpeech.speaking=false;fixtureSpeech.current.onend()')
    expect(q('#voiceMute')).to_be_focused()
    expect(q('#voiceTest')).to_be_enabled()
    expect(q('#voiceStatus')).to_have_attribute('aria-live','polite')
    q('#voiceTest').press('Space')
    expect(q('#voiceStop')).to_be_focused()
    page.wait_for_function('fixtureSpeech.calls.length===16')
    q('#voiceStop').press('Enter')
    expect(q('#voiceTest')).to_be_enabled()
    expect(q('#voiceMute')).to_be_focused()
    assert not page.evaluate('fixtureSpeech.speaking')
    assert len(page.evaluate('fixtureSpeech.calls'))==16
    assert log.read_text()==calls_before_test
    expect(q('#messages')).not_to_contain_text('This is a local voice test.')
    q('#voiceDisable').click()
    q('#voicePanel summary').click()
    expect(q('#voiceProfiles select')).to_have_count(9)
    q('#nav-settings').click()
    q('#voiceProvider').select_option('none')
    q('#nav-consult').click()
    expect(q('#voiceProfiles select')).to_have_count(0)
    expect(q('#voiceLoad')).to_be_disabled()
    expect(q('#voiceConsent')).not_to_be_checked()
    q('#nav-settings').click()
    q('#voiceProvider').select_option('browser-local-speech')
    q('#nav-consult').click()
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
