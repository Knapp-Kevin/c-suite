# C-Suite: Comparative Digital Human Production and Qualification (Daniel)

**Date:** 2026-12-31  
**Baseline `c-suite` commit:** `d1a3895`  
**Workstation:** Windows 11 Pro, AMD Ryzen 7 7800X3D, 64 GB RAM, NVIDIA GeForce RTX 5070 Ti (16,303 MiB VRAM, driver `621.47`)  
**Governance Status:** **Architecture decision REMAINS DEFERRED.** Zero production C-Suite files (`public/boardroom-3d.mjs`, `presentation/models/*.glb`, `public/portraits/*.png`) were modified. Issues `#14` and `#15` remain **OPEN**.

---

## Executive Verdict

- **Prototype A (Generative Open-Source: TRELLIS + Blender Rig):** **Built, animated (60 s), interactively qualified (Gates C & E PASS), and REJECTED on visual & facial-animation gates (Gates A & B FAIL).** While recognizable from the front (`10_side_by_side_portrait.png`), multi-angle inspection (`04_profile_right.png`, `07_closeup.png`, `09_active_speech.png`) proves that a portrait-projected TRELLIS shell has a conspicuous cheek/forehead graft seam, angular hood-like hair, baked lighting, and no true oral cavity, teeth, tongue, or articulated eyeballs.
- **Prototype B (Reallusion CC5 + Headshot 3 + NVIDIA Audio2Face-3D):** **EXTERNAL BLOCKER.** Not installed on workstation; Reallusion's CC5/Headshot trial disables FBX/OBJ/GLB export and watermarks textures, requiring a paid license.
- **Prototype C (Unreal Engine 5.6+ MetaHuman + Mesh to MetaHuman + MetaHuman Animator):** **EXTERNAL BLOCKER (Recommended Next Experiment).** `UnrealEditor.exe` / `EpicGamesLauncher` are not installed on this workstation (only an AppData UE `5.7` config stub exists). Under Epic's updated UE `5.6+` licensing, MetaHuman export to third-party engines is **legally permitted** (free under `$1M` gross annual revenue with `0%` non-Unreal royalty).
- **Overall Recommendation:** **Recommend NONE of the currently executable prototypes as final production quality.** Authorize installing **Unreal Engine `5.6+` + MetaHuman** (Prototype C) on this RTX 5070 Ti workstation to test `Mesh to MetaHuman` + `MetaHuman Animator` with Daniel's `am_michael` voice, or authorize a commercial Blender portrait-fitter (e.g., KeenTools FaceBuilder) if staying strictly lightweight/browser-portable.

---

## 1. Provisional Weighted Comparison

> Visual acceptance, recognizable identity, and functioning animation are mandatory gates irrespective of aggregate score.

| Dimension | Weight | Prototype A (TRELLIS + Blender Rig) | Prototype B (CC5 + Headshot 3) | Prototype C (UE 5.6+ MetaHuman) |
|---|---:|---|---|---|
| **Visual realism** | 30% | **FAIL (12/30)** — graft seam, hood hair, baked lighting | *Blocked (trial export disabled)* | *Blocked (UE 5.6+ not installed)* |
| **Resemblance to Daniel** | 25% | **19/25** front; **6/25** profile (`04_profile_right.png`) | *Blocked* | *Blocked* |
| **Natural facial animation** | 20% | **FAIL (7/20)** — stretches closed-mouth pixels (`09_active_speech.png`) | *Blocked* | *Blocked* |
| **Natural body movement** | 15% | **10/15** — 16-bone seated rig, breathing, gestures | *Blocked* | *Blocked* |
| **Portability & integration** | 5% | **5/5** — `639 KB` GLB | *Blocked (paid license req.)* | *Permitted under UE 5.6+ EULA; shader/groom bake req.* |
| **Runtime performance** | 5% | **5/5** — `20.0 ms p50` / `20.1 ms p95` (RTX 5070 Ti) | *Blocked* | *Blocked* |
| **Gate Status** | — | **Gates C & E PASS; Gates A & B FAIL** | **EXTERNAL BLOCKER** | **EXTERNAL BLOCKER** |

---

## 2. Prototype A: Generative Open-Source Pipeline (Executed & Qualified)

### Pipeline & Sources (`local/digital-human-qual/`)
- **Base Generative Asset:** `presentation/sources/busts/daniel.glb` (`4,800` tris, generated offline from `public/portraits/daniel.png` via `microsoft/TRELLIS-image-large`, MIT).
- **Rigging & Morph Authoring (`tools/build_proto_a_daniel.py` in Blender `5.3.1`):**
  - Added seated blazer lower torso, sleeves, and hands (`5,410` total tris), `16`-bone upper-body armature (`Root`, `Spine`, `Chest`, `Neck`, `Head`, `Jaw`, `Eye_L/R`, `Shoulder_L/R`, `UpperArm_L/R`, `Forearm_L/R`, `Hand_L/R`), and `14` localized facial shape keys (`blink_L/R`, `brow_up`, `brow_focus`, `smile`, `viseme_A`–`viseme_H`).
- **Shared 60s Speech & Phoneme Timeline (`shared/daniel_60s.wav` + `shared/daniel_60s_visemes.json`):**
  - `63.5 s` local speech (`Microsoft David Desktop`, `2,040,288` bytes, `644` SAPI `VisemeReached` phoneme events, zero cloud calls). Note: `models--hexgrad--Kokoro-82M` is cached locally for Daniel's assigned `am_michael` voice (`src/sonic-rift.mjs`), while `sr-release\.venv` lacks `python.exe`.
- **Interactive Live Viewer (`prototype-a/viewer/`):**
  - Three.js `r180` web app supporting camera orbit + 8 presets (`Front`, `3/4 R/L`, `Prof R/L`, `Rear`, `Close-Up`, `Boardroom`), `Idle`/`Listening`/`Thinking`/`Speaking` states, synchronized 60s speech + instant **Interrupt**, dynamic gaze (`Principal`, `Left Exec`, `Right Exec`), and `Reduced Motion`.

### Gate Results (A–E)
- **Gate A (Visual Stills — `evidence/01_front.png` .. `10_side_by_side_portrait.png`):** **FAIL.** Front view matches `daniel.png` well, but `+90°` profile (`04_profile_right.png`) and close-up (`07_closeup.png`) show the hard portrait-mask seam, smeared side hair, and hood silhouette.
- **Gate B (60-Second Video — `local/digital-human-qual/prototype-a/renders/prototype_a_60s.mp4`):** **FAIL.** `900` frames (`15 fps`, `60.0 s`, H.264 + AAC) demonstrate Idle -> Speaking 1 -> Thinking -> Speaking 2 -> Interruption/Recovery -> Closing, but `09_active_speech.png` confirms that deforming a closed-mouth TRELLIS shell stretches painted lip pixels rather than opening an anatomical mouth with teeth and tongue.
- **Gate C (Interactive Functionality — `evidence/proto_a_metrics.json`, `11_interactive_viewer.png`):** **PASS.** Verified camera presets, state transitions, speech start + interrupt (`interruptedCount: 1`), gaze shift (`-14°`), reduced motion, and `0` console/page errors.
- **Gate D (Reproducibility & Portability):** **PASS.** `daniel_proto_a.blend` and `daniel_proto_a.glb` (`639,448` bytes) preserved.
- **Gate E (RTX 5070 Ti Performance):** **PASS.** `32 ms` startup, `20.0 ms p50` / `20.1 ms p95` / `20.2 ms p99`, `+223 MiB` VRAM delta (`5,410` tris).

---

## 3. GameFactory-3A, TRELLIS.2 & GBD Governance Audit

Inspected `OpenDCAI/GameFactory-3A` at GBD pin `b185ac5bc627fb5ebd0d4588a3d39b9c056bd8c5`:
- **`pipeline/assets_gen/gen_3d_object/` & `TRELLIS.2`:** Produces static, unrigged meshes (upstream `TRELLIS.2` recommends `24 GB` VRAM, exceeding the `16 GB` RTX 5070 Ti without tiled decoding). Does **not** generate anatomical oral cavities, teeth, or facial blendshapes.
- **`pipeline/assets_gen/gen_motion/`, `operators/gen_motion/funcs/vibe_motion_utils/`, `agent_skills/asset_qa/motion/SKILL.md`:** Provides JSON-driven IK/body motion (`skeleton.py`, `skinning.py`, `vibe_motion_utils`) and external `Puppeteer`/`MoMask` runners for full-body locomotion/retargeting, **not** photorealistic facial rigging or phoneme viseme authoring.
- **GBD Governance:** `GameFactory-3A` remains a scoped 50-file research reference (`#121` licensing clarification open); `Reverse Animate Anything` (`5aeda9f0`) and `TRELLIS.2` (`75fbf018`) remain external-only research references.

---

## 4. External Blockers & Exact Unblock Requirements

| Prototype | Exact Workstation Finding | Exact Unblock Prerequisite |
|---|---|---|
| **Prototype B (Reallusion CC5 + Headshot 3 + Audio2Face-3D)** | Not installed (`C:\Program Files`, `D:\` scanned). | Paid CC5 + Headshot 3 license required for FBX/GLB export (trial disables export & watermarks textures), plus NVIDIA Audio2Face-3D NIM/container setup. |
| **Prototype C (UE 5.6+ MetaHuman)** | `UnrealEditor.exe` / `EpicGamesLauncher` absent (only `AppData\Local\UnrealEngine\5.7` config stub present). | Owner authorization to install Epic Games Launcher + Unreal Engine `5.6+` (~60–80 GB on `D:\` or `C:\`) and sign into owner's Epic account. Third-party engine export is legally permitted under UE `5.6+` EULA (`0%` non-UE royalty, free `< $1M` revenue). |

---

## 5. Owner-Review Package (Local Workstation)

Launch **`c:\dev\personal\c-suite\local\digital-human-qual\Open-Owner-Review.cmd`** (starts a local loopback HTTP server on `127.0.0.1:8789` and opens `index.html`) to inspect:
- Playable Prototype A interactive viewer (`prototype-a/viewer/`)
- 60-second conversational video (`prototype-a/renders/prototype_a_60s.mp4`)
- All 11 Gate A/C stills (`docs/qualification/digital-human-comparative/evidence/`)
- Previous MakeHuman CC0 baseline (`local/avatar-qual/`) for side-by-side comparison.
