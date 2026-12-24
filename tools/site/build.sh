#!/bin/bash
# The factory, from its ground plan to the files in assets/.
#   SITE_SRC   working folder holding src/ph (Poly Haven models), src/tx (textures), src/hdri, dec (printed matter from prints.py), models.pkl
#   PY         python with bpy, numpy, scipy, opencv, Pillow      TOKTX  KTX-Software's toktx      NM  node_modules with meshoptimizer
# usage: SITE_SRC=... PY=... TOKTX=... NM=... build.sh [bake quality, default 1]
set -e
T=$(cd "$(dirname "$0")" && pwd); Q=${1:-1}; W=${SITE_SRC:?}; PY=${PY:-python3}; TOKTX=${TOKTX:-toktx}; export SITE_SRC PYTHONHASHSEED=0; cd "$W"
$PY $T/dress2.py site.pkl                                                         # geometry, props, decals, colliders
for p in layers models control sky; do $PY $T/tex.py site.pkl tex $p; done        # texture stacks
$PY $T/bake.py site.pkl bake g0map,g1map,g0v,g1v,ao,vol $Q                         # light: 1 = final, .2 = quick look
mkdir -p raw; $PY $T/pack.py site.pkl bake raw "$T/../../assets"
node $T/../encode.mjs raw "$T/../../assets" "${NM:?}" s
bash $T/encode_tex.sh $TOKTX tex dec "$T/../../assets"
