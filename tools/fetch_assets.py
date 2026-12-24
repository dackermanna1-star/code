"""Download the CC0 source assets (Poly Haven, ambientCG, BigSoundBank) into $RAW."""
import os, sys, json, io, zipfile, concurrent.futures as cf, requests
RAW = os.environ.get('RAW', os.path.expanduser('~/.cache/dream-apartment'))
S = requests.Session()
MODELS = """mid_century_lounge_chair modern_arm_chair_01 dining_chair_02 coffee_table_round_01 modern_coffee_table_01 side_table_01
modern_wooden_cabinet drawer_cabinet steel_frame_shelves_01 steel_frame_shelves_03 wooden_display_shelves_01 potted_plant_01 potted_plant_02 potted_plant_04
pachira_aquatica_01 calathea_orbifolia_01 anthurium_botany_01 ceramic_vase_01 ceramic_vase_02 ceramic_vase_03 ceramic_vase_04 brass_vase_01 brass_vase_03
antique_ceramic_vase_01 decorative_book_set_01 book_encyclopedia_set_01 hanging_picture_frame_01 hanging_picture_frame_02 fancy_picture_frame_01 fancy_picture_frame_02
standing_picture_frame_01 standing_picture_frame_02 modern_ceiling_lamp_01 ceiling_fan desk_lamp_arm_01 alarm_clock_01 wine_bottles_01 tea_set_01 wooden_bowl_02
wooden_cutting_board wooden_spoon food_apple_01 food_lime_01 food_kiwi_01 food_avocado_01 food_pomegranate_01 food_pears_asian_01 bananas lemon croissant yellow_onion carrot_cake
brass_pan_01 brass_pot_01 pot_enamel_01 jug_01 chess_set Ukulele_01 Camera_01 gaming_console gamepad wicker_basket_01 wicker_basket_02 cardboard_box_01 wooden_ladder
metal_tool_chest Drill_01 plastic_broom dustpan vintage_suitcase all_purpose_cleaner bleach_bottle multi_cleaner_5_litre multi_cleaner_bottle rubber_duck_toy marble_bust_01 lambis_shell
horse_statue_01 Ottoman_01 outdoor_table_chair_set_01 football baseball_01 binoculars round_spectacles digital_wrist_watch classic_laptop stationery_supplies office_notepads
vintage_electric_kettle ornate_mirror_01 mantel_clock_01 wall_clock measuring_tape_01 power_box_01 korean_fire_extinguisher_01 garden_gloves_01 magnifying_glass_01 small_wooden_table_01 cassette_player
spray_paint_bottles long_life_food russian_food_cans_01 watering_can_metal_01 throw_pillows_01 postcard_set_01 brass_goblets rubber_boots
Sofa_01 ArmChair_01 round_wooden_table_01 vintage_cabinet_01 old_bed_frame ClassicNightstand_01 vintage_grandfather_clock_01 Rockingchair_01 vintage_oil_lamp Television_01
electric_stove painted_wooden_cabinet painted_wooden_chair_01 wooden_bookshelf_worn carved_wooden_elephant boombox chinese_screen_panels WoodenTable_01
Chandelier_01 Chandelier_03 dining_table GreenChair_01 ClassicConsole_01 brass_candleholders GothicCabinet_01 small_plastic_torch
fir_tree_01 pine_tree_01 island_tree_02 tree_small_02 fern_02 nettle_plant shrub_01 shrub_03 shrub_04 rock_moss_set_01 rock_moss_set_02 boulder_01 tree_stump_01 tree_stump_02
dead_tree_trunk dead_tree_trunk_02 root_cluster_01 pine_roots weed_plant_02 periwinkle_plant grass_medium_01 dry_branches_medium_01 shrub_sorrel_01 fir_sapling_medium
coast_land_rocks_02 coast_land_rocks_04 namaqualand_cliff_02 namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 rock_07 rock_09 rock_face_01
bronze_whale_statue bronze_ray_statue bronze_shark_statue treasure_chest dutch_ship_large_01 mountainside""".split()
PHTEX = {'european_walnut_veneer_04':'2k','oak_veneer_01':'2k','smoked_walnut_veneer':'2k','wool_boucle':'2k','rough_linen':'2k','velour_velvet':'1k','terry_cloth':'1k','cotton_jersey':'1k','denim_fabric':'1k','knitted_fleece':'1k',
 'forest_leaves_03':'2k','forest_floor':'2k','forrest_ground_01':'2k','brown_mud_leaves_01':'2k','grass_path_2':'2k','river_small_rocks':'2k','mossy_rock':'2k','coast_sand_01':'2k','sand_01':'2k','coral_ground_02':'1k','coral_gravel':'1k','coral_stone_wall':'1k',
 'aerial_rocks_02':'2k','rock_face_03':'2k','snow_02':'2k','snow_field_aerial':'2k','rock_face':'1k','wood_floor_deck':'2k','diagonal_parquet':'2k','brick_wall_006':'1k','concrete_wall_008':'1k','bark_brown_02':'1k','asphalt_02':'1k','plank_flooring_02':'2k','decrepit_wallpaper':'1k','floral_jacquard':'1k','white_planks_clean':'1k','moon_01':'2k'}
ACG = {k:'2K' for k in 'WoodFloor040 WoodFloor051 Marble012 Travertine001 Marble016 Carpet016 Fabric062 Fabric061'.split()}
ACG |= {k:'1K' for k in 'Fabric066 Fabric045 Fabric030 Fabric018 Fabric032 Fabric063 Fabric083 PaintedPlaster017 Metal009 Metal012 Metal010 Leather030 Leather026 Terrazzo013 Tiles107 Tiles133A Tiles040 Tiles138 Concrete048 Plaster001 Snow006 Concrete031 Fabric048'.split()}
HDR = {'kloofendal_48d_partly_cloudy_puresky':'4k','qwantani_sunset_puresky':'4k','qwantani_night_puresky':'4k','belfast_sunset_puresky':'4k','rolling_hills':'4k','snow_field_puresky':'2k','drakensberg_solitary_mountain_puresky':'4k','modern_buildings':'2k','qwantani_dusk_2_puresky':'2k'}

def save(url, path):
    if os.path.exists(path) and os.path.getsize(path): return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for k in range(4):
        try:
            r = S.get(url, timeout=120); r.raise_for_status()
            open(path + '.part', 'wb').write(r.content); os.replace(path + '.part', path); return
        except Exception as e: err = e
    print('FAIL', url, err)
def files(i): return S.get(f'https://api.polyhaven.com/files/{i}', timeout=60).json()
def model(i):
    d = f'{RAW}/models/{i}'
    if os.path.exists(d + '/.ok'): return
    f = files(i)
    if 'gltf' not in f: print('no gltf', i); return
    g = f['gltf'].get('1k') or next(iter(f['gltf'].values())); g = g['gltf']
    save(g['url'], f'{d}/{i}.gltf')
    for p, v in g['include'].items(): save(v['url'], f'{d}/{p}')
    open(d + '/.ok', 'w').write('1')
def phtex(i, res):
    f = files(i)
    for m, short in (('Diffuse','diff'),('diff_png','diff'),('nor_gl','nor'),('arm','arm'),('Rough','rough'),('Displacement','disp')):
        if m in f and res in f[m]:
            q = f[m][res].get('jpg') or f[m][res].get('png'); save(q['url'], f'{RAW}/tex/{i}/{short}.jpg')
def acg(i, res):
    d = f'{RAW}/tex/{i}'
    if os.path.exists(d + '/diff.jpg'): return
    r = S.get(f'https://ambientcg.com/get?file={i}_{res}-JPG.zip', timeout=180); r.raise_for_status()
    os.makedirs(d, exist_ok=True); z = zipfile.ZipFile(io.BytesIO(r.content))
    for n in z.namelist():
        for k, s in (('_Color.','diff'),('_NormalGL.','nor'),('_Roughness.','rough'),('_Metalness.','metal'),('_AmbientOcclusion.','ao'),('_Displacement.','disp')):
            if k in n: open(f'{d}/{s}.jpg', 'wb').write(z.read(n))
def hdr(i, res):
    save(files(i)['hdri'][res]['hdr']['url'], f'{RAW}/hdri/{i}.hdr')
if __name__ == '__main__':
    jobs = [(model, (m,)) for m in MODELS] + [(phtex, x) for x in PHTEX.items()] + [(acg, x) for x in ACG.items()] + [(hdr, x) for x in HDR.items()]
    with cf.ThreadPoolExecutor(16) as ex:
        fs = {ex.submit(f, *a): a for f, a in jobs}
        for f in cf.as_completed(fs):
            if f.exception(): print('ERR', fs[f], f.exception())
    print('done', len(jobs))
