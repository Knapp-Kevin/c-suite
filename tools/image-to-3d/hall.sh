#!/bin/bash
# hall.sh <ids...> : rerun head fit + Blender for the given ids (projection reused), three at a time
cd "$(dirname "$0")"; declare -A SEED=([alex]=2 [marcus]=1 [priya]=5 [elena]=1 [nadia]=3 [adrian]=3 [morgan]=2 [daniel]=2 [samira]=10)
n=0
for id in "$@"; do
  ( HEAD_ONLY=1 bash head_one.sh $id ${SEED[$id]} > ${OUTD:-heads}/$id.hlog 2>&1; echo "$id exit $?" ) &
  n=$((n+1)); if [ $((n % 3)) -eq 0 ]; then wait; fi
done; wait
