#!/bin/bash
# one round of the gauntlet: light mesh, coarse fit, fine fit.  dev/fit.sh [fresh]
S=/tmp/claude-0/s/413936977211/scratchpad; I=/tmp/claude-0/-home-user-code/4dc5711c-8c1c-58e7-a966-4cc6f00cae34/images; cd "$(dirname "$0")/.."; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
[ -n "$NOMESH" ] || FIT=$S/fit/girl.npz python3 tools/build_character.py girl $S/dl/tex $S/char 2>&1 | grep "fit mesh"
[ -n "$NOCO" ] || CO=.5 TM=${T1:-25} timeout 60 python3 tools/fit_girl.py $S/fit/girl.npz $I $S/fit 60 $* | grep -v "before\|cam\|^{'head"
TM=${T2:-40} timeout 90 python3 tools/fit_girl.py $S/fit/girl.npz $I $S/fit ${IT:-14} $KEEP
