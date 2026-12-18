"""Isolated renderer spike. Requires a separately retrieved exact candidate blob."""
import argparse
import hashlib
import json
import os
from pathlib import Path
from threading import Thread
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
from renderer_qualification import device_evidence, heap_sample, frame_gate

ROOT = Path(__file__).resolve().parents[1]
PIN = "869440d39f5f98f00f35ddc56b4f70d4c7450683"

def main():
    if not __debug__:
        raise RuntimeError("Assertions required")
    parser = argparse.ArgumentParser()
    parser.add_argument("--candidate", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    source = args.candidate.read_bytes()
    assert hashlib.sha1(f"blob {len(source)}\0".encode()+source).hexdigest() == PIN, "Candidate identity mismatch"
    manifest = json.loads((ROOT/"presentation/boardroom.json").read_bytes())
    ids = [s["officerId"] for s in manifest["seats"]]
    portraits={}
    for seat in manifest["seats"]:
        id=seat["officerId"]
        expected=f"public/portraits/{id}.png"
        assert seat["portrait"]["path"]==expected
        raw=(ROOT/expected).read_bytes()
        assert hashlib.sha1(f"blob {len(raw)}\0".encode()+raw).hexdigest()==seat["portrait"]["gitBlobSha1"]
        assert len(raw)==seat["portrait"]["bytes"]
        name=json.loads((ROOT/f"agents/{id}/manifest.json").read_bytes())["name"]
        seat["displayName"]=name
        seat["portraitUrl"]=f"/portrait/{id}.png"
        portraits[seat["portraitUrl"]]=("image/png",raw)
    manifest_blob=json.dumps(manifest).encode()
    assert len(ids)==len(set(ids))==9
    page_source = b"""<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>Isolated renderer probe</title><style>body{font:16px system-ui;background:#101a29;color:#eee;margin:16px}canvas{display:block;max-width:100%}button{margin:4px;padding:8px;display:inline-flex;align-items:center;gap:5px;vertical-align:top}button img{width:34px;height:34px;border-radius:50%;object-fit:cover}button[data-active=true]{background:#b5ece0}button[aria-pressed=true]{outline:3px solid #dcae65}button:focus-visible{outline:3px solid white}[hidden]{display:none}</style><h1>Nine-seat synthetic renderer probe</h1><p id=status role=status>Loading renderer</p><canvas aria-hidden=true></canvas><div id=seats aria-label='Select fictional seat'></div><script type=module src='/probe.mjs'></script></html>"""
    assets = {"/": ("text/html",page_source), "/candidate.mjs": ("text/javascript",source), "/probe.mjs": ("text/javascript",(ROOT/"tools/renderer-probe.mjs").read_bytes()), "/renderer-scheduler.mjs": ("text/javascript",(ROOT/"tools/renderer-scheduler.mjs").read_bytes()), "/manifest.json": ("application/json",manifest_blob), **portraits}
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            data=assets.get(self.path)
            if data is None:
                self.send_error(404);return
            self.send_response(200)
            self.send_header("Content-Type",data[0])
            self.send_header("Content-Security-Policy","default-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'")
            self.end_headers();self.wfile.write(data[1])
        def log_message(self,*args): pass
    server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
    origin=f"http://127.0.0.1:{server.server_port}"
    Thread(target=server.serve_forever,daemon=True).start()
    args.out.mkdir(parents=True,exist_ok=True)
    results=[]
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv("C_SUITE_CHROMIUM"))
            device = device_evidence(browser)
            for width,height in [(1280,900),(390,844)]:
                page=browser.new_page(viewport={"width":width,"height":height},service_workers="block")
                errors=[]
                page.on("pageerror",lambda e:errors.append(str(e)))
                def route_local(route):
                    if route.request.url.startswith(origin+"/"):route.continue_()
                    else:errors.append(route.request.url);route.abort()
                page.route("**/*",route_local)
                page.goto(origin)
                page.wait_for_function("window.probe?.ready")
                first=page.evaluate("probe.info()")
                heap_loaded=heap_sample(page)
                expect(page.locator("#seats img")).to_have_count(9)
                page.wait_for_function("Array.from(document.querySelectorAll('#seats img')).every(i=>i.complete&&i.naturalWidth>0)")
                assert first["ids"]==ids
                for id in ids:
                    button=page.locator(f'button[data-id="{id}"]')
                    button.focus();button.press("Enter")
                    expect(button).to_have_attribute("aria-pressed","true")
                    assert page.evaluate("probe.info().selected")==id
                page.evaluate("probe.setSpeaker('alex')")
                expect(page.locator("#status")).to_contain_text("active alex")
                page.evaluate("probe.flush()")
                after=page.evaluate("probe.info()")
                observed_idle=page.evaluate("probe.observeIdle()")
                assert observed_idle["before"]==observed_idle["after"]
                page.evaluate("probe.setSpeaker('alex')")
                assert page.evaluate("probe.flush()") is False
                metrics=page.evaluate("probe.measure(30,1000)")
                reduced=page.evaluate("probe.measure(30,650)")
                idle=page.evaluate("probe.measure(30,1000,true)")
                heap_measured=heap_sample(page)
                if first["backend"]:
                    assert first["signature"]["colors"]>4 and first["signature"]["error"]==0
                    assert after["signature"]["hash"]!=first["signature"]["hash"] and after["signature"]["error"]==0
                    assert metrics["signature"]["error"]==0
                page.screenshot(path=str(args.out/f"{width}x{height}-renderer.png"))
                lost=page.evaluate("probe.lose()")
                if lost:
                    expect(page.locator("#status")).to_contain_text("Still-portrait fallback")
                    expect(page.locator("canvas")).to_be_hidden()
                    page.locator('button[data-id="nadia"]').press("Enter")
                    expect(page.locator("#status")).to_contain_text("selected nadia")
                    expect(page.locator("#seats img")).to_have_count(9)
                    page.screenshot(path=str(args.out/f"{width}x{height}-fallback.png"))
                assert not errors,errors
                results.append({"viewport":[width,height],"browserVersion":browser.version,"initial":first,"afterSelection":after,"metrics":metrics,"defaultFrameGate":frame_gate(metrics),"reducedScaleMetrics":reduced,"reducedFrameGate":frame_gate(reduced),"memory":{"afterLoad":heap_loaded,"afterSamples":heap_measured,"gpuPeak":None,"processPeak":None},"idleMetrics":idle,"contextLossFallback":lost,"eventDrivenIdle":observed_idle,"verifiedPortraits":len(portraits),"externalRequests":0})
                page.close()
            browser.close()
    finally:server.shutdown();server.server_close()
    report={"scope":"isolated synthetic candidate probe; no app integration, texture equivalence or owner acceptance claim","candidateGitBlob":PIN,"device":device,"results":results}
    (args.out/"renderer-receipt.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))
if __name__=="__main__":main()
