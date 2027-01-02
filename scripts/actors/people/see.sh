#!/bin/bash
# see.sh <names> <shots> <out> [extra query]
W=${PEOPLE_WORK:-/tmp/claude-0/s/130987482949/scratchpad/people/work}; node $(dirname $(realpath $0))/web/shot.mjs "n=$1&s=$2&$4" $W/$3 | grep -v CLOSE_PATH
