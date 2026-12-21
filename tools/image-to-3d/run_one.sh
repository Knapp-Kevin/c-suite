#!/bin/bash
# usage: run_one.sh <id> <seed>  -> ${OUTD:-busts}/<id>.glb (+ previews)
set -eo pipefail
id=$1; seed=$2; tag=${3:-$id}; cd "$(dirname "$0")"; mkdir -p ${OUTD:-busts}
O=${OUTD:-busts}
BOX=$(.venv/Scripts/python.exe -c "import json;print(','.join(map(str,json.load(open('crop_boxes.json'))['$id']['box'])))")
.venv/Scripts/python.exe face_fit.py ../../public/portraits/$id.png $O/$tag-lm.npz | grep -E "landmarks|Error"
case $id in alex) HL=0;; *) HL=;; esac   # long-hair test override: a raised dark collar beside the jaw reads as hair
HAIR_LONG=$HL FACE_LM=$O/$tag-lm.npz PHOTO_FULL=../../public/portraits/$id.png BOX=$BOX .venv/Scripts/python.exe project_portrait.py out/$id-s$seed.npz $O/$tag-proj.npz 2>&1 | grep -E "IoU|ncc|flow|projected|skin|pruned|mirror|symmetry|delight|warp|face|hair|rim|Error|Trace|line"
.venv/Scripts/python.exe -c "import cv2,sys;cv2.imwrite(sys.argv[2],cv2.GaussianBlur(cv2.imread(sys.argv[1]),(0,0),9))" ../../public/portraits/$id.png $O/$tag-blur.png
HAIR_TEX=$(cygpath -m "$PWD/$O/$tag-proj-hair.png") FACE_TEX=$(cygpath -m "$PWD/$O/$tag-proj-face.png") MPHOTO=$(cygpath -m "$PWD/$O/$tag-blur.png") PHOTO=$(cygpath -m "$PWD/../../public/portraits/$id.png") BOX=$BOX "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python-exit-code 1 --python bl_process.py -- \
  "$(cygpath -m $PWD/${OUTD:-busts}/$tag-proj.npz)" "$(cygpath -m $PWD/${OUTD:-busts}/$tag.glb)" "$(cygpath -m $PWD/${OUTD:-busts}/$tag-prev.png)" ${FACES:-4800} 1024 2>&1 | grep -E "FACES|FACE|BAKE rep|LAYOUT|RECALC|Error|error|Traceback"
