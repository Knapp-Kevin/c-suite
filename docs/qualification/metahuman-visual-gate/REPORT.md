# Prototype C: Unreal Engine 5.9 MetaHuman — Daniel Visual Acceptance Gate

**Status:** **STOPPED AT VISUAL ACCEPTANCE GATE** (awaiting Owner review)  
**Target Executive:** Daniel (`public/portraits/daniel.png`)  
**Engine & Workstation:** Unreal Engine `5.9.0` (`MetaHumanCharacter`, `MetaHumanSDK`, `MetaHumanCoreTech`, `RigLogic`, `HairStrands`), Windows 11 Pro, NVIDIA RTX 5070 Ti (16 GB VRAM), AMD Ryzen 7 7800X3D, 64 GB RAM.  
**Reproducibility Script:** `local/digital-human-qual/prototype-c-metahuman/build_metahuman_daniel.py` (isolated gitignored Unreal project `CSuiteMetaHuman.uproject`)  
**Architecture & Issue Governance:** Production rendering architecture remains **UNDECIDED**. GitHub issues `#14` and `#15` remain **OPEN**. Prototype B (Reallusion Character Creator 5 + Headshot 3) is **deferred** per owner instruction.

---

## 1. Ground-Up Construction (Zero TRELLIS Reuse)

Daniel was constructed from scratch in Unreal Engine `5.9` using `MetaHumanCharacterEditorSubsystem` — **not** conformed from or reusing the failed Prototype A TRELLIS bust.

- **Base Identity & Body:** Fresh `MetaHumanCharacter` (`MH_Daniel`) with `height = 180.0`, `masculine/feminine = 0.0`, `muscularity = 0.65`, `fat = 0.15`.
- **Skin:** `EDITABLE` preview material, `u = 0.52`, `v = 0.58`, `face_texture_index = 4` (mature facial pores, crow's feet, forehead lines, nasolabial folds), `body_texture_index = 2`, `roughness = 0.82`.
- **Eyes:** `IRIS002`, `primary_color_u = 0.08`, `primary_color_v = 0.14`, `global_tint = (0.55, 0.34, 0.18)` (warm dark brown), `pupil.dilation = 0.38`.
- **Grooms (`HairStrands`):**
  - Hair: `WI_Hair_S_Casual` (`Melanin = 0.96`, `Whiteness = 0.22`, `Lightness = 0.25`, `Redness = 0.02`, `Roughness = 0.45`) — dark salt-and-pepper short executive cut.
  - Eyebrows: `WI_Eyebrows_M_Thick` (`Melanin = 1.0`, `Whiteness = 0.0`, `Lightness = 0.0`, `DyeColor = (0.025, 0.022, 0.02)`).
  - Eyelashes: `WI_Eyelashes_S_Fine`.
  - Beard: `WI_Beard_S_Stubble` (`Melanin = 0.92`, `Whiteness = 0.25`, `Lightness = 0.25`).
- **Clothing:** `WI_DefaultGarment` (`PrimaryColorShirt = (0.02, 0.035, 0.075)` — deep navy tint).

---

## 2. Visual Evidence (Gate A Stills)

| Angle | File |
|---|---|
| Neutral Front | [`evidence/01_front.png`](evidence/01_front.png) |
| Three-Quarter Right | [`evidence/02_three_quarter_right.png`](evidence/02_three_quarter_right.png) |
| Three-Quarter Left | [`evidence/03_three_quarter_left.png`](evidence/03_three_quarter_left.png) |
| Profile Right | [`evidence/04_profile_right.png`](evidence/04_profile_right.png) |
| Profile Left | [`evidence/05_profile_left.png`](evidence/05_profile_left.png) |
| Rear | [`evidence/06_rear.png`](evidence/06_rear.png) |
| Facial Close-Up | [`evidence/07_closeup_face.png`](evidence/07_closeup_face.png) |
| Side-by-Side vs. Canonical Portrait | [`evidence/08_side_by_side_portrait.png`](evidence/08_side_by_side_portrait.png) |

---

## 3. Candid Visual Assessment vs. `public/portraits/daniel.png`

### Strengths
1. **Photorealistic Skin, Eyes & Anatomy:** Continuous head-to-neck geometry with zero graft seams, realistic skin micro-texture (pores, forehead lines, crow's feet, nasolabial folds), natural ear anatomy, and warm dark brown eyes with corneal specular highlights.
2. **Strand-Based Hair & Stubble:** `Hair_S_Casual` with `Whiteness = 0.22` produces credible dark salt-and-pepper hair and clean 360-degree coverage from front, profile, and rear views, paired with natural salt-and-pepper stubble.

### Honest Remaining Gaps (Pre-Rigging / Pre-Wardrobe)
1. **Executive Wardrobe:** UE `5.9`'s bundled `Optional/Clothing/` contains only `WI_DefaultGarment` (a crewneck T-shirt, tinted slate-navy here). Matching Daniel's tailored navy blazer and collared light-blue dress shirt requires a Fab/custom garment asset after face/hair approval.
2. **Craniofacial Exactness & Brow Density:** Built purely via UE `5.9` Python API without interactive MetaHuman Creator GUI sculpting or portrait mesh-conformation (`Mesh to MetaHuman`), the face represents a plausible mature executive archetype rather than an exact 1:1 likeness of `daniel.png` (specifically, the canonical portrait has a slightly longer jaw/chin, thicker/darker eyebrows, and slightly more salt-and-pepper temple graying).
3. **Animation Rigging Scope:** `assemble_for_preview` + `spawn_meta_human_actor` runs locally without EOS cloud authentication. Full `JOINTS_AND_BLENDSHAPES` auto-rigging and MetaHuman Animator speech-driven facial animation remain **unexecuted** pending Owner approval at this visual gate.

---

## 4. Next Decision Required from Owner

Please review [`evidence/08_side_by_side_portrait.png`](evidence/08_side_by_side_portrait.png) and the multi-angle renders above and confirm whether to:
1. **Accept** this visual direction (and authorize next steps: interactive sculpting / EOS Auto-Rig + executive blazer wardrobe + MetaHuman Animator speech qualification), **or**
2. **Refine** specific facial/hair/brow features first before investing in rigging and animation.
