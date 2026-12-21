#!/bin/bash
# usage: head_one.sh <id> <seed>  -> ${OUTD:-heads}/<id>.glb : the bust with a fitted continuous head (see head_fit.py)
set -eo pipefail
id=$1; seed=$2; cd "$(dirname "$0")"; O=${OUTD:-heads}; mkdir -p $O
PY=.venv/Scripts/python.exe; PORT=../../public/portraits/$id.png
BOX=$($PY -c "import json;print(','.join(map(str,json.load(open('crop_boxes.json'))['$id']['box'])))")
if [ -z "$HEAD_ONLY" ]; then
  $PY face_fit.py $PORT $O/$id-lm.npz | grep -E "landmarks|Error"
  case $id in alex) HL=0;; *) HL=;; esac
  HAIR_LONG=$HL FACE_LM=$O/$id-lm.npz PHOTO_FULL=$PORT BOX=$BOX $PY project_portrait.py out/$id-s$seed.npz $O/$id-proj.npz 2>&1 | grep -E "face mesh depth|hair |Error|Trace|line " || true
  $PY -c "import cv2,sys;cv2.imwrite(sys.argv[2],cv2.GaussianBlur(cv2.imread(sys.argv[1]),(0,0),9))" $PORT $O/$id-blur.png
fi
PHOTO_FULL=$PORT HAIR_TEX=$O/$id-proj-hair.png $PY head_fit.py $O/$id-proj.npz head_template.npz $O/$id-head.npz
HEAD=$(cygpath -m "$PWD/$O/$id-head.npz") HAIR_TEX=$(cygpath -m "$PWD/$O/$id-proj-hair.png") MPHOTO=$(cygpath -m "$PWD/$O/$id-blur.png") PHOTO=$(cygpath -m "$PWD/$PORT") BOX=$BOX "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python-exit-code 1 --python bl_process.py -- \
  "$(cygpath -m $PWD/$O/$id-proj.npz)" "$(cygpath -m $PWD/$O/$id.glb)" "$(cygpath -m $PWD/$O/$id-prev.png)" ${FACES:-4800} 1024 2>&1 | grep -E "FACES|HEAD|BAKE rep|LAYOUT|RECALC|Error|error|Traceback"
