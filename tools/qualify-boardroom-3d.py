"""Integrated 3D Boardroom qualification and 9-executive portrait comparison harness (#14, #15)."""
import argparse
import base64
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect
from renderer_qualification import device_evidence, heap_sample, frame_gate

ROOT = Path(__file__).resolve().parents[1]
OFFICERS = ["alex", "marcus", "priya", "elena", "nadia", "adrian", "morgan", "daniel", "samira"]


def free_port():
    import socket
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
    if not __debug__:
        raise RuntimeError("Assertions required")
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=ROOT / "docs/qualification/evidence/boardroom-3d")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    port = free_port()
    origin = f"http://127.0.0.1:{port}"
    with tempfile.TemporaryDirectory() as tmpdir:
        db_path = Path(tmpdir) / "qualify3d.sqlite"
        env = {k: v for k, v in os.environ.items() if k in {
            "PATH", "SYSTEMROOT", "WINDIR", "COMSPEC", "TEMP", "TMP", "USERPROFILE",
            "LOCALAPPDATA", "APPDATA", "PATHEXT", "OS", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE"
        }}
        env["PORT"] = str(port)
        env["C_SUITE_DB_PATH"] = str(db_path)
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
            closeup_data_urls = {}
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv("C_SUITE_CHROMIUM"))
                device = device_evidence(browser)
                for width, height in [(1280, 900), (390, 844)]:
                    page = browser.new_page(viewport={"width": width, "height": height}, service_workers="block")
                    errors = []
                    external = []
                    meeting_calls = []
                    page.on("pageerror", lambda e: errors.append(str(e)))
                    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

                    def handle_route(route):
                        url = route.request.url
                        if url.startswith(origin + "/"):
                            if url.startswith(origin + "/api/meeting"):
                                meeting_calls.append(url)
                            route.continue_()
                        else:
                            external.append(url)
                            route.abort()

                    page.route("**/*", handle_route)
                    page.goto(origin)
                    page.locator("#org").fill("Northstar Advisory")
                    page.locator("#context").fill("B2B SaaS boardroom review")
                    page.locator("#apply").click()
                    expect(page.locator("#activeOrganization")).to_contain_text("Northstar Advisory")
                    page.locator("#nav-consult").click()
                    # Ensure 3D module is NOT loaded before switching to 3D Boardroom
                    assert page.evaluate("!window.__CSUITE_BOARDROOM_3D__")
                    memory_before = heap_sample(page)
                    page.locator("#presentation3d").click()
                    expect(page.locator("#presentation3d")).to_have_attribute("aria-pressed", "true")
                    expect(page.locator("#boardroom3dStage")).to_be_visible()
                    page.wait_for_function("() => Boolean(window.__CSUITE_BOARDROOM_3D__ && window.__CSUITE_BOARDROOM_3D__.getDiagnostics().loadedAssets === 10)")

                    memory_loaded = heap_sample(page)
                    diag0 = page.evaluate("window.__CSUITE_BOARDROOM_3D__.getDiagnostics()")
                    assert diag0["loadedAssets"] == 10, diag0
                    assert diag0["glError"] == 0, diag0
                    assert diag0["lost"] is False

                    # Verify zero horizontal overflow
                    overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
                    assert not overflow, f"Horizontal overflow at {width}x{height}"

                    # Exercise camera presets without extra inference calls
                    page.locator("#camFocus").click()
                    expect(page.locator("#camFocus")).to_have_attribute("aria-pressed", "true")
                    page.locator("#camHead").click()
                    expect(page.locator("#camHead")).to_have_attribute("aria-pressed", "true")
                    page.locator("#camOverview").click()
                    expect(page.locator("#camOverview")).to_have_attribute("aria-pressed", "true")

                    # Keyboard seat selection across all 9 executives
                    for oid in OFFICERS:
                        btn = page.locator(f'#board button.officer[data-id="{oid}"]')
                        btn.focus()
                        btn.press("Enter")
                        expect(btn).to_have_attribute("aria-pressed", "true")
                        expect(page.locator("#boardroom3dStatus")).to_contain_text("Selected:")

                    # Reset selection to Alex for canonical boardroom screenshot
                    page.locator('#board button.officer[data-id="alex"]').click()
                    page.locator("#boardroom3dStage").scroll_into_view_if_needed()
                    page.wait_for_timeout(150)
                    page.screenshot(path=str(args.out / f"{width}x{height}-3d-boardroom.png"))

                    idle_obs = page.evaluate("window.__CSUITE_BOARDROOM_3D__.observeIdle(10)")
                    assert idle_obs["before"] == idle_obs["after"], f"Unexpected idle draws: {idle_obs}"
                    metrics = page.evaluate("window.__CSUITE_BOARDROOM_3D__.measure(30)")
                    gate = frame_gate(metrics)
                    memory_measured = heap_sample(page)

                    if width == 1280:
                        for oid in OFFICERS:
                            page.evaluate(f"window.__CSUITE_BOARDROOM_3D__.focusCamera('closeup', '{oid}')")
                            page.wait_for_timeout(50)
                            closeup_data_urls[oid] = page.evaluate("document.getElementById('boardroom3dCanvas').toDataURL('image/png')")
                        page.evaluate("window.__CSUITE_BOARDROOM_3D__.focusCamera('boardroom', null)")

                    # Context-loss fallback verification
                    lost = page.evaluate("window.__CSUITE_BOARDROOM_3D__.loseContext()")
                    assert lost is True
                    expect(page.locator("#presentationConference")).to_have_attribute("aria-pressed", "true")
                    expect(page.locator("#boardroom3dStage")).to_be_hidden()
                    expect(page.locator("#presentationDescription")).to_contain_text("using still portraits")
                    if width == 1280:
                        page.screenshot(path=str(args.out / "1280x900-3d-fallback.png"))

                    assert not errors, f"Errors at {width}x{height}: {errors}"
                    assert not external, f"External requests: {external}"
                    assert not meeting_calls, f"Unexpected meeting calls: {meeting_calls}"

                    results.append({
                        "viewport": [width, height],
                        "browserVersion": browser.version,
                        "diagnostics": diag0,
                        "idle": idle_obs,
                        "metrics": metrics,
                        "frameGate": gate,
                        "memory": {"before3d": memory_before, "afterLoad": memory_loaded, "afterSample": memory_measured, "gpuPeak": None, "processPeak": None},
                        "contextLossFallback": lost,
                        "externalRequests": 0,
                        "meetingCalls": 0,
                    })
                    page.close()

                # Missing & corrupt GLB asset fallback checks (#14, #15)
                fallback_checks = {}
                for kind, status_code, body_bytes in (
                    ("missingAssetFallback", 404, b"Not found"),
                    ("corruptAssetFallback", 200, b"BADGLB"),
                ):
                    fb_page = browser.new_page(viewport={"width": 1280, "height": 900}, service_workers="block")
                    fb_errors = []
                    fb_meeting = []
                    fb_page.on("pageerror", lambda e: fb_errors.append(str(e)))

                    def make_route(sc, bb):
                        def _route(route):
                            url = route.request.url
                            if not url.startswith(origin + "/"):
                                route.abort()
                                return
                            if url.startswith(origin + "/api/meeting"):
                                fb_meeting.append(url)
                            if url.endswith("/presentation/models/alex.glb"):
                                route.fulfill(status=sc, content_type="model/gltf-binary", body=bb)
                                return
                            route.continue_()
                        return _route

                    fb_page.route("**/*", make_route(status_code, body_bytes))
                    fb_page.goto(origin)
                    fb_page.locator("#nav-consult").click()
                    fb_page.locator("#presentation3d").click()
                    expect(fb_page.locator("#presentationConference")).to_have_attribute("aria-pressed", "true")
                    expect(fb_page.locator("#boardroom3dStage")).to_be_hidden()
                    expect(fb_page.locator("#presentationDescription")).to_contain_text("using still portraits")
                    assert not fb_errors, f"Unhandled pageerror on {kind}: {fb_errors}"
                    assert not fb_meeting, f"Unexpected /api/meeting call on {kind}: {fb_meeting}"
                    fallback_checks[kind] = True
                    fb_page.close()

                # Render 9-executive visual identity comparison sheet (3D closeup vs canonical portrait)
                comp = browser.new_page(viewport={"width": 1200, "height": 1180})
                cards_html = []
                for oid in OFFICERS:
                    portrait_b64 = base64.b64encode((ROOT / f"public/portraits/{oid}.png").read_bytes()).decode("ascii")
                    cards_html.append(
                        f'<div class="card"><div class="label">{oid.upper()}</div><div class="pair">'
                        f'<img src="data:image/png;base64,{portrait_b64}" alt="{oid} portrait">'
                        f'<img src="{closeup_data_urls[oid]}" alt="{oid} 3d">'
                        f'</div></div>'
                    )
                html = (
                    "<!doctype html><html><body style='margin:16px;background:#0e1520;color:#eee;font:13px system-ui'>"
                    "<h2 style='margin:0 0 12px'>C-Suite 9-Executive Identity Comparison (Canonical Portrait vs 3D GLB Closeup)</h2>"
                    "<div style='display:grid;grid-template-columns:repeat(3,1fr);gap:12px'>"
                    + "".join(cards_html)
                    + "</div><style>.card{background:#162030;border:1px solid #2b3a50;border-radius:8px;padding:8px}"
                    ".label{font-weight:700;margin-bottom:6px;letter-spacing:.06em}"
                    ".pair{display:grid;grid-template-columns:1fr 1fr;gap:6px}"
                    ".pair img{width:100%;height:155px;object-fit:cover;border-radius:6px;background:#0b111b}</style></body></html>"
                )
                comp.set_content(html)
                comp.wait_for_timeout(150)
                comp.screenshot(path=str(args.out / "identity-comparison-9x.png"))
                comp.close()
                browser.close()

            receipt = {
                "status": "PASS" if all(r["frameGate"]["status"] == "PASS" for r in results) and all(fallback_checks.values()) else "FAIL",
                "scope": "browser technical qualification only; owner and native WebView2 acceptance not established",
                "device": device,
                "renderer": "browser-native-webgl2-gltf",
                "assets": 10,
                "missingAssetFallback": fallback_checks["missingAssetFallback"],
                "corruptAssetFallback": fallback_checks["corruptAssetFallback"],
                "results": results,
            }
            (args.out / "boardroom-3d-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
            print(json.dumps(receipt, indent=2))
            if receipt["status"] != "PASS":
                raise SystemExit(1)
        finally:
            proc.terminate()
            proc.wait(timeout=5)


if __name__ == "__main__":
    main()
