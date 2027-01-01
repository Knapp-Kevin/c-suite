# C-Suite Production-Quality Executive Avatar Qualification (Daniel)

**Date:** 2026-12-31  
**Baseline `c-suite` commit:** `e50aad1`  
**Workstation:** Windows 11 Pro, AMD Ryzen 7 7800X3D, 64 GB RAM, NVIDIA GeForce RTX 5070 Ti (16,303 MiB VRAM, driver `621.47`)  
**Authoring Runtime:** Blender `5.3.1` (`hash 6dba84d904e6`) + MPFB2 `2.0.18` (MakeHuman Plugin For Blender)  
**Governance Status:** **Architecture selection SUSPENDED pending Kevin's visual acceptance.** No production C-Suite renderer (`public/boardroom-3d.mjs`), canonical portrait (`public/portraits/*.png`), or production model (`presentation/models/*.glb`) was modified. Issues `#14` and `#15` remain **OPEN**.

---

## 1. Capability-First Character-Production Workflow Evaluation

| Workflow / Tool | License & Provenance | Host Availability | Assessment for C-Suite Executive Avatars |
|---|---|---|---|
| **MPFB2 (`2.0.18`) + MakeHuman CC0 (`hm08` + system/suit packs)** | **CC0** exported assets & `hm08` mesh; GPL-3.0 Blender authoring plugin (tool only; outputs remain CC0) | **Installed & Qualified** (`Blender 5.3.1` + `makehuman_system_assets_cc0.zip` + `suits02_cc0.zip`) | **Best immediately executable open-source baseline.** Produces anatomically continuous humanoids with real eyes, eyebrows, eyelashes, teeth, tongue, tailored suits, `163`-bone rig, and anatomical expression/viseme shape keys. |
| **Blender `5.3.1` + Rigify / glTF 2.0** | GPL-3.0 authoring tool; standard glTF 2.0 export | **Installed & Qualified** | Ideal offline authoring, lighting, EEVEE Next rendering (`0.4–0.6s/frame` on RTX 5070 Ti), and portable GLB export. |
| **Rhubarb Lip Sync / SAPI Phoneme Visemes** | MIT (`DanielSWolf/rhubarb-lip-sync`, GBD pin `db4fcbfa`) + Windows local SAPI `VisemeReached` | **SAPI Phoneme Timeline Qualified** (`110` events in `daniel_visemes.json`); Rhubarb binary not in PATH | **Essential upgrade over amplitude flapping.** Drives true Preston Blair visemes (`A`–`H`) + jaw rotation synced to spoken words. |
| **Unreal Engine 5 + MetaHuman** | Epic Content / Unreal Engine EULA (engine-bound; **not** portable to browser/WebGL2) | **Not installed** (`UnrealEditor` / `EpicGamesLauncher` absent) | Highest photorealistic ceiling, but locks C-Suite into a multi-GB native Unreal runtime and cannot export portable WebGL2/WebView2 GLBs under standard MetaHuman terms. |
| **Unity 6 Humanoid / Digital Human** | Proprietary Unity Editor + Digital Human sample terms | **Not installed** | Strong humanoid retargeting, but Editor absent on workstation and requires Unity runtime packaging. |
| **Godot 4.8 Humanoid** | MIT engine | **Not installed** (1.35 GB web templates absent) | Viable target runtime if native/desktop packaging is later chosen, but not a character-creation tool itself. |
| **VRM / VRoid (`three-vrm`, `vrm` Blender ext)** | MIT/VRM (`three-vrm` humanoid **Held** in GBD pending VRM spec grant) | Blender `vrm` `4.10.6` available in index | Good humanoid standard, though VRoid aesthetic leans stylized/anime unless paired with realistic textures. |
| **TRELLIS.2 / Portrait-to-3D (`tools/image-to-3d/`)** | MIT (`microsoft/TRELLIS.2`, 24 GB VRAM rec.) | Evaluated previously in `docs/reviews/bust-seams/BRIEF.md` | **Rejected for animated executives:** produces static hollow shells with baked lighting, mask seams, and no eyes/jaw/mouth cavity. |
| **Parametric Portrait Fitters (KeenTools FaceBuilder / FLAME / ICT-FaceKit)** | KeenTools: commercial; FLAME: non-commercial research; ICT-FaceKit: research | Not installed | **Strongest path to 1:1 photorealistic likeness** from a single portrait if commercial licensing (e.g., KeenTools FaceBuilder for Blender) is later authorized. |
| **OpenABF / TextureCraft / GameFactory-3A** | OpenABF Apache-2.0; TextureCraft MIT; GameFactory-3A (`#121` pending) | Inert GBD source admissions | Useful supporting utilities for UV flattening (`OpenABF`) and map baking (`TextureCraft`), not standalone character generators. |

---

## 2. Reproducible Pipeline & Verified Asset Provenance

All authoring sources live in `local/avatar-qual/`:
1. **Base Anatomy & Rig (`build_daniel_avatar.py`):**
   - `hm08` (`base.obj`, MakeHuman **CC0**): mature male (`gender=1.0`, `age=0.68`, `muscle=0.60`, `weight=0.52`), parametric jaw/cheek/brow targets baked into resting geometry, `163`-bone `default` rig.
   - `skins/middleage_caucasian_male/middleage_caucasian_male.mhmat` (**CC0**, `makehuman_system_assets_cc0.zip`) with `ENHANCED_SSS` in Blender renders and `middleage_lightskinned_male_diffuse.png` in portable GLB.
   - `eyes/high-poly` + `brown.mhmat`, `eyebrows/eyebrow002`, `eyelashes/eyelashes01`, `teeth/teeth_shape01`, `tongue/tongue01`, `hair/short02` (dark charcoal tint), `clothes/male_elegantsuit01` (navy suit + light-blue shirt + striped tie) — all **CC0** from `makehuman_system_assets_cc0.zip`.
   - `14` clean animation shape keys: `blink_L`, `blink_R`, `brow_up`, `brow_focus`, `smile`, plus Preston Blair phoneme visemes `viseme_A`–`viseme_H`.
2. **Local Speech & Phoneme Timeline (`daniel_speech.wav` + `daniel_visemes.json`):**
   - Synthesized locally via Windows `System.Speech` (`Microsoft David Desktop`, `0` cloud calls, `423,972` bytes, `12.96 s`) with `110` exact `VisemeReached` phoneme events mapped to `viseme_A`–`viseme_H` + `jaw` rotation (`0°`–`9.5°`).
3. **Measured Asset & Runtime Profile (`viewer-metrics.json`):**
   - **Portable GLB (`daniel_executive.glb`):** `45,136` triangles (after stripping covered torso under suit), `163` bones, `14` morph targets, `14.7 MB`.
   - **Edge 159 (RTX 5070 Ti D3D11) Live Viewer:** `180 ms` load, `20.0 ms p50` / `20.1 ms p95` (50 Hz headless vsync cap), `+287 MiB` VRAM delta, `0` console/page errors.

---

## 3. Visual & Animated Evidence (Inspected)

### Rendered Stills (`docs/qualification/avatar-qualification/evidence/`)
- `01_neutral_front.png` (`0°`)
- `02_three_quarter_right.png` (`+35°`)
- `03_three_quarter_left.png` (`-35°`)
- `04_profile_right.png` (`+90°`)
- `05_profile_left.png` (`-90°`)
- `06_rear.png` (`180°`)
- `07_closeup_face.png` (tight facial close-up: iris/pupil, eyelashes, eyebrows, hairline, skin shading)
- `08_speaking_active.png` (active phoneme open mouth showing upper/lower teeth & tongue)
- `09_listening_idle.png` (attentive listening gaze & warm expression)
- `10_side_by_side_portrait.png` (side-by-side comparison against canonical `public/portraits/daniel.png`)
- `11_interactive_viewer.png` (live Three.js `r180` interactive capture)

### Recorded Video & Playable Interactive Demo (Local Workstation)
- **Recorded MP4 Video (`15.1 s`, 24 fps H.264 + AAC muxed audio):** `local/avatar-qual/renders/daniel_conversation.mp4` (`1,208,724` bytes) — demonstrates listening/blink intro -> phoneme-synced speaking with head nods & gaze -> smooth return to listening.
- **Playable Interactive 3D Demo:** `local/avatar-qual/viewer/index.html` (camera orbit + `0°`/`35°`/`-35°`/`90°`/`180°`/`Close-Up` presets, `Listening` / `Speak Briefing (Phoneme Sync)` / `Idle` / `Reduced Motion` controls).

---

## 4. Candid Assessment Across the Eight Owner Criteria

| Criterion | Observed Result | Honest Defect / Gap Assessment |
|---|---|---|
| **1. Identity Fidelity** | **Moderate (HOLD for owner review)** | `10_side_by_side_portrait.png` shows a credible mid-career male executive, **but** generic `hm08` + `short02` reads slightly younger (~35–40) and smoother than Daniel's canonical ~50-year-old weathered portrait (`public/portraits/daniel.png`) with salt-and-pepper temples and nasolabial character lines. |
| **2. Anatomical Quality** | **PASS** | Continuous head, ears, jawline, neck, eye sockets, oral cavity, teeth, and tongue — zero graft seams or floating masks. |
| **3. Professional Appearance** | **PASS** | Tailored navy suit jacket, crisp light-blue collared dress shirt, striped tie, grounded seated chair posture. |
| **4. Hair, Skin & Clothing Quality** | **PASS (with polish headroom)** | Real alpha-feathered hair strands (`07_closeup_face.png`), SSS skin, and clean suit; adding custom salt-and-pepper temple hair cards and normal-mapped skin aging lines would elevate realism further. |
| **5. Natural Facial Motion** | **PASS** | Smooth blinking, brow emphasis, subtle smile, and jaw rotation without mesh tearing. |
| **6. Eye Contact & Gaze** | **PASS** | Independent `eye.L`/`eye.R` rotation with natural dark-brown iris and studio catchlights. |
| **7. Speech Articulation** | **PASS** | Driven by `110` SAPI phoneme `VisemeReached` cues mapped to Preston Blair `viseme_A`–`viseme_H` + jaw pitch (not naive amplitude flapping). |
| **8. Overall Believability** | **Strong structural leap; awaiting owner acceptance** | Far superior to both the static TRELLIS busts and procedural spheres; owner must decide whether this MakeHuman CC0 baseline meets visual bar or whether commercial portrait-fitting (e.g., KeenTools FaceBuilder / MetaHuman) is warranted for 1:1 facial likeness. |

---

## 5. Next Steps (Awaiting Owner Visual Acceptance)

Architecture selection remains **OPEN**. Upon Kevin's review of `10_side_by_side_portrait.png`, `daniel_conversation.mp4`, and `local/avatar-qual/viewer/`:
- **If accepted as the baseline:** Refine age/temple-gray textures for Daniel and scale the reproducible `MPFB2` + `glTF 2.0` + phoneme-viseme pipeline to the remaining 8 executives, then resume engine selection.
- **If higher 1:1 portrait likeness is required:** Authorize either a commercial portrait-fitting tool (e.g., KeenTools FaceBuilder in Blender) or Unreal Engine 5 MetaHuman evaluation.
