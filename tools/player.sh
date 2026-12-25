#!/bin/sh
# Win rate of a stand-in casual player against each difficulty level.
cd "$(dirname "$0")/.." || exit 1
for i in 0 1 2 3; do node --experimental-transform-types --no-warnings tests/player.probe.ts $i 4 "${1:-8}" "$2" & done | awk '{n[$1]++; w[$1]+=$2; t[$1]+=$3; a[$1]+=$4; b[$1]+=$5; h[$1]+=$6; c[$1]+=$7; H[$1]+=$8; C[$1]+=$9} END {for (l=0;l<4;l++) printf "level %d: player won %d of %d, %3.0f s, player down %.1f, npc down %.1f, player landed %d%%, npc landed %.0f in %.0f thrown\n", l, w[l], n[l], t[l]/n[l], a[l]/n[l], b[l]/n[l], 100*h[l]/c[l], H[l]/n[l], C[l]/n[l]}'; wait
