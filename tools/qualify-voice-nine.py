"""Keyboard-driven check of "Test all nine voices" against the real local Kokoro host.

Requires the host started by Start-Sonic-Rift-Voice.cmd. No inference key, model call or business
text is used. Speech is real synthesis played through Microsoft Edge. What a person hears, and how a
screen reader behaves alongside it, stay outside this receipt.

Prints BLOCKED (exit 2) when the host is not reachable.
"""
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('live', ROOT / 'tools' / 'qualify-sonic-rift-live.py')
live = importlib.util.module_from_spec(spec)
spec.loader.exec_module(live)
NINE, HOST, wait = live.NINE, live.HOST, live.wait
EVIDENCE = ROOT / 'docs' / 'qualification' / 'evidence' / 'sonic-rift-voice' / 'nine-voices-receipt.json'
EXTRA = r"""
(() => {
  window.__synth = 0;
  if (window.speechSynthesis) { const s = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { window.__synth++; return s(u); }; }
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    this.addEventListener('playing', () => { (window.__rates = window.__rates || []).push(this.playbackRate); }, {once: true});
    return play.apply(this, arguments);
  };
})();
"""


def main():
    token = os.environ.get('SONIC_RIFT_API_TOKEN', '').strip() or (live.TOKEN_FILE.read_text().strip() if live.TOKEN_FILE.exists() else '')
    try:
        health = live.host_get('/v1/health', token)
    except Exception as error:
        print(json.dumps({'status': 'BLOCKED', 'reason': f'Sonic Rift host unavailable on {HOST}: {type(error).__name__}'}))
        return 2
    checks = {}
    with tempfile.TemporaryDirectory(prefix='cs-nine-', ignore_cleanup_errors=True) as tmp:
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith(('OPENROUTER_', 'ANTHROPIC_', 'C_SUITE_', 'ALLOW_PAID'))}
        env.update({'PORT': '0', 'C_SUITE_DB_PATH': str(Path(tmp) / 'w.sqlite'), 'ALLOW_PAID_MODELS': '0'})
        server = subprocess.Popen(['node', 'src/server.mjs'], cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        try:
            origin = None
            for _ in range(80):
                line = server.stdout.readline()
                if 'C-Suite boardroom: ' in line:
                    origin = line.split('C-Suite boardroom: ', 1)[1].strip()
                    break
            assert origin, 'C-Suite server did not start'
            external, speech, errors = [], [], []
            fail = {'on': False}
            with sync_playwright() as p:
                browser = p.chromium.launch(channel='msedge', headless=False, args=['--autoplay-policy=no-user-gesture-required'])

                def session():
                    context = browser.new_context(viewport={'width': 1280, 'height': 900}, service_workers='block')
                    context.add_init_script(live.INSTRUMENT)
                    context.add_init_script(EXTRA)
                    page = context.new_page()
                    page.set_default_timeout(15000)
                    page.on('pageerror', lambda e: errors.append(str(e)))

                    def route(r):
                        url = r.request.url
                        if not (url.startswith(origin + '/') or url.startswith(('blob:', 'data:'))):
                            external.append(url)
                            return r.abort()
                        if fail['on'] and url.endswith('/api/voice/sonic-rift/speech'):
                            return r.fulfill(status=502, content_type='application/json', body='{"error":"Local voice host unavailable"}')
                        return r.continue_()
                    page.route('**/*', route)
                    page.on('request', lambda r: speech.append(json.loads(r.post_data or '{}')) if r.url.endswith('/api/voice/sonic-rift/speech') else None)
                    page.goto(origin)
                    return context, page

                context, page = session()
                q = page.locator
                log = lambda: page.evaluate('window.__voiceLog')
                focus = lambda: page.evaluate('document.activeElement?.id || document.activeElement?.tagName')
                status = lambda: q('#voiceStatus').inner_text()

                def key(selector, name):
                    q(selector).focus()
                    assert q(selector).evaluate('e => e === document.activeElement'), (selector, focus())
                    page.keyboard.press(name)

                def quiet(seconds, since):
                    page.wait_for_timeout(int(seconds * 1000))
                    return [e for e in log()[since:] if e['e'] == 'playing']

                q('#org').fill('Fictional Harbor Holdings')
                q('#context').fill('Fictional ferry operator used for voice qualification.')
                q('#createWorkspace').click()
                expect(q('#roomName')).to_contain_text('Fictional Harbor Holdings')
                q('#nav-settings').click()
                q('#voiceProvider').select_option('sonic-rift-local')
                q('#sonicRiftEndpoint').fill(HOST)
                q('#sonicRiftToken').fill(token)
                q('#saveSonicRiftConfig').click()
                q('#loadSonicRift').click()
                expect(q('#sonicRiftStatus')).to_contain_text('Connected')
                q('#applyKokoroDefaults').click()
                q('#saveVoiceProfile').click()
                expect(q('#voiceProfileStatus')).to_contain_text('Voice profile saved')
                assert {a: q('#sr-voice-' + a).input_value() for a in NINE} == NINE
                names = page.evaluate("fetch('/api/config').then(r => r.json()).then(c => Object.fromEntries(c.agents.map(a => [a.id, a.name])))")
                order = list(names)
                assert sorted(order) == sorted(NINE), order

                def enable():
                    if not q('#voiceLoad').is_visible():
                        key('#voiceSetup > summary', 'Enter')
                    q('#voiceLoad').focus()
                    page.keyboard.press('Enter')
                    expect(q('#voiceStatus')).to_contain_text('Sonic Rift voices loaded')
                    if not q('#voiceOnDemand').is_checked():
                        key('#voiceOnDemand', 'Space')
                    key('#voiceConsent', 'Space')
                    assert q('#voiceConsent').is_checked()
                    key('#voiceEnable', 'Enter')
                    expect(q('#voiceStatus')).to_contain_text('Voice enabled')

                q('#nav-consult').click()
                # Permission denial: without consent nothing can be enabled or synthesized.
                key('#voiceSetup > summary', 'Enter')
                q('#voiceLoad').focus()
                page.keyboard.press('Enter')
                expect(q('#voiceStatus')).to_contain_text('Sonic Rift voices loaded')
                before = len(speech)
                refused = q('#voiceEnable').is_disabled()
                if not refused:
                    key('#voiceEnable', 'Enter')
                    page.wait_for_timeout(500)
                assert q('#voiceTest').is_disabled() and len(speech) == before
                checks['withoutConsent'] = {'enableDisabled': refused, 'testDisabled': True, 'speechRequests': 0}
                enable()

                # Reachable by Tab alone from the enable control.
                q('#voiceEnable').focus()
                tabs = 0
                while focus() != 'voiceTest' and tabs < 12:
                    page.keyboard.press('Tab')
                    tabs += 1
                assert focus() == 'voiceTest', focus()
                checks['tabStopsFromEnableToTest'] = tabs

                # Enter: all nine, in order, one at a time, caption and highlight matching.
                i0, r0 = len(log()), len(speech)
                page.keyboard.press('Enter')
                assert focus() == 'voiceStop', focus()
                seen, samples = 0, []
                deadline = time.monotonic() + 150
                while time.monotonic() < deadline:
                    entries = log()[i0:]
                    plays = [e for e in entries if e['e'] == 'playing']
                    if len(plays) > seen:
                        samples.append({'speaker': plays[seen]['speaker'], 'caption': status(), 'ariaLive': q('#voiceStatus').get_attribute('aria-live'),
                                        'highlighted': page.evaluate("[...document.querySelectorAll('.officer[data-active-speaker=\"true\"]')].map(e => e.dataset.id)"),
                                        'audioSec': round(plays[seen]['duration'], 2)})
                        seen += 1
                    if seen == 9 and len([e for e in entries if e['e'] in ('ended', 'paused')]) >= 9 and q('#voiceStop').is_disabled():
                        break
                    page.wait_for_timeout(40)
                entries = log()[i0:]
                assert [s['speaker'] for s in samples] == order, samples
                for s in samples:
                    assert s['highlighted'] == [s['speaker']], s
                    assert s['caption'] == 'Voice test · This is ' + names[s['speaker']] + '. This is a local voice test.', s
                    assert s['ariaLive'] == 'off', s
                assert [r['voice'] for r in speech[r0:]] == [NINE[o] for o in order]
                assert max(e.get('concurrent', 0) for e in entries) == 1
                assert all(e['e'] == 'ended' for e in entries if e['e'] != 'playing'), 'a sample was cut short'
                assert focus() == 'voiceMute', focus()
                assert q('#voiceStatus').get_attribute('aria-live') == 'polite'
                checks['enterPlaysAllNine'] = {'samples': samples, 'maxConcurrent': 1, 'focusAfterCompletion': 'voiceMute', 'statusLiveAfter': 'polite'}

                # Space on Stop mid-sample: silence at once, nobody follows, focus on Mute.
                i0, r0 = len(log()), len(speech)
                key('#voiceTest', 'Enter')
                wait(lambda: len([e for e in log()[i0:] if e['e'] == 'playing']) >= 2, 40, page)
                page.wait_for_timeout(400)
                assert focus() == 'voiceStop'
                t0 = page.evaluate('performance.now()')
                page.keyboard.press('Space')
                stopped = wait(lambda: [e for e in log()[i0:] if e['e'] == 'paused'], 3, page)
                assert stopped, 'Stop did not silence playback'
                n_play, n_req = len([e for e in log()[i0:] if e['e'] == 'playing']), len(speech)
                page.wait_for_timeout(5000)
                assert len([e for e in log()[i0:] if e['e'] == 'playing']) == n_play == 2
                assert len(speech) <= n_req + 0 and focus() == 'voiceMute', (len(speech), n_req, focus())
                assert not page.evaluate("document.querySelector('.officer[data-active-speaker=\"true\"]')")
                checks['spaceOnStop'] = {'silencedAfterMs': round(stopped[0]['t'] - t0, 1), 'laterSpeakers': 0, 'focus': 'voiceMute'}

                # Mute mid-sample, then unmute: nothing is replayed.
                i0 = len(log())
                key('#voiceTest', 'Space')
                wait(lambda: [e for e in log()[i0:] if e['e'] == 'playing'], 20, page)
                page.wait_for_timeout(300)
                key('#voiceMute', 'Enter')
                assert wait(lambda: [e for e in log()[i0:] if e['e'] == 'paused'], 3, page), 'Mute did not silence playback'
                expect(q('#voiceStatus')).to_contain_text('Voice muted')
                assert q('#voiceTest').is_disabled()
                i1, r1 = len(log()), len(speech)
                assert not quiet(4, i1)
                key('#voiceMute', 'Enter')
                assert not quiet(4, i1) and len(speech) == r1
                assert not q('#voiceTest').is_disabled()
                checks['muteThenUnmute'] = {'spaceStartsTest': True, 'playsWhileMuted': 0, 'replayedAfterUnmute': 0, 'synthesisRequestsAfterMute': 0}

                # Speed.
                options = q('#voiceRate option').evaluate_all('o => o.map(x => x.value)')
                current = q('#voiceRate').input_value()
                other = [o for o in options if o != current][-1]
                key('#voiceSetup > summary', 'Enter')          # speed sits in the setup group, closed while voice runs
                q('#voiceRate').focus()
                q('#voiceRate').select_option(other)
                page.evaluate('window.__rates = []')
                i0, r0 = len(log()), len(speech)
                key('#voiceTest', 'Enter')
                wait(lambda: [e for e in log()[i0:] if e['e'] == 'playing'], 20, page)
                rates = page.evaluate('window.__rates')
                sent = {k: v for k, v in speech[r0].items() if k in ('speed', 'rate')}
                key('#voiceStop', 'Enter')
                page.wait_for_timeout(600)
                assert (rates and abs(rates[0] - float(other)) < 1e-6) or any(abs(float(v) - float(other)) < 1e-6 for v in sent.values()), (rates, sent, other)
                checks['speed'] = {'from': current, 'to': other, 'playbackRate': rates[:1], 'requestFields': sent}
                q('#voiceRate').select_option(current)

                # Disable clears consent and stops synthesis.
                key('#voiceDisable', 'Enter')
                assert not q('#voiceConsent').is_checked() and q('#voiceTest').is_disabled()
                r1, i1 = len(speech), len(log())
                assert not quiet(2, i1) and len(speech) == r1
                checks['disable'] = {'consentCleared': True, 'focus': focus(), 'testDisabled': True}

                # Local service failure: text stays, consent drops, nothing remote or built-in speaks.
                enable()
                fail['on'] = True
                i0 = len(log())
                key('#voiceTest', 'Enter')
                expect(q('#voiceStatus')).to_contain_text('Local voice failed. Text remains available.')
                assert not q('#voiceConsent').is_checked()
                assert not quiet(3, i0) and page.evaluate('window.__synth') == 0 and not external
                fail['on'] = False
                r1, i1 = len(speech), len(log())
                enable()
                assert not quiet(4, i1) and len(speech) == r1, 'discarded speech was replayed after recovery'
                i0 = len(log())
                key('#voiceTest', 'Enter')
                first = wait(lambda: [e for e in log()[i0:] if e['e'] == 'playing'], 20, page)
                assert first and first[0]['speaker'] == order[0]
                key('#voiceStop', 'Space')
                checks['serviceFailure'] = {'notice': True, 'consentCleared': True, 'browserSpeechCalls': 0, 'externalRequests': 0,
                                            'replayedAfterRecovery': 0, 'recoveredFirstSpeaker': first[0]['speaker']}

                # A second browser session starts without consent or voice.
                context2, page2 = session()
                page2.locator('#nav-consult').click()
                isolated = page2.evaluate("({consent: document.getElementById('voiceConsent').checked, test: document.getElementById('voiceTest').disabled, log: window.__voiceLog.length})")
                assert isolated == {'consent': False, 'test': True, 'log': 0}, isolated
                checks['secondSession'] = isolated
                context2.close()
                context.close()
                browser.close()
            result = {'status': 'PASS' if not external and not errors else 'FAIL', 'host': {k: health.get(k) for k in ('model', 'device', 'engine')},
                      'assignments': NINE, 'checks': checks, 'externalPageRequests': external, 'pageErrors': errors,
                      'scope': 'real Kokoro synthesis played through Microsoft Edge (standalone, not WebView2), driven by keyboard events; '
                               'audibility and screen-reader coexistence are not established here',
                      'date': time.strftime('%Y-%m-%d')}
            EVIDENCE.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8', newline='\n')
            print(json.dumps(result, indent=2))
            return 0 if result['status'] == 'PASS' else 1
        finally:
            server.terminate()
            server.wait(timeout=10)


if __name__ == '__main__':
    sys.exit(main())
