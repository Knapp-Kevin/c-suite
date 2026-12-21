# Executive busts: face seam and hair, review brief

Status at the commit that adds this file. Written for an outside reviewer.

## What is being built

Nine fictional executives sit around a table in a WebGL2 boardroom
(`public/boardroom-3d.mjs`, a custom renderer: one texture per bust, no shadows,
double-sided triangles). Each is a bust generated offline from a single studio
portrait (`public/portraits/<id>.png`, 1254 px, head turned about 40 degrees).
The camera orbits, so every bust is seen from the front, the side and behind
(`in-room-overview.png`).

Hard limits: about 4,800 triangles and one 2048 x 1024 texture per bust (frame
budget under software rendering); one portrait per person, no other views; the
pipeline runs offline on the owner's machine (Python, Blender headless, a local
GPU); no new rendering engine.

## Pipeline (`tools/image-to-3d/`, see its README)

1. `run_trellis.py`: Microsoft TRELLIS image-to-3D gives a dense mesh (about
   400k vertices, a hollow shell with many pieces) and per-vertex colours.
2. `project_portrait.py`: aligns the mesh to the portrait, projects the photo onto
   what the camera saw, fills the rest (mirror across a fitted symmetry plane,
   membrane fill for skin, generator colours elsewhere), then:
   - fits the MediaPipe face mesh (468 vertices) to the portrait (`face_fit.py`),
     textures it in its own UV layout (`face_mask.py`: photo where seen, mirrored
     half where not), seats it on the generator's face by a robust depth fit, drops
     its outer ring, adds a skirt, removes the generator surface under it;
   - lays the mask's rim onto the generator surface and eases the mask's texture
     to the bust's colour at the rim;
   - gives unseen hair a generated strand texture in the portrait's hair colours.
3. `bl_process.py` (Blender): decimates the generator mesh to about 3,900
   triangles, joins the 898-triangle face mesh, lays out and bakes the atlas
   (`current-atlas-adrian.jpg`), exports the GLB and preview renders.

## What the images show

- `previous-d670a9d-0-35-90.jpg`: before the rim and hair work.
- `current-0-35-90-m90-180.jpg`: now; columns are front, 35, 90, -90, 180 degrees;
  rows are alex, marcus, priya, elena, nadia, adrian, morgan, daniel, samira.
- `current-problem-closeups.jpg`: Marcus -90, Daniel 90, Adrian -90, Morgan 90.

## Open problems, in order of how much they hurt

1. **The face reads as a mask from the side the portrait did not see.** On the
   seen side the edge of the face mesh is now flush and colour-matched. On the far
   side the mask (mirrored photo, bright and sharp) meets generator skin that is
   dark, blurred or textured as hair, so a hard outline runs from temple to jaw
   (Marcus -90, Daniel 90, Adrian -90). The far cheek, temple, ear and jaw have no
   photo; skin scores from colour fail on dark skin; the symmetry plane fitted to
   the generator mesh is unreliable for two of the nine (yaw about 60 degrees).
2. **The face mesh stops at the hairline and the jaw.** MediaPipe's mesh has no
   ears, neck, scalp or back of the head, so the seam sits in the middle of the
   cheek and forehead, where it is most visible.
3. **Hair geometry.** TRELLIS gives long hair as a thick shell that frames the
   face like a hood (Priya, Nadia, Elena), and 3,900 triangles cannot carry
   strands. Texture helps; the silhouette does not change.
4. **Leftovers.** Photo skin projected onto Morgan's hair at the temple; dark
   slivers on Samira's neck; a few faces whose shading normal disagrees with the
   geometry render black in Blender previews.

## Tried and dropped

- Patching the generator's own face (flow warp to the photo, mirror fill,
  harmonic and membrane fills): side views kept smearing; it did not converge.
- Pulling the generator surface forward to meet the mask: tore and folded it.
- A photo swatch of hair, mirror-tiled: kaleidoscope patterns.
- Taking the bust's shading normals onto the mask rim without a facing check:
  black faces.

## Questions for the reviewer

1. Is grafting a face-only mesh the right structure, or should the whole head be a
   fitted parametric head (FLAME, ICT-FaceKit, Basel) with one continuous UV
   layout, keeping the generator only for hair and clothes? Which is realistic
   offline with one portrait and permissive licences?
2. If the graft stays: where should the seam go, and how should the far side be
   textured so that mask and head agree (for example one shared texture solve over
   mask and neighbouring skin, Poisson or Laplacian blending in UV space, or
   extending the mirrored photo past the mask's rim)?
3. For hair within these budgets: hair cards, a sculpted cap with painted
   strands, alpha-tested shells, or something else? The renderer has no alpha
   blending today; alpha test would be a small change.
4. Anything in `project_portrait.py`, `face_mask.py` or `bl_process.py` that is
   plainly wrong or needlessly fragile.

## Status, 2026-12-21

Quinn's corrections (434dc4a) were run on Daniel, Marcus, Adrian and Morgan
and compared with the shipped graft: `graft-shipped-vs-quinn-corrections.jpg`
(rows alternate shipped, corrected). The cheek transfer covers too little of
the mesh to close the far side. A continuous head fitted from a CC0 MakeHuman
template was then prototyped for all nine:
`graft-shipped-vs-continuous-head-daniel-marcus-alex.jpg`,
`continuous-head-daniel-marcus-adrian-alex-morgan.jpg` and
`continuous-head-hair-sheet-priya-nadia-elena-samira.jpg`. It is not in
production; the open defects are listed in `tools/image-to-3d/README.md`.
