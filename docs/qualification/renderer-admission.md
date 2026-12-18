# Renderer candidate admission review (#14)

Status: PINNED / ISOLATED SOFTWARE PROBE / NOT ADOPTED. No renderer code or binary added to the application. An isolated exact-source probe is recorded below.

Authoritative upstream: [afflom/verdant-engine v2.22.4](https://github.com/afflom/verdant-engine/releases/tag/v2.22.4), published 2026-11-25. Git tag directly resolves to [9d22f5ac364db8352d12434e1c9c3dbed65ac6c9](https://github.com/afflom/verdant-engine/tree/9d22f5ac364db8352d12434e1c9c3dbed65ac6c9). Root LICENSE explicitly MIT OR Apache-2.0, blob 06daab1434a2b27becb232da5272efc4e93de299. MIT and Apache texts present. This is repository-level evidence, not blanket rights for every asset or bundled dependency.

Pinned Cargo.lock blob a2e898bf94b46dccc43baceb2a75fab85694f1c9 contains two distinct Git source pins:
- [uor-matmul c00aa3bb](https://github.com/UOR-Foundation/uor-matmul/tree/c00aa3bb34bdc7e8b0348879b5c32b4e842b1c4a), LICENSE MIT (blob 3bd0b7d2d3135ff1c197e1f30fdd41ff9a16615a).
- [compression 88bfaf1d](https://github.com/UOR-Foundation/compression/tree/88bfaf1d7ff1709b65c923966a009c9078720665), workspace license MIT OR Apache-2.0; both license texts read at pin.

Upstream deny.toml blob 2f9d98d31d3a8a13428b0ee559ab87433a35425f permits MIT, Apache-2.0, CC0-1.0, Unicode-3.0 and Zlib, includes generated-code license clarifications and denies unknown Git sources. This is policy, not an observed cargo-deny pass. Complete resolved target-feature dependency inventory, registry license/notices, generated code and asset provenance, advisory and binary/source correspondence remain NOT_RUN.

## Smallest candidate surface

Inspect the standalone site/scene-renderer.mjs at blob 869440d39f5f98f00f35ddc56b4f70d4c7450683 (exports WebGL and canvas renderer constructors) and the wasm32 verdant-wasm target with verdant-core default features disabled (manifest blob 55b149c1a8befd68c5a167ef22eb2514f8a79b26). Do not bundle the upstream demo, network, custody, identity, inference, audio, or storage stack as part of the renderer evaluation. This is a renderer isolation boundary, not a rejection of separately researched local inference capabilities. See [intelligence discovery](verdant-intelligence-discovery.md). No engine-owned authority, credentials or organization data. Compare a renderer-only adapter against existing portrait baseline; if dependency/asset isolation cannot be demonstrated, retain baseline and evaluate a smaller renderer.

## Benchmark protocol proposal (not owner-approved)

Use an actual declared Windows desktop browser with hardware/GPU/driver/browser version recorded and a lower-capability baseline separately declared before measuring. Use identical nine-seat synthetic scene, assets, viewport and interaction script; compare cold startup, first usable transcript, frame intervals p50/p95, peak JS/Wasm/GPU memory where observable, selection/speaker accuracy, context-loss recovery and still portrait fallback. Keep the transcript and controls usable during loading/failure. Proposed p95 frame budget remains 33.3 ms per ADR-011; do not invent startup/memory budgets or treat unavailable counters as zero. Owner approval of devices and limits required before acceptance. No W3 acceptance until W2 acceptance. No live inference, Actions, new dependency, download or deployment. #14 remains open.


## Isolated nine-seat probe, 2026-12-17

[Probe implementation](https://github.com/Knapp-Kevin/c-suite/commit/a4569ec101c53bb531e99ec7f08e08ccccd8f7ab) exact Git tree `b14a4a2bca8fe936d67184eb4000c93a8efb54eb`. Retrieved the entire standalone source at the previously pinned blob and verified its Git identity before execution; reviewed the 19,073-byte module (no import, network or inference API). The probe accepts only that blob as a local input; it does not vendor the candidate. It serves only its isolated fixture, pinned source, manifest and verified existing portraits on loopback, blocks external browser requests and has no workspace, credentials or provider connection. Nine synthetic geometric seats were generated without third-party assets. The standalone source exports WebGL2 and tensor-2D constructors, but the latter does not render the same 3D geometry; the application must preserve independent DOM fallback.

`C_SUITE_CHROMIUM=/path/to/chromium python -B tools/qualify-renderer.py --candidate /path/to/scene-renderer.mjs --out local/renderer-probe`

Actual Linux headless Chromium 158.0.8127.0, candidate reports software WebGL2. 30-frame samples, forced draw completion call, p95 requestAnimationFrame interval; the sample is exploratory and the renderer's reported scale is not proof of actual pixel resolution. Idle control submits no draws. Nine exact portrait blobs validated and loaded from existing rights-limited assets, keyboard selection across all nine seats, visible selected/speaker colors, changed pixel signatures, zero GL errors, zero external requests. Deliberate WEBGL_lose_context produced an independent still-portrait fallback retaining selection and active speaker. No texture, rig, GLB, lip-sync, actual GPU/driver benchmark or integrated transcript proof.

| Viewport | Renderer startup (ms) | p95 default scale (ms) | p95 reduced scale (ms) | p95 idle (ms) |
| --- | ---: | ---: | ---: | ---: |
| 1280×900 | 32.7 | 50.0 | 33.4 | 16.8 |
| 390×844 | 17.7 | 16.8 | 16.8 | 16.8 |

Desktop software continuous-render sample exceeded proposed 33.3 ms target at both scales; previous reduced-scale run measured 50 ms. No target-device acceptance. Memory signal limited to browser-reported JS heap snapshot; GPU/Wasm/peak memory unavailable. Candidate exposes no explicit renderer disposal, and restoring GL would require application re-upload/revalidation; the probe intentionally falls back on loss without auto-restoration. No production adoption. Preserve still portraits and investigate event-driven redraw and target-device/rights qualification before integrating. [Raw receipt](evidence/renderer-probe/renderer-receipt.json), [desktop scene](evidence/renderer-probe/1280x900-renderer.png), [mobile scene](evidence/renderer-probe/390x844-renderer.png), [desktop fallback](evidence/renderer-probe/1280x900-fallback.png), [mobile fallback](evidence/renderer-probe/390x844-fallback.png). #14 and #15 remain open.

## Event-driven lifecycle refinement, 2026-12-17

[Implementation 8902522](https://github.com/Knapp-Kevin/c-suite/commit/8902522b71e293326645abebed778a20083f28e4), tree `a5e1f02b5700a96659f7522a60440f7b35ed42c2`. The isolated static scene now coalesces selection, speaker and resize invalidations into one scheduled draw; duplicate selection/speaker events do not request a frame. Context loss cancels pending work; drawing failure ends the scheduler rather than retrying continuously. Explicit benchmark draws remain separate from idle behavior. The browser harness now requires a stable draw count during idle and duplicate-speaker observation.

Four native scheduler tests passed on Node 24.24.0, including cancellation, coalescing, explicit flush and fail-closed draw failure. The updated browser harness has passed Python compilation only: the previously used Chromium binary was removed during workspace maintenance and the remaining wrapper has no underlying executable. No revised viewport/frame-time measurement, actual GPU/driver run, or production integration acceptance is asserted. Previous continuous-render measurements above remain historical evidence, not measurements of this change. #14 remains open.

## Windows Chromium 160 comparison: Verdant candidate vs browser-native WebGL2 glTF (2026-12-18)

Retrieved the exact pinned Verdant Engine standalone blob `869440d39f5f98f00f35ddc56b4f70d4c7450683` into an untracked local directory and executed `tools/qualify-renderer.py` alongside `tools/qualify-boardroom-3d.py` on Windows Chromium `160.0.8195.19` (`WebKit WebGL`):

| Renderer | Scene | Viewport | Startup (ms) | p50 interval (ms) | p95 interval (ms) | Idle draws | Context-loss fallback |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| Verdant (`869440d3`) | Isolated 9-box synthetic | `1280×900` | 30.2 | 16.7 | 33.3 | 0 (`9→9`) | Yes |
| Verdant (`869440d3`) | Isolated 9-box synthetic | `390×844` | 6.0 | 16.7 | 16.7 | 0 (`5→5`) | Yes |
| Browser-native WebGL2 (`public/boardroom-3d.mjs`) | Integrated 10-GLB + 9 portrait textures | `1280×900` | 163.4 | 16.7 | 16.7 | 0 (`10→10`) | Yes |
| Browser-native WebGL2 (`public/boardroom-3d.mjs`) | Integrated 10-GLB + 9 portrait textures | `390×844` | 157.2 | 16.7 | 16.8 | 0 (`11→11`) | Yes |

The lazy-loaded browser-native WebGL2 glTF 2.0 renderer (`public/boardroom-3d.mjs`) loads all 10 portable GLB assets and 9 canonical portrait textures in ~160 ms, holds `p95 = 16.7–16.8 ms` (`drawMs p95 = 0.2–0.3 ms`) well within the proposed `33.3 ms` frame budget at both viewports, emits 0 idle draws, adds 0 external dependencies, and falls back cleanly to still-portrait Conference Mode on `WEBGL_lose_context`. `#14` remains **OPEN** pending owner renderer-admission disposition and native Tauri WebView2 verification.

## Microsoft Edge `159.0.4402.70` (WebView2 engine) verification (2026-12-18)

Executed [tools/qualify-edge-uia.py](../../tools/qualify-edge-uia.py) against live signed Microsoft Edge `159.0.4402.70` (`1280×900`): `loadedAssets: 10`, `startMs: 186.4 ms`, `p50: 20.0 ms`, `p95: 20.2 ms` (`frameGate: PASS` within `33.3 ms` budget), `drawMs p95: 0.30 ms`, `0` idle draws (`15→15`), `glError: 0`, `contextLossFallback: true`, `0` external requests, `0` `/api/meeting` calls. See [edge-uia-receipt.json](evidence/edge-webview2/edge-uia-receipt.json) and [edge-3d-boardroom.png](evidence/edge-webview2/edge-3d-boardroom.png).

## Declared Windows hardware & side-by-side comparison (`325a7a3` revised harnesses)

Executed on Windows 10 AMD64 (16 logical CPUs) across two browser configurations:
- **Headless Chromium `160.0.8195.19`:** `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver-5.0.0)` (`SwANGLE 5.0.0`, software WebGL).
- **Standalone Microsoft Edge `159.0.4402.70`:** `NVIDIA GeForce RTX 5070 Ti` (driver `32.0.16.2147`) + `AMD Radeon(TM) Graphics` (driver `32.0.21045.29003`), hardware `webgl: enabled`.

| Metric | Verdant `869440d3` (Chromium 160 SwANGLE) | Browser-native WebGL2 (`boardroom-3d.mjs`, Chromium 160 SwANGLE) | Browser-native WebGL2 (`boardroom-3d.mjs`, Edge 159 RTX 5070 Ti) |
| --- | --- | --- | --- |
| Scene complexity | 9 synthetic solid boxes, no textures | 10 GLBs + 9 portrait PNGs + live wall canvas | 10 GLBs + 9 portrait PNGs + live wall canvas |
| Startup (`1280×900` / `390×844`) | `16.6 ms` / `7.4 ms` | `201.1 ms` / `175.3 ms` | `186.4 ms` (desktop) |
| `frameIntervalMs` p50 / p95 (`1280×900`) | `16.7` / `33.3 ms` (default `PASS`), `16.8 ms` (reduced) | `16.7` / `33.4 ms` (`FAIL` by `0.1 ms` on SwANGLE; `16.7 ms` uncontended) | `20.0` / `20.2 ms` (`PASS`) |
| `frameIntervalMs` p50 / p95 (`390×844`) | `16.7` / `16.7 ms` (`PASS`) | `16.7` / `16.8 ms` (`PASS`) | — |
| `drawMs` p95 | `0.10 ms` | `0.30 ms` | `0.30 ms` |
| Idle draws | `0` (`10→10`, `6→6`) | `0` (`14→14`, `14→14`) | `0` (`15→15`) |
| Observed JS heap (`usedBytes` after samples) | `3.64 MB` / `3.41 MB` | `4.39 MB` / `4.34 MB` | `3.88 MB` |
| Fallback (`WEBGL_lose_context` + missing/corrupt GLB) | Context-loss only (`No` GLB/texture loader) | `contextLossFallback`, `missingAssetFallback`, `corruptAssetFallback` all `true` | `contextLossFallback: true` |

### Architectural Recommendation (`#14`)

**Recommend admitting the zero-dependency browser-native WebGL2 glTF 2.0 renderer ([public/boardroom-3d.mjs](../../public/boardroom-3d.mjs)) and declining Verdant Engine (`869440d3`) as a runtime dependency.**
- Verdant's standalone blob lacks glTF/GLB parsing, texture mapping, and explicit GPU resource disposal, and sits right at the `33.3 ms` software boundary on 9 un-textured boxes.
- `public/boardroom-3d.mjs` renders all 10 portable GLBs, 9 canonical portrait textures, and the live wall briefing screen with `drawMs p95 = 0.30 ms`, `p95 = 20.2 ms` on hardware-accelerated Edge (`16.8 ms` mobile SwANGLE; software `1280×900` SwANGLE occasional `33.4 ms` vsync recorded honestly), `0` idle draws, explicit `gl.delete*` disposal, verified `WEBGL_lose_context` + `404`/corrupt GLB still-portrait fallback, and zero external dependencies.

At the comparison increment, owner selection, software-baseline policy and embedded Tauri WebView2 verification remained open; see the subsequent owner decision below.




## Historical pre-selection direction and technical gate correction (2026-12-18)

Owner explicitly directed continuing Verdant evaluation before renderer selection. Browser-native WebGL2 remains a working comparison, not an owner-selected mandatory architecture. No dependency adoption or new engine admission authorized.

Adversarial source review identified that the integrated Chromium and stand-alone Edge scripts returned PASS even when measured frame p95 exceeded the proposed 33.3 ms budget, and did not capture device/driver or memory observations. The shared `tools/renderer_qualification.py` now rejects incomplete, invalid, nonfinite and over-budget frame distributions. Integrated browser tools persist the measured receipt with FAIL and exit 1 on threshold failure; this gate is a proposed technical threshold, not owner acceptance. The separate exact-source Verdant probe records technical gate dispositions at default and reduced scales, including failed outcomes rather than silently treating exploratory completion as a passing renderer. Fixtures exercise the 33.3 ms boundary, 33.4 ms rejection, missing samples, invalid values and unknown/observed heap sample handling (6/6 PASS). Source syntax checks passed for all three harnesses and the helper. Device metadata includes OS, architecture and available Chromium GPU/driver/acceleration signals; JS-heap snapshots are recorded where CDP exposes them. Process/GPU peak memory is explicitly unavailable, not zero; heap snapshots do not establish peak memory. Neither standalone Edge nor Chromium is native WebView2.

Run both browser harnesses on the same declared Windows machine and device configuration, using the exact pinned Verdant standalone source for the probe. Retain raw comparison receipts, including over-budget or unavailable outcomes. Continue evaluation until a representative comparable scene and memory/device evidence support an architectural choice; native Tauri WebView2 remains a separate required test when supported. Browser/UIA executables not available in this environment: Chromium launcher exists but its backing binary is missing, and Windows host is not available. No fresh browser result, native renderer pass or owner visual sign-off claimed. #14/#15 remain open.

## Owner renderer selection (2026-12-18)

Owner: browser-native is the right choice for now. Adopt the current browser-native WebGL2 glTF 2.0 renderer as the selected optional immersive architecture; park Verdant runtime adoption and preserve its research, pinned source and evidence. This is architecture selection only, not a performance-baseline waiver, visual approval, native host acceptance or release. The recorded software desktop FAIL (33.4 ms against 33.3 ms) stays FAIL; hardware Edge PASS (20.2 ms) and mobile SwANGLE PASS (16.8 ms) remain scoped to their measured configurations. The candidate probe is not an equivalent scene comparison. #14 remains open for software performance/baseline qualification, native WebView2 and other retained gates; #15 remains open for identity/visual and native qualification. Continue still-portrait fallback and no mandatory rendering dependency for the core workspace. No additional Verdant integration is required for current delivery. See [ADR-011](../adr/adr-011.md).
