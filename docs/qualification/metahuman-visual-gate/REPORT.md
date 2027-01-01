# Prototype C: Unreal Engine 5.9 MetaHuman — Daniel Visual Acceptance Gate (v3)

**Status:** **STOPPED AT MANDATORY OWNER VISUAL ACCEPTANCE GATE**  
**Target Executive:** Daniel ([`public/portraits/daniel.png`](../../../public/portraits/daniel.png))  
**Engine & Workstation:** Unreal Engine `5.9.0` (`MetaHumanCharacter`, `MetaHumanSDK`, `MetaHumanCoreTech`, `RigLogic`, `HairStrands`), Blender `5.3.1`, Windows 11 Pro, NVIDIA RTX 5070 Ti (16 GB VRAM), AMD Ryzen 7 7800X3D, 64 GB RAM.  
**Reproducibility Scripts:**
- [`local/digital-human-qual/prototype-c-metahuman/build_metahuman_daniel.py`](../../../local/digital-human-qual/prototype-c-metahuman/build_metahuman_daniel.py)
- [`local/digital-human-qual/prototype-c-metahuman/export_mh_body.py`](../../../local/digital-human-qual/prototype-c-metahuman/export_mh_body.py)
- [`local/digital-human-qual/prototype-c-metahuman/fit_cc0_wardrobe.py`](../../../local/digital-human-qual/prototype-c-metahuman/fit_cc0_wardrobe.py)

**Governance:** Production rendering architecture remains **UNDECIDED**. GitHub issues `#14` and `#15` remain **OPEN**. Prototype B (Reallusion Character Creator 5 + Headshot 3) remains **deferred**. Rigging, Sonic Rift (`am_michael`), and animation qualification are **deferred** until Owner explicitly approves Daniel's appearance at this gate.

---

## 1. Visual Checkpoint & $0.00 CC0 Wardrobe Pipeline (`v2` `13964bb` → `v3`)

1. **Preserved Facial Checkpoint (`13964bb`):**
   - `MH_Daniel` face (`Victor` + 93-landmark refinement), clean-shaven (`Beard` and `Mustache` cleared), `face_texture_index = 3` (`roughness = 0.85`), dark eyebrows (`WI_Eyebrows_M_Dense`), salt-and-pepper hair (`WI_Hair_S_Casual`), and warm dark-brown eyes (`IRIS002`) are preserved unchanged.
2. **Discarded Procedural Garments & $0.00 CC0 Asset Provenance:**
   - All previous procedural garment scripts/meshes (`author_tailored_wardrobe.py`, `executive_blazer.fbx`, `executive_shirt.fbx`, `executive_buttons.fbx`) were deleted.
   - **Blazer (`Daniel_Blazer_CC0`):** `toigo_male_suit_3/suit3.obj` (CC0, MargaretToigo, MakeHuman Community `suits01_cc0.zip`) — isolated tailored blazer (`ISLAND 0`), pocket flaps (`4..5`), and buttons (`6..14`); trousers (`1`), tie-bib (`2`), and tie (`3`) removed.
   - **Open-Collar Dress Shirt (`Daniel_Shirt_CC0`):** `male_casualsuit01.obj` (CC0, MPFB built-in clothes library) — separate open-collar button-down shirt with no tie.
   - **Woven PBR Textures:** Poly Haven 2K CC0 normal (`T_Blazer_N.png`, `T_Shirt_N.png`) and roughness (`T_Blazer_R.png`, `T_Shirt_R.png`) maps from `poly_wool_herringbone` and `rough_linen`, wired into UE 5.9 material `M_WovenGarment` with dark-navy wool blazer albedo and crisp light-blue dress-shirt albedo.
3. **Blender 5.3.1 Fitting & 285-Bone Skeletal Weight Transfer:**
   - Conformed both CC0 garments to `MH_Daniel`'s exact `BodyMesh_1_LOD0` + `FaceMesh_0_LOD0` surface (`Subsurf` level 1 + `POLYINTERP_NEAREST` `DATA_TRANSFER`), transferring all **285 MetaHuman skeletal vertex groups** (`Daniel_Blazer_CC0`: 19,670 verts; `Daniel_Shirt_CC0`: 16,738 verts) so both garments deform with the skeletal pose in `09_seated_boardroom.png`.

---

## 2. Visual Acceptance Evidence (Neutral + Boardroom)

| View | File |
|---|---|
| Side-by-Side vs. Canonical Portrait | [`evidence/08_side_by_side_portrait.png`](evidence/08_side_by_side_portrait.png) |
| Before & After (`v1` `8ed8f83` vs. `v3`) | [`evidence/10_before_and_after.png`](evidence/10_before_and_after.png) |
| Neutral Front | [`evidence/01_front.png`](evidence/01_front.png) |
| Three-Quarter Right (Portrait Match) | [`evidence/02_three_quarter_right.png`](evidence/02_three_quarter_right.png) |
| Three-Quarter Left | [`evidence/03_three_quarter_left.png`](evidence/03_three_quarter_left.png) |
| Profile Right | [`evidence/04_profile_right.png`](evidence/04_profile_right.png) |
| Profile Left | [`evidence/05_profile_left.png`](evidence/05_profile_left.png) |
| Rear | [`evidence/06_rear.png`](evidence/06_rear.png) |
| High-Resolution Facial Close-Up | [`evidence/07_closeup_face.png`](evidence/07_closeup_face.png) |
| Seated Executive Boardroom Composition | [`evidence/09_seated_boardroom.png`](evidence/09_seated_boardroom.png) |

Previous renders are archived in [`evidence/v1/`](evidence/v1/) (`8ed8f83`) and [`evidence/v2/`](evidence/v2/) (`13964bb`).

---

## 3. Candid Visual Assessment & Remaining Scope

- **Strengths:** Preserves the clean-shaven `13964bb` facial checkpoint; replaces procedural primitives with genuine CC0 tailored blazer + open-collar shirt geometry and 2K Poly Haven woven wool/linen PBR maps; 285-bone weight transfer deforms across the seated pose; 360° shoulder/neck coverage (`04_profile_right.png`, `06_rear.png`) has zero bare trapezius skin and a clean open collar wrapping the neck.
- **Honest Residual Imperfections Observed:**
  1. In [`09_seated_boardroom.png`](evidence/09_seated_boardroom.png), a small light-blue shirt patch is visible at the inner underarm/armpit crease under the seated arm pose.
  2. In [`01_front.png`](evidence/01_front.png) and [`09_seated_boardroom.png`](evidence/09_seated_boardroom.png), minor lapel-to-placket clipping remains at the lower-chest V-opening where the MakeHuman blazer lapel edge meets the conformed shirt front.
- **Deferred Until Owner Visual Approval:** Full `JOINTS_AND_BLENDSHAPES` Auto-Rig, Sonic Rift (`am_michael`) voice restoration, and MetaHuman Animator facial/conversational qualification.

---

**Next Action:** Awaiting Owner decision at the mandatory visual acceptance gate (`v3`).
