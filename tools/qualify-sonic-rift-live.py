"""Live Sonic Rift voice qualification against the real local Kokoro host.

Requires the host started by Start-Sonic-Rift-Voice.cmd (127.0.0.1:8765, token in
local/sonic-rift/api-token). Consultation text comes from a loopback fixture
provider; speech is real Kokoro synthesis played through Microsoft Edge with
audio output enabled. Every page request outside the C-Suite origin is aborted
and recorded.

Prints BLOCKED (exit 2) when the host is not reachable.
"""
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
HOST = 'http://127.0.0.1:8765'
TOKEN_FILE = ROOT / 'local' / 'sonic-rift' / 'api-token'
EVIDENCE = ROOT / 'docs' / 'qualification' / 'evidence' / 'sonic-rift-voice' / 'live-receipt.json'
# Alex has no product default (am_adam is not permitted); the qualification assigns am_fenrir explicitly.
NINE = {'alex': 'am_fenrir', 'marcus': 'am_onyx', 'priya': 'af_nova', 'elena': 'af_bella', 'nadia': 'af_sky',
        'adrian': 'bm_george', 'morgan': 'af_sarah', 'daniel': 'am_michael', 'samira': 'bf_emma'}
SHORT = 'Fictional advisory: pilot the harbor ferry route for one quarter, then review the results.'
LONG = ' '.join(['Fictional advisory paragraph about the harbor ferry pilot, its staffing, its budget and its risks.'] * 30)

INSTRUMENT = r"""
(() => {
  const log = window.__voiceLog = [];
  let playing = 0;
  const speaker = () => document.querySelector('.officer[data-active-speaker="true"]')?.dataset.id ?? null;
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.__tracked) {
      this.__tracked = true;
      this.addEventListener('playing', () => { playing++; log.push({e: 'playing', t: performance.now(), concurrent: playing, speaker: speaker(), duration: this.duration}); });
      const done = kind => () => { if (this.__counted) return; this.__counted = true; playing--; log.push({e: kind, t: performance.now(), speaker: speaker()}); };
      this.addEventListener('ended', done('ended'));
      this.addEventListener('pause', () => { if (!this.ended) done('paused')(); });
      this.addEventListener('emptied', () => { if (!this.ended) done('paused')(); });
    }
    return origPlay.apply(this, arguments);
  };
  let frames = 0; const tick = () => { frames++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  window.__frames = () => frames;
})();
"""


def host_get(path, token):
    request = urllib.request.Request(HOST + path, headers={'Authorization': 'Bearer ' + token})
    return json.load(urllib.request.urlopen(request, timeout=3))


def fixture_handler(state):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def _json(self, payload):
            body = json.dumps(payload).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            if self.path == '/or/models':
                return self._json({'data': [{'id': 'openrouter/free', 'context_length': 128000, 'pricing': {'prompt': '0', 'completion': '0'}, 'architecture': {'input_modalities': ['text'], 'output_modalities': ['text']}}]})
            self.send_response(404)
            self.end_headers()

        def do_POST(self):
            raw = self.rfile.read(int(self.headers.get('Content-Length', '0'))).decode()
            if self.path != '/or/chat/completions':
                self.send_response(404)
                self.end_headers()
                return
            text = LONG if 'LONGFORM' in raw else SHORT
            state['completions'] += 1
            return self._json({'model': 'fixture:free', 'choices': [{'message': {'role': 'assistant', 'content': text}, 'finish_reason': 'stop'}], 'usage': {'prompt_tokens': 50, 'completion_tokens': 30, 'cost': 0}})

        do_GET_or = do_GET
    return Handler


def gpu_snapshot():
    out = subprocess.run(['nvidia-smi', '--query-compute-apps=pid,used_memory', '--format=csv,noheader,nounits'],
                         capture_output=True, text=True).stdout
    total = subprocess.run(['nvidia-smi', '--query-gpu=memory.used,utilization.gpu', '--format=csv,noheader,nounits'],
                           capture_output=True, text=True).stdout.strip()
    return {'apps': [line.strip() for line in out.splitlines() if line.strip()], 'usedMiBAndUtil': total}


def host_remote_connections():
    script = ("$p=(Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue).OwningProcess;"
              "Get-NetTCPConnection -OwningProcess $p -ErrorAction SilentlyContinue | "
              "Where-Object { $_.RemoteAddress -notin @('127.0.0.1','::1','0.0.0.0','::') } | Measure-Object | "
              "Select-Object -ExpandProperty Count")
    return int(subprocess.run(['powershell', '-NoProfile', '-Command', script], capture_output=True, text=True).stdout.strip() or 0)


def host_ready(token):
    try:
        return host_get('/v1/health', token)['status'] == 'ready'
    except Exception:
        return False


def stop_host():
    script = "Stop-Process -Id (Get-NetTCPConnection -LocalPort 8765 -State Listen).OwningProcess -Confirm:$false"
    subprocess.run(['powershell', '-NoProfile', '-Command', script], check=True, capture_output=True)


def start_host():
    home = Path(os.environ.get('SONIC_RIFT_HOME', r'C:\dev\mythologiq\sonic-rift\sr-main'))
    python = home / 'engines' / 'kokoro' / '.venv' / 'Scripts' / 'python.exe'
    log = open(ROOT / 'local' / 'sonic-rift' / f'host-{int(time.time())}.log', 'ab')
    subprocess.Popen([str(python), '-I', str(ROOT / 'tools' / 'sonic-rift-kokoro-host.py'), '--sonic-rift', str(home), '--token-file', str(TOKEN_FILE)],
                     stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                     creationflags=subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW)


def wait(predicate, timeout, page):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = predicate()
        if value:
            return value
        page.wait_for_timeout(50)
    return None


def main():
    token = os.environ.get('SONIC_RIFT_API_TOKEN', '').strip() or (TOKEN_FILE.read_text().strip() if TOKEN_FILE.exists() else '')
    try:
        health = host_get('/v1/health', token)
    except Exception as error:
        print(json.dumps({'status': 'BLOCKED', 'reason': f'Sonic Rift host unavailable on {HOST}: {type(error).__name__}'}))
        return 2
    results = {'host': {k: health.get(k) for k in ('model', 'device', 'engine', 'voices')}, 'checks': {}}
    checks = results['checks']
    stats0 = health['stats']
    fixture = {'completions': 0}
    httpd = ThreadingHTTPServer(('127.0.0.1', 0), fixture_handler(fixture))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    fixture_url = f'http://127.0.0.1:{httpd.server_address[1]}'
    with tempfile.TemporaryDirectory(prefix='cs-sr-live-') as tmp:
        env = {**os.environ, 'PORT': '0', 'C_SUITE_DB_PATH': str(Path(tmp) / 'w.sqlite'), 'C_SUITE_ALLOW_LOOPBACK_MOCKS': '1',
               'C_SUITE_OPENROUTER_BASE_URL': fixture_url + '/or', 'OPENROUTER_API_KEY': 'sk-or-fixture',
               'ALLOW_PAID_MODELS': '0', 'C_SUITE_OPENROUTER_FREE_ONLY': '1'}
        env.pop('C_SUITE_SONIC_RIFT_TOKEN', None)
        server = subprocess.Popen(['node', 'src/server.mjs'], cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        try:
            origin = None
            for _ in range(80):
                line = server.stdout.readline()
                if 'C-Suite boardroom: ' in line:
                    origin = line.split('C-Suite boardroom: ', 1)[1].strip()
                    break
            assert origin, 'C-Suite server did not start'
            external, speech_requests, page_errors = [], [], []
            with sync_playwright() as p:
                browser = p.chromium.launch(channel='msedge', headless=False, args=['--autoplay-policy=no-user-gesture-required'])
                context = browser.new_context(viewport={'width': 1280, 'height': 900}, service_workers='block')
                context.add_init_script(INSTRUMENT)
                page = context.new_page()
                page.set_default_timeout(15000)
                page.on('pageerror', lambda e: page_errors.append(str(e)))
                page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') or r.request.url.startswith('blob:') or r.request.url.startswith('data:') else (external.append(r.request.url), r.abort()))
                page.on('request', lambda r: speech_requests.append({'t': time.monotonic(), 'voice': json.loads(r.post_data or '{}').get('voice')}) if r.url.endswith('/api/voice/sonic-rift/speech') else None)
                log = lambda: page.evaluate('window.__voiceLog')
                q = page.locator
                page.goto(origin)
                q('#org').fill('Fictional Harbor Holdings')
                q('#context').fill('Fictional ferry operator used for voice qualification.')
                q('#createWorkspace').click()
                expect(q('#roomName')).to_contain_text('Fictional Harbor Holdings')

                # Configure with token through the UI; without it the host must refuse.
                q('#nav-settings').click()
                q('#voiceProvider').select_option('sonic-rift-local')
                q('#sonicRiftEndpoint').fill(HOST)
                q('#saveSonicRiftConfig').click()
                q('#loadSonicRift').click()
                expect(q('#error')).to_contain_text('401')
                checks['refusedWithoutToken'] = True
                q('#sonicRiftToken').fill(token)
                q('#saveSonicRiftConfig').click()
                expect(q('#sonicRiftStatus')).to_contain_text('Bearer token held in server memory')
                assert q('#sonicRiftToken').input_value() == ''
                q('#loadSonicRift').click()
                expect(q('#sonicRiftStatus')).to_contain_text('Connected · 1 model(s), 27 voice(s)')
                assert q('#sr-voice-alex option[value="am_adam"]').count() == 0
                checks['blockedVoiceOffered'] = False
                q('#applyKokoroDefaults').click()
                expect(q('#sr-voice-alex')).to_have_value('')
                q('#sr-voice-alex').select_option(NINE['alex'])
                q('#saveVoiceProfile').click()
                expect(q('#voiceProfileStatus')).to_contain_text('Voice profile saved')
                assigned = {a: q('#sr-voice-' + a).input_value() for a in NINE}
                assert assigned == NINE, assigned
                checks['assignments'] = assigned

                # Individual previews: real synthesis + playback per executive.
                previews = []
                for officer, voice in NINE.items():
                    start_index = len(log())
                    t0 = time.monotonic()
                    q('#sonicRiftVoiceProfiles button').nth(list(NINE).index(officer)).click()
                    played = wait(lambda: [e for e in log()[start_index:] if e['e'] == 'playing'], 15, page)
                    ttfa = time.monotonic() - t0
                    ended = wait(lambda: [e for e in log()[start_index:] if e['e'] in ('ended', 'paused')], 20, page)
                    assert played and ended, f'preview {officer} did not play'
                    previews.append({'officer': officer, 'voice': speech_requests[-1]['voice'], 'timeToPlayingSec': round(ttfa, 3), 'audioSec': round(played[0]['duration'], 2)})
                    assert speech_requests[-1]['voice'] == voice
                checks['previews'] = previews

                # Enable voice for consultations.
                q('#nav-consult').click()
                q('#voiceSetup summary').click()
                q('#voiceLoad').click()
                expect(q('#voiceStatus')).to_contain_text('Sonic Rift voices loaded')
                q('#voiceConsent').check()
                q('#voiceEnable').click()
                expect(q('#voiceStatus')).to_contain_text('Voice enabled')
                q('#evidenceMode').uncheck()

                # Direct consultation with Alex.
                start_index = len(log())
                q('#mode').select_option('direct')
                q('#prompt').fill('Should we pilot the ferry route?')
                q('#send').click()
                played = wait(lambda: [e for e in log()[start_index:] if e['e'] == 'ended'], 30, page)
                assert played, 'direct consultation did not play'
                direct = [e for e in log()[start_index:] if e['e'] == 'playing']
                checks['direct'] = {'speaker': direct[0]['speaker'], 'voice': speech_requests[-1]['voice']}
                assert direct[0]['speaker'] == 'alex' and speech_requests[-1]['voice'] == NINE['alex']

                # Sequential council playback with the 3D boardroom active.
                q('#presentation3d').click()
                page.wait_for_timeout(1500)
                f0, t0 = page.evaluate('window.__frames()'), time.monotonic()
                page.wait_for_timeout(3000)
                idle_fps = (page.evaluate('window.__frames()') - f0) / (time.monotonic() - t0)
                q('#presentationWorkspace').click()
                q('#mode').select_option('council')
                for officer in ('daniel', 'priya', 'adrian'):
                    q(f'#inviteList input[value="{officer}"]').check()
                start_index, req_index = len(log()), len(speech_requests)
                q('#prompt').fill('Council view on the ferry pilot?')
                q('#send').click()
                expect(q('#messages')).to_contain_text(SHORT, timeout=30000)
                q('#presentation3d').click()
                f0, t0 = page.evaluate('window.__frames()'), time.monotonic()
                gpu_during = None
                done = None
                deadline = time.monotonic() + 60
                while time.monotonic() < deadline:
                    entries = log()[start_index:]
                    if gpu_during is None and any(e['e'] == 'playing' for e in entries):
                        gpu_during = gpu_snapshot()
                    if len([e for e in entries if e['e'] == 'ended']) >= 4:
                        done = entries
                        break
                    page.wait_for_timeout(100)
                busy_fps = (page.evaluate('window.__frames()') - f0) / (time.monotonic() - t0)
                assert done, f'council playback incomplete: {log()[start_index:]}'
                plays = [e for e in done if e['e'] == 'playing']
                checks['council'] = {'order': [e['speaker'] for e in plays], 'voices': [r['voice'] for r in speech_requests[req_index:]],
                                     'maxConcurrent': max(e['concurrent'] for e in plays), 'fpsIdle3d': round(idle_fps, 1),
                                     'fps3dDuringSynthesisAndPlayback': round(busy_fps, 1), 'gpuDuringPlayback': gpu_during, 'hostGpu': host_get('/v1/health', token).get('gpu')}
                assert checks['council']['maxConcurrent'] == 1
                assert sorted(checks['council']['order']) == sorted(['alex', 'daniel', 'priya', 'adrian'])
                for e, r in zip(plays, speech_requests[req_index:]):
                    assert NINE[e['speaker']] == r['voice'], (e, r)
                q('#presentationWorkspace').click()

                # Stop during playback.
                start_index = len(log())
                q('#prompt').fill('Council follow-up on staffing?')
                q('#send').click()
                assert wait(lambda: [e for e in log()[start_index:] if e['e'] == 'playing'], 30, page)
                t0 = page.evaluate('performance.now()')
                q('#voiceStop').click()
                stopped = wait(lambda: [e for e in log()[start_index:] if e['e'] == 'paused'], 5, page)
                page.wait_for_timeout(1500)
                after = [e for e in log()[start_index:] if e['e'] == 'playing']
                checks['stopDuringPlayback'] = {'pauseLatencyMs': round(stopped[0]['t'] - t0, 1) if stopped else None, 'playsAfterStop': len(after) - 1}
                assert stopped and len(after) == 1, (checks, log()[start_index:])

                # Cancel during synthesis (long reply), then confirm the host released the slot.
                q('#mode').select_option('direct')
                before = host_get('/v1/health', token)['stats']
                req_index = len(speech_requests)
                q('#prompt').fill('LONGFORM briefing please')
                q('#send').click()
                assert wait(lambda: len(speech_requests) > req_index, 30, page)
                page.wait_for_timeout(150)
                t0 = time.monotonic()
                q('#voiceStop').click()
                released = wait(lambda: host_get('/v1/health', token)['status'] == 'ready' and host_get('/v1/health', token)['stats'], 10, page)
                checks['cancelDuringSynthesis'] = {'slotReleasedSec': round(time.monotonic() - t0, 3),
                                                   'hostCancelledDelta': released['cancelled'] - before['cancelled'],
                                                   'hostCompletedDelta': released['completed'] - before['completed']}
                assert checks['cancelDuringSynthesis']['hostCancelledDelta'] == 1, checks['cancelDuringSynthesis']

                # Mute: replies arrive but nothing is synthesized.
                q('#voiceMute').click()
                req_index = len(speech_requests)
                q('#prompt').fill('Muted check.')
                q('#send').click()
                page.wait_for_timeout(3000)
                checks['muteSuppressesSynthesis'] = len(speech_requests) == req_index
                assert checks['muteSuppressesSynthesis']
                q('#voiceMute').click()

                def enable_voice():
                    if q('#voiceDisable').is_enabled():
                        q('#voiceDisable').click()
                    q('#voiceSetup').evaluate('d => { d.open = true }')
                    q('#voiceLoad').click()
                    expect(q('#voiceStatus')).to_contain_text('Sonic Rift voices loaded')
                    q('#voiceConsent').check()
                    q('#voiceEnable').click()
                    expect(q('#voiceStatus')).to_contain_text('Voice enabled')

                # Real service failure: stop the host, consult (text must still arrive), restart, recover.
                page.once('dialog', lambda d: d.accept())
                q('#reset').click()
                expect(q('#messages')).not_to_contain_text('Muted check.')
                q('#mode').select_option('direct')
                enable_voice()
                stop_host()
                q('#prompt').fill('Failure check.')
                q('#send').click()
                expect(q('#voiceStatus')).to_contain_text('Local voice failed. Text remains available.', timeout=15000)
                expect(q('#messages')).to_contain_text('Failure check.')
                restart_started = time.monotonic()
                start_host()
                assert wait(lambda: host_ready(token), 120, page), 'host did not restart'
                checks['hostRestartSec'] = round(time.monotonic() - restart_started, 1)
                enable_voice()
                start_index = len(log())
                q('#prompt').fill('Recovery check.')
                q('#send').click()
                checks['recoveredPlayback'] = bool(wait(lambda: [e for e in log()[start_index:] if e['e'] == 'ended'], 30, page))
                assert checks['recoveredPlayback'], (q('#voiceStatus').inner_text(), q('#error').inner_text(), speech_requests[-3:], log()[start_index:])

                # Disable.
                q('#voiceDisable').click()
                req_index = len(speech_requests)
                q('#prompt').fill('Disabled check.')
                q('#send').click()
                page.wait_for_timeout(3000)
                checks['disableSuppressesSynthesis'] = len(speech_requests) == req_index
                assert checks['disableSuppressesSynthesis']

                checks['maxConcurrentOverall'] = max([e['concurrent'] for e in log() if e['e'] == 'playing'] or [0])
                assert checks['maxConcurrentOverall'] == 1
                context.close()
                browser.close()
            stats1 = host_get('/v1/health', token)['stats']
            results.update({
                'status': 'PASS' if not external and not page_errors else 'FAIL',
                'externalPageRequests': external, 'pageErrors': page_errors,
                'hostRemoteConnections': host_remote_connections(),
                'hostStatsSinceRestart': stats1,
                'fixtureCompletions': fixture['completions'],
                'scope': 'real Kokoro-82M synthesis on the local GPU, audio played through Microsoft Edge (standalone, not WebView2); consultation text from a loopback fixture provider; human audibility judgement is the owner\'s',
                'date': time.strftime('%Y-%m-%d'),
            })
            EVIDENCE.parent.mkdir(parents=True, exist_ok=True)
            EVIDENCE.write_text(json.dumps(results, indent=2) + '\n', encoding='utf-8')
            print(json.dumps(results, indent=2))
            return 0 if results['status'] == 'PASS' else 1
        finally:
            server.terminate()
            server.wait(timeout=8)
            httpd.shutdown()


if __name__ == '__main__':
    sys.exit(main())
