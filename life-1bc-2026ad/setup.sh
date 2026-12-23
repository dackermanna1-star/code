#!/bin/bash
# fetches the models, skies, textures and fonts the film needs into this folder (they are not stored in the repository)
# needs Python 3.13, npm, curl, unzip, ffmpeg, and fluidsynth with /usr/share/sounds/sf2/FluidR3_GM.sf2
set -e; cd "$(dirname "$0")"; mkdir -p cache fonts/npm npm ph/f aud
python3.13 -m venv env && env/bin/pip -q install bpy numpy scipy opencv-python-headless OpenEXR pillow numba fonttools brotli
P=env/bin/python
$P download.py m 1k island_tree_01 namaqualand_cliff_01 rock_moss_set_01 grass_medium_01 dandelion_01 stone_fire_pit street_lamp_01 modular_fort_01 modular_factory_facade modular_urban_apartments_facade dutch_ship_large_01 dutch_ship_medium moon_rock_01 moon_rock_03 moon_rock_05
$P download.py h 4k belfast_sunset_puresky kloppenheim_02_puresky kloppenheim_07_puresky qwantani_moonrise_puresky table_mountain_1_puresky the_sky_is_on_fire
$P download.py t 2k aerial_grass_rock brown_mud_leaves_01 castle_brick_07 coast_sand_rocks_02 cobblestone_floor_08 concrete_floor_worn_001 concrete_wall_008 forest_ground_04 marble_cliff_01 metal_plate red_brick_03 roof_slates_03 rusty_metal_02 snow_02 wood_planks_dirt
for f in Facade009 Facade012 Facade014 Facade015 Facade016 Facade017; do curl -sL -o ph/f/$f.zip "https://ambientcg.com/get?file=${f}_1K-JPG.zip"; mkdir -p ph/f/$f; unzip -qo ph/f/$f.zip -d ph/f/$f; done
(cd npm && npm pack three-globe@2.45.7 && tar xzf three-globe-*.tgz)
(cd fonts/npm && for f in cinzel-decorative uncial-antiqua almendra playfair-display ultra big-shoulders-display saira-stencil-one orbitron unbounded inter-tight; do mkdir -p $f && npm pack @fontsource/$f@5 && tar xzf fontsource-$f-*.tgz -C $f; done)
$P src/prepare.py
