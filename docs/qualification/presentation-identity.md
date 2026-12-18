# Portable presentation identity increment (#15)

Status: **10 portable GLB assets generated and visually qualified in Chromium 160; native WebView2 and owner review remain open.**

## Asset inventory (`presentation/models/`)

- Reproducible local generator: [tools/build-boardroom-assets.py](../../tools/build-boardroom-assets.py) (Python standard library only, zero external assets or purchases).
- Portable manifest: [presentation/models/manifest.json](../../presentation/models/manifest.json) (`kind: "presentation-only"`, `authority: "none"`, `coordinateSystem: "glTF-2.0-right-handed-Y-up-meters"`).
- Environment: `presentation/models/boardroom-environment.glb` (40,084 bytes; architectural floor, acoustic back wall, oval walnut table with brass inlay, ceiling cove, and shared presentation display).
- Nine seated executive static GLB models (`alex`, `marcus`, `priya`, `elena`, `nadia`, `adrian`, `morgan`, `daniel`, `samira`; ~80–106 KB each) with stable node hierarchy (`SeatRoot_<id>`, `ExecutiveChair_<id>`, `Torso_<id>`, `Shirt_<id>`, `Neck_<id>`, `Head_<id>`, `Hair_<id>`, `Nameplate_<id>`, `SpeakerBeacon_<id>`), `TEXCOORD_0` frontal portrait UV mapping (`faceUvBox`), and per-executive tailored attire, hair, and eyewear/earring reconstruction calibrated directly against the unmodified canonical portraits in `public/portraits/*.png`.
- Original `presentation/boardroom.json`, `agents/integrity.json`, and all 9 `public/portraits/*.png` files remain byte-for-byte unchanged (`rig: null`, `voice: null`, `motion: "none"`).

## Verification & visual identity comparison

- Contract suite: `node --test tests/boardroom-assets.test.mjs tests/presentation-manifest.test.mjs` PASS (verifies glTF 2.0 binary headers, 4-byte chunk alignment, `TEXCOORD_0` presence on `HeadMesh_<id>`, stable node names, SHA-256, and Git blob SHA-1 integrity).
- Integrated Chromium `160.0.8195.19` qualification (`python -B tools/qualify-boardroom-3d.py --out docs/qualification/evidence/boardroom-3d`): verified all 10 GLBs + 9 canonical portrait textures load (`glError === 0`, `0` external requests, `0` extra `/api/meeting` calls, keyboard seat selection across all 9 officers), plus `WEBGL_lose_context`, missing-GLB (`404` on `alex.glb`), and corrupt-GLB (`BADGLB`) still-portrait fallback (`missingAssetFallback: true`, `corruptAssetFallback: true`). SwANGLE software `1280×900` recorded `frameIntervalMs p95 = 33.4 ms` (`FAIL` vs `33.3 ms` target on software SwiftShader) and `390×844` `p95 = 16.8 ms` (`PASS`); hardware-accelerated Edge 159 (`NVIDIA GeForce RTX 5070 Ti`) recorded `p95 = 20.2 ms` (`PASS`).
- Visual evidence:
  - [1280×900 3D Boardroom](evidence/boardroom-3d/1280x900-3d-boardroom.png)
  - [390×844 3D Boardroom](evidence/boardroom-3d/390x844-3d-boardroom.png)
  - [1280×900 context-loss fallback](evidence/boardroom-3d/1280x900-3d-fallback.png)
  - [9-executive canonical portrait vs 3D closeup comparison](evidence/boardroom-3d/identity-comparison-9x.png)
  - [Raw JSON receipt](evidence/boardroom-3d/boardroom-3d-receipt.json)

Remaining for `#15` closure: owner visual sign-off, native Tauri WebView2 verification once Windows WDAC compilation (`#17`) is unblocked, and separate qualification if optional rigging/lip-sync (`#13`) is later added.

## Renderer dependency disposition (2026-12-18)

Owner selected browser-native WebGL2 as the current architecture under [ADR-011](../adr/adr-011.md); Verdant remains research. This resolves architecture selection only. Owner visual sign-off, asset/identity requirements, software performance and native WebView2 qualification remain open; the prior software desktop FAIL is retained. No persona, portrait, rig or voice change is implied.
