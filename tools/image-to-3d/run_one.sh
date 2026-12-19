#!/bin/bash
# usage: run_one.sh <id> <seed>  -> v2/<id>.glb (+ previews)
set -e
id=$1; seed=$2; tag=${3:-$id}; cd "$(dirname "$0")"; mkdir -p v2
.venv/Scripts/python.exe project_portrait.py out/$id-s$seed.npz v2/$tag-proj.npz | grep -E "IoU|ncc|flow|projected|skin"
BOX=$(.venv/Scripts/python.exe -c "import json;print(','.join(map(str,json.load(open('crop_boxes.json'))['$id']['box'])))")
PHOTO=$(cygpath -m "$PWD/../../public/portraits/$id.png") BOX=$BOX "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python bl_process.py -- \
  "$(cygpath -m $PWD/v2/$tag-proj.npz)" "$(cygpath -m $PWD/v2/$tag.glb)" "$(cygpath -m $PWD/v2/$tag-prev.png)" 4500 1024 2>&1 | grep -E "FACES|Error|error|Traceback" || true
