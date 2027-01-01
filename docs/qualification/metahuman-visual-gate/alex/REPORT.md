# Track B: Alex Mercer (`MH_Alex`) — Facial Identity Gate (v4)

**Status:** **STOPPED AT MANDATORY OWNER LIKENESS ACCEPTANCE GATE**  
**Target Executive:** Alex Mercer ([`public/portraits/alex.png`](../../../../public/portraits/alex.png))  
**Engine & Workstation:** Unreal Engine `5.9.0` (`MetaHumanCharacter`, `MetaHumanSDK`, `HairStrands`), Windows 11 Pro, NVIDIA RTX 5070 Ti (16 GB VRAM), AMD Ryzen 7 7800X3D, 64 GB RAM.  
**Reproducibility Script:** [`build_metahuman_alex.py`](../../../../local/digital-human-qual/prototype-c-metahuman/build_metahuman_alex.py) → `/Game/MetaHumans/Alex/MH_Alex`

**Preserved Checkpoints:** `v1` (`a857b2c`), `v2` (`9b9245b`), and `v3` (`a0f6dab`) are archived in [`evidence/v1/`](evidence/v1/), [`evidence/v2/`](evidence/v2/), and [`evidence/v3/`](evidence/v3/). `MH_Daniel` (`13964bb`) and Daniel's wardrobe state remain untouched.

**Governance:** Budget `$0.00`. Production rendering architecture remains **UNDECIDED**. GitHub issues `#14` and `#15` remain **OPEN**. Remaining seven executives are held pending Owner approval of Alex's likeness.

---

## 1. Bounded Appearance Refinements (`v3` `a0f6dab` → `v4`)

1. **Softer Dry Swept-Back Hair & Increased Silver-Gray (`WI_Hair_S_SlickBack`):**
   - Increased hair `Roughness` from `0.54` → `0.78` to remove the overly slick sheen for natural dry waves.
   - Increased `Whiteness` from `0.38` → `0.55` for stronger visible silver-gray salt-and-pepper strands (`Melanin = 0.94`, `Redness = 0.02`, `bUseHighlights = False`).
2. **Warmer, Slightly Darker Olive-Tan Complexion:**
   - Adjusted `skin.u` from `0.56` → `0.66` and `skin.v` from `0.52` → `0.56` (`face_texture_index = 4`, `body_texture_index = 3`, `roughness = 0.94`).
3. **Softened Brow Tension & Subtle Closed-Mouth Smile:**
   - Preserved `v3` jaw, chin, cheekbone, and nose structure unchanged.
   - Relaxed glabella/inner-brow tension (`+0.12` inner brow lift, `-0.08` outer brow) and added gentle closed-mouth corner lift (`dz = +0.42`, `dx = +5.5%`, `dy = +0.18`) plus warm lower-lid lift (`+0.14`).
4. **Matched-Reference Photography:** Preserved `v3` telephoto portrait framing (`FOV = 23.0°`, `12°` angle), `180×180` softboxes, cool navy-slate backdrop, and neutral temporary `WI_DefaultGarment`.

---

## 2. Visual Acceptance Evidence (`v4`)

| View | File |
|---|---|
| Matched-Reference Side-by-Side vs. Portrait | [`evidence/07_side_by_side_portrait.png`](evidence/07_side_by_side_portrait.png) |
| Neutral Front | [`evidence/01_front.png`](evidence/01_front.png) |
| Three-Quarter Right (Matched 12° Angle) | [`evidence/02_three_quarter_right.png`](evidence/02_three_quarter_right.png) |
| Three-Quarter Left | [`evidence/03_three_quarter_left.png`](evidence/03_three_quarter_left.png) |
| Profile Right | [`evidence/04_profile_right.png`](evidence/04_profile_right.png) |
| Profile Left | [`evidence/05_profile_left.png`](evidence/05_profile_left.png) |
| High-Resolution Facial Close-Up | [`evidence/06_closeup_face.png`](evidence/06_closeup_face.png) |

---

## 3. Candid Visual Assessment

- **Improvements:** `WI_Hair_S_SlickBack` now reads noticeably drier and more natural (`Roughness = 0.78`) with stronger silver-gray salt-and-pepper strands (`Whiteness = 0.55`); complexion (`u = 0.66, v = 0.56`) is warmer and closer to `public/portraits/alex.png`; brow tension is softer.
- **Honest Note:** Static landmark translation produces a composed, relaxed mouth rather than a full rig-posed smile (which can be driven via facial rig/blendshapes once facial likeness is approved).

---

**Next Action:** Awaiting Owner decision at the likeness acceptance gate for Alex Mercer (`v4`).
