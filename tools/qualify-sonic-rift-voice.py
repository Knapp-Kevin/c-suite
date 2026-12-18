"""Browser qualification for Sonic Rift local neural voice + 3D boardroom active-speaker sync."""
import json
import os
import socket
import struct
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE_DIR = ROOT / 'docs' / 'qualification' / 'evidence' / 'sonic-rift-voice'

KOKORO_VOICES = [
    'am_adam', 'am_onyx', 'af_nova', 'af_bella', 'af_sky',
    'bm_george', 'af_sarah', 'am_michael', 'bf_emma',
    'af_heart', 'bf_alice', 'bm_daniel', 'bm_lewis',
]  # am_adam is served by the mock but must never be offered by C-Suite


def make_wav_bytes(duration_sec=0.25, sample_rate=16000):
    num_samples = int(duration_sec * sample_rate)
    data_size = num_samples * 2
    header = struct.pack(
        '<4sI4s4sIHHIIHH4sI',
        b'RIFF', 36 + data_size, b'WAVE',
        b'fmt ', 16, 1, 1, sample_rate, sample_rate * 2, 2, 16,
        b'data', data_size,
    )
    return header + (b'\x00\x00' * num_samples)


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


class MockState:
    def __init__(self):
        self.speech_calls = []
        self.fail_speech = False
        self.wav = make_wav_bytes(0.25)


def make_sonic_rift_handler(mock: MockState):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args):
            return

        def do_GET(self):
            if self.path == '/v1/health':
                body = json.dumps({'ok': True, 'model': 'hexgrad/Kokoro-82M', 'busy': False}).encode('utf-8')
            elif self.path == '/v1/models':
                body = json.dumps({'object': 'list', 'data': [{'id': 'hexgrad/Kokoro-82M', 'backend': 'kokoro'}]}).encode('utf-8')
            elif self.path == '/v1/voices':
                body = json.dumps({'object': 'list', 'data': [{'id': v, 'name': v, 'language': 'en'} for v in KOKORO_VOICES]}).encode('utf-8')
            else:
                self.send_response(404)
                self.end_headers()
                return
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(body)

        def do_POST(self):
            length = int(self.headers.get('Content-Length', '0'))
            payload = json.loads(self.rfile.read(length).decode('utf-8'))
            if self.path == '/v1/audio/speech':
                if mock.fail_speech:
                    self.send_response(503)
                    self.end_headers()
                    return
                mock.speech_calls.append({'voice': payload.get('voice'), 'model': payload.get('model'), 'stream': payload.get('stream'), 'input': payload.get('input')})
                self.send_response(200)
                self.send_header('Content-Type', 'audio/wav')
                self.send_header('Content-Length', str(len(mock.wav)))
                self.send_header('X-Audio-Watermark', 'perth')
                self.end_headers()
                self.wfile.write(mock.wav)
                return
            if self.path == '/or/models':
                body = json.dumps({'data': [{'id': 'openrouter/free', 'context_length': 128000, 'pricing': {'prompt': '0', 'completion': '0'}, 'architecture': {'input_modalities': ['text'], 'output_modalities': ['text']}}]}).encode('utf-8')
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(body)
                return
            if self.path == '/or/chat/completions':
                body = json.dumps({
                    'model': 'fixture:free',
                    'choices': [{'message': {'role': 'assistant', 'content': 'Synthetic advisory response.'}, 'finish_reason': 'stop'}],
                    'usage': {'prompt_tokens': 50, 'completion_tokens': 12, 'cost': 0},
                }).encode('utf-8')
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(body)
                return
            self.send_response(404)
            self.end_headers()

        def do_GET_or(self):
            pass

    # Override do_GET to also serve /or/models
    orig_get = Handler.do_GET

    def combined_get(self):
        if self.path == '/or/models':
            body = json.dumps({'data': [{'id': 'openrouter/free', 'context_length': 128000, 'pricing': {'prompt': '0', 'completion': '0'}, 'architecture': {'input_modalities': ['text'], 'output_modalities': ['text']}}]}).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(body)
            return
        orig_get(self)

    Handler.do_GET = combined_get
    return Handler


def run_viewport(browser, origin, sr_url, mock: MockState, width: int, height: int):
    context = browser.new_context(viewport={'width': width, 'height': height}, service_workers='block')
    page = context.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.route('**/*', lambda r: r.continue_() if (r.request.url.startswith(origin + '/') or r.request.url.startswith('blob:')) else (errors.append(r.request.url), r.abort()))
    q = page.locator

    try:
        page.goto(origin)
        page.evaluate("document.querySelectorAll('details.optional-tools').forEach(d=>d.open=true)")
        q('#org').fill(f'Sonic Rift Org {width}')
        q('#context').fill('Voice qualification workspace')
        q('#createWorkspace').click()
        expect(q('#roomName')).to_contain_text(f'Sonic Rift Org {width}')

        # Configure Sonic Rift in Runtime settings
        q('#nav-settings').click()
        expect(q('#voiceProvider')).to_be_enabled()
        q('#voiceProvider').select_option('sonic-rift-local')
        expect(q('#sonicRiftConfigBox')).to_be_visible()
        q('#sonicRiftEndpoint').fill(sr_url)
        q('#saveSonicRiftConfig').click()
        q('#loadSonicRift').click()
        expect(q('#sonicRiftStatus')).to_contain_text('Connected · 1 model(s), 12 voice(s)')
        assert q('#sr-voice-alex option[value="am_adam"]').count() == 0
        q('#applyKokoroDefaults').click()
        expect(q('#sr-voice-alex')).to_have_value('bm_lewis')
        q('#saveVoiceProfile').click()
        expect(q('#voiceProfileStatus')).to_contain_text('Voice profile saved')

        # Preview Alex
        before_calls = len(mock.speech_calls)
        q('#sonicRiftVoiceProfiles button').first.click()
        deadline = time.monotonic() + 5
        while len(mock.speech_calls) == before_calls and time.monotonic() < deadline:
            page.wait_for_timeout(50)
        assert len(mock.speech_calls) > before_calls
        assert mock.speech_calls[-1]['voice'] == 'bm_lewis'

        # Enable Sonic Rift voice in Consult & 3D Boardroom
        q('#nav-consult').click()
        q('#voiceSetup summary').click()
        q('#voiceLoad').click()
        expect(q('#voiceStatus')).to_contain_text('Sonic Rift voices loaded')
        q('#voiceConsent').check()
        q('#voiceEnable').click()
        expect(q('#voiceStatus')).to_contain_text('Voice enabled for new completed replies')

        # Run council consultation (Alex + Daniel) -> sequential voice playback
        before_calls = len(mock.speech_calls)
        q('#evidenceMode').uncheck()
        q('#mode').select_option('council')
        q('#inviteList input[value="daniel"]').check()
        q('#prompt').fill('Brief board check.')
        q('#send').click()
        expect(q('#messages')).to_contain_text('Synthetic advisory response.', timeout=8000)
        deadline = time.monotonic() + 6
        while len(mock.speech_calls) < before_calls + 2 and time.monotonic() < deadline:
            page.wait_for_timeout(50)
        recent = mock.speech_calls[before_calls:]
        assert any(c['voice'] == 'am_michael' for c in recent), f'Missing Daniel voice: {recent}; voiceStatus={q("#voiceStatus").inner_text()}'
        assert any(c['voice'] == 'bm_lewis' for c in recent), f'Missing Alex voice: {recent}; voiceStatus={q("#voiceStatus").inner_text()}'

        # Outage fail-closed without breaking text workspace
        mock.fail_speech = True
        q('#mode').select_option('direct')
        q('#prompt').fill('Outage check.')
        q('#send').click()
        expect(q('#voiceStatus')).to_contain_text('Local voice failed. Text remains available.', timeout=6000)
        mock.fail_speech = False
        assert not errors, f'Unexpected errors/external requests: {errors}'
        return {'viewport': [width, height], 'status': 'PASS', 'externalRequests': len(errors)}
    finally:
        context.close()


def main():
    EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)
    mock = MockState()
    mock_port = free_port()
    httpd = ThreadingHTTPServer(('127.0.0.1', mock_port), make_sonic_rift_handler(mock))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    sr_url = f'http://127.0.0.1:{mock_port}'

    with tempfile.TemporaryDirectory(prefix='cs-sr-browser-') as tmp:
        srv = subprocess.Popen(
            ['node', 'src/server.mjs'],
            cwd=ROOT,
            env={
                **os.environ,
                'PORT': '0',
                'C_SUITE_DB_PATH': str(Path(tmp) / 'w.sqlite'),
                'C_SUITE_ALLOW_LOOPBACK_MOCKS': '1',
                'C_SUITE_OPENROUTER_BASE_URL': f'{sr_url}/or',
                'OPENROUTER_API_KEY': 'sk-or-fixture',
                'ALLOW_PAID_MODELS': '0',
                'C_SUITE_OPENROUTER_FREE_ONLY': '1',
            },
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        try:
            origin = None
            for _ in range(80):
                line = srv.stdout.readline()
                if 'C-Suite boardroom: ' in line:
                    origin = line.split('C-Suite boardroom: ', 1)[1].strip()
                    break
            assert origin, 'Server did not start'
            results = []
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True, args=['--autoplay-policy=no-user-gesture-required', '--mute-audio'])
                try:
                    for w, h in [(1280, 900), (390, 844)]:
                        results.append(run_viewport(browser, origin, sr_url, mock, w, h))
                finally:
                    browser.close()
            receipt = {
                'status': 'PASS',
                'scope': 'synthetic Sonic Rift loopback API in headless Chromium; live RTX 5070 Ti audible run remains separate',
                'results': results,
                'speechCallsObserved': len(mock.speech_calls),
            }
            (EVIDENCE_DIR / 'sonic-rift-voice-receipt.json').write_text(json.dumps(receipt, indent=2) + '\n', encoding='utf-8')
            print(json.dumps(receipt, indent=2))
        finally:
            srv.terminate()
            srv.wait(timeout=8)
            httpd.shutdown()
            httpd.server_close()


if __name__ == '__main__':
    main()
