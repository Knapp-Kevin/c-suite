# Executive busts from the canonical portraits

The 3D boardroom seats use busts generated locally from `public/portraits/*.png`.
Nothing here runs in the app or in CI; it is an offline, owner-run asset pipeline.

1. `run_trellis.py` runs Microsoft TRELLIS (`microsoft/TRELLIS-image-large`, MIT) on a
   local GPU and writes the mesh, its Gaussian-splat vertex colours and the
   preprocessed portrait to an `.npz`. `SEEDS=1,2,3` makes several candidates.
2. `project_portrait.py` aligns the mesh to the portrait (silhouette fit, then a
   head-region colour fit) and projects the real photo onto the visible front.
3. `bl_process.py` runs in headless Blender: keeps the largest piece, decimates to
   about 4,500 triangles, bakes the colours to a 1024 px texture and exports
   `presentation/sources/busts/<id>.glb` plus a `.json` sidecar.
4. `python tools/build-boardroom-assets.py` packs each bust with its chair,
   nameplate and speaker beacon into `presentation/models/<id>.glb`.

Seeds used: alex 2, marcus 1, priya 5, elena 1, nadia 3, adrian 3, morgan 2,
daniel 2, samira 10. The TRELLIS environment (Python 3.11, torch cu128, xformers,
spconv, kaolin stubbed) lives outside the repository.
