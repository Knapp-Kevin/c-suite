# C-Suite Comparative 3D Architecture Qualification Report

**Date:** 2026-12-31  
**Baseline `c-suite` commit:** `f6e5c65`  
**Workstation:** Windows 11 Pro, AMD Ryzen 7 7800X3D, 64 GB RAM, NVIDIA GeForce RTX 5070 Ti (16,303 MiB VRAM, driver `621.47`)  
**Browser Runtime:** Microsoft Edge `159.0.4402.78` (`ANGLE NVIDIA GeForce RTX 5070 Ti Direct3D11 vs_5_0 ps_5_0`)  
**Authoring Runtime:** Blender `5.3.1` (`hash 6dba84d904e6`)  
**Governance Status:** **Architecture selection PENDING owner acceptance.** No production C-Suite renderer (`public/boardroom-3d.mjs`), canonical portrait (`public/portraits/*.png`), or production model (`presentation/models/*.glb`) was modified. Issues `#14` and `#15` remain **OPEN**.

---

## 1. Executable Comparative Prototypes

All prototypes are staged in the gitignored experimental directory `local/comparative-3d/` (extracted from `C-Suite-3D-Comparative-Prototypes-2026-12-31.zip` plus the Phase 3 rigged Daniel proof):

| Prototype | Location (gitignored) | Execution / Qualification Command | Status |
|---|---|---|---|
| **Three.js r180** (`three@0.180.0`) | `local/comparative-3d/prototypes/threejs/` | `python -B local/comparative-3d/tools/run_hw_benchmarks.py` | **PASS** (RTX 5070 Ti hardware WebGL2) |
| **C-Suite WebGL2 Control** | `public/boardroom-3d.mjs` (unmodified) | `python -B local/comparative-3d/tools/run_hw_benchmarks.py` | **PASS** (RTX 5070 Ti hardware WebGL2) |
| **Daniel Rigged Embodiment Proof** | `local/comparative-3d/prototypes/daniel-embodiment/` | `blender --background --python local/comparative-3d/tools/build_daniel_rigged_proof.py` + `python -B local/comparative-3d/tools/qualify_daniel_embodiment.py` | **Mechanical PASS** / **Visual fidelity HOLD** |
| **Godot 4.8** | `local/comparative-3d/prototypes/godot/` | Retained ZIP receipts (`evidence/godot-receipt.json`) | **Headless PASS**; graphical & web export **BLOCKED** (Godot 4.8 binary + 1.35 GB web templates absent) |
| **Unity 6** | `local/comparative-3d/prototypes/unity/` | Retained ZIP receipts (`evidence/fbx-roundtrip.json`) | **FBX Round-Trip PASS**; compile/runtime **BLOCKED** (licensed Unity 6 Editor absent) |

---

## 2. Source-Bound Graphical and Performance Qualification Receipts

All receipts are committed under `docs/qualification/comparative-3d/evidence/`:
- `threejs-rtx5070ti.json` (Edge 159 D3D11 on RTX 5070 Ti)
- `csuite-webgl2-rtx5070ti.json` (Edge 159 D3D11 on RTX 5070 Ti)
- `daniel-embodiment-rtx5070ti.json` (Blender 5.3.1 + Three.js r180 on RTX 5070 Ti)
- `three-receipt.json` (retained Chromium 156 SwiftShader software baseline from ZIP)
- `godot-receipt.json` (retained Godot 4.8-stable headless receipt from ZIP)

### Same-Hardware RTX 5070 Ti vs. Software SwiftShader Comparison

> Note: Edge 159 headless `requestAnimationFrame` paces at a 50 Hz (`20.0 ms`) vsync interval; `CPU submit p95` / `lastFrameMs` isolates actual per-frame CPU/WebGL submission cost.

| Engine & Mode | Viewport | Renderer | Startup / Load (ms) | Frame `p50` (ms) | Frame `p95` (ms) | Frame `p99` (ms) | CPU Draw `p95` (ms) | Tris / Draws | VRAM Delta (MiB) | Edge RAM (MB) | `33.3 ms` Gate |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **Three.js r180 (9 seats, HW)** | `1280×900` | RTX 5070 Ti D3D11 | `354.9` / `149.3` | `20.0` | `20.1` | — | `0.2` | `43,390` / `10` | `+96` | `1193.8` | **PASS** |
| **Three.js r180 (9 seats, HW)** | `390×844` | RTX 5070 Ti D3D11 | `71.7` / `159.9` | `20.0` | `20.1` | — | `0.3` | `43,390` / `10` | `+15` | `1228.9` | **PASS** |
| **Three.js r180 (Rig fixture, HW)** | `1280×900` | RTX 5070 Ti D3D11 | `—` | `20.0` | `20.1` | — | `0.2` | `8,832` / `13` | `+96` | `1193.8` | **PASS** |
| **C-Suite WebGL2 (10 GLBs, HW)** | `1280×900` | RTX 5070 Ti D3D11 | `245.0` / `287.5` | `20.0` | `20.1` | `20.1` | `0.2` | `~43,198` / `2+` | `+170` | `1128.2` | **PASS** |
| **C-Suite WebGL2 (10 GLBs, HW)** | `390×844` | RTX 5070 Ti D3D11 | `218.3` / `281.2` | `20.0` | `20.1` | `20.2` | `0.1` | `~43,198` / `2+` | `+96` | `1167.1` | **PASS** |
| **Daniel Rigged Proof (HW)** | `1280×900` | RTX 5070 Ti D3D11 | `28.0` | `20.0` | `20.1` | `20.2` | `—` | `6,474` / `—` | `+136` | `—` | **PASS** |
| **Three.js r180 (9 seats, SW)** | `1280×900` | SwiftShader (ZIP) | `993.7` | `33.3` | `750.0` | — | `7.4` | `43,390` / `10` | N/A | N/A | **FAIL** |
| **Three.js r180 (9 seats, SW)** | `390×844` | SwiftShader (ZIP) | `408.4` | `66.7` | `1266.6` | — | `18.2` | `43,390` / `10` | N/A | N/A | **FAIL** |

All hardware runs recorded **0 console/page errors**, **0 unauthorized external requests**, **0 `glError`**, **`idleDraws = 0`** (Three.js), and **WebGL context-loss fallback PASS**.

### Screening Threshold Assessment (`33.3 ms p95`)
- On hardware WebGL2 (RTX 5070 Ti), both Three.js r180 and C-Suite WebGL2 comfortably clear `33.3 ms p95` (`20.1 ms` vsync-paced, `0.2 ms` CPU submit).
- On software SwiftShader (`three-receipt.json`), 9-seat Three.js fails `33.3 ms p95` (`750–1266 ms`). Rather than weakening the `33.3 ms` screening threshold, **software-only WebGL environments without GPU acceleration should automatically default to C-Suite's accessible still-portrait Conference Mode** (preserving `33.3 ms p95` for GPU-accelerated 3D).

---

## 3. Side-by-Side Visual Comparison

Inspected captures (stored in `docs/qualification/comparative-3d/evidence/screenshots/`):
- **Three.js r180 9-seat (`three-hw-1280-nine.png`) vs. C-Suite WebGL2 (`csuite-hw-1280-boardroom.png`):**
  - C-Suite's custom WebGL2 control frames the full conference room (table, chairs, briefing display, 9 seated busts), whereas the Three.js comparative harness renders the 9 canonical busts on a minimal table disc.
  - Both share the **same underlying asset limitation**: the 9 canonical GLBs (`4,800` tris each) are static, mid-chest-truncated busts with baked portrait lighting, angular hair silhouettes, and zero skeletal or facial rigging.
- **Daniel Embodiment Proof (`daniel-emb-0deg.png`, `daniel-emb-speech.png`, `daniel-emb-fallback.png`) vs. Canonical `public/portraits/daniel.png`:**
  - **Mechanical & Animation Verification:** `daniel_rigged.glb` (`6,474` tris, `14` bones, `9` morph targets) visibly demonstrates independent eyeball gaze (`Eye_L`, `Eye_R`), jaw/mouth + viseme articulation (`mouth_open`, `viseme_aa/ee/oh/fv`, `smile`) driven by 24 kHz mono PCM WAV envelope matching Sonic Rift/Kokoro, reduced-motion pause, and graceful fallback to `daniel.png`.
  - **Candid Visual Diagnosis:** Visual inspection of `daniel-emb-0deg.png` and `daniel-emb-speech.png` confirms that **procedural primitive/sphere sculpting with 2D frontal portrait projection is NOT visually acceptable for production executive identity**: facial proportions, eye-socket integration, hair volume, and clothing folds require an artist-grade / base-humanoid mesh pipeline rather than procedural spheres.

---

## 4. Executive Avatar Feasibility & Pipeline Assessment

### Game Builder Deluxe (GBD) Pinned Tool Evaluation

| Tool / Component | GBD Pinned Commit / License | GBD Disposition | C-Suite Pipeline Verdict |
|---|---|---|---|
| **Blender Skills & Blender 5.3.1** | `arjun988/blender-skills` (`7867ac6d`, MIT) + local Blender `5.3.1` | Gitlink `external/blender-skills` + host binary | **ADOPT** as headless rigging, UV, and glTF 2.0 export backbone. |
| **glTF Transform** | `donmccurdy/glTF-Transform` (`18cd42c5`, MIT) | Admitted source | **ADOPT** for meshopt/Draco/texture optimization & node validation. |
| **glTF Validator** | `KhronosGroup/glTF-Validator` (`40a561da`, Apache-2.0) | Admitted source | **ADOPT** as mandatory CI/local GLB schema gate. |
| **OpenABF** | `educelab/OpenABF` (`6a314139`, Apache-2.0, 20 headers) | Admitted inert source | **OPTIONAL** for automated UV unwrapping/overlap repair if custom meshes are unwrapped outside Blender. |
| **TextureCraft** | `thepixopik/texturecraft` (`9608a4cb`, MIT, 37 bake files) | Admitted inert source | **USEFUL** for deterministic normal/AO/curvature map baking of base humanoid meshes. |
| **Rhubarb Lip Sync** | `DanielSWolf/rhubarb-lip-sync` (`db4fcbfa`, MIT) | Admitted inert source (`core/animation/exporters`) | **RECOMMENDED** for offline/buffered Kokoro WAV-to-viseme timing (superior to raw RMS amplitude). |
| **TRELLIS.2 & O-Voxel** | `microsoft/TRELLIS.2` (`75fbf018`, MIT + 93-file subtree) | External-only (`24 GB VRAM` > `16 GB` RTX 5070 Ti) | **DEFER / DO NOT RELY ON**: exceeds 16 GB VRAM target and produces unrigged static meshes. |
| **GameFactory-3A** | `OpenDCAI/GameFactory-3A` (`b185ac5b`, Apache-2.0/MIT) | Scoped 50 files; `#121` license clarification open | **DEFER**: research/orchestration scope, not a character-rigging solution. |
| **Three-VRM & UniVRM** | `pixiv/three-vrm` (`d381848d`, **Held**) / `vrm-c/UniVRM` (`0c9d3359`, 6-file control rig) | Three-VRM humanoid **Held** (VRM spec grant unrecovered) | **WATCH**: VRM humanoid rig conventions are ideal conceptually, but do not bundle `three-vrm` until license clearance is resolved; standard glTF 2.0 armature + morph targets in Three.js r180 has zero license blocker. |
| **Reverse Animate Anything** | `GameFXAI/reverse-animate-anything` (`5aeda9f0`) | Tracked in GBD external research | **DEFER**: automated AI rigging remains unverified for facial/eye precision. |
| **ozz-animation** | `guillaumeblanc/ozz-animation` (`744eb9d9`, MIT, 15 files) | Admitted inert source | **NOT NEEDED for Three.js** (C++ runtime; Three.js `AnimationMixer` handles glTF skeletal/morph blending natively). |

### Portrait-to-3D vs. Rigged Base Humanoid & Triangle Budget
1. **Portrait-to-3D Generation (TRELLIS.2 / single-image meshes):** Produces static, unrigged, water-tight blobs with baked lighting and no eye/jaw/mouth cavity topology. Unsuitable for expressive, lip-synced executives.
2. **Rigged Anatomically Continuous Humanoid (Blender 5.3.1 -> glTF 2.0):** Required for credible gaze, blinking, jaw/viseme speech sync, and seated gestures.
3. **Triangle Budget Revision:** With `43,390` triangles across 9 executives consuming only **`0.2 ms` CPU submit** and **`+96 MiB` VRAM** on the RTX 5070 Ti, the historical **4,800-tri/executive cap is overly restrictive**. Revising the hardware budget to **15,000–25,000 triangles per executive** (`~135k–225k` total boardroom triangles, `< 1.5 ms` GPU/CPU submit on RTX 5070 Ti) enables continuous head/neck/torso topology, clean eye sockets, hair geometry, and tailored suits.

---

## 5. Recommended Rendering Engine and Asset Pipeline (Awaiting Owner Acceptance)

- **Recommended Rendering Engine:** **Three.js `r180` inside C-Suite's browser + Tauri WebView2 shell** (replacing `public/boardroom-3d.mjs`'s custom WebGL2 renderer *only after owner approval*).
  - **Why:** Passes `33.3 ms p95` with huge headroom (`20.1 ms` vsync / `0.2 ms` CPU submit) on RTX 5070 Ti, natively supports glTF 2.0 skeletal skinning + morph-target visemes + `PMREMGenerator` studio PBR + `AnimationMixer`, requires zero external native engine binaries or 1.35 GB export templates, preserves 100% separation from C-Suite's Node/SQLite/persona/inference state, and supports zero-idle-draw demand rendering.
- **Recommended Asset Pipeline:** **Blender `5.3.1` + licensed/original base humanoid rig template + `glTF-Validator` / `glTF-Transform` + Sonic Rift/Kokoro WAV + Rhubarb-style viseme envelope**, with automatic fallback to `public/portraits/*.png` on software-only WebGL or WebGL context loss.

---

## 6. Justified Alternative Architecture

If Three.js `r180` fails embedded Tauri WebView2 qualification on Windows (or if native-only desktop rendering is later mandated):
- **Primary Alternative:** **Retain C-Suite's existing custom WebGL2 + Still-Portrait Conference Mode** for lightweight zero-dependency operation (zero new dependencies, already qualified in `csuite-webgl2-rtx5070ti.json`).
- **Secondary Native Alternative:** **Godot 4.8** (once the official binary and 1.35 GB web export templates are installed and graphically benchmarked on RTX 5070 Ti), though embedding Godot inside C-Suite's HTML/Tauri workspace adds substantial IPC and packaging complexity compared to Three.js.

---

## 7. Staged Implementation Plan for All Nine Executives

1. **Stage 1 (Owner Decision):** Approve Three.js `r180` migration and revised 15k–25k tri/executive hardware budget (keeping still-portrait fallback for software WebGL).
2. **Stage 2 (Daniel Pilot Asset):** Author an artist-grade / clean-topology base seated humanoid rig in Blender `5.3.1` fitted to `public/portraits/daniel.png` (continuous head/neck/jacket, open eye sockets, layered hair, `14+` bones, `9+` ARKit/Rhubarb visemes), validated with `glTF-Validator`.
3. **Stage 3 (Remaining 8 Executives):** Instantiate the qualified rig template for `alex`, `marcus`, `priya`, `elena`, `nadia`, `adrian`, `morgan`, and `samira` with officer-specific facial morphology, hair, and attire matching `public/portraits/*.png`, verified side-by-side by the owner.
4. **Stage 4 (Three.js Boardroom & Sonic Rift Integration):** Swap `public/boardroom-3d.mjs` internals to Three.js `r180` (`ROOM_ENV` PBR, camera presets, active-speaker spotlight, Rhubarb/WAV lip-sync hook to `public/sonic-rift-voice.mjs`, `reduced-motion`, context-loss fallback).
5. **Stage 5 (Qualification):** Run `npm run qualify:w1`, embedded Tauri WebView2 qualification, keyboard/Narrator accessibility, and close `#14` / `#15` only when all retained criteria pass.

---

## 8. Verified Results, Unresolved Defects, and Remaining Blockers

### Verified Results
- Same-hardware RTX 5070 Ti benchmarks completed for Three.js `r180` (`threejs-rtx5070ti.json`) and C-Suite WebGL2 control (`csuite-webgl2-rtx5070ti.json`) at `1280×900` and `390×844` with `20.0 ms p50` / `20.1 ms p95`, `0.2 ms` CPU submit, zero errors, and context-loss recovery.
- Blender `5.3.1` glTF 2.0 rigged + morph-target export and Three.js `r180` Sonic Rift WAV lip-sync / gaze / reduced-motion / fallback pipeline verified (`daniel-embodiment-rtx5070ti.json`).

### Unresolved Defects
- **Production static busts (`presentation/models/*.glb`):** Unrigged, chest-truncated, baked-lighting artifacts remain in production until Stage 2–3.
- **Procedural Daniel proof visual fidelity:** Procedural UV-sphere head + frontal portrait projection is mechanically qualified but visually non-production-grade (`daniel-emb-0deg.png`).

### Remaining External / Host Blockers
1. **Godot 4.8 graphical & web export:** Official Godot 4.8 binary and 1.35 GB web export templates are not installed on this workstation.
2. **Unity 6 compilation & runtime:** Licensed Unity 6 Editor installation is not present on this workstation.
3. **Three-VRM license clearance:** Held in GBD pending upstream VRM specification grant recovery (non-blocking for standard glTF 2.0 in Three.js).
4. **Native Tauri WebView2 & WDAC signing:** Remains tracked separately under `#17`.
