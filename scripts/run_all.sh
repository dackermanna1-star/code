#!/usr/bin/env bash
# Rebuild everything from scratch. Needs Python 3.13 with: bpy==5.3.1 numpy scipy numba pillow
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; export WORK="${WORK:-$PWD/work}"; PY="${PY:-python3}"; OUT="${OUT:-$here/../renders}"
mkdir -p "$WORK" "$OUT"; cd "$WORK"
"$PY" "$here/fetch_assets.py"
"$PY" "$here/horse.py"
"$PY" "$here/rider.py"
"$PY" "$here/sky.py" "$WORK/sky_env.npy" -180 180 -90 90 1024 512 120 1     # lighting environment
"$PY" "$here/sky.py" "$WORK/sky_hi.npy" -40 40 -3 40 3200 1720 280 3        # high resolution backdrop
"$PY" "$here/skypost.py"
"$PY" "$here/build.py"
for job in "01_hero 72" "02_rider 64" "03_vigil 56" "04_castle 64" "05_wide 64" "06_knight 72"; do
  set -- $job
  "$PY" "$here/render.py" "$1" 100 "$2" "$WORK/$1.exr"
  "$PY" "$here/grade.py" "$WORK/$1.exr" "$OUT/$1.png"
done
