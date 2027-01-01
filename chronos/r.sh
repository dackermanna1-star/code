#!/bin/bash
# r.sh scene args...   run a scene script headless, print only the useful lines
W=${CHRONOS_WORK:-/tmp/claude-0/s/776947858829/scratchpad}; s=$1; shift
$W/blender/blender -b --factory-startup -P "$(dirname "$0")/$( [ -f "$(dirname "$0")/scene_$s.py" ] && echo scene_$s || echo $s ).py" -- "$@" 2>&1 | grep --line-buffered -E "BUILD|PLATE|Error|error|Traceback|line [0-9]+|Warning: |DBG" | grep --line-buffered -v "ALSA"
