"""Headless host for Sonic Rift's local speech API with the Kokoro-82M engine.

Run with the Python of Sonic Rift's Kokoro engine environment
(<sonic-rift>/engines/kokoro/.venv). It serves Sonic Rift's own LocalApiServer
(GET /v1/health, /v1/models, /v1/voices; POST /v1/audio/speech) on 127.0.0.1
without the desktop GUI, so C-Suite can use Kokoro preset voices.

Boundaries:
- Loopback only, bearer token required (SONIC_RIFT_API_TOKEN or --token-file).
- Offline: Hugging Face and transformers are forced offline; weights must
  already be in the local cache.
- One synthesis at a time; a second request gets 503.
- Text is never logged; each WAV is written to a private temporary file and
  deleted after it is sent.
- If the client disconnects, synthesis stops at the next Kokoro chunk
  boundary and the generation slot is released.
"""

import argparse
import glob
import importlib.util
import os
import re
import select
import socket
import sys
import tempfile
import threading
import time
import wave

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"

MODEL_REPO = "hexgrad/Kokoro-82M"
MODEL_ID = "Kokoro-82M"
MODEL_ALIASES = {None, "", MODEL_REPO.lower(), MODEL_ID.lower(), "kokoro", "tts-1", "tts-1-hd"}
SAMPLE_RATE = 24000
LANGUAGES = {"a": ("a", "US English"), "b": ("b", "UK English")}
TOKEN_PATTERN = re.compile(r"^[A-Za-z0-9_-]{32,128}$")
MAX_TEXT = 16000

_local = threading.local()


def load_local_api(sonic_rift):
    path = os.path.join(sonic_rift, "this_voice_thing", "integrations", "local_api.py")
    if not os.path.isfile(path):
        raise SystemExit(f"Sonic Rift local API not found at {path}")
    spec = importlib.util.spec_from_file_location("sonic_rift_local_api", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def client_gone():
    """True when the current request's client has closed its connection."""
    conn = getattr(_local, "conn", None)
    if conn is None:
        return False
    try:
        readable, _, _ = select.select([conn], [], [], 0)
        if not readable:
            return False
        return conn.recv(1, socket.MSG_PEEK) == b""
    except (OSError, ValueError):
        return True


def pid_alive(pid):
    """True if a process with this id is running (Windows and POSIX)."""
    if os.name == "nt":
        import ctypes
        handle = ctypes.windll.kernel32.OpenProcess(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
        if not handle:
            return False
        code = ctypes.c_ulong()
        ctypes.windll.kernel32.GetExitCodeProcess(handle, ctypes.byref(code))
        ctypes.windll.kernel32.CloseHandle(handle)
        return code.value == 259  # STILL_ACTIVE
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def voice_label(voice):
    prefix, _, name = voice.partition("_")
    gender = {"f": "female", "m": "male"}.get(prefix[1:2], "")
    return name.replace("_", " ").title(), LANGUAGES[prefix[0]][1] + (", " + gender if gender else "")


class KokoroBackend:
    def __init__(self, api_module, log):
        import torch
        from huggingface_hub import snapshot_download
        from kokoro import KModel, KPipeline

        self.api = api_module
        self.log = log
        self.torch = torch
        root = snapshot_download(MODEL_REPO, allow_patterns=["*.pth", "config.json", "voices/*.pt"],
                                 local_files_only=True)
        weights = sorted(glob.glob(os.path.join(root, "*.pth")))
        if not weights:
            raise SystemExit("Kokoro-82M weights are not in the local Hugging Face cache.")
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        model = KModel(repo_id=MODEL_REPO, config=os.path.join(root, "config.json"), model=weights[-1])
        self.model = model.to(self.device).eval()
        self.voice_paths = {
            os.path.splitext(os.path.basename(p))[0]: p
            for p in glob.glob(os.path.join(root, "voices", "*.pt"))
            if os.path.basename(p)[:1] in LANGUAGES and os.path.basename(p)[1:2] in ("f", "m")
        }
        self.pipelines = {code: KPipeline(lang_code=code, repo_id=MODEL_REPO, model=self.model)
                          for code in LANGUAGES}
        self.lock = threading.Lock()
        self.busy = False
        self.tmpdir = tempfile.mkdtemp(prefix=f"sonic-rift-kokoro-{os.getpid()}-")
        self.stats = {"requests": 0, "completed": 0, "cancelled": 0}

    # --- LocalApiServer backend interface ---

    def health(self):
        return {"status": "busy" if self.busy else "ready", "model": MODEL_ID, "device": self.device,
                "engine": "kokoro", "host": "headless (C-Suite)", "voices": len(self.voice_paths),
                "stats": dict(self.stats),
                "gpu": self.gpu_memory(),
                "endpoints": ["GET /v1/health", "GET /v1/models", "GET /v1/voices",
                              "POST /v1/audio/speech (OpenAI-compatible, buffered WAV)"]}

    def gpu_memory(self):
        if self.device != "cuda":
            return None
        mib = 1024 * 1024
        return {"allocatedMiB": round(self.torch.cuda.memory_allocated() / mib),
                "reservedMiB": round(self.torch.cuda.memory_reserved() / mib),
                "peakAllocatedMiB": round(self.torch.cuda.max_memory_allocated() / mib)}

    def models(self):
        return [{"id": MODEL_ID, "object": "model", "repo_id": MODEL_REPO, "engine": "Kokoro",
                 "capability": "preset", "streaming": False, "loaded": True, "downloaded": True,
                 "installed": True}]

    def voices(self):
        rows = []
        for voice in sorted(self.voice_paths):
            name, language = voice_label(voice)
            rows.append({"id": voice, "name": name, "language": language, "kind": "built-in",
                         "engine": "kokoro"})
        return rows

    def synthesize(self, request):
        ApiError = self.api.ApiError
        model = request.get("model")
        if (str(model).strip().lower() if model is not None else None) not in MODEL_ALIASES:
            raise ApiError(404, f"No model called {model!r}. See GET /v1/models.", "not_found")
        if request.get("format") != "WAV":
            raise ApiError(400, "This host returns WAV only; use response_format=\"wav\".")
        voice = str(request.get("voice") or "").strip()
        if voice not in self.voice_paths:
            raise ApiError(404, f"No voice called {voice!r}. See GET /v1/voices.", "not_found")
        speed = request.get("speed")
        try:
            speed = 1.0 if speed in (None, "") else float(speed)
        except (TypeError, ValueError):
            raise ApiError(400, "speed must be a number.")
        if not 0.5 <= speed <= 2.0:
            raise ApiError(400, "speed must be between 0.5 and 2.0.")
        text = request["text"]
        if len(text) > MAX_TEXT:
            raise ApiError(400, f"input must be at most {MAX_TEXT} characters.")
        if not self.lock.acquire(blocking=False):
            raise ApiError(503, "Another speech request is running; try again shortly.", "server_error")
        self.busy = True
        self.stats["requests"] += 1
        started = time.perf_counter()
        try:
            pcm = []
            first = None
            pipeline = self.pipelines[voice[0]]
            with self.torch.inference_mode():
                for _, _, audio in pipeline(text, voice=self.voice_paths[voice], speed=speed):
                    if client_gone():
                        self.stats["cancelled"] += 1
                        self.log(f"Synthesis cancelled by client after {time.perf_counter() - started:.2f}s")
                        raise ApiError(499, "Client closed the request; synthesis stopped.", "cancelled")
                    if audio is None:
                        continue
                    if first is None:
                        first = time.perf_counter() - started
                    pcm.append(audio.detach().cpu().numpy() if hasattr(audio, "detach") else audio)
            if not pcm:
                raise ApiError(400, "Nothing to speak in input.")
            import numpy as np
            samples = np.concatenate(pcm)
            data = (np.clip(samples, -1.0, 1.0) * 32767).astype("<i2").tobytes()
            os.makedirs(self.tmpdir, exist_ok=True)  # recreate if something outside removed it
            fd, path = tempfile.mkstemp(suffix=".wav", dir=self.tmpdir)
            with os.fdopen(fd, "wb") as raw, wave.open(raw, "wb") as out:
                out.setnchannels(1)
                out.setsampwidth(2)
                out.setframerate(SAMPLE_RATE)
                out.writeframes(data)
            elapsed = time.perf_counter() - started
            duration = len(samples) / SAMPLE_RATE
            self.stats["completed"] += 1
            self.log(f"Synthesized {duration:.2f}s audio in {elapsed:.2f}s "
                     f"(first chunk {first:.2f}s, RTF {elapsed / duration:.3f}, voice {voice})")
            return {"path": path, "mime": "audio/wav", "temporary": True}
        finally:
            self.busy = False
            self.lock.release()

    def synthesize_stream(self, request):
        raise self.api.ApiError(400, "This host serves buffered WAV only.")

    def transcribe(self, audio, filename, language):
        raise self.api.ApiError(404, "Transcription is not served by this host.", "not_found")

    def warm_up(self):
        started = time.perf_counter()
        for code, pipeline in self.pipelines.items():
            voice = next(v for v in sorted(self.voice_paths) if v[0] == code)
            for _ in pipeline("Ready.", voice=self.voice_paths[voice]):
                pass
        self.log(f"Warm-up finished in {time.perf_counter() - started:.1f}s on {self.device}")


def read_token(args):
    token = os.environ.get("SONIC_RIFT_API_TOKEN", "").strip()
    if not token and args.token_file:
        with open(args.token_file, encoding="utf-8") as handle:
            token = handle.read().strip()
    if not TOKEN_PATTERN.match(token):
        raise SystemExit("A 32-128 character token ([A-Za-z0-9_-]) is required via "
                         "SONIC_RIFT_API_TOKEN or --token-file; refusing to start without authentication.")
    return token


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--sonic-rift", required=True, help="Sonic Rift checkout (contains this_voice_thing)")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--token-file")
    args = parser.parse_args()
    token = read_token(args)

    def log(message):
        print(time.strftime("%H:%M:%S"), message, flush=True)

    api = load_local_api(os.path.abspath(args.sonic_rift))
    log("Loading Kokoro-82M from the local cache...")
    backend = KokoroBackend(api, log)
    backend.warm_up()

    server = api.LocalApiServer(backend, port=args.port, token=token, log=log)
    base = api._Handler

    class TrackedHandler(base):
        def handle(self):
            _local.conn = self.connection
            try:
                super().handle()
            finally:
                _local.conn = None

    api._Handler = TrackedHandler  # LocalApiServer.start subclasses the module's _Handler
    try:
        server.start()
    except OSError as error:
        raise SystemExit(f"Port {args.port} is unavailable: {error}")
    # Only one host can own the port, so earlier hosts' temporary folders (left behind when a
    # host was killed) are stale: remove any audio they still hold.
    for stale in glob.glob(os.path.join(tempfile.gettempdir(), "sonic-rift-kokoro-*")):
        owner = os.path.basename(stale).split("-")[3]
        if not owner.isdigit() or int(owner) == os.getpid() or pid_alive(int(owner)):
            continue
        for leftover in glob.glob(os.path.join(stale, "*.wav")):
            try:
                os.remove(leftover)
            except OSError:
                pass
        try:
            os.rmdir(stale)
        except OSError:
            pass
    log(f"{len(backend.voice_paths)} English preset voices ready; authentication required. Ctrl+C stops.")
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        server.stop()
        for leftover in glob.glob(os.path.join(backend.tmpdir, "*")):
            try:
                os.remove(leftover)
            except OSError:
                pass
        try:
            os.rmdir(backend.tmpdir)
        except OSError:
            pass


if __name__ == "__main__":
    main()
