# Prototype C: Unreal Engine 5.9 MetaHuman — Daniel Wardrobe Recovery (v4)

**Status:** **STOPPED AT MANDATORY OWNER VISUAL ACCEPTANCE GATE (STAGE 1 PASS; STAGE 2/3 DEFECTS REPORTED HONESTLY)**  
**Target Executive:** Daniel ([`public/portraits/daniel.png`](../../../public/portraits/daniel.png))  
**Preserved Facial Checkpoint:** `13964bb` (clean-shaven `Victor` + 93-landmark refinement, `face_texture_index = 3`, `roughness = 0.85`, `WI_Eyebrows_M_Dense`, `WI_Hair_S_Casual`, `IRIS002` dark-brown eyes — untouched).  
**Engine & Workstation:** Unreal Engine `5.9.0`, Blender `5.3.1`, Windows 11 Pro, NVIDIA RTX 5070 Ti (16 GB VRAM), AMD Ryzen 7 7800X3D, 64 GB RAM.  
**Governance:** Budget `$0.00`. Production rendering architecture remains **UNDECIDED**. GitHub issues `#14` and `#15` remain **OPEN**. Animation, lip-sync, and Prototype B remain **deferred**. C-Suite remains independent of Game Builder Deluxe.

---

## 1. Source Asset Provenance & Attribution (`$0.00`)

Unmodified source archives and attribution are preserved in [`local/digital-human-qual/prototype-c-metahuman/source_assets/`](../../../local/digital-human-qual/prototype-c-metahuman/source_assets/ATTRIBUTION.md):

1. **Realistic Dress Shirt** — Author: **MotionStudioArts** (`@MotionStudioArts`) — [Sketchfab](https://sketchfab.com/3d-models/realistic-dress-shirt-8f4a3d4214f04faf9de3995b7ab657c0) — **CC-BY 4.0** (`realistic_dress_shirt.glb`, 72,314,168 bytes).
2. **Man Black Business Suit** — Author: **Style3D CG** (`@Style3DMeta`) — [Sketchfab](https://sketchfab.com/3d-models/man-black-business-suit-7a669a06fb954d459985ccaa98672177) — **CC-BY 4.0** (`man_black_business_suit.glb`, 33,098,800 bytes).
3. **Woven Fabric PBR Normal & Roughness Maps** — Author: **Poly Haven** (`poly_wool_herringbone`, `rough_linen`) — **CC0 1.0** (`T_Blazer_N.png`, `T_Blazer_R.png`, `T_Shirt_N.png`, `T_Shirt_R.png`).

**Editable Blender Checkpoints & Fitting Scripts:**
- Stage 1 Shirt: [`fit_stage1_shirt.py`](../../../local/digital-human-qual/prototype-c-metahuman/fit_stage1_shirt.py) → `daniel_wardrobe_stage1_shirt.blend` + `daniel_shirt_recovered.fbx`
- Stage 2 Blazer: [`fit_stage2_blazer.py`](../../../local/digital-human-qual/prototype-c-metahuman/fit_stage2_blazer.py) → `daniel_wardrobe_recovery.blend` + `daniel_blazer_recovered.fbx`
- Stage 3 Intersection Check: [`qualify_intersections.py`](../../../local/digital-human-qual/prototype-c-metahuman/qualify_intersections.py) → `intersection_report.json`
- UE `5.9` Render Script: [`build_metahuman_daniel.py`](../../../local/digital-human-qual/prototype-c-metahuman/build_metahuman_daniel.py)

---

## 2. Fitting Methodology & Stage Results

- **No shrinkwrap, no procedural garment generation, no hidden-geometry deletion.**
- **Stage 1 (Dress Shirt — PASS visually in UE `5.9`):** Joined MotionStudioArts shirt panels + buttons/threads, aligned torso/collar/hips to Daniel's cm-space MetaHuman body (`BodyMesh_1_LOD0` + `FaceMesh_0_LOD0`), removed only the top collar button and gently opened the collar V, posed sleeves via smooth B-spline `ArmLat` lattices to match `upperarm -> lowerarm -> hand`, and transferred all 285 MetaHuman skeletal vertex groups (`POLYINTERP_NEAREST`).
  - [`evidence/shirt_only_front.png`](evidence/shirt_only_front.png) and [`evidence/shirt_only_3q.png`](evidence/shirt_only_3q.png) show crisp light-blue Oxford cotton, authentic folded open collar, button placket, buttons, pocket, and natural folds.
- **Stage 2 & 3 (Blazer + Layered Outfit — DEFECTS OBSERVED & REPORTED HONESTLY):**
  - Extracted blazer fabric objects (`Object_10, 11, 12, 13, 14, 17`) and front/cuff buttons (`Object_26, 27, 4, 28..35, 3`) from `man_black_business_suit.glb`, separated and removed vest front islands (`Object_10.004/005`, `Object_14.000/001`), recolored to dark-navy wool (`M_WovenGarment` + 2K `T_Blazer_N.png`/`T_Blazer_R.png`), posed I-pose sleeves to Daniel's A-pose via temporary `BlazerFitArm`, applied `BlazerTorsoLat` shoulder/chest clearance, and transferred 285 skeletal weights.
  - **Honest Defects Observed in UE `5.9` Renders:**
    1. **Missing left-back blazer panel (`+X`):** In [`evidence/06_rear.png`](evidence/06_rear.png), the left-back half of the blazer is missing (the light-blue shirt back is exposed on the viewer's left), because that panel resided in one of the excluded Style3D suit objects (`Object_15` or an excluded island).
    2. **Shoulder-armhole gaps & bicep shirt poke-through:** In [`evidence/01_front.png`](evidence/01_front.png), [`evidence/02_three_quarter_right.png`](evidence/02_three_quarter_right.png), [`evidence/04_profile_right.png`](evidence/04_profile_right.png), and [`evidence/09_seated_boardroom.png`](evidence/09_seated_boardroom.png), the I-pose-to-A-pose sleeve rotation opened a visible gap at the blazer armhole seam and left light-blue shirt fabric poking through the upper shoulders and biceps.
    3. **Non-zero geometric intersections:** Multi-pose `BVHTree` polygon-overlap counts remain non-zero (especially `shirt_vs_blazer`).

---

## 3. Multi-Pose `BVHTree` Intersection Measurements (`intersection_report.json`)

| Static Pose | `body_vs_shirt` | `face_vs_shirt` | `body_vs_blazer` | `face_vs_blazer` | `shirt_vs_blazer` |
|---|---:|---:|---:|---:|---:|
| Neutral A-Pose | 3,735 | 553 | 2,299 | 23 | 7,439 |
| Seated Boardroom (`spine_02` 8°, arms forward) | 3,908 | 888 | 2,305 | 387 | 10,509 |
| Arm Gesture Pose | 3,735 | 712 | 2,299 | 134 | 8,621 |

---

## 4. Visual Acceptance Evidence (UE `5.9`)

| View | File |
|---|---|
| Stage 1 Shirt Only — Front | [`evidence/shirt_only_front.png`](evidence/shirt_only_front.png) |
| Stage 1 Shirt Only — Three-Quarter | [`evidence/shirt_only_3q.png`](evidence/shirt_only_3q.png) |
| Side-by-Side vs. Canonical Portrait | [`evidence/08_side_by_side_portrait.png`](evidence/08_side_by_side_portrait.png) |
| Before & After (`v1` `8ed8f83` vs. `v4`) | [`evidence/10_before_and_after.png`](evidence/10_before_and_after.png) |
| Complete Outfit — Front | [`evidence/01_front.png`](evidence/01_front.png) |
| Complete Outfit — Three-Quarter Right | [`evidence/02_three_quarter_right.png`](evidence/02_three_quarter_right.png) |
| Complete Outfit — Three-Quarter Left | [`evidence/03_three_quarter_left.png`](evidence/03_three_quarter_left.png) |
| Complete Outfit — Profile Right | [`evidence/04_profile_right.png`](evidence/04_profile_right.png) |
| Complete Outfit — Profile Left | [`evidence/05_profile_left.png`](evidence/05_profile_left.png) |
| Complete Outfit — Rear | [`evidence/06_rear.png`](evidence/06_rear.png) |
| Close-Up (Face / Collar / Lapel) | [`evidence/07_closeup_face.png`](evidence/07_closeup_face.png) |
| Seated Boardroom Pose | [`evidence/09_seated_boardroom.png`](evidence/09_seated_boardroom.png) |

Previous renders are archived in [`evidence/v1/`](evidence/v1/), [`evidence/v2/`](evidence/v2/), and [`evidence/v3/`](evidence/v3/).

---

**Next Action:** Stopped at the mandatory Owner visual acceptance gate. Stage 1 (MotionStudioArts dress shirt) is visually strong; Stage 2/3 (Style3D I-pose blazer extraction & sleeve posing over the shirt) requires either extracting the missing `+X` back panel + continuous cloth-pinned sleeve drape or selecting an A-pose blazer asset before approval.
