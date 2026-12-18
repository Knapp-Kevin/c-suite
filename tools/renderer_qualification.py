"""Bounded renderer evidence helpers; no provider access or acceptance authority."""
import math
import os
import platform

PROPOSED_FRAME_P95_MS = 33.3
SAMPLES = 30


def _finite_nonnegative(value):
    return type(value) in (int, float) and math.isfinite(value) and value >= 0


def frame_gate(metrics, expected_samples=SAMPLES):
    """An incomplete, malformed or slow sample cannot be a technical pass."""
    errors = []
    for key, count in (("frameIntervalMs", expected_samples - 1), ("drawMs", expected_samples)):
        item = metrics.get(key) if isinstance(metrics, dict) else None
        if not isinstance(item, dict):
            errors.append(f"{key}: missing distribution")
            continue
        if type(item.get("n")) is not int or item["n"] != count:
            errors.append(f"{key}: expected {count} samples")
        if not all(_finite_nonnegative(item.get(k)) for k in ("p50", "p95")):
            errors.append(f"{key}: nonfinite, negative or missing percentile")
            continue
        if item["p95"] < item["p50"]:
            errors.append(f"{key}: p95 below p50")
        if key == "frameIntervalMs" and item["p95"] > PROPOSED_FRAME_P95_MS:
            errors.append(f"{key}: p95 exceeds proposed {PROPOSED_FRAME_P95_MS} ms budget")
    return {
        "status": "FAIL" if errors else "PASS",
        "proposedFrameP95Ms": PROPOSED_FRAME_P95_MS,
        "ownerAdmissionEstablished": False,
        "errors": errors,
    }


def device_evidence(browser):
    """Record only useful device/driver signals; no host name or raw CDP dump."""
    result = {
        "os": platform.system(),
        "osRelease": platform.release(),
        "architecture": platform.machine(),
        "logicalCpuCount": os.cpu_count(),
        "gpu": None,
        "gpuStatus": "UNAVAILABLE",
    }
    session = None
    try:
        session = browser.new_browser_cdp_session()
        gpu = session.send("SystemInfo.getInfo")["gpu"]
        result["gpu"] = {
            "devices": [
                {k: d[k] for k in ("vendorId", "deviceId", "vendorString", "deviceString", "driverVendor", "driverVersion") if k in d}
                for d in gpu.get("devices", [])
            ],
            "featureStatus": gpu.get("featureStatus", {}),
        }
        result["gpuStatus"] = "OBSERVED"
    except Exception:
        pass
    finally:
        if session is not None:
            session.detach()
    return result


def heap_sample(page):
    """Chromium JS heap snapshots only, never labelled as process/GPU peak memory."""
    result = {"status": "UNAVAILABLE", "usedBytes": None, "totalBytes": None}
    session = None
    try:
        session = page.context.new_cdp_session(page)
        session.send("Performance.enable")
        values = {m["name"]: m["value"] for m in session.send("Performance.getMetrics")["metrics"]}
        used, total = values.get("JSHeapUsedSize"), values.get("JSHeapTotalSize")
        if _finite_nonnegative(used) and _finite_nonnegative(total) and used <= total:
            result = {"status": "OBSERVED", "usedBytes": used, "totalBytes": total}
    except Exception:
        pass
    finally:
        if session is not None:
            session.detach()
    return result
