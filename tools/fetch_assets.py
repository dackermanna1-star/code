#!/usr/bin/env python3
"""Download the raw CC0 source assets (Poly Haven, ambientCG) into a cache dir.

usage: fetch_assets.py <cache_dir>
Only raw downloads live here; build_models.mjs, build_sky.py and pack_house.py turn them into the packed files under assets/.
"""
import json, os, sys, io, zipfile, time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

CACHE = sys.argv[1]
API = 'https://api.polyhaven.com'
UA = {'User-Agent': 'asset-fetch/1.0'}

MODELS = '''
sofa_02 sofa_03 modern_arm_chair_01 mid_century_lounge_chair coffee_table_round_01 modern_coffee_table_01 modern_coffee_table_02
side_table_01 side_table_tall_01 dining_chair_02 round_wooden_table_01 bar_chair_round_01 modern_wooden_cabinet drawer_cabinet
Ottoman_01 ArmChair_01 ClassicNightstand_01 wooden_display_shelves_01 steel_frame_shelves_01 wooden_table_02 small_wooden_table_01
WoodenTable_01 painted_wooden_bench Rockingchair_01 wooden_stool_01 wooden_bookshelf_worn
ceramic_vase_01 ceramic_vase_02 ceramic_vase_03 ceramic_vase_04 antique_ceramic_vase_01 brass_vase_02 brass_vase_03 brass_vase_04
brass_candleholders potted_plant_01 potted_plant_02 potted_plant_04 pachira_aquatica_01 planter_box_01 planter_box_02
hanging_picture_frame_01 hanging_picture_frame_02 hanging_picture_frame_03 fancy_picture_frame_01 fancy_picture_frame_02 ornate_mirror_01
marble_bust_01 chess_set horse_statue_01 throw_pillows_01 standing_picture_frame_01 standing_picture_frame_02 wall_clock mantel_clock_01
book_encyclopedia_set_01 decorative_book_set_01
food_apple_01 bananas lemon food_lime_01 food_avocado_01 food_pomegranate_01 wooden_bowl_01 wooden_cutting_board wine_bottles_01 jug_01 pot_enamel_01 brass_pan_01
tea_set_01 croissant carrot_cake wooden_spoon vintage_electric_kettle
desk_lamp_arm_01 classic_laptop gamepad boombox alarm_clock_01 Camera_01 modern_ceiling_lamp_01 hanging_industrial_lamp industrial_wall_sconce Chandelier_03
covered_car metal_tool_chest tool_cart old_tyre metal_toolbox cardboard_box_01 wooden_ladder Drill_01 plastic_crate_01 korean_fire_extinguisher_01 plastic_broom dustpan
wicker_basket_01 all_purpose_cleaner bleach_bottle multi_cleaner_bottle office_notepads stationery_supplies binder_notebook metal_office_desk
outdoor_table_chair_set_01 stone_fire_pit watering_can_metal_01 football rubber_duck_toy american_football
Lantern_01 wooden_lantern_01 barrel_stove scandinavian_masonry_heater wooden_axe wooden_bucket_01 wooden_crate_01 picke_dirty_01 vintage_oil_lamp round_spectacles binoculars
fern_02 anthurium_botany_01 calathea_orbifolia_01 shrub_sorrel_01 shrub_01 shrub_02 shrub_03 shrub_04 nettle_plant weed_plant_02 periwinkle_plant
jacaranda_tree island_tree_02 quiver_tree_01 quiver_tree_02 fir_sapling fir_sapling_medium fir_tree_01 pine_sapling_small tree_small_02
rock_moss_set_01 rock_moss_set_02 boulder_01 rock_07 rock_09 rock_face_01 rock_face_02 stone_01 coast_rocks_01 coast_land_rocks_02 namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04
namaqualand_boulder_05 namaqualand_boulder_06 namaqualand_cliff_01 namaqualand_cliff_02 mountainside sand_rocks_small_01 coastal_cliff_01
root_cluster_01 root_cluster_02 pine_roots tree_stump_01 dead_tree_trunk dead_tree_trunk_02 dry_branches_medium_01 dead_quiver_trunk
flower_empodium flower_gazania flower_heliophila flower_stinkkruid flower_ursinia dandelion_01 celandine_01 didelta_spinosa crystalline_iceplant othonna_cerarioides wild_rooibos_bush
grass_bermuda_01 grass_medium_01 grass_medium_02 moss_01
lambis_shell lifebuoy ocean_buoy modular_wooden_pier bronze_ray_statue bronze_shark_statue bronze_whale_statue
moon_rock_01 moon_rock_02 moon_rock_03 moon_rock_04 moon_rock_05 moon_rock_06 moon_rock_07
fire_hydrant metal_trash_can street_lamp_01 street_lamp_02 modular_street_seating utility_box_01 water_manhole_cover concrete_road_barrier trashbag modular_urban_apartments_facade modular_factory_facade exterior_aircon_unit
security_camera_01 modular_electricity_poles painted_wooden_chair_01 ceramic_pot wooden_crate_02 Barrel_01 wine_barrel_01 dutch_ship_large_01 vintage_spacecraft_instrument modular_airduct_circular_01
'''.split()

TEXTURES = '''
marble_01 oak_veneer_01 walnut_veneer american_walnut_veneer herringbone_parquet plank_flooring_02 laminate_floor_02 white_plaster_02 beige_wall_001 painted_plaster_wall
stacked_stone_wall concrete_wall_006 concrete_wall_008 smooth_concrete_floor wool_boucle hessian_230 rough_linen velour_velvet terry_cloth cotton_jersey brown_leather fabric_leather_01 curly_teddy_natural
crepe_satin long_white_tiles marble_mosaic_tiles large_grey_tiles terrazzo_tiles blue_floor_tiles_01 white_stucco exterior_wall_cladding wood_floor_deck granite_tile white_oak_veneer
coast_sand_01 coast_sand_05 damp_beach_sand damp_sand aerial_beach_01 snow_02 snow_03 snow_field_aerial rock_face rock_face_03 cliff_side forest_floor mossy_rock brown_mud_leaves_01 forrest_ground_01 forest_leaves_02
mud_forest sand_01 dense_sand aerial_sand terrain_red_01 rocky_terrain_02 palm_tree_bark bark_brown_01 bark_brown_02 pine_bark japanese_camphor_bark bark_willow
asphalt_02 clean_asphalt asphalt_04 concrete_pavement concrete_pavement_02 brick_pavement_02 red_brick brick_wall_10 granite_tile_03 concrete_panels precast_concrete_wall sandstone_blocks_08 yellow_brick
coral_gravel coral_ground_02 coral_mud_01 coral_stone_wall metal_plate factory_wall aerial_grass_rock leafy_grass sparse_grass aerial_rocks_02 clay_plaster wood_trunk_wall weathered_planks old_wooden_floor_01 roof_slates_02 grass_path_2
moon_01 rock_wall_08 cracked_concrete rust_coarse_01
'''.split()

ACG = ['Marble012','Marble006','Marble016','Metal009','Metal012','Metal032','Ice002','Ice003','Snow010A','Leather026','Fingerprints006','Scratches004','SurfaceImperfections003','Tiles107','Facade001','Facade006','Facade018A','Facade020A','Smear005','Carpet016','Carpet013','LeafSet016','LeafSet023','LeafSet005']

HDRIS = ['kloofendal_48d_partly_cloudy_puresky','qwantani_late_afternoon_puresky','kloofendal_43d_clear_puresky','snow_field_2_puresky','kloofendal_misty_morning_puresky','qwantani_dusk_2_puresky','belfast_sunset_puresky','table_mountain_2_puresky','syferfontein_18d_clear_puresky','wasteland_clouds_puresky','qwantani_sunset_puresky','kloppenheim_06_puresky','drakensberg_solitary_mountain_puresky']


def get(url, tries=5):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
                return r.read()
        except Exception as e:
            err = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f'{url}: {err}')


def save(url, path):
    if os.path.exists(path) and os.path.getsize(path):
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = get(url)
    with open(path + '.part', 'wb') as f:
        f.write(data)
    os.replace(path + '.part', path)


def model(name):
    d = f'{CACHE}/models/{name}'
    if os.path.exists(d + '/ok'):
        return
    files = json.loads(get(f'{API}/files/{name}'))
    g = files['gltf'].get('1k') or next(iter(files['gltf'].values()))
    g = g['gltf']
    save(g['url'], f'{d}/{name}.gltf')
    for rel, inc in g['include'].items():
        save(inc['url'], f'{d}/{rel}')
    open(d + '/ok', 'w').write('1')


def texture(name):
    d = f'{CACHE}/textures/{name}'
    if os.path.exists(d + '/ok'):
        return
    files = json.loads(get(f'{API}/files/{name}'))
    for key, out in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('Rough', 'rough'), ('AO', 'ao'), ('Displacement', 'disp')):
        if key in files:
            e = files[key].get('1k') or next(iter(files[key].values()))
            e = e.get('jpg') or e.get('png')
            save(e['url'], f'{d}/{out}.jpg')
    open(d + '/ok', 'w').write('1')


def acg(name):
    d = f'{CACHE}/textures/{name}'
    if os.path.exists(d + '/ok'):
        return
    z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={name}_1K-JPG.zip')))
    m = {'Color': 'diff', 'NormalGL': 'nor', 'Roughness': 'rough', 'AmbientOcclusion': 'ao', 'Displacement': 'disp', 'Metalness': 'metal', 'Opacity': 'alpha', 'Emission': 'emit'}
    os.makedirs(d, exist_ok=True)
    for n in z.namelist():
        for k, out in m.items():
            if os.path.basename(n).endswith(f'_{k}.jpg'):
                open(f'{d}/{out}.jpg', 'wb').write(z.read(n))
    open(d + '/ok', 'w').write('1')


def hdri(name):
    p = f'{CACHE}/hdris/{name}.hdr'
    if os.path.exists(p):
        return
    files = json.loads(get(f'{API}/files/{name}'))
    save(files['hdri']['4k']['hdr']['url'], p)


def run(fn, items):
    bad = []
    def one(n):
        try:
            fn(n)
        except Exception as e:
            bad.append((n, str(e)[:200]))
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(one, items))
    print(fn.__name__, len(items) - len(bad), 'ok', 'FAILED:' if bad else '', bad, flush=True)


def alpha(name):
    """Cut-out foliage keeps its mask in a separate map that the glTF download does not include."""
    path = f'{CACHE}/models/{name}/{name}.gltf'
    if not os.path.exists(path):
        return
    if not any(m.get('alphaMode') in ('MASK', 'BLEND') for m in json.load(open(path)).get('materials', [])):
        return
    files = json.loads(get(f'{API}/files/{name}'))
    for k in files:
        if k.lower().endswith('alpha'):
            save(files[k]['1k']['jpg']['url'], f'{CACHE}/models/{name}/textures/ALPHA_{k}.jpg')


run(texture, TEXTURES)
run(acg, ACG)
run(model, MODELS)
run(alpha, MODELS)
run(hdri, HDRIS)
