#!/bin/bash
# full round: refit, mould, bake, render beside the references
S=/tmp/claude-0/s/413936977211/scratchpad; I=/tmp/claude-0/-home-user-code/4dc5711c-8c1c-58e7-a966-4cc6f00cae34/images; cd "$(dirname "$0")/.."; export OMP_NUM_THREADS=1
T1=${T1:-15} T2=${T2:-22} dev/fit.sh $1 | grep "stop\|fit mesh"
MOULD=${M:-5} TM=28 timeout 80 python3 tools/fit_girl.py $S/fit/girl.npz $I $S/fit | grep '^{"ref1' | tail -1
OMP_NUM_THREADS=4 python3 tools/export_pose.py $S/fit >/dev/null && SIZE=${SIZE:-1024} OMP_NUM_THREADS=4 python3 tools/build_character.py girl $S/dl/tex assets/char 2>&1 | grep "^verts\|Error"; dev/match.sh $S/fit/match.png; ls -la tools/girl_mold.json | awk '{print $5}'
