#!/bin/bash
# usage: bl_only.sh <id>  (re-runs only the Blender step on ${OUTD}/<id>-proj.npz)
id=$1; cd "$(dirname "$0")"; O=${OUTD:-busts}
BOX=$(.venv/Scripts/python.exe -c "import json;print(','.join(map(str,json.load(open('crop_boxes.json'))['$id']['box'])))")
HAIR_TEX=$(cygpath -m "$PWD/$O/$id-proj-hair.png") FACE_TEX=$(cygpath -m "$PWD/$O/$id-proj-face.png") MPHOTO=$(cygpath -m "$PWD/$O/$id-blur.png") PHOTO=$(cygpath -m "$PWD/../../public/portraits/$id.png") BOX=$BOX "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python bl_process.py -- \
  "$(cygpath -m $PWD/$O/$id-proj.npz)" "$(cygpath -m $PWD/$O/$id.glb)" "$(cygpath -m $PWD/$O/$id-prev.png)" ${FACES:-4800} 1024 2>&1 | grep -E "FACES|BAKE rep|LAYOUT|RECALC|Error|error|Traceback" || true
