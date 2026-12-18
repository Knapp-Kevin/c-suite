import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from renderer_qualification import frame_gate, heap_sample, device_evidence


class RendererQualificationTests(unittest.TestCase):
    def sample(self, p95=16.8):
        return {
            "frameIntervalMs": {"n": 29, "p50": 16.7, "p95": p95},
            "drawMs": {"n": 30, "p50": 0.2, "p95": 0.4},
        }

    def test_valid_and_boundary(self):
        for p95 in (16.8, 20.1, 33.3):
            gate = frame_gate(self.sample(p95))
            self.assertEqual(gate["status"], "PASS")
            self.assertFalse(gate["ownerAdmissionEstablished"])

    def test_slow_sample_fails(self):
        self.assertEqual(frame_gate(self.sample(33.4))["status"], "FAIL")

    def test_invalid_values_fail(self):
        for value in (None, -1, float("inf"), float("nan"), True, "16.8", 12):
            with self.subTest(value=value):
                self.assertEqual(frame_gate(self.sample(value))["status"], "FAIL")

    def test_missing_and_short_dist_fail(self):
        for metrics in (None, {}, {"frameIntervalMs": {"n": 29, "p50": 1, "p95": 2}}):
            self.assertEqual(frame_gate(metrics)["status"], "FAIL")
        sample = self.sample()
        sample["drawMs"]["n"] = 29
        self.assertEqual(frame_gate(sample)["status"], "FAIL")

    def test_missing_cdp_is_unknown_not_zero(self):
        self.assertEqual(heap_sample(object()), {"status": "UNAVAILABLE", "usedBytes": None, "totalBytes": None})
        self.assertIsNone(device_evidence(object())["gpu"])

    def test_heap_samples_observed_and_detached(self):
        class Session:
            detached = False
            def send(self, method):
                if method == "Performance.getMetrics":
                    return {"metrics": [{"name": "JSHeapUsedSize", "value": 400}, {"name": "JSHeapTotalSize", "value": 500}]}
            def detach(self):
                self.detached = True
        session = Session()
        class Context:
            def new_cdp_session(self, page):
                return session
        class Page:
            context = Context()
        self.assertEqual(heap_sample(Page()), {"status": "OBSERVED", "usedBytes": 400, "totalBytes": 500})
        self.assertTrue(session.detached)


if __name__ == "__main__":
    unittest.main()
