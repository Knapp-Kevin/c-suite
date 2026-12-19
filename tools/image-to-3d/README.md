# Executive busts from the canonical portraits

The 3D boardroom seats use busts generated locally from `public/portraits/*.png`.
Nothing here runs in the app or in CI; it is an offline, owner-run asset pipeline.

1. `run_trellis.py` runs Microsoft TRELLIS (`microsoft/TRELLIS-image-large`, MIT) on a
   local GPU and writes the mesh, its Gaussian-splat vertex colours and the
   preprocessed portrait to an `.npz`. `SEEDS=1,2,3` makes several candidates.
2. `project_portrait.py` aligns the mesh to the portrait (silhouette fit, then a
   head-region colour fit), renders the mesh's own Gaussian colours from that camera
   and uses smoothed optical flow (head only, capped at 30 px) to move the photo's
   eyes, nose and mouth onto the mesh's. It writes, per vertex, the photo position,
   a photo weight and colour-matched fallback colours for surfaces the camera
   cannot see. `crop_box.py` recovers TRELLIS's crop so the full-resolution
   portrait can be sampled.
3. `bl_process.py` runs in headless Blender (`PHOTO=<portrait> BOX=<crop>`): turns
   the bust up to 30 degrees towards the portrait camera, keeps the largest piece,
   decimates to about 4,500 triangles and bakes a 2048 x 1024 texture straight from
   the portrait. The left half holds the face as the camera saw it (faces hidden
   from the camera, even partly, go to the right half with the rest of the bust).
   It exports `presentation/sources/busts/<id>.glb` plus a `.json` sidecar.
   `run_one.sh <id> <seed>` runs steps 2 and 3 for one executive.
4. `python tools/build-boardroom-assets.py` packs each bust with its chair,
   nameplate and speaker beacon into `presentation/models/<id>.glb`.

Seeds used: alex 2, marcus 1, priya 5, elena 1, nadia 3, adrian 3, morgan 2,
daniel 2, samira 10. The TRELLIS environment (Python 3.11, torch cu128, xformers,
spconv, kaolin stubbed) lives outside the repository.
