#!/bin/bash
# usage: run_one.sh <id> <seed>  -> ${OUTD:-busts}/<id>.glb (+ previews)
set -e
id=$1; seed=$2; tag=${3:-$id}; cd "$(dirname "$0")"; mkdir -p ${OUTD:-busts}
.venv/Scripts/python.exe project_portrait.py out/$id-s$seed.npz ${OUTD:-busts}/$tag-proj.npz | grep -E "IoU|ncc|flow|projected|skin|pruned|mirror|symmetry|delight|warp"
BOX=$(.venv/Scripts/python.exe -c "import json;print(','.join(map(str,json.load(open('crop_boxes.json'))['$id']['box'])))")
O=${OUTD:-busts}
.venv/Scripts/python.exe -c "import cv2,sys;cv2.imwrite(sys.argv[2],cv2.GaussianBlur(cv2.imread(sys.argv[1]),(0,0),9))" ../../public/portraits/$id.png $O/$tag-blur.png
MPHOTO=$(cygpath -m "$PWD/$O/$tag-blur.png") PHOTO=$(cygpath -m "$PWD/../../public/portraits/$id.png") BOX=$BOX "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python bl_process.py -- \
  "$(cygpath -m $PWD/${OUTD:-busts}/$tag-proj.npz)" "$(cygpath -m $PWD/${OUTD:-busts}/$tag.glb)" "$(cygpath -m $PWD/${OUTD:-busts}/$tag-prev.png)" ${FACES:-4800} 1024 2>&1 | grep -E "FACES|BAKE rep|LAYOUT|RECALC|Error|error|Traceback" || true
