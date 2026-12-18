# 3D Boardroom Visual Acceptance Packet (#14, #15)

Date: 2026-12-18
Renderer: Browser-native WebGL2 glTF 2.0 (`public/boardroom-3d.mjs`, zero external runtime dependencies; Verdant research preserved in `docs/qualification/renderer-admission.md` without runtime coupling).

## 1. Visual & Functional Evidence

| Artifact | What it shows | Result |
| --- | --- | --- |
| [9-Executive Identity Comparison](evidence/boardroom-3d/identity-comparison-9x.png) | Side-by-side comparison of all 9 unmodified canonical portraits (`public/portraits/*.png`) against their close-up glTF 2.0 3D models (`alex`..`samira`, including hair, attire palette, and Adrian's glasses) | All 9 identities matched |
| [Hardware Edge 159 (RTX 5070 Ti)](evidence/edge-webview2/edge-3d-boardroom.png) | Full boardroom rendered on `NVIDIA GeForce RTX 5070 Ti` with adaptive DPI scaling (`<= 1600px`), live presentation screen, 9 seated executives, and `UIAutomationClient` (`40` accessible buttons) | `PASS` (`p95 = 20.1 ms <= 33.3 ms`, `drawMs p95 = 0.80 ms`) |
| [Software Chromium 160 Desktop (1280x900)](evidence/boardroom-3d/1280x900-3d-boardroom.png) | SwANGLE 5.0.0 software renderer with `960px` adaptive cap, overview camera, live wall screen, and keyboard camera controls (`Overview`, `Focus executive`, `Head of table`) | `PASS` (`p95 = 16.8 ms <= 33.3 ms`, `0` idle draws, `glError === 0`) |
| [Software Chromium 160 Mobile (390x844)](evidence/boardroom-3d/390x844-3d-boardroom.png) | Responsive mobile layout with zero horizontal overflow and accessible portrait buttons below stage | `PASS` (`p95 = 16.8 ms <= 33.3 ms`) |
| [Context-Loss & Missing/Corrupt Fallback](evidence/boardroom-3d/1280x900-3d-fallback.png) | `WEBGL_lose_context`, HTTP `404` missing `.glb`, and `BADGLB` corrupt `.glb` all fall back cleanly to still-portrait Conference Mode without breaking consultation | `PASS` (`missingAssetFallback: true`, `corruptAssetFallback: true`, `contextLossFallback: true`) |

## 2. Verified Non-Interference & Accessibility

- Zero external network requests (`externalRequests: 0`) and zero inference calls (`meetingCalls: 0`) on mode switching, camera changes, or selection.
- `tools/qualify-a11y.py` passes with `0` issues across all 6 workspace views plus `consult-3d` at both `1280×900` and `390×844` (including `prefers-reduced-motion: reduce`).
- All 10 binary `.glb` assets (`boardroom-environment.glb` + 9 executives) are validated by `tests/boardroom-assets.test.mjs` against `presentation/models/manifest.json` SHA-256 digests.

## 3. Remaining Owner & Host Sign-Offs

- **Owner visual acceptance:** Kevin's direct visual review of the 3D boardroom aesthetics and identity fidelity above.
- **Native embedded WebView2:** Standalone Microsoft Edge (`159.0.4402.70`) passed on `RTX 5070 Ti`; embedded Tauri WebView2 verification remains blocked on this host by Windows Application Control (`os error 4551`) until a signed/WDAC-exempted build environment is available.

## 4. Two-Minute Owner Review Sequence

1. Double-click `Start-C-Suite.cmd` (or `Start-C-Suite-Offline.cmd` for credential-free review).
2. In **Organization**, enter a name (e.g., `Review Workspace`) and click **Start unsaved session**.
3. In **Consult**, click **3D Boardroom** in the presentation bar.
4. Confirm all nine executives appear around the table and match the portraits below (`Alex`, `Marcus`, `Priya`, `Elena`, `Nadia`, `Adrian`, `Morgan`, `Daniel`, `Samira`).
5. Click **Overview**, **Focus executive**, and **Head of table** to verify camera transitions and live presentation-screen legibility.
6. Click **Conference view** and **Workspace view** to confirm zero-cost switching without losing your draft or roster selection.
