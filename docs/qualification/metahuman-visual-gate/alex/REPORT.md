# Track B: Alex Mercer (`MH_Alex`) — Facial Identity Gate

**Status:** **STOPPED AT MANDATORY OWNER LIKENESS ACCEPTANCE GATE**  
**Target Executive:** Alex Mercer ([`public/portraits/alex.png`](../../../../public/portraits/alex.png))  
**Engine & Workstation:** Unreal Engine `5.9.0` (`MetaHumanCharacter`, `MetaHumanSDK`, `HairStrands`), Windows 11 Pro, NVIDIA RTX 5070 Ti (16 GB VRAM), AMD Ryzen 7 7800X3D, 64 GB RAM.  
**Reproducibility Scripts:**
- Preset screening: [`screen_alex_presets.py`](../../../../local/digital-human-qual/prototype-c-metahuman/screen_alex_presets.py) (`Jorge`, `Orlando`, `Mateo`, `Omari`)
- Character build & render: [`build_metahuman_alex.py`](../../../../local/digital-human-qual/prototype-c-metahuman/build_metahuman_alex.py) → `/Game/MetaHumans/Alex/MH_Alex`
- Daniel's facial checkpoint (`13964bb`) remains completely untouched in `/Game/MetaHumans/Daniel/MH_Daniel`.

**Governance:** Budget `$0.00`. Production rendering architecture remains **UNDECIDED**. GitHub issues `#14` and `#15` remain **OPEN**. Remaining seven executives will NOT be batch-produced until Alex's likeness is explicitly approved.

---

## 1. Identity Configuration (`Orlando` Base → `MH_Alex`)

- **Preset Selection:** Screened `Jorge`, `Orlando`, `Mateo`, and `Omari` against [`public/portraits/alex.png`](../../../../public/portraits/alex.png); selected `Orlando` for strongest craniofacial match (cheekbones, square-oval jaw, mature nose bridge, composed brow).
- **Complexion & Age (~52–56yo):** Warm medium-deep olive-tan skin (`u = 0.62`, `v = 0.56`, `face_texture_index = 3`, `body_texture_index = 3`, `roughness = 0.85`).
- **Grooming & Hair:** Clean-shaven (`Beard` and `Mustache` cleared); short curly/wavy salt-and-pepper hair (`WI_Hair_S_Messy`, `Melanin = 0.96`, `Whiteness = 0.48`, `bUseHighlights = False`); dark horizontal eyebrows (`WI_Eyebrows_M_Dense`, `Melanin = 1.0`, `Whiteness = 0.04`, `Lightness = 0.42`).
- **Eyes:** Warm dark-brown (`IRIS002`, `u = 0.08`, `v = 0.14`, `global_tint = (0.50, 0.30, 0.15)`).
- **Temporary Clothing:** Neutral MetaHuman `WI_DefaultGarment` (white crew-neck T-shirt; Daniel's unresolved blazer was NOT replicated).

---

## 2. Visual Acceptance Evidence

| View | File |
|---|---|
| Side-by-Side vs. Canonical Portrait | [`evidence/07_side_by_side_portrait.png`](evidence/07_side_by_side_portrait.png) |
| Neutral Front | [`evidence/01_front.png`](evidence/01_front.png) |
| Three-Quarter Right (Portrait Angle) | [`evidence/02_three_quarter_right.png`](evidence/02_three_quarter_right.png) |
| Three-Quarter Left | [`evidence/03_three_quarter_left.png`](evidence/03_three_quarter_left.png) |
| Profile Right | [`evidence/04_profile_right.png`](evidence/04_profile_right.png) |
| Profile Left | [`evidence/05_profile_left.png`](evidence/05_profile_left.png) |
| High-Resolution Facial Close-Up | [`evidence/06_closeup_face.png`](evidence/06_closeup_face.png) |

---

**Next Action:** Awaiting Owner approval of Alex Mercer's facial likeness before proceeding individually to the next executive.
