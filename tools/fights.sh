#!/bin/sh
# Runs AI-vs-AI fights for seeds 1..12 across four processes.
cd "$(dirname "$0")/.." || exit 1
for r in 1-3 4-6 7-9 10-12; do tools/probe.sh fight $r "$@" & done; wait
