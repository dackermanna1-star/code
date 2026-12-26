#!/bin/bash
# renders every bird shot, a third of a second apart
S=${FILM_WORK:-/tmp/claude-0/s/257400448162/scratchpad}; cd "$(dirname "$0")"
for a in "case 0 336 8" "label 0 216 8" "eye 0 156 8" "rings9 0 312 6" "case2 0 288 8" "sink 0 192 4"; do $S/blender/blender -b -P bl_bird.py -- $a 16; done
