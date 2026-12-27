#!/usr/bin/env bash
# Rebuild web/data from extracted records. usage: pipeline/bake.sh WORK DL
set -euo pipefail
W=$1; D=$2; P=$(cd "$(dirname "$0")" && pwd)
python3 "$P/stage_select.py" "$W"
rm -rf "$W/b" "$W/tran" "$W/tiles"; mkdir -p "$W/tiles"
python3 "$P/stage_buildings.py" "$W" "$D" | tail -1
python3 "$P/stage_overture.py" "$W" "$D"
python3 "$P/stage_newtowers.py" "$W" "$D"
[ -f "$W/net.done" ] || { python3 "$P/stage_network.py" "$W"; touch "$W/net.done"; }
python3 "$P/stage_partition.py" "$W" "$D/isj/x/13_2025.csv"
python3 "$P/stage_water.py" "$W"
python3 "$P/stage_tiles.py" "$W" --all | cut -c1-300
python3 "$P/stage_pack.py" "$W" "$D" "$P/../web/data"
python3 "$P/stage_labels.py" "$W" "$D/isj/x/13_2025.csv" "$P/../web/data/labels.json"
python3 "$P/stage_refs.py" "$W" "$P/refs_heights.json"
node "$P/verify.mjs"
