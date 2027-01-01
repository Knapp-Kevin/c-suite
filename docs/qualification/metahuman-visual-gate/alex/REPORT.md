# Track B: Alex Mercer (`MH_Alex`) — Facial Identity Gate (v3)

**Status:** **STOPPED AT MANDATORY OWNER LIKENESS ACCEPTANCE GATE**  
**Target Executive:** Alex Mercer ([`public/portraits/alex.png`](../../../../public/portraits/alex.png))  
**Engine & Workstation:** Unreal Engine `5.9.0` (`MetaHumanCharacter`, `MetaHumanSDK`, `HairStrands`), Windows 11 Pro, NVIDIA RTX 5070 Ti (16 GB VRAM), AMD Ryzen 7 7800X3D, 64 GB RAM.  
**Reproducibility Scripts:**
- Hair groom screening: [`screen_alex_hair.py`](../../../../local/digital-human-qual/prototype-c-metahuman/screen_alex_hair.py) (`WI_Hair_S_SweptUp`, `WI_Hair_S_RecedeMessy`, `WI_Hair_S_SlickBack`)
- Character build & render: [`build_metahuman_alex.py`](../../../../local/digital-human-qual/prototype-c-metahuman/build_metahuman_alex.py) → `/Game/MetaHumans/Alex/MH_Alex`

**Preserved Checkpoints:** `9b9245b` facial landmarks, mature non-shiny skin (`face_texture_index = 4`, `u = 0.56`, `v = 0.52`, `roughness = 0.94`), eyes, eyebrows, matched studio lighting/camera, and neutral temporary `WI_DefaultGarment` are preserved unchanged. `v1` (`a857b2c`) and `v2` (`9b9245b`) renders are archived in [`evidence/v1/`](evidence/v1/) and [`evidence/v2/`](evidence/v2/). `MH_Daniel` (`13964bb`) and Daniel's wardrobe state remain untouched.

**Governance:** Budget `$0.00`. Production rendering architecture remains **UNDECIDED**. GitHub issues `#14` and `#15` remain **OPEN**. Remaining seven executives are held pending Owner approval of Alex's likeness.

---

## 1. Hairstyle Correction (`v2` `9b9245b` → `v3`)

- **Groom Selection:** Screened `WI_Hair_S_SweptUp`, `WI_Hair_S_RecedeMessy`, and `WI_Hair_S_SlickBack` against [`public/portraits/alex.png`](../../../../public/portraits/alex.png); selected **`WI_Hair_S_SlickBack`** for its natural swept-back volume on top, soft waves, and clean temple/sideburn silhouette (avoiding tight coils).
- **Salt-and-Pepper Parameters:** `Melanin = 0.94`, `Whiteness = 0.38`, `Redness = 0.02`, `Roughness = 0.54`, `bUseHighlights = False`.
- **Shader Note:** Logged UE `5.9` `MetaHumanCharacter` hair groom instance parameters (`Melanin`, `Whiteness`, `Lightness`, `Ombre*`, `Highlights*`); the built-in groom shader does not expose an independent temple-region whitening mask, so `Whiteness = 0.38` provides balanced salt-and-pepper strands without uniform snow-white highlights (temple-specific graying would require a custom groom material/vertex-attribute mask post-export if desired).

---

## 2. Visual Acceptance Evidence (`v3`)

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

**Next Action:** Awaiting Owner decision at the likeness acceptance gate for Alex Mercer (`v3`).
