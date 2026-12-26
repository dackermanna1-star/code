#!/bin/bash
# rebuild the girl at preview (SIZE=1536) or full size and show close-ups
S=/tmp/claude-0/s/413936977211/scratchpad; cd "$(dirname "$0")/.."; timeout 100 python3 tools/build_character.py girl $S/dl/tex assets/char 2>&1 | grep -v Warn | tail -1 && timeout 60 dev/face.sh $S/out/face.png | grep -v '"err":0'; true
