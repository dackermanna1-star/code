#!/usr/bin/env bash
# Download the public sources and cut them down to what the world needs. usage: pipeline/fetch.sh WORK DL
# Needs: go, osmium-tool, curl, unzip, python3 with -r pipeline/requirements.txt. About 1.5 GB is stored; ~75 GB of CityGML is streamed.
set -euo pipefail
W=$(mkdir -p "$1" && cd "$1" && pwd); D=$(mkdir -p "$2" && cd "$2" && pwd); P=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$W/raw" "$W/osm" "$D"/{cg,dem5,dem10,demz9,photo16,isj/x}
A=https://api.plateauview.mlit.go.jp/datacatalog
curl -sf "$A/plateau-datasets" -o "$D/catalog.json"
python3 "$P/lists.py" catalog "$D" | xargs -P 8 -I{} sh -c "curl -s '$A/citygml/{}' -o '$D/cg/{}.json' || true"
python3 "$P/lists.py" gml "$W" "$D"; python3 "$P/lists.py" tiles "$W" "$D"
(cd "$P/extract" && go build -o "$W/extract" .)
"$W/extract" "$W/raw" 14 < "$W/urls_all.txt"; "$W/extract" "$W/raw" 8 < "$W/urls_ext.txt"
for k in dem5 dem10 demz9 photo16; do curl -s -f -L --retry 2 -Z --parallel-max 8 -K "$W/$k.cfg" || true; done   # missing sea tiles answer 404
curl -sfL https://download.openstreetmap.fr/extracts/asia/japan/kanto-latest.osm.pbf -o "$D/kanto.osm.pbf"
osmium extract -b 138.93,35.42,140.05,35.95 -s smart "$D/kanto.osm.pbf" -o "$W/tokyo.osm.pbf" --overwrite
t() { local n=$1 g=$2; shift 2; osmium tags-filter -O "$W/tokyo.osm.pbf" "$@" -o "$W/osm/$n.pbf" && osmium export -O -f geojsonseq --geometry-types="$g" -u type_id "$W/osm/$n.pbf" -o "$W/osm/$n.jsonl"; }
t roads linestring w/highway
t rail linestring,polygon w/railway nwr/railway=platform,station nwr/public_transport=platform
t areas polygon a/natural=water,wood,scrub,grassland,wetland,sand,beach,bare_rock a/waterway=riverbank,dock a/landuse a/leisure a/amenity=parking,school,university,hospital,grave_yard,college a/aeroway a/man_made=pier,bridge a/place=islet,island a/tourism=zoo,theme_park
t pts point n/shop n/amenity n/tourism n/office n/craft n/healthcare n/highway=traffic_signals,crossing,stop,street_lamp,bus_stop n/natural=tree n/power=pole,tower n/barrier=bollard n/man_made n/railway=subway_entrance,station,signal,level_crossing n/place n/emergency=fire_hydrant n/historic n/leisure
t lines linestring w/barrier w/natural=tree_row,cliff,coastline w/waterway w/power=line w/man_made=embankment,cutline w/aeroway
t poiareas polygon a/shop a/amenity a/tourism a/office a/leisure a/healthcare a/boundary=administrative
curl -sf https://nlftp.mlit.go.jp/isj/dls/data/24.0a/13000-24.0a.zip -o "$D/isj/13-24.0a.zip" && unzip -oqj "$D/isj/13-24.0a.zip" -d "$D/isj/x"
python3 "$P/overture_fetch.py" "$W"
echo "Sources are ready. Next: pipeline/bake.sh $W $D"
