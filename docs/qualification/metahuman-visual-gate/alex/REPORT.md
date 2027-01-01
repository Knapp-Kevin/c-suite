# Track B: Alex Mercer (`MH_Alex`) — Facial Identity Gate (v2)

**Status:** **STOPPED AT MANDATORY OWNER LIKENESS ACCEPTANCE GATE**  
**Target Executive:** Alex Mercer ([`public/portraits/alex.png`](../../../../public/portraits/alex.png))  
**Engine & Workstation:** Unreal Engine `5.9.0` (`MetaHumanCharacter`, `MetaHumanSDK`, `HairStrands`), Windows 11 Pro, NVIDIA RTX 5070 Ti (16 GB VRAM), AMD Ryzen 7 7800X3D, 64 GB RAM.  
**Reproducibility Script:** [`build_metahuman_alex.py`](../../../../local/digital-human-qual/prototype-c-metahuman/build_metahuman_alex.py) → `/Game/MetaHumans/Alex/MH_Alex`  
**Preserved Checkpoints:** `a857b2c` (`v1` archived in [`evidence/v1/`](evidence/v1/)); `MH_Daniel` (`13964bb`) completely untouched; rejected Style3D blazer route not revisited.

**Governance:** Budget `$0.00`. Production rendering architecture remains **UNDECIDED**. GitHub issues `#14` and `#15` remain **OPEN**. Remaining seven executives are held pending Owner approval of Alex's likeness.

---

## 1. Focused Refinements Applied (`v1` `a857b2c` → `v2`)

1. **Curly Salt-and-Pepper Hair & Eyebrows:**
   - Switched from `WI_Hair_S_Messy` to naturally curly `WI_Hair_S_Coil` (`Melanin = 0.94`, `Whiteness = 0.62`, `Roughness = 0.58`, `bUseHighlights = False`).
   - Darkened and matured eyebrows (`WI_Eyebrows_M_Dense`, `Melanin = 1.0`, `Whiteness = 0.10`, `Lightness = 0.34`).
   - Clean-shaven (`Beard` and `Mustache` cleared) with neutral temporary `WI_DefaultGarment`.
2. **Facial Proportions (`translate_face_landmarks` + `commit_face_state`):**
   - Rounded-square jawline & subtle chin lift, gentle zygomatic cheekbone fullness, slightly broader nose wings & tip lift, lowered mature brow, and subtle closed-mouth corner lift.
3. **Non-Shiny Mature Complexion:**
   - `face_texture_index = 4`, `body_texture_index = 3`, `u = 0.56`, `v = 0.52`, `roughness = 0.94` — eliminates specular shine while preserving natural pores and mature lines.
4. **Matched-Reference Studio Photography:**
   - Cool navy-slate backdrop (`LinearColor(0.032, 0.048, 0.075)`), large `180×180` softbox lighting (`KeyLight` camera-left `5.2`, `FillLight` `3.2`, `RimLight` `4.5`), and `85mm`-equivalent telephoto framing (`FOV = 23.0°`, `12°` reference angle).

---

## 2. Visual Acceptance Evidence (`v2`)

| View | File |
|---|---|
| Matched-Reference Side-by-Side vs. Portrait | [`evidence/07_side_by_side_portrait.png`](evidence/07_side_by_side_portrait.png) |
| Neutral Front | [`evidence/01_front.png`](evidence/01_front.png) |
| Three-Quarter Right (Matched 12° Angle) | [`evidence/02_three_quarter_right.png`](evidence/02_three_quarter_right.png) |
| Three-Quarter Left | [`evidence/03_three_quarter_left.png`](evidence/03_three_quarter_left.png) |
| Profile Right | [`evidence/04_profile_right.png`](evidence/04_profile_right.png) |
| Profile Left | [`evidence/05_profile_left.png`](evidence/05_profile_left.png) |
| High-Resolution Facial Close-Up | [`evidence/06_closeup_face.png`](evidence/06_closeup_face.png) |

Previous `v1` renders (`a857b2c`) are preserved in [`evidence/v1/`](evidence/v1/).

---

## 3. Candid Visual Assessment

- **Improvements:** Eliminated harsh specular shine (`roughness = 0.94`), added realistic mature pores/lines (`face_texture_index = 4`), replaced straighter hair with genuine curly salt-and-pepper texture (`WI_Hair_S_Coil`, `Whiteness = 0.62`), and matched camera angle/lighting/backdrop to `public/portraits/alex.png` for fair evaluation.
- **Honest Remaining Differences:**
  1. Skin tone (`u = 0.56`) is slightly lighter than `alex.png`'s deeper warm olive-brown tone.
  2. `WI_Hair_S_Coil` has tighter coils and uniform graying rather than `alex.png`'s looser swept-back curls with concentrated silver temples.
  3. Static landmark edits keep the mouth nearly neutral rather than `alex.png`'s warm, subtle closed-mouth smile (which requires facial rig/blendshape posing).

---

**Next Action:** Awaiting Owner decision at the likeness acceptance gate for Alex Mercer (`v2`).
