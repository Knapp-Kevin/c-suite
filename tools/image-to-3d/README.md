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
3. `bl_process.py` runs in headless Blender (`PHOTO=<portrait> BOX=<crop>`): turns
   the bust up to 30 degrees towards the portrait camera, keeps the largest piece,
   smooths the untextured hair, decimates to about 4,800 triangles and bakes a
   2048 x 1024 texture straight from the portrait. The left half holds the face laid out
   flat, seen from the direction near the portrait camera that hides the least of it
   (faces still hidden from there, even partly, go to the right half with the rest of
   the bust). Faces whose normal points inward are turned, texels the bake missed are
   filled from their neighbours, and the mesh is shaded with the normals of a smoothed
   copy so the low-poly facets do not show.
   It exports `presentation/sources/busts/<id>.glb` plus a `.json` sidecar.
   `run_one.sh <id> <seed>` runs steps 2 and 3 for one executive (output in `busts/`).
4. `python tools/build-boardroom-assets.py` packs each bust with its chair,
   nameplate and speaker beacon into `presentation/models/<id>.glb`.

Seeds used: alex 2, marcus 1, priya 5, elena 1, nadia 3, adrian 3, morgan 2,
daniel 2, samira 10. The TRELLIS environment (Python 3.11, torch cu128, xformers,
spconv, kaolin stubbed) lives outside the repository.
