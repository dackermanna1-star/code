// Texture-array layer ids, shared by the painter, the geometry workers and the shaders.
const names = `siding mortar moderndark oldwood apato balconyA balconyB corridor tileside punched ribbon curtain mullion office70 zakkyo boutique dept corrugated alc school civic temple sideconc sideside tower towerline hotel plaster tileblank louver decks brickfront
g_house g_garage g_aptent g_bikes g_shop g_shutter g_noren g_izakaya g_konbini g_drug g_lobby g_bank g_cafe g_grocer g_clinic g_dock g_gate g_blank
r_slab r_kawara r_slate r_metal r_gravel r_green
s_asphalt s_paver s_lot s_grass s_dirt s_forest s_farm s_ballast s_tactile s_plaza s_track
p_white p_concrete p_metal p_vend p_ac p_rooftop p_tank p_rail p_bike p_leaf p_leaf2 p_bark p_signs p_signal p_bus p_cars p_roadtext p_fence p_guard p_manhole p_lantern p_train p_wood p_brick p_hedge p_people p_ads p_ads2 p_panel p_stairs p_stone p_glass p_ladder p_grille p_plate p_louver p_poster p_shutter p_net p_menu p_goods p_food p_small p_gacha p_flower p_mark p_notice p_carton s_rubble`.split(/\s+/);
export const L = Object.fromEntries(names.map((n, i) => [n, i])); export const NLAYERS = names.length; export const LAYER_NAMES = names;
