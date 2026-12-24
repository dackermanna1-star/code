# Rebuilds the protagonist. Run from tools/her with a Python that has bpy, numpy, scipy, opencv and Pillow; intermediates land one folder up.
# usage: bash build.sh OUT NODE_MODULES TOKTX
set -e; PY=${PY:-python3}; mkdir -p "$1"
$PY mh.py; $PY hairtex.py; $PY hair.py; $PY jacket.py; $PY drape.py 1.2 a 50; $PY garments.py; $PY trim_j.py ../jdrape_a.pkl; $PY boots.py; $PY boots2.py; $PY skin.py; $PY dettex.py
$PY mocap.py; $PY motion.py; $PY grips.py; $PY assemble.py; for k in 0 1 2 3; do $PY ao.py $k 4 & done; wait
$PY pack_her.py "$1"; node enc.mjs "$1" "$2"; bash tex.sh "$3" "$1"
