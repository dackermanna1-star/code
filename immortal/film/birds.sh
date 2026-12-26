#!/bin/bash
# renders every bird shot; the frames between are filled in by inter.py
S=${FILM_WORK:-/tmp/claude-0/s/257400448162/scratchpad}; cd "$(dirname "$0")"
for a in "case 0 336 16" "label 0 224 16" "eye 0 156 12" "rings9 0 312 8" "case2 0 288 16" "sink 0 192 6"; do
  $S/blender/blender -b -P bl_bird.py -- $a 16
done
