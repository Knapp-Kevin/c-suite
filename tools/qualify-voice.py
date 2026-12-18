"""Executable Chromium optional local voice qualification (#13)."""
import json
import os
import socket
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait_server(origin: str):
    for _ in range(50):
        try:
            with urlopen(f"{origin}/api/config", timeout=1) as r:
                if r.status == 200:
                    return
        except Exception:
            time.sleep(0.1)
    raise RuntimeError("Server did not become ready")


def main():
    port = free_port()
    origin = f"http://127.0.0.1:{port}"
    with tempfile.TemporaryDirectory() as tmpdir:
        env = {k: v for k, v in os.environ.items() if k in {
            "PATH", "SYSTEMROOT", "WINDIR", "COMSPEC", "TEMP", "TMP", "USERPROFILE",
            "LOCALAPPDATA", "APPDATA", "PATHEXT", "OS", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE"
        }}
        env["PORT"] = str(port)
        env["C_SUITE_DB_PATH"] = str(Path(tmpdir) / "voice.sqlite")
        env["C_SUITE_LOCAL_VOICE"] = "1"
        env["ALLOW_PAID_MODELS"] = "0"
        proc = subprocess.Popen(
            ["node", "src/server.mjs"],
            cwd=str(ROOT),
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        try:
            wait_server(origin)
            results = []
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv("C_SUITE_CHROMIUM"))
                for width, height in [(1280, 900), (390, 844)]:
                    page = browser.new_page(viewport={"width": width, "height": height}, service_workers="block")
                    errors = []
                    external = []
                    page.on("pageerror", lambda e: errors.append(str(e)))
                    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

                    def handle_route(route):
                        if route.request.url.startswith(origin + "/"):
                            route.continue_()
                        else:
                            external.append(route.request.url)
                            route.abort()

                    page.route("**/*", handle_route)
                    page.goto(origin)
                    page.locator("#nav-consult").click()
                    expect(page.locator("#voicePanel")).to_be_visible()
                    page.locator("#voicePanel summary").click()

                    # Explicit opt-in / fail-closed when <9 distinct localService voices exist
                    voice_status = page.locator("#voiceStatus").inner_text()
                    overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
                    assert not overflow, f"Horizontal overflow at {width}x{height}"

                    voices = page.evaluate("""() => {
                        if (!('speechSynthesis' in window)) return { supported: false, voices: [] };
                        const list = window.speechSynthesis.getVoices() || [];
                        return {
                            supported: true,
                            total: list.length,
                            localCount: list.filter(v => v.localService).length,
                            remoteCount: list.filter(v => !v.localService).length,
                            sample: list.slice(0, 5).map(v => ({ name: v.name, lang: v.lang, localService: v.localService }))
                        };
                    }""")
                    if voices.get("localCount", 0) < 9:
                        expect(page.locator("#voiceEnable")).to_be_disabled()
                    else:
                        expect(page.locator("#voiceEnable")).to_be_enabled()
                    assert not errors, f"Errors at {width}x{height}: {errors}"
                    assert not external, f"External requests: {external}"
                    results.append({
                        "viewport": [width, height],
                        "browserVersion": browser.version,
                        "voiceStatus": voice_status,
                        "voices": voices,
                        "externalRequests": 0,
                    })
                    page.close()
                browser.close()
            print(json.dumps({"status": "PASS", "results": results}, indent=2))
        finally:
            proc.terminate()
            proc.wait(timeout=5)


if __name__ == "__main__":
    main()
