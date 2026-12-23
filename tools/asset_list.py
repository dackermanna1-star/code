"""Single source of truth for every third-party asset used by the project (all CC0 / public domain)."""
TEXTURES = {  # local name: (polyhaven id, resolution)
 'sand_ripple':('aerial_beach_01','1k'),'sand':('dense_sand','1k'),'rock':('cliff_side','1k'),'rock2':('rock_face_03','1k'),
 'mud':('mud_cracked_dry_riverbed_002','1k'),'snow':('snow_02','1k'),'gravel':('gravelly_sand','1k'),'meadow':('aerial_grass_rock','1k'),
 'lawn':('leafy_grass','1k'),'forest':('forrest_ground_01','1k'),'pebbles':('ganges_river_pebbles','1k'),
 'paving':('marble_01','1k'),'concrete':('concrete_wall_008','1k'),'boardconcrete':('concrete_layers_02','1k'),'floorconcrete':('smooth_concrete_floor','1k'),
 'plaster':('beige_wall_001','1k'),'stackstone':('stacked_stone_wall','1k'),'walnut':('walnut_veneer','1k'),'oak':('oak_veneer_01','1k'),
 'oakfloor':('laminate_floor_02','1k'),'deck':('wood_floor_deck','1k'),'granite':('granite_tile','1k'),'mosaic':('square_tiles_03','1k'),
 'whitetile':('long_white_tiles','1k'),'garagefloor':('concrete_floor_worn_001','1k'),'terrazzo':('terrazzo_tiles','1k'),
 'wool':('poly_wool_herringbone','1k'),'linen':('rough_linen','1k'),'teddy':('curly_teddy_natural','1k'),'velvet':('velour_velvet','1k'),
 'leather':('brown_leather','1k'),'terry':('terry_cloth','1k'),'carpet':('dirty_carpet','1k'),'bark':('pine_bark','1k'),'roofgravel':('floor_pebbles_01','1k'),
}
# id: (target triangles, texture px)
PROPS = {
 'mid_century_lounge_chair':(6200,1024),'modern_arm_chair_01':(8000,1024),'Ottoman_01':(4200,512),'dining_chair_02':(6000,1024),
 'modern_coffee_table_01':(4500,512),'coffee_table_round_01':(4000,512),'modern_wooden_cabinet':(9000,1024),'side_table_01':(2700,512),
 'side_table_tall_01':(4000,512),'drawer_cabinet':(9000,1024),'steel_frame_shelves_03':(8300,512),'potted_plant_01':(16000,1024),
 'potted_plant_02':(14000,1024),'potted_plant_04':(6000,512),'modern_ceiling_lamp_01':(3500,256),'desk_lamp_arm_01':(7000,512),
 'book_encyclopedia_set_01':(8000,512),'marble_bust_01':(9000,1024),'horse_statue_01':(8000,512),
 'bronze_whale_statue':(3800,1024),'bronze_ray_statue':(1800,512),'bronze_shark_statue':(6000,1024),'ceramic_vase_01':(2500,512),
 'ceramic_vase_02':(2700,512),'ceramic_vase_03':(1600,512),'ceramic_vase_04':(2200,512),'brass_vase_01':(6000,512),'brass_vase_02':(5000,512),
 'covered_car':(12500,1024),'wine_bottles_01':(9000,512),'tea_set_01':(12000,512),'wooden_bowl_01':(4000,512),'food_apple_01':(1800,256),
 'lemon':(1500,256),'food_avocado_01':(1500,256),'food_pears_asian_01':(2500,256),'croissant':(1900,256),'wooden_cutting_board':(1500,512),
 'chess_set':(22000,512),'wall_clock':(3000,512),'rubber_duck_toy':(3000,256),'all_purpose_cleaner':(2500,256),'wicker_basket_02':(8000,512),
 'metal_tool_chest':(7000,512),'stone_fire_pit':(3800,512),'lambis_shell':(4000,512),'binoculars':(6000,512),'magnifying_glass_01':(2500,256),
 'brass_pot_01':(3700,512),'brass_pan_01':(3000,512),'pot_enamel_01':(5000,512),'wooden_spoon':(1500,256),'standing_picture_frame_01':(1600,256),
 'gamepad':(5000,256),'watering_can_metal_01':(6000,512),'metal_stool_02':(5000,512),'old_tyre':(2800,512),'cardboard_box_01':(4000,512),
 'concrete_cat_statue':(6000,512),'brass_candleholders':(12000,512),'carrot_cake':(5000,512),'multi_cleaner_bottle':(2500,256),'throw_pillows_01':(6000,512),
}
ROCKS = {
 'namaqualand_boulder_02':(9000,1024),'namaqualand_boulder_03':(7000,1024),'namaqualand_boulder_04':(7000,1024),'namaqualand_boulder_05':(6000,1024),
 'namaqualand_boulder_06':(6000,1024),'namaqualand_cliff_01':(14000,1024),'namaqualand_cliff_02':(18000,1024),'rock_face_01':(12000,1024),
 'mountainside':(20000,1024),'rock_moss_set_01':(12000,1024),
}
PLANTS = {
 'jacaranda_tree':(42000,1024),'tree_small_02':(30000,1024),'island_tree_02':(34000,1024),'fir_sapling_medium':(30000,1024),
 'quiver_tree_01':(9000,1024),'quiver_tree_02':(7000,1024),'searsia_lucida':(9000,1024),'othonna_cerarioides':(9000,1024),
 'didelta_spinosa':(8000,1024),'leipoldtia_schultzei':(8000,1024),'wild_rooibos_bush':(6000,512),'shrub_02':(6000,512),
 'flower_gazania':(6000,512),'flower_heliophila':(7000,512),'cheiridopsis_succulent':(7000,512),'grass_medium_01':(6000,1024),
 'grass_medium_02':(5000,512),'grass_bermuda_01':(4000,512),'fern_02':(6200,1024),'pachira_aquatica_01':(12000,1024),
 'anthurium_botany_01':(4100,1024),'calathea_orbifolia_01':(8000,1024),'dead_tree_trunk':(6000,1024),
}
NASA = {
 'moon':'https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_2k.tif',
 'stars':'https://svs.gsfc.nasa.gov/vis/a000000/a004800/a004851/starmap_2020_4k.exr',
}
