// id: [src, {nodes:regex, t:targetTris, tex:size, c:center mode, solid}]
const P = {};
const a = (id, src, o = {}) => (P[id] = { src: src || id, t: 1500, tex: 512, ...o });
for (const k of [
  'sofa_02',
  'sofa_03',
  'coffee_table_round_01',
  'modern_arm_chair_01',
  'modern_coffee_table_01',
  'modern_wooden_cabinet',
  'planter_box_01',
  'potted_plant_04',
  'WetFloorSign_01',
  'trashbag',
  'cardboard_box_01',
  'hand_truck',
  'industrial_storage_cart',
  'plastic_crate_01',
  'plastic_crate_02',
  'plastic_container',
  'plastic_monobloc_chair_01',
  'dining_chair_02',
  'round_wooden_table_01',
  'bar_chair_round_01',
  'metal_office_desk',
  'drawer_cabinet',
  'steel_frame_shelves_02',
  'steel_frame_shelves_03',
  'worn_metal_rack',
  'wooden_display_shelves_01',
  'painted_wooden_shelves',
  'Shelf_01',
  'Television_01',
  'television_02',
  'classic_laptop',
  'boombox',
  'security_camera_01',
  'security_light',
  'hanging_industrial_lamp',
  'utility_box_01',
  'utility_box_02',
  'concrete_road_barrier',
  'concrete_road_barrier_02',
  'propane_tank',
  'metal_jerrycan',
  'barrel_03',
  'metal_tool_chest',
  'metal_toolbox',
  'tool_cart',
  'old_tyre',
  'korean_public_payphone_01',
  'electric_stove',
  'wooden_table_02',
  'SchoolChair_01',
  'ArmChair_01',
  'old_bed_frame',
])
  a(k);
a('wheelchair_01', 0, { t: 3500 });
a('covered_car', 0, { t: 5000, tex: 1024 });
a('potted_plant_01', 0, { t: 7000 });
a('potted_plant_02', 0, { t: 5000 });
a('CashRegister_01', 0, { t: 2500 });
a('CoffeeCart_01', 0, { t: 5000, nodes: /cart|props/ });
a('portable_generator', 0, { t: 4000 });
a('trash_can', 'metal_trash_can', { nodes: /^metal_trash_can(_handle_(left|right)|_lid)?$/, t: 1200 });
a('trash_can_rust', 'metal_trash_can', { nodes: /rust/, t: 1200 });
for (const k of [
  'gaming_console',
  'gamepad',
  'Camera_01',
  'cassette_player',
  'vintage_microwave',
  'fire_alarm',
  'ammo_box',
  'medical_tape',
  'football',
  'american_football',
  'baseball_01',
  'rubber_duck_toy',
  'clipboard',
  'can_rusted',
  'bananas',
  'food_apple_01',
  'bleach_bottle',
  'multi_cleaner_5_litre',
  'multi_cleaner_bottle',
  'drain_cleaner',
  'plastic_bottle_gallon',
  'croissant',
  'spray_paint_bottles',
  'cigarette_pack',
  'wicker_basket_01',
  'oil_tin',
  'yellow_onion',
  'Megaphone_01',
  'signal_flashlight',
  'small_plastic_torch',
  'Drill_01',
  'plastic_jerrycan',
  'adjustable_wrench',
  'street_rat',
  'stick_grenade',
  'bolt_cutters_01',
  'cleaner',
].filter(x => x != 'cleaner'))
  a(k, 0, { t: 700, tex: 256 });
a('medical_box', 0, { t: 900 });
a('vintage_radio_transceiver', 0, { t: 4000 });
a('wall_clock', 0, { t: 900 });
a('korean_fire_extinguisher_01', 0, { t: 1500 });
a('portable_searchlight', 0, { t: 1500 });
a('ladder_sectioned_01', 0, { t: 2500 });
a('power_box_01', 0, { t: 1800 });
a('projector_screen', 0, { t: 1200 });
a('vintage_crutches_01', 0, { t: 900, tex: 256 });
a('old_gas_mask', 0, { t: 1500 });
a('suitcase', 'vintage_suitcase', { nodes: /_01_/ });
a('suitcase_b', 'vintage_suitcase', { nodes: /_02_/ });
a('military_crate', 'old_military_crate', { nodes: /_a$/, t: 1800 });
a('milk', 'long_life_food', { nodes: /milk/, t: 300, tex: 512 });
a('can_tomato', 'long_life_food', { nodes: /tomatoes/, t: 500 });
a('can_beans', 'long_life_food', { nodes: /beans/, t: 500 });
a('sardines', 'long_life_food', { nodes: /sardines/, t: 300 });
a('fluoro', 'mounted_fluorescent_lights', { nodes: /_a$/, t: 600, tex: 256 });
a('shutter', 'rollershutter_door', { nodes: /^rollershutter_door$/, t: 600, tex: 1024 });
a('shutter_graffiti', 'rollershutter_door', { nodes: /graffiti/, t: 600, tex: 1024 });
for (const v of ['a', 'b', 'c', 'd']) a('shrub_' + v, 'shrub_02', { nodes: new RegExp('_' + v + '$'), t: 3500 });
for (const v of ['a', 'b']) a('fern_' + v, 'fern_02', { nodes: new RegExp('_' + v + '$'), t: 1600 });
for (const v of ['a', 'b', 'c']) a('weed_' + v, 'weed_plant_02', { nodes: new RegExp('_' + v + '_LOD0$'), t: 900, tex: 256 });
for (const v of ['a', 'b']) a('grass_' + v, 'shrub_03', { nodes: new RegExp('_' + v + '$'), t: 1500, tex: 256 });
a('duct_long', 'modular_airduct_rectangular_01', { nodes: /tripple_01/, t: 900 });
a('duct_corner', 'modular_airduct_rectangular_01', { nodes: /corner_01$/, t: 900 });
a('pipe_v', 'modular_industrial_pipes_01', { nodes: /pipe02$/, t: 700, tex: 256 });
a('aircon', 'exterior_aircon_unit', { nodes: /^exterior_aircon_unit$/, t: 2500 });
a('wine_a', 'wine_bottles_01', { nodes: /bordeaux/, t: 500, tex: 256 });
a('wine_b', 'wine_bottles_01', { nodes: /burgundy/, t: 500, tex: 256 });
a('notepad', 'office_notepads', { nodes: /yellow_pad/, t: 80, tex: 256 });
a('paper_stack', 'office_notepads', { nodes: /a4_stack/, t: 80, tex: 256 });
a('pillow_a', 'throw_pillows_01', { nodes: /pillow01/, t: 600 });
a('table_metal', 'outdoor_table_chair_set_01', { nodes: /table$/, t: 900 });
a('chair_metal', 'outdoor_table_chair_set_01', { nodes: /chair_01$/, t: 1500 });
// weapons
const W = { t: 6000, tex: 1024, raw: 1 };
const n = x => new RegExp('service_pistol_' + x + '$');
a('pistol_body', 'service_pistol', { ...W, nodes: n('pistol_a') });
a('pistol_slide', 'service_pistol', { ...W, t: 3000, nodes: n('slide_a') });
a('pistol_mag', 'service_pistol', { ...W, t: 1200, nodes: n('magazine_loaded') });
a('pistol_hammer', 'service_pistol', { ...W, t: 300, nodes: n('hammer_a') });
a('pistol_trigger', 'service_pistol', { ...W, t: 300, nodes: n('trigger_a') });
a('pistol_bullet', 'service_pistol', { ...W, t: 200, nodes: /bullet$/ });
a('baseball_bat', 0, { t: 1500, tex: 1024, raw: 1 });
a('crowbar_01', 0, { t: 1500, raw: 1 });
a('hatchet', 0, { t: 1500, raw: 1 });
a('machete', 0, { t: 1500, raw: 1 });
a('pipe_wrench', 0, { t: 2000, raw: 1 });
a('sledgehammer_01', 0, { t: 1500, raw: 1 });
export default P;
