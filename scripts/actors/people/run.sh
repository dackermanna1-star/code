#!/bin/bash
# build + contact sheet
PY=/tmp/claude-0/s/130987482949/scratchpad/bl/bin/python; D=$(dirname $(realpath $0))
$PY $D/figures.py $1 2>&1 | grep -v '^ *clip' && $PY $D/check.py "$@" 2>&1 | grep -iE 'error|Trace' ; true
