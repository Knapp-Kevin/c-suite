# C-Suite: Unreal-Native Character Animation & Executive Boardroom Qualification

**Date:** January 1, 2027  
**Engine:** Unreal Engine `5.9` (`MetaHumanCharacter`, `MetaHumanAnimator`, `ControlRig`, `IKRig`, `MovieRenderPipeline`, Lumen GI & Reflections)  
**Hardware:** NVIDIA GeForce RTX 5070 Ti (`16,303 MB` VRAM), AMD Ryzen 7 7800X3D, `64 GB` RAM, Windows 11 Pro  
**Incremental Expenditure:** `$0.00`  
**Issues / Architecture:** `#14` and `#15` remain **OPEN**; production rendering architecture remains **UNDECIDED**; Game Builder Deluxe remains **UNMODIFIED**.

> [!NOTE]
> **Technical Wardrobe Label:** `MH_Alex` (`2b92b4f` v4) and `MH_Daniel_TechTest` (a copy of `MH_Daniel` `13964bb` wearing neutral `WI_DefaultGarment`) are used strictly for **technical animation and boardroom qualification**. Neutral temporary clothing does **not** satisfy final executive wardrobe acceptance, and all source facial checkpoints (`/Game/MetaHumans/Daniel/MH_Daniel`, `/Game/MetaHumans/Alex/MH_Alex`, and the seven team checkpoints at `21f26c8`) remain unmodified.

---

## 1. Track A: Native MetaHuman Animation Results

### 1.1 Kokoro-82M Speech Synthesis & MetaHuman Animator Audio-to-Face

All three speech tracks were synthesized locally on CUDA (`hexgrad/Kokoro-82M` via Sonic Rift's local `.venv`, `24,000 Hz`, mono `PCM_16`), imported into UE 5.9 as `USoundWave` assets, and solved using UE 5.9's native `UMetaHumanPerformance` (`InputType = EDataInputType.AUDIO`, `StartPipeline(True)`):

| Track | Speaker / Voice | Audio Duration | Offline Solve Time | Processed Frames | Exported Curves (`Face_Archetype_Skeleton`) |
|---|---|---|---|---|---|
| `SW_Alex_60s` (`alex_60s_briefing.wav`) | Alex (`bm_lewis`) | `75.85 s` | `12.05 s` | `2,275` | `260` `CTRL_expressions_*` (`AS_Alex_60s_Face`) |
| `SW_Daniel_15s` (`daniel_15s_reply.wav`) | Daniel (`am_michael`) | `18.83 s` | `3.36 s` | `564` | `260` `CTRL_expressions_*` (`AS_Daniel_15s_Face`) |
| `SW_Alex_12s` (`alex_12s_followup.wav`) | Alex (`bm_lewis`) | `12.78 s` | `2.53 s` | `382` | `260` `CTRL_expressions_*` (`AS_Alex_12s_Face`) |

- **Offline Solve vs. Interactive Runtime:** `UMetaHumanPerformance.start_pipeline(True)` is an **offline** neural audio-to-face solve (~`6.3×` faster than real-time on the RTX 5070 Ti) that exports full 260-curve `UAnimSequence` assets targeting `Face_Archetype_Skeleton`. Interactive runtime playback executes those native facial curves alongside seated body `UAnimSequence`s and `USoundWave` audio without regenerating meshes or curves per frame.

### 1.2 Seated Body Authoring & Measured Bone Contact Heights

Four seated executive `UAnimSequence` assets (`AS_Seated_Idle`, `AS_Seated_Thinking`, `AS_Seated_Speaking`, `AS_Seated_Listening`, `120` frames @ `30 fps` each) were authored on `metahuman_base_skel` using `AnimationDataController` with world-axis-exact quaternion math (`q_inv(p_wq) * q_axis_angle(axis_w, deg) * cur_wq`).

Measured world-space bone heights during `LevelSequence` evaluation (`Z = 0 cm` floor, `Z = 46 cm` chair seat cushion, `Z = 67 cm` armrests, `Z = 75 cm` conference table top):

| Executive | Actor Root Z | `pelvis` Z | `foot_l` / `foot_r` Z | `hand_l` / `hand_r` Z | `Body.head` / `Face.head` Z |
|---|---|---|---|---|---|
| **Alex** (Seat 1, `-252, 0`, yaw `-90°`) | `-43.5 cm` | `65.92 cm` | `4.98 / 5.29 cm` | `88.58 / 87.10 cm` | `132.97 / 120.71 cm` |
| **Daniel** (Seat 8, `50, 108`, yaw `165°`) | `-40.0 cm` | `63.13 cm` | `7.15 / 7.26 cm` | `85.52 / 85.79 cm` | `134.98 / 122.67 cm` |

- **Foot & Hand Clearance:** Ankle bones (`foot_l`/`foot_r`) sit `5.0–7.3 cm` above `Z = 0`, placing shoe/foot soles flush on the rug/floor without floor penetration; hands gesture symmetrically `10.5–13.6 cm` above the `75 cm` walnut tabletop and clear the `67 cm` armrests.

### 1.3 Interactive Speech Interruption Qualification

Tested in a **live interactive windowed (`1920×1080`) UE 5.9 session** (`qualify_interactive_boardroom.py`):
- Started `LS_Stage1_Alex60s` (`AS_Seated_Speaking` + `AS_Alex_60s_Face` + `SW_Alex_60s`).
- Triggered interruption at `90` ticks (`~3.0 s` into live playback): paused `LevelSequence`, stopped `Face` playback, and transitioned `Body` to `AS_Seated_Listening`.
- **Measured Interruption Latency:** **`2.231 ms`** (`is_playing_after = false`).

---

## 2. Track B: Unreal-Native Executive Boardroom Environment

### 2.1 Architecture, Scale & CC0 Material Provenance

Constructed in Blender 5.3 (`build_boardroom_meshes.py`) at exact metric scale (`1 m = 100 UU`) and imported into `/Game/Boardroom/Meshes/` with `CTF_USE_COMPLEX_AS_SIMPLE` collision:
- **`SM_ConferenceTable`:** Boat-shaped walnut tabletop (`4.60 m × 1.65 m × 0.75 m` height), brushed-aluminum center data spine, twin architectural pedestals.
- **`SM_ExecutiveChair` (9 instances):** Ergonomic leather seat cushion (`Z = 0.46 m`), reclined backrest (`1.14 m`), armrests (`0.67 m` clearing the `0.75 m` table), 5-star brushed-aluminum caster base (`Z = 0.00 m`). Seat coordinates align with `presentation/boardroom.json`.
- **`SM_BoardroomShell`:** `10.0 m × 7.5 m × 3.3 m` corporate room with `+Y` mullioned daylight window wall, `+X` acoustic walnut-slat feature wall, `3.2 m × 1.8 m` presentation display, low-profile credenza, inset woven charcoal rug, and recessed `3800K` ceiling light coves.

All PBR textures were sourced under **CC0** from Poly Haven (`textures/cc0_manifest.json`): `dark_wood` (walnut), `brown_leather` (chair upholstery), `plaster_grey_04` (walls/ceiling), `fabric_pattern_07` (woven rug normal/roughness), and `marble_01` (stone floor), paired with Movable Lumen `DirectionalLight` + `SkyLight` (`real_time_capture = True`) + `SkyAtmosphere` + linear `RectLight` coves.

| Wide Establishing | Over-the-Shoulder | Top-Down 9-Seat Layout |
|---|---|---|
| ![Boardroom Wide](evidence/boardroom_wide.png) | ![Boardroom OTS](evidence/boardroom_ots.png) | ![Boardroom Top-Down](evidence/boardroom_topdown.png) |

---

## 3. Integrated Qualification & RTX 5070 Ti Performance

### 3.1 Stage Status

- **Stage 1 (1 Seated Animated MetaHuman — Alex 60s+ Performance):** **PASS (Technical Test)**. Full `77.00 s` `LS_Stage1_Alex60s` sequence rendered (`1280×720` H.264 + AAC, `3,692,228` bytes in `local/digital-human-qual/boardroom-anim/videos/stage1_alex_60s_performance.mp4`).
- **Stage 2 (2 Seated Animated MetaHumans — Alex + Daniel Dialogue):** **PASS (Technical Test)**. Full `50.43 s` `LS_Stage2_AlexDanielDialogue` (`Alex -> Daniel -> Alex`) rendered (`1280×720` H.264 + AAC, `3,344,865` bytes in `local/digital-human-qual/boardroom-anim/videos/stage2_alex_daniel_dialogue.mp4`).
- **Stage 3 (9-Executive Boardroom Occupancy):** **ENVIRONMENT READY / CHARACTERS GATED**. All 9 chairs and collision geometry are verified; populating all 9 MetaHumans awaits Owner visual acceptance of the 7 pending executives from `21f26c8`.

| Stage 1 Seated Close-Up | Stage 1 Seated Wide | Stage 2 Dialogue OTS | Stage 2 Daniel Speaking |
|---|---|---|---|
| ![Stage 1 Alex](evidence/stage1_alex_seated_closeup.png) | ![Stage 1 Wide](evidence/stage1_alex_seated_wide.png) | ![Stage 2 OTS](evidence/stage2_dialogue_ots.png) | ![Stage 2 Daniel](evidence/stage2_daniel_speaking.png) |

| Stage 1 Video Contact Sheet (`77.0s`) | Stage 2 Video Contact Sheet (`50.4s`) |
|---|---|
| ![Stage 1 Contact Sheet](evidence/stage1_contact_sheet.png) | ![Stage 2 Contact Sheet](evidence/stage2_contact_sheet.png) |

### 3.2 Measured RTX 5070 Ti Performance (`1920×1080` Interactive Windowed)

| Stage | Quality (`sg.*`) | `p50` (ms) | `p95` (ms) | `p99` (ms) | Mean FPS | Measured VRAM (`nvidia-smi`) |
|---|---|---|---|---|---|---|
| Stage 1 (`1` MetaHuman) | Epic (`3`) | `10.78` | `14.00` | `17.61` | `90.0` | — (`nvidia-smi` >5s timeout under load) |
| Stage 1 (`1` MetaHuman) | High (`2`) | `12.92` | `17.23` | `22.12` | `77.0` | `4,602 / 16,303 MB` (`1%` sampled util) |
| Stage 1 (`1` MetaHuman) | Medium (`1`) | `20.06` | `24.70` | `127.91` | `43.4` | — (`nvidia-smi` >5s timeout under load) |
| Stage 2 (`2` MetaHumans) | Epic (`3`) | `10.52` | `14.44` | `28.49` | `88.4` | — (`nvidia-smi` >5s timeout under load) |
| Stage 2 (`2` MetaHumans) | High (`2`) | `9.62` | `14.31` | `25.80` | `93.9` | — (`nvidia-smi` >5s timeout under load) |
| Stage 2 (`2` MetaHumans) | Medium (`1`) | `9.88` | `14.35` | `18.76` | `93.2` | — (`nvidia-smi` >5s timeout under load) |

| Epic (`sg.*=3`) | High (`sg.*=2`) | Medium (`sg.*=1`) |
|---|---|---|
| ![Epic](evidence/scalability_epic.png) | ![High](evidence/scalability_high.png) | ![Medium](evidence/scalability_medium.png) |

---

## 4. Remaining Capability Gaps

1. **Neutral Temporary Clothing & `ChaosCloth` Sleeve Artifact:** `WI_DefaultGarment` (`ChaosClothComponent`) does not deform smoothly with Sequencer-evaluated seated arm poses when `ChaosCloth` simulation is disabled (leaving short-sleeve flare in wide shots). Final executive wardrobe remains deferred pending facial acceptance.
2. **Cloud Auto-Rigging Dependency for Standalone `-game` Blueprints:** `MetaHumanCharacterEditorSubsystem.build_meta_human` requires cloud auto-rigging (`Character is not rigged`), and UE prevents duplicating transient preview `SkeletalMesh`es without rigging. Consequently, interactive qualification ran inside windowed UE Editor rather than standalone `-game` packaged Blueprints.
3. **Offline vs. True Real-Time Streaming Audio-to-Face:** `UMetaHumanPerformance` solves 60–75s audio clips in ~12s offline; true zero-buffer streaming speech-to-face (`RealtimeAudio`) was not exercised here.
4. **Full 9-Character Occupancy & Custom Seated Mocap:** Stage 3 (9 simultaneous MetaHumans) and Control Rig Full-Body IK hand/chair contact refinement are deferred until the remaining 7 executive faces receive Owner approval.

---

## 5. Reusable, Engine-Independent Lessons (for Future Game Builder Deluxe Reference)

1. **World-Axis-to-Parent-Local Quaternion Conversion:** Authoring skeletal poses in world axes (`q_inv(parent_world_q) * q_axis_angle(world_axis, deg) * cur_world_q`) eliminates per-bone Euler axis guesswork across heterogeneous rigs.
2. **Rigid Actor Root Lowering vs. Pelvis-Only Offset:** When characters combine multi-component assemblies (body, face, cloth, hair grooms), lowering the actor root or applying a unified root/pelvis transform preserves cloth and groom registration better than moving pelvis alone.
3. **Explicit `Rotator(roll, pitch, yaw)` & `Movable` Dynamic GI Discipline:** Never rely on positional `Rotator` defaults across engine bindings, and enforce `Movable` light mobility in dynamic GI scenes to prevent static lightmap watermarks.
4. **Two-Tier Speech Animation Contract:** Separating offline neural Audio-to-Face curve generation from a low-latency (`~2 ms`) runtime state machine (`Idle / Thinking / Speaking / Listening` + immediate interruption) keeps UI responsiveness decoupled from synthesis/solve latency.
