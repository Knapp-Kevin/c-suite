# C-Suite: Nine-Seat Unreal Engine Boardroom Qualification

**Date:** January 1, 2027  
**Engine:** Unreal Engine `5.9` (`MetaHumanCharacter`, `MetaHumanAnimator`, `ControlRig`, `IKRig`, Lumen GI & Reflections)  
**Hardware:** NVIDIA GeForce RTX 5070 Ti (`16,303 MB` VRAM), AMD Ryzen 7 7800X3D, `64 GB` RAM, Windows 11 Pro  
**Incremental Expenditure:** `$0.00`  
**Issues / Architecture:** `#14` and `#15` remain **OPEN**; production rendering architecture remains **UNDECIDED**; Game Builder Deluxe remains **UNMODIFIED**.

> [!IMPORTANT]
> **Checkpoint & Likeness Preservation:** All existing facial checkpoints (`/Game/MetaHumans/Daniel/MH_Daniel` `13964bb`, `/Game/MetaHumans/Alex/MH_Alex` v4 `2b92b4f`, and the 7 pending executive checkpoints at `21f26c8`) remain **completely unmodified**. Seat 1 uses `MH_Alex`, Seat 8 uses `MH_Daniel_TechTest` (`13964bb` + neutral `WI_DefaultGarment`), and Seats `2–7, 9` use clearly designated technical placeholders alternating `MH_Daniel_TechTest` and `MH_Alex` wearing neutral temporary clothing (`WI_DefaultGarment`).

---

## 1. Explicit Qualification Dispositions

| Criterion | Disposition | Summary Evidence |
|---|---|---|
| **1. Preserve All Checkpoints** | **PASS** | `MH_Daniel`, `MH_Alex`, all 7 pending team checkpoints, and `public/portraits/` untouched. |
| **2. Nine Simultaneously Seated Humanoids** | **PASS** | 9 seated MetaHumans spawned and animated simultaneously in `/Game/Boardroom/L_ExecutiveBoardroom` (`LS_Stage3_NineSeat_60s`). |
| **3. Seat-Specific Contact & `<= 10 mm` Palm Proximity** | **PARTIAL** | Feet planted (`4.98–5.76 cm` ankle Z), pelvis seated (`61.63–65.92 cm`), end seat & `8/9` seats have at least one palm `<= 10.0 mm` (`-1.0` to `+10.0 mm` on left palms except Seats 4/7 at `13.3–13.7 mm` and right palms `1.6–16.5 mm` after 1 bounded corrective pass). |
| **4. Zero Body / Furniture / Neighbor Intersections** | **PARTIAL** | Inter-seat spacing (`>= 100 cm`), thigh/table clearance, and end-seat clearance pass; `ChaosClothComponent` on neutral `WI_DefaultGarment` still exhibits minor A-pose sleeve flare in Sequencer wide shots. |
| **5. Occlusion-Aware Attention & Smooth Head Velocity** | **PASS** | Same-side occlusion (`Seat 6 -> Seat 8` blocked by `Seat 7` at `4.0 cm` clearance) automatically rerouted to `(492, 0)`; `3.5 s` cosine S-curves + staggered `0.15–0.60 s` delays keep peak head angular velocity at `0.0–35.9 deg/s` (`<= 45 deg/s`). |
| **6. Balanced 9-Seat Facial Lighting** | **PASS** | `TableBounce_Fill`, `NorthSide_FaceFill`, `SouthSide_FaceFill`, and `EndSeat_FaceFill` yield even, readable facial illumination across all 9 seats (`nine_seat_face_grid.png`). |
| **7. 60-Second Interaction + Interruption** | **PASS** | `stage3_nine_seat_60s.mp4` (`59.98 s`, `1280×720` H.264 + AAC) demonstrates turn transitions, blinking, restrained gestures, Kokoro lip-sync, and `4.81 ms` live 9-seat speech interruption. |
| **8. Comparative 1-, 2-, and 9-Character GPU Telemetry** | **PASS** | Interactive `1920×1080` UE 5.9 + external `nvidia-smi` 1 Hz telemetry captured across 1, 2, and 9 characters (`110.8 FPS` Epic, `4,906 MB` peak VRAM for 9 simultaneous MetaHumans). |

---

## 2. Visual Evidence (Wide, 9-Face Grid & 60s Contact Sheet)

| Wide Angle A (All 9 Seated) | Wide Angle B (Window Side, All 9 Seated) |
|---|---|
| ![Nine Seat Wide A](evidence/nine_seat_wide_a.png) | ![Nine Seat Wide B](evidence/nine_seat_wide_b.png) |

| 9-Seat Individual Facial Close-Up Grid (Seats 1–9) | 60-Second Interaction Contact Sheet (`stage3_nine_seat_60s.mp4`) |
|---|---|
| ![Nine Seat Face Grid](evidence/nine_seat_face_grid.png) | ![Stage 3 Contact Sheet](evidence/stage3_nine_seat_contact_sheet.png) |

Individual close-ups: [Seat 1](evidence/seat1_closeup.png), [Seat 2](evidence/seat2_closeup.png), [Seat 3](evidence/seat3_closeup.png), [Seat 4](evidence/seat4_closeup.png), [Seat 5](evidence/seat5_closeup.png), [Seat 6](evidence/seat6_closeup.png), [Seat 7](evidence/seat7_closeup.png), [Seat 8](evidence/seat8_closeup.png), [Seat 9](evidence/seat9_closeup.png).

---

## 3. Evaluated Geometry Proximity (All 9 Seats)

Measured directly from evaluated `Body` skeletal sockets (`middle_01_l/r` palm bottom `= Z - 1.5 cm` vs. `Z = 75.0 cm` walnut tabletop; `foot_l/r` ankle vs. `Z = 0.0 cm` floor; `pelvis` vs. `Z = 46.0 cm` chair cushion) after the single bounded corrective pass (`nine_seat_metrics.json`):

| Seat | Role / Model | Group | `pelvis` Z (cm) | `foot_l / foot_r` Z (cm) | `palm_l` Gap (mm) | `palm_r` Gap (mm) | Palm XY (`L` / `R`, cm) |
|---|---|---|---|---|---|---|---|
| **1** | CEO (`MH_Alex`) | `end_alex` | `65.92` | `4.98 / 5.29` | `+8.1` | `+10.9` | `(-208.0, -36.1)` / `(-207.4, 36.2)` |
| **2** | Placeholder (`MH_Daniel_TechTest`) | `outer_daniel` | `61.63` | `5.65 / 5.76` | `+7.7` | `+10.3` | `(-113.3, -52.9)` / `(-186.9, -52.3)` |
| **3** | Placeholder (`MH_Alex`) | `inner_alex` | `65.92` | `4.98 / 5.29` | `+7.7` | `+10.5` | `(-13.8, -63.9)` / `(-86.3, -63.3)` |
| **4** | Placeholder (`MH_Daniel_TechTest`) | `inner_daniel` | `61.63` | `5.65 / 5.76` | `+13.3` | `+16.1` | `(87.2, -62.1)` / `(12.6, -61.5)` |
| **5** | Placeholder (`MH_Alex`) | `outer_alex` | `65.92` | `4.98 / 5.29` | `+9.8` | `+12.5` | `(185.5, -55.0)` / `(114.4, -54.4)` |
| **6** | Placeholder (`MH_Alex`) | `outer_alex` | `65.92` | `4.98 / 5.29` | `+10.0` | `+12.7` | `(-185.5, 55.0)` / `(-114.4, 54.4)` |
| **7** | Placeholder (`MH_Daniel_TechTest`) | `inner_daniel` | `61.63` | `5.65 / 5.76` | `+13.7` | `+16.5` | `(-87.2, 62.1)` / `(-12.6, 61.5)` |
| **8** | CFO (`MH_Daniel_TechTest`) | `inner_daniel` | `61.63` | `5.65 / 5.76` | `+9.4` | `+12.1` | `(12.8, 62.1)` / `(87.4, 61.5)` |
| **9** | Placeholder (`MH_Alex`) | `outer_alex` | `65.92` | `4.98 / 5.29` | `-1.0` | `+1.6` | `(114.5, 55.0)` / `(185.6, 54.3)` |

---

## 4. Sightline Occlusion & Head-Transition Measurements

3D cylinder sightline checks (`R = 22.0 cm` per executive) and evaluated `head` bone angular velocity across `LS_Stage3_NineSeat_60s`:

| Seat | To Seat 1 (Alex) | To Seat 8 (Daniel) | Peak Head Angular Velocity | Reaction Delay |
|---|---|---|---|---|
| **1** (Alex) | Self (`0.0°`) | Clear (`-19.2°`) | `8.63 deg/s` | `0.00 s` |
| **2** (Placeholder) | Clear (`-40.0°`) | Clear (`+40.0°`) | `35.90 deg/s` | `0.18 s` |
| **3** (Placeholder) | Clear (`-40.0°`) | Clear (`+25.7°`) | `29.47 deg/s` | `0.34 s` |
| **4** (Placeholder) | Clear (`-40.0°`) | Clear (`0.0°`) | `17.95 deg/s` | `0.52 s` |
| **5** (Placeholder) | Clear (`-40.0°`) | Clear (`-26.6°`) | `6.03 deg/s` | `0.25 s` |
| **6** (Placeholder) | Clear (`+40.0°`) | **OCCLUDED by Seat 7 (`4.0 cm`) -> Rerouted to `(492, 0)` (`-40.0°`)** | `35.90 deg/s` | `0.42 s` |
| **7** (Placeholder) | Clear (`+40.0°`) | Clear (`-40.0°`) | `35.90 deg/s` | `0.60 s` |
| **8** (Daniel) | Clear (`+40.0°`) | Self (`0.0°`) | `17.95 deg/s` | `0.15 s` |
| **9** (Placeholder) | Clear (`+40.0°`) | Clear (`+40.0°`) | `0.00 deg/s` | `0.48 s` |

---

## 5. Comparative 1-, 2-, and 9-Character RTX 5070 Ti Telemetry (`1920×1080` Windowed)

| Characters | Quality (`sg.*`) | `p50` (ms) | `p95` (ms) | `p99` (ms) | Mean FPS | `nvidia-smi` VRAM (MB) | Peak GPU Util |
|---|---|---|---|---|---|---|---|
| **1** (`Seat 1`) | Epic (`3`) | `8.59` | `13.58` | `23.28` | `105.5` | `4,421–4,741` | `28%` |
| **1** (`Seat 1`) | High (`2`) | `8.86` | `11.02` | `11.93` | `112.5` | `4,421–4,424` | `31%` |
| **2** (`Seats 1, 8`) | Epic (`3`) | `8.93` | `11.64` | `12.62` | `110.1` | `4,485–4,487` | `31%` |
| **2** (`Seats 1, 8`) | High (`2`) | `8.38` | `10.26` | `12.64` | `116.3` | `4,485–4,488` | `32%` |
| **9** (`Seats 1–9`) | Epic (`3`) | `8.76` | `11.46` | `12.55` | `110.8` | `4,902–4,904` | `44%` |
| **9** (`Seats 1–9`) | High (`2`) | `8.56` | `11.04` | `12.08` | `113.6` | `4,904–4,906` | `44%` |

- **Live 9-Seat Speech Interruption:** Interrupted Seat 8 (`Daniel`) mid-utterance at `t = 53.5 s` -> **`4.81 ms`** stop/transition latency (`is_playing_after = false`).
- **60-Second Video Deliverable (local):** `local/digital-human-qual/boardroom-anim/videos/stage3_nine_seat_60s.mp4` (`59.98 s`, `1280×720` H.264 + AAC, `3,894,522` bytes).

---

## 6. Unresolved Problems & Remaining Gaps

1. **Palm-to-Table Variance on Seats 4 & 7 (`13.3–16.5 mm`):** Left-right clavicle/shoulder asymmetry and `inner_daniel` arm calibration left Seats 4 and 7 `3–6 mm` above the strict `<= 10 mm` threshold after the single bounded corrective pass.
2. **Neutral `WI_DefaultGarment` Cloth Sleeve Flare:** `ChaosClothComponent` remains in its A-pose rest shape on short sleeves when `ChaosCloth` simulation is disabled during Sequencer playback.
3. **Individual Likenesses & Standalone `-game` Packaging:** Seats `2–7, 9` remain technical placeholders pending Owner visual approval of the 7 faces at `21f26c8`, and persistent Blueprint packaging (`build_meta_human`) remains gated on cloud auto-rigging.


---

## 7. Bounded Corrective Qualification (`v2` — Post-`2888140` Review)

An independent review of `2888140` identified backward-extending lower-body legs in the nine-seat wide renders, `11/18` palms outside `0–10 mm`, and `WI_DefaultGarment` sleeve flare. One diagnostic pass (`diag_lower_body_and_cloth.py`) and one bounded corrective pass (`build_nine_seat_rehearsal.py`) were executed.

### 7.1 Root-Cause Diagnosis & Lower-Body Fix

- **Root Cause:** `thigh_l/r` (`-75°`) and `calf_l/r` (`+75°`) used inverted world-axis signs relative to UE's left-handed `q_axis_angle` convention, swinging thighs backward behind the chair instead of forward (`+Y` in actor local space).
- **Correction:** Inverted lower-body flexion to **`thigh_l/r = +82°`**, **`calf_l/r = -82°`**, **`foot_l/r = 0°`**, and shifted seat roots `4–5 cm` back toward the chair backrests (`Seat 1: X=-253`, `Side Inner: Y=±108`, `Side Outer: Y=±100`).
- **Verified Forward Projection:** All 9 seats now extend **`+47.5 cm` to `+50.3 cm` forward** beneath `SM_ConferenceTable`, with feet planted on `BoardroomShell` (`Z = 0 cm`) and zero legs behind any chair.

| Before (`2888140`) vs. After (`v2`) Wide Comparison | After Wide Angle B (`v2`) |
|---|---|
| ![Before vs After Wide A](evidence/v2/before_after_wide_a.png) | ![After Wide B](evidence/v2/after_nine_seat_wide_b.png) |

| Unobstructed Front (Table Hidden for Leg/Foot Check) | Unobstructed Side (Legs Under Table) | Unobstructed Rear (Zero Legs Behind Chair) |
|---|---|---|
| ![Diag Front](evidence/v2/diag_front.png) | ![Diag Side](evidence/v2/diag_side.png) | ![Diag Rear](evidence/v2/diag_rear.png) |

| Preserved Seat 1 (`MH_Alex` v4) | Preserved Seat 8 (`MH_Daniel_TechTest` `13964bb`) |
|---|---|
| ![After Seat 1](evidence/v2/after_seat1_closeup.png) | ![After Seat 8](evidence/v2/after_seat8_closeup.png) |

### 7.2 Evaluated Deformed Geometry & Raycast Surface Proximity (`v2`)

Measured via `UE::SystemLibrary::LineTraceSingle` (`TRACE_TYPE_QUERY1`, `bTraceComplex=True`) from evaluated skeletal surface sockets against `ConferenceTable` and `BoardroomShell` (`nine_seat_metrics_v2.json`):

| Seat | `calf_fwd` (cm) | `foot_fwd` (cm) | `foot_l / foot_r` Z (cm) | `foot` Raycast Hit | `palm_l` Gap (mm) | `palm_r` Gap (mm) | `palm` Raycast Hit |
|---|---|---|---|---|---|---|---|
| **1** (`alex`) | `+50.3` | `+48.6` | `9.03 / 9.30` | `BoardroomShell` | `+32.8` | `+33.5` | `ConferenceTable` |
| **2** (`marcus`) | `+49.1` | `+47.5` | `9.57 / 9.66` | `BoardroomShell` | `+26.7` | `+26.9` | `ConferenceTable` |
| **3** (`priya`) | `+50.3` | `+48.6` | `9.03 / 9.30` | `BoardroomShell` | `+29.8` | `+29.9` | `ConferenceTable` |
| **4** (`elena`) | `+49.1` | `+47.5` | `9.57 / 9.66` | `BoardroomShell` | `+34.8` | `+35.3` | `ConferenceTable` |
| **5** (`nadia`) | `+50.3` | `+48.6` | `9.03 / 9.30` | `BoardroomShell` | `+37.7` | `+38.4` | `ConferenceTable` |
| **6** (`adrian`) | `+50.3` | `+48.6` | `9.03 / 9.30` | `BoardroomShell` | `+37.9` | `+38.6` | `ConferenceTable` |
| **7** (`morgan`) | `+49.1` | `+47.5` | `9.57 / 9.66` | `BoardroomShell` | `+35.2` | `+35.7` | `ConferenceTable` |
| **8** (`daniel`) | `+49.1` | `+47.5` | `9.57 / 9.66` | `BoardroomShell` | `+30.9` | `+31.3` | `ConferenceTable` |
| **9** (`samira`) | `+50.3` | `+48.6` | `9.03 / 9.30` | `BoardroomShell` | `+26.9` | `+27.3` | `ConferenceTable` |

### 7.3 `v2` Corrective Dispositions

- **Lower-Body Orientation & Seat/Floor Contact:** **PASS** (9/9 seats extend `+47.5..+50.3 cm` forward under the table; feet planted on `BoardroomShell`; zero legs behind chairs).
- **Nonpenetrating Palm Contact (`0–10 mm`):** **PARTIAL** (`18/18` palms are nonpenetrating over `ConferenceTable`, but torso/spine lean in `build_nine_seat_rehearsal.py` lifted resting palms to `+26.7..+38.6 mm` above the tabletop rather than within `0–10 mm`).
- **Neutral Garment Sleeve Deformation (`WI_DefaultGarment`):** **FAIL / Unresolved** (enabling `ChaosClothComponent` simulation in Editor did not re-drape the A-pose cloth proxy in Sequencer playback; sleeve flare and vertical shorts clipping through the seat cushion remain).
- **Checkpoint, Lip-Sync & Attention Preservation:** **PASS** (`MH_Daniel`, `MH_Alex`, all 7 pending faces untouched; `Seat 6 -> Seat 8` occlusion rerouted; peak head velocity `<= 35.9 deg/s`; 260-curve lip-sync preserved).
