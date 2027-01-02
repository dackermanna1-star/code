#!/bin/bash
# job.sh <log> names... : build several figures, print only the key lines
L=${PEOPLE_WORK:-/tmp/claude-0/s/130987482949/scratchpad/people/work}/$1.log; shift; PY=/tmp/claude-0/s/130987482949/scratchpad/bl/bin/python
$PY $(dirname $(realpath $0))/figures.py "$@" > $L 2>&1; grep -E 'fitted|total|Error|error|KB|loop gap|File' $L | grep -v '/people/core.*\^' | tail -40
