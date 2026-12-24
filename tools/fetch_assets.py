#!/usr/bin/env python3
"""Download every third-party source asset into raw/ (git-ignored).
Poly Haven + ambientCG are CC0. Objaverse picks are CC-BY (credited in CREDITS.md). Fonts are OFL."""
import json, os, io, urllib.request, zipfile, sys, time
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'raw')

PH_TEX = """asphalt_01 asphalt_02 worn_asphalt asphalt_pit_lane aerial_asphalt_01 cracked_concrete_02 brushed_concrete
dirty_concrete concrete_floor_worn_001 concrete_wall_006 white_stucco_02 worn_plaster_wall corrugated_iron
worn_corrugated_iron rusty_metal_02 rusty_metal_04 painted_metal_shutter blue_metal_plate weathered_plank_siding
tarred_gravel sparse_grass leafy_grass withered_grass dirt park_dirt plywood wood_peeling_paint_weathered
square_tiles_03 linoleum_brown red_brick_03 grey_roof_01 synthetic_wood brown_mud_leaves_01""".split()
PH_MODELS = """trashbag cardboard_box_01 old_tyre plastic_monobloc_chair_01 security_camera_01 security_camera_02 power_box_01
utility_box_01 utility_box_02 modular_chainlink_fence mounted_fluorescent_lights metal_trash_can can_rusted cigarette_pack
vintage_lighter WetFloorSign_01 CashRegister_01 plastic_broom wooden_broom dustpan hand_truck plunger bleach_bottle
all_purpose_cleaner drain_cleaner korean_fire_extinguisher_01 vintage_microwave steel_frame_shelves_01 steel_frame_shelves_03
worn_metal_rack fire_hydrant propane_tank water_manhole_cover dry_branches_medium_01 covered_car plastic_crate_01 plastic_crate_02
plastic_crate_03 plastic_bottle_gallon wall_clock security_light industrial_wall_lamp modular_pipes modular_metal_gutter street_rat
garden_hose_wall_mounted_01 clipboard stationery_supplies multi_cleaner_5_litre multi_cleaner_bottle lubricant_spray
small_oil_can_01 oil_tin jacaranda_tree shrub_02 shrub_03 shrub_04 shrub_sorrel_01 grass_bermuda_01 weed_plant_02 dandelion_01
nettle_plant fern_02 periwinkle_plant plastic_jerrycan bananas food_lime_01 painted_wooden_chair_01 metal_stool_01 Television_01
boombox wooden_crate_01 rusted_wheel_rim_01 long_life_food russian_food_cans_01 dirty_football
garden_gnome planter_box_01 cement_bag exterior_aircon_unit""".split()
ACG = """OfficeCeiling001 CardboardSet001 ChewingGum001 GraffitiSet001 LeafSet030 LeafSet012 LeafSet011 LeafSet008 LeafSet021 LeafSet019
Leaking001 Leaking003 Leaking005 Leaking006 Leaking007 Leaking008 Leaking009 Leaking010C Leaking011C Tape004 Tape006 PineNeedles001
StickSet001 Fingerprints004 Fingerprints007 Smear003 SurfaceImperfections003 SurfaceImperfections010 SurfaceImperfections014
Scratches002 Scratches004 AsphaltDamageSet001 AsphaltDamageSet002 ScatteredLeaves006 WoodSiding009 WoodSiding010 PaintedMetal010 PaintedMetal012
Bark004 Bark014 Foliage001 Foliage002 Foliage006 RoofingTiles013A RoofingTiles012A Cardboard004 Leaking018C""".split()
FONTS = {  # @fontsource packages (OFL)
 'anton':400,'bebas-neue':400,'permanent-marker':400,'rock-salt':400,'lobster':400,'oswald':600,'alfa-slab-one':400,'bangers':400,
 'pacifico':400,'archivo-black':400,'righteous':400,'caveat':700,'shrikhand':400,'share-tech-mono':400,'roboto-condensed':700,
 'luckiest-guy':400,'black-ops-one':400,'russo-one':400,'titan-one':400,'playfair-display':700,'courier-prime':700,'staatliches':400,'oleo-script':700}

def get(u, n=4):
    for i in range(n):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=90).read()
        except Exception as e:
            if i == n-1: raise
            time.sleep(1.5*(i+1))
def save(u, p):
    if os.path.exists(p) and os.path.getsize(p) > 0: return
    os.makedirs(os.path.dirname(p), exist_ok=True); d = get(u); open(p, 'wb').write(d)

def ph_tex(n):
    f = json.loads(get(f'https://api.polyhaven.com/files/{n}')); jobs = []
    for k, out in (('Diffuse','diff'),('nor_gl','nor'),('arm','arm'),('Displacement','disp')):
        if k in f: jobs.append((f[k]['1k']['jpg']['url'], f'{ROOT}/tex/{n}/{out}.jpg'))
    return jobs
def ph_model(n):
    f = json.loads(get(f'https://api.polyhaven.com/files/{n}'))['gltf']; r = '1k' if '1k' in f else sorted(f)[0]
    g = f[r]['gltf']; jobs = [(g['url'], f'{ROOT}/models/{n}/{n}.gltf')]
    return jobs + [(v['url'], f'{ROOT}/models/{n}/{k}') for k, v in g['include'].items()]
def acg(n):
    d = f'{ROOT}/acg/{n}'
    if os.path.isdir(d) and os.listdir(d): return
    for q in ('1K-JPG', '1K-PNG', '2K-PNG', '2K-JPG'):
        try: b = get(f'https://ambientcg.com/get?file={n}_{q}.zip', 2)
        except Exception: continue
        os.makedirs(d, exist_ok=True)
        with zipfile.ZipFile(io.BytesIO(b)) as z:
            for i in z.namelist():
                if i.lower().endswith(('.jpg', '.png')) and '..' not in i:
                    open(f'{d}/{os.path.basename(i)}', 'wb').write(z.read(i))
        return
    print('ACG FAIL', n)
def font(kv):
    n, w = kv; p = f'{ROOT}/fonts/{n}.ttf'
    if os.path.exists(p): return
    b = get(f'https://cdn.jsdelivr.net/npm/@fontsource/{n}/files/{n}-latin-{w}-normal.woff')
    from fontTools.ttLib import TTFont
    os.makedirs(f'{ROOT}/fonts', exist_ok=True); t = TTFont(io.BytesIO(b)); t.flavor = None; t.save(p)

if __name__ == '__main__':
    with ThreadPoolExecutor(20) as ex:
        a = [ex.submit(acg, n) for n in ACG] + [ex.submit(font, i) for i in FONTS.items()]
        L = [ex.submit(ph_tex, n) for n in PH_TEX] + [ex.submit(ph_model, n) for n in PH_MODELS]
        jobs = []
        for f in L:
            try: jobs += f.result()
            except Exception as e: print('LIST FAIL', e)
        a += [ex.submit(save, *j) for j in jobs]
        for f in a:
            try: f.result()
            except Exception as e: print('FAIL', e)
    meta = f'{ROOT}/objaverse/meta.json'
    print('done', sum(len(x[2]) for x in os.walk(ROOT)), 'files', '' if os.path.exists(meta) else '(objaverse picks missing)')
