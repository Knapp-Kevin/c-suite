# Executive busts from the canonical portraits

The 3D boardroom seats use busts generated locally from `public/portraits/*.png`.
Nothing here runs in the app or in CI; it is an offline, owner-run asset pipeline.

1. `run_trellis.py` runs Microsoft TRELLIS (`microsoft/TRELLIS-image-large`, MIT) on a
   local GPU and writes the mesh, its Gaussian-splat vertex colours and the
   preprocessed portrait to an `.npz`. `SEEDS=1,2,3` makes several candidates.
2. `project_portrait.py` first drops everything no outside viewer can see (the
   generator's mesh is a hollow shell; its inner wall is a quarter to a third of the
   vertices, wastes the triangle budget and pokes through after decimation). It then
   aligns the mesh to the portrait (silhouette fit, then a head-region colour fit) and:
   - warps the head geometry to the portrait: it renders the mesh's own Gaussian
     colours from the fitted camera, takes smoothed optical flow to the photo (head
     only, capped at 30 px) and moves the vertices behind each pixel by it, three
     times, so the eyes, nose, mouth and face outline sit where the photo has them;
   - writes, per vertex, the photo position and a photo weight (a last small flow
     corrects what is left);
   - finds the head's plane of symmetry and gives skin the camera could not see the
     blurred photo of the mirrored side: tone and broad shading, no features
     (mirror position and weight per vertex);
   - lifts the darker side of the face towards the mirrored side at low frequency,
     to even out the portrait's one-sided lighting;
   - fills skin that has neither view with the nearby photo skin tone, and matches
     the remaining Gaussian colours to the photo per channel.
   `crop_box.py` recovers TRELLIS's crop so the full-resolution portrait can be
   sampled.
   With `FACE_LM`, `PHOTO_FULL` and `BOX` set (as `run_one.sh` does) it also replaces
   the front of the face with a standard face mesh. `face_fit.py` fits the MediaPipe
   Face Landmarker mesh (468 vertices, 898 triangles) to the portrait;
   `face_mask.py` textures it in its own UV layout: the photo where the camera saw
   the face, the mirrored other half where it did not, tone-matched. The mesh is
   seated on the generator's face (robust fit of depth scale, tilt and offset),
   loses its outermost ring, and gets a skirt turned back into the head. The
   generator's surface under the mask's interior is removed, anything left in front of
   it is pushed just under it. TRELLIS keeps the hair, ears, neck and shoulders.
   The mask's rim is then laid onto the generator's surface (the next two rings eased
   towards it), and the mask's texture is eased to the bust's colour under each rim
   vertex, so the edge is flush and the colours meet.
   Hair the camera could not see gets a generated strand texture in the portrait's own
   range of hair colours (periodic noise: strands for long hair, fine grain for
   cropped or curly), wrapped around the head and shaded by the generator's colour.
   `HAIR_LONG=0|1` overrides the long-hair test (`run_one.sh` sets it for Alex).
3. `bl_process.py` runs in headless Blender (`PHOTO=<portrait> BOX=<crop>`): turns
   the bust up to 30 degrees towards the portrait camera, keeps the largest piece,
   smooths the untextured hair, decimates to about 4,800 triangles and bakes a
   2048 x 1024 texture straight from the portrait. The left half holds the face laid out
   flat, seen from the direction near the portrait camera that hides the least of it
   (faces still hidden from there, even partly, go to the right half with the rest of
   the bust). Faces whose normal points inward are turned, texels the bake missed are
   filled from their neighbours, and the mesh is shaded with the normals of a smoothed
   copy so the low-poly facets do not show.
   With `FACE_TEX` set it joins the face mesh (counted in the triangle budget), treats
   it as an occluder when choosing what the atlas's face island shows, pushes decimated
   vertices that poke through it back under it, and pastes the face texture into the
   bottom-left 640 px of the atlas.
   It exports `presentation/sources/busts/<id>.glb` plus a `.json` sidecar.
   `run_one.sh <id> <seed>` runs steps 2 and 3 for one executive (output in `busts/`).
4. `python tools/build-boardroom-assets.py` packs each bust with its chair,
   nameplate and speaker beacon into `presentation/models/<id>.glb`.

The face mesh needs `mediapipe` in the pipeline's Python environment and two files in
`face/` next to the scripts, neither of which is in the repository:
`face_landmarker.task` (Google's MediaPipe Face Landmarker model) and
`canonical_face_model.obj` (from the `google-ai-edge/mediapipe` repository). Both are
Apache-2.0. `bl_only.sh <id>` re-runs only the Blender step. `sheet.py` makes a
contact sheet of the previews (front, 35, 90, -90 and 180 degrees; rendered without
shadows, as the boardroom renderer draws them) and `dbgglb.py` renders a GLB unlit and
lists near-black visible faces. Open problems and review material:
`docs/reviews/bust-seams/`.

Seeds used: alex 2, marcus 1, priya 5, elena 1, nadia 3, adrian 3, morgan 2,
daniel 2, samira 10. The TRELLIS environment (Python 3.11, torch cu128, xformers,
spconv, kaolin stubbed) lives outside the repository.

### Far cheek regression checks

Run `python -B test_seam.py` here with NumPy and SciPy. These synthetic checks
cover reflected correspondences, incompatible rim surfaces and unsupported
photo samples. They do not qualify the rendered assets.

For workstation review use fresh output and rerun projection, not just Blender.
From this directory in Git Bash with the local inputs described above:

```bash
set -e
export OUTD=$(mktemp -d seam-review.XXXXXX)
bash run_one.sh daniel 2
bash run_one.sh marcus 1
bash run_one.sh adrian 3
bash run_one.sh morgan 2
```

Inspect Daniel +90, Marcus -90, Adrian -90 and Morgan +90 against the review
closeups, then check front and 35 degrees for identity loss and new gaps.
The projected NPZ includes per-vertex `cheek_support` in [0,1]. Zero means
no extra correction. A rejected plane, absent observed skin or incompatible
normals can leave the original problem intact. The projection uses the
fitted face plane to extend observed skin tone close to the mask only.
It cannot reconstruct missing anatomy or separate hair locks. Keep the
production GLBs unchanged until visual review and renderer qualification.
