#!/bin/bash
# all six light bakes, three at a time
cd "$(dirname "$0")"; L=${BUILD:-/tmp/claude-0/s/219663119348/scratchpad/build}
printf '%s\n' "sky ground ${1:-16}" "lamp ground ${2:-24}" "sky wall ${1:-16}" "lamp wall ${2:-24}" "sky pts ${1:-16}" "lamp pts ${2:-24}" | xargs -P ${JOBS:-3} -I{} bash -c 'set -- {}; python3 bake.py $1 $2 $3 1 > '"$L"'/log_$1_$2.txt 2>&1'
echo done
