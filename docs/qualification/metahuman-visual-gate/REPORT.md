# Prototype C: Unreal Engine 5.9 MetaHuman — Daniel Visual Acceptance Gate (v2)

**Status:** **STOPPED AT MANDATORY OWNER VISUAL ACCEPTANCE GATE**  
**Target Executive:** Daniel ([`public/portraits/daniel.png`](../../../public/portraits/daniel.png))  
**Engine & Workstation:** Unreal Engine `5.9.0` (`MetaHumanCharacter`, `MetaHumanSDK`, `MetaHumanCoreTech`, `RigLogic`, `HairStrands`), Windows 11 Pro, NVIDIA RTX 5070 Ti (16 GB VRAM), AMD Ryzen 7 7800X3D, 64 GB RAM.  
**Reproducibility Scripts:**
- [`local/digital-human-qual/prototype-c-metahuman/build_metahuman_daniel.py`](../../../local/digital-human-qual/prototype-c-metahuman/build_metahuman_daniel.py)
- [`local/digital-human-qual/prototype-c-metahuman/export_mh_body.py`](../../../local/digital-human-qual/prototype-c-metahuman/export_mh_body.py)
- [`local/digital-human-qual/prototype-c-metahuman/author_tailored_wardrobe.py`](../../../local/digital-human-qual/prototype-c-metahuman/author_tailored_wardrobe.py)

**Governance:** Production rendering architecture remains **UNDECIDED**. GitHub issues `#14` and `#15` remain **OPEN**. Prototype B (Reallusion Character Creator 5 + Headshot 3) remains **deferred**. Rigging, Sonic Rift (`am_michael`), and animation qualification are **deferred** until Owner explicitly approves Daniel's appearance at this gate.

---

## 1. Visual Refinements Applied (v1 `8ed8f83` → v2)

1. **Handsome, Composed Craniofacial Base + Landmark Refinement:**
   - Screened four UE 5.9 male presets (`Lorenzo`, `Mateo`, `Dominic`, `Victor`); selected `Victor` as the strongest clean-shaven executive base and applied 93-landmark facial geometry refinement (`translate_face_landmarks` + `commit_face_state`) to balance jawline and mid-face proportions.
2. **100% Clean-Shaven (Zero Stubble):**
   - Explicitly cleared `Beard` and `Mustache` groom slots (`MetaHumanPaletteItemKey()`), removing all stubble and jaw shading artifacts.
3. **Healthy, Non-Shiny Mature Skin & Eyes:**
   - Switched from weathered `face_texture_index = 4` to `face_texture_index = 3`, `u = 0.44`, `v = 0.50`, `roughness = 0.85` under softened `130×130` studio softboxes to eliminate specular shine while preserving realistic pores and subtle nasolabial folds.
   - Warm dark-brown eyes (`IRIS002`, `u = 0.08`, `v = 0.14`, `global_tint = (0.55, 0.34, 0.18)`).
4. **Salt-and-Pepper Hair & Dark Eyebrows:**
   - `WI_Hair_S_Casual` (`Melanin = 0.96`, `Whiteness = 0.36`, `bUseHighlights = False`) and `WI_Eyebrows_M_Dense` (`Melanin = 1.0`, `Whiteness = 0.02`, `Lightness = 0.45`).
5. **Executive Wardrobe (Tailored Navy Blazer + Open-Collar Light-Blue Oxford Shirt, No Tie):**
   - Exported `MH_Daniel`'s exact `Body` (`BodyMesh_1_LOD0`) and `Face` (`FaceMesh_0_LOD0`) meshes from UE 5.9, joined and bisected them into a continuous torso/collarbone/neck surface in Blender 5.3.1, and authored:
     - `ExecutiveBlazer`: tailored dark-navy wool (`Roughness = 0.90`, `Specular = 0.05` via `M_TailoredFabric`) with structured shoulders, notched lapels, and back collar.
     - `ExecutiveShirt`: crisp light-blue Oxford dress shirt (`Roughness = 0.82`) with an open-collar V-neck and no tie.
     - `ExecutiveButtons`: subtle pearl placket buttons.

---

## 2. Visual Acceptance Evidence (Neutral + Boardroom)

| View | File |
|---|---|
| Side-by-Side vs. Canonical Portrait | [`evidence/08_side_by_side_portrait.png`](evidence/08_side_by_side_portrait.png) |
| Before & After (`v1` `8ed8f83` vs. `v2`) | [`evidence/10_before_and_after.png`](evidence/10_before_and_after.png) |
| Neutral Front | [`evidence/01_front.png`](evidence/01_front.png) |
| Three-Quarter Right (Portrait Match) | [`evidence/02_three_quarter_right.png`](evidence/02_three_quarter_right.png) |
| Three-Quarter Left | [`evidence/03_three_quarter_left.png`](evidence/03_three_quarter_left.png) |
| Profile Right | [`evidence/04_profile_right.png`](evidence/04_profile_right.png) |
| Profile Left | [`evidence/05_profile_left.png`](evidence/05_profile_left.png) |
| Rear | [`evidence/06_rear.png`](evidence/06_rear.png) |
| High-Resolution Facial Close-Up | [`evidence/07_closeup_face.png`](evidence/07_closeup_face.png) |
| Seated Executive Boardroom Composition | [`evidence/09_seated_boardroom.png`](evidence/09_seated_boardroom.png) |

Previous `v1` renders (`8ed8f83`) are preserved in [`evidence/v1/`](evidence/v1/).

---

## 3. Candid Assessment & Remaining Scope

- **Strengths:** Clean-shaven, handsome, composed mature executive appearance; non-shiny skin with natural microtexture; dark eyebrows and salt-and-pepper hair; matte tailored dark-navy blazer and open-collar light-blue dress shirt (no tie, no T-shirt) with clean 360° coverage across shoulders and back.
- **Honest Remaining Gaps (Deferred Until Visual Approval):**
  1. **Wardrobe Tailoring & Cloth Rigging:** The Blender-authored blazer and shirt are currently static meshes conformed to `MH_Daniel`'s resting A-pose for visual gate evaluation. Binding them as skinned/Chaos Cloth MetaHuman garments for shoulder/arm movement and seated deformation is part of the post-approval rigging phase.
  2. **Rigging & Speech Animation:** Full `JOINTS_AND_BLENDSHAPES` Auto-Rig, Sonic Rift (`am_michael`) voice restoration, and MetaHuman Animator facial/conversational qualification remain unexecuted pending Owner approval of Daniel's appearance.

---

## 4. Owner Decision Requested

Please review [`evidence/08_side_by_side_portrait.png`](evidence/08_side_by_side_portrait.png), [`evidence/09_seated_boardroom.png`](evidence/09_seated_boardroom.png), and [`evidence/10_before_and_after.png`](evidence/10_before_and_after.png) and confirm whether Daniel's appearance is **approved** to proceed to Section 4 (full facial/body rigging, cloth skinning, Sonic Rift `am_michael`, and conversational animation qualification), or requires further visual refinement first.
