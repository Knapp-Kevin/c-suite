"""Standalone Microsoft Edge + Windows UIAutomationClient (not embedded WebView2 or interactive Narrator) qualification (#1, #14, #15, #18)."""
import argparse
import json
import os
import socket
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect
from renderer_qualification import device_evidence, heap_sample, frame_gate

ROOT = Path(__file__).resolve().parents[1]
EDGE_EXE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
OFFICERS = ["alex", "marcus", "priya", "elena", "nadia", "adrian", "morgan", "daniel", "samira"]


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


def query_windows_uia():
    ps = r"""
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$root = [System.Windows.Automation.AutomationElement]::RootElement
$winCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Window
)
$windows = $root.FindAll([System.Windows.Automation.TreeScope]::Children, $winCond)
$target = $null
foreach ($w in $windows) {
    if ($w.Current.Name -like '*C-Suite*') { $target = $w; break }
}
if (-not $target) {
    Write-Output (ConvertTo-Json @{ found = $false })
    exit 0
}
$btnCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Button
)
$btns = $target.FindAll([System.Windows.Automation.TreeScope]::Descendants, $btnCond)
$names = @()
foreach ($b in $btns) {
    if ($b.Current.Name) { $names += $b.Current.Name }
}
$docCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Document
)
$docs = $target.FindAll([System.Windows.Automation.TreeScope]::Descendants, $docCond)
Write-Output (ConvertTo-Json @{
    found = $true
    windowName = $target.Current.Name
    documentCount = $docs.Count
    buttonCount = $names.Count
    sampleButtons = ($names | Select-Object -Unique)
})
"""
    raw = subprocess.check_output(
        ["powershell", "-NoProfile", "-Command", ps],
        text=True,
        timeout=20,
    )
    return json.loads(raw)


def main():
    if not __debug__:
        raise RuntimeError("Assertions required")
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=ROOT / "docs/qualification/evidence/edge-webview2")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    if not EDGE_EXE.is_file():
        raise RuntimeError(f"Microsoft Edge not found at {EDGE_EXE}")

    port = free_port()
    origin = f"http://127.0.0.1:{port}"
    with tempfile.TemporaryDirectory() as tmpdir:
        env = {k: v for k, v in os.environ.items() if k in {
            "PATH", "SYSTEMROOT", "WINDIR", "COMSPEC", "TEMP", "TMP", "USERPROFILE",
            "LOCALAPPDATA", "APPDATA", "PATHEXT", "OS", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE"
        }}
        env["PORT"] = str(port)
        env["C_SUITE_DB_PATH"] = str(Path(tmpdir) / "edge.sqlite")
        env["ALLOW_PAID_MODELS"] = "0"
        env["OPENROUTER_API_KEY"] = "sk-or-fixture-edge"
        env["ANTHROPIC_API_KEY"] = "sk-ant-fixture-edge"
        proc = subprocess.Popen(
            ["node", "src/server.mjs"],
            cwd=str(ROOT),
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        try:
            wait_server(origin)
            with sync_playwright() as p:
                browser = p.chromium.launch(
                    executable_path=str(EDGE_EXE),
                    headless=False,
                    args=["--window-size=1280,900", "--force-renderer-accessibility"],
                )
                device = device_evidence(browser)
                page = browser.new_page(viewport={"width": 1280, "height": 900}, service_workers="block")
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

                # Verify provider configuration UI under ALLOW_PAID_MODELS=0
                page.locator("#nav-settings").click()
                expect(page.locator("#providerStatus")).to_contain_text("OpenRouter")
                expect(page.locator("#providerStatus")).to_contain_text("Claude (Anthropic)")
                expect(page.locator("#paid")).to_be_disabled()
                expect(page.locator("#desktopKeyringSection")).to_be_hidden()

                # Create organization & exercise 3D Boardroom in real Microsoft Edge
                page.locator("#nav-organization").click()
                page.locator("#org").fill("Edge WebView2 Advisory")
                page.locator("#context").fill("Native Edge WebGL2 and UIA qualification")
                page.locator("#apply").click()
                expect(page.locator("#activeOrganization")).to_contain_text("Edge WebView2 Advisory")

                memory_before = heap_sample(page)
                page.locator("#presentation3d").click()
                expect(page.locator("#presentation3d")).to_have_attribute("aria-pressed", "true")
                page.wait_for_function("() => Boolean(window.__CSUITE_BOARDROOM_3D__ && window.__CSUITE_BOARDROOM_3D__.getDiagnostics().loadedAssets === 10)")
                memory_loaded = heap_sample(page)
                diag = page.evaluate("window.__CSUITE_BOARDROOM_3D__.getDiagnostics()")
                assert diag["loadedAssets"] == 10 and diag["glError"] == 0, diag

                page.locator("#camFocus").click()
                expect(page.locator("#camFocus")).to_have_attribute("aria-pressed", "true")
                page.locator("#camHead").click()
                expect(page.locator("#camHead")).to_have_attribute("aria-pressed", "true")
                page.locator("#camOverview").click()
                expect(page.locator("#camOverview")).to_have_attribute("aria-pressed", "true")

                for oid in OFFICERS:
                    btn = page.locator(f'#board button.officer[data-id="{oid}"]')
                    btn.focus()
                    btn.press("Enter")
                    expect(btn).to_have_attribute("aria-pressed", "true")

                page.locator('#board button.officer[data-id="alex"]').click()
                page.locator("#boardroom3dStage").scroll_into_view_if_needed()
                page.wait_for_timeout(200)

                # Query live Windows UI Automation tree (Narrator engine)
                uia = query_windows_uia()
                assert uia.get("found") is True, f"Windows UIA did not find C-Suite Edge window: {uia}"
                assert uia.get("documentCount", 0) >= 1, uia
                btn_set = set(uia.get("sampleButtons", []))
                for expected_btn in ("Consult", "Artifacts", "3D Boardroom", "Overview", "New meeting"):
                    assert expected_btn in btn_set, f"Missing Windows UIA button {expected_btn}; got {sorted(btn_set)[:20]}"

                page.screenshot(path=str(args.out / "edge-3d-boardroom.png"))
                idle = page.evaluate("window.__CSUITE_BOARDROOM_3D__.observeIdle(10)")
                assert idle["before"] == idle["after"], idle
                metrics = page.evaluate("window.__CSUITE_BOARDROOM_3D__.measure(30)")
                gate = frame_gate(metrics)
                memory_measured = heap_sample(page)

                lost = page.evaluate("window.__CSUITE_BOARDROOM_3D__.loseContext()")
                assert lost is True
                expect(page.locator("#presentationConference")).to_have_attribute("aria-pressed", "true")
                page.screenshot(path=str(args.out / "edge-3d-fallback.png"))

                assert not errors, errors
                assert not external, external
                assert not meeting_calls, meeting_calls

                receipt = {
                    "status": gate["status"],
                    "engine": "Standalone Microsoft Edge (not embedded WebView2)",
                    "scope": "browser and UIA tree technical qualification; no interactive screen-reader or owner admission",
                    "device": device,
                    "frameGate": gate,
                    "memory": {"before3d": memory_before, "afterLoad": memory_loaded, "afterSample": memory_measured, "gpuPeak": None, "processPeak": None},
                    "browserVersion": browser.version,
                    "diagnostics": diag,
                    "idle": idle,
                    "metrics": metrics,
                    "contextLossFallback": lost,
                    "windowsUia": uia,
                    "externalRequests": 0,
                    "meetingCalls": 0,
                }
                (args.out / "edge-uia-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
                print(json.dumps(receipt, indent=2))
                page.close()
                browser.close()
                if receipt["status"] != "PASS":
                    raise SystemExit(1)
        finally:
            proc.terminate()
            proc.wait(timeout=5)


if __name__ == "__main__":
    main()
