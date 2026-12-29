"""Biomes, tags, structures and the world preset. Run with MC_ASSETS set, like catalog.py."""
import json
import os
import shutil

from models import DATA, MOD, ROOT, VANILLA_JAR, dump

MC = f'{ROOT}/data/minecraft'
ORES = json.load(open(f'{VANILLA_JAR}/data/minecraft/worldgen/biome/plains.json'))
MONSTERS = ORES['spawners']['monster']
UNDER = [f for f in ORES['features'][6] if not f.startswith('minecraft:disk')]


def mob(t, w, lo, hi):
    return {'type': f'minecraft:{t}', 'weight': w, 'minCount': lo, 'maxCount': hi}


FARM = [mob('sheep', 12, 2, 4), mob('pig', 8, 2, 3), mob('chicken', 8, 2, 4), mob('cow', 9, 2, 4)]
COLD_MONSTERS = [m for m in MONSTERS if m['type'] != 'minecraft:skeleton'] + [mob('skeleton', 20, 4, 4), mob('stray', 80, 4, 4)]
ARID_MONSTERS = [m for m in MONSTERS if m['type'] not in ('minecraft:zombie', 'minecraft:zombie_villager')] + [mob('zombie', 19, 4, 4), mob('zombie_villager', 1, 1, 1), mob('husk', 80, 4, 4)]
SWAMP_MONSTERS = MONSTERS + [mob('bogged', 30, 4, 4)]

# id: temperature, downfall, sky, fog, water, water fog, grass, foliage, music, creatures, tags, extras
B = {
    'broadwood': (0.7, 0.8, '7aa9f7', 'c3d8ea', '3f7fae', '0e2f45', '79b34f', '5c9a3a', 'forest', FARM + [mob('wolf', 5, 2, 4), mob('fox', 4, 1, 2), mob('rabbit', 6, 2, 3)], ['is_forest']),
    'amberwood': (0.55, 0.75, '86abe6', 'e3d3bd', '46789a', '14303f', 'a9a44a', 'c48a32', 'forest', FARM + [mob('fox', 8, 1, 3), mob('rabbit', 6, 2, 3), mob('wolf', 4, 2, 4)], ['is_forest']),
    'aspen_grove': (0.45, 0.65, '83b1f5', 'd8dfdc', '4a8cad', '123345', '9db556', 'c2ae42', 'forest', FARM + [mob('rabbit', 8, 2, 3), mob('fox', 4, 1, 2)], ['is_forest']),
    'rolling_meadows': (0.75, 0.6, '78a7ff', 'c0d8ff', '4488c4', '10334c', '8abf55', '6fae42', 'meadow', FARM + [mob('horse', 6, 2, 6), mob('rabbit', 6, 2, 4), mob('donkey', 1, 1, 2)], ['stronghold_biased_to']),
    'heather_moor': (0.35, 0.7, '93acd4', 'cbd0da', '4a6f86', '152b38', '8a9a58', '7a8a4a', 'grove', [mob('sheep', 16, 3, 5), mob('rabbit', 8, 2, 3), mob('goat', 2, 1, 3)], ['is_hill'], dict(fog=(24, 190))),
    'highland_pinewood': (0.3, 0.7, '82adf2', 'c6d7e0', '3e7a9c', '0f2f42', '7fa65a', '5c8a48', 'old_growth_taiga', FARM[:2] + [mob('fox', 8, 2, 4), mob('wolf', 8, 2, 4), mob('rabbit', 5, 2, 3)], ['is_taiga']),
    'mossy_conifer_forest': (0.32, 0.95, '86a6cc', 'b9c8cc', '3b6f7c', '0d2a30', '6d9a4e', '4f8444', 'old_growth_taiga', [mob('fox', 10, 2, 4), mob('wolf', 6, 2, 4), mob('rabbit', 5, 2, 3)], ['is_taiga'], dict(fog=(18, 170))),
    'frostpine_forest': (-0.35, 0.5, '8fb2ea', 'd9e4ee', '3f6fa6', '10304c', '7fa286', '6a907a', 'grove', [mob('wolf', 8, 2, 4), mob('rabbit', 8, 2, 3), mob('fox', 8, 2, 4)], ['is_taiga', 'spawns_snow_foxes', 'spawns_white_rabbits']),
    'frozen_barrens': (-0.5, 0.35, '9ab9ec', 'e6edf5', '3c67a8', '0f2b4c', '8aa79a', '7a9a8c', 'snowy_slopes', [mob('rabbit', 10, 2, 3), mob('polar_bear', 2, 1, 2)], ['spawns_white_rabbits', 'spawns_snow_foxes'], dict(fog=(30, 210), snowdust=True)),
    'reed_marsh': (0.65, 0.9, '8badd0', 'c5cfbf', '56756a', '1c2f28', '8ba452', '7a9448', 'swamp', FARM[2:] + [mob('frog', 12, 2, 4)], ['allows_surface_slime_spawns'], dict(fog=(12, 140))),
    'cypress_swamp': (0.85, 0.95, '8aa6b4', 'a9b59a', '4f6146', '182317', '6e8a42', '5f7c3c', 'swamp', [mob('frog', 14, 2, 5), mob('chicken', 6, 2, 4), mob('pig', 5, 1, 3)], ['allows_surface_slime_spawns', 'spawns_warm_variant_frogs'], dict(fog=(6, 110), motes='spore')),
    'olive_hills': (1.0, 0.4, '6fa8ff', 'dfe3d4', '3aa0b8', '0d4452', 'b0b060', '98a052', 'flower_forest', FARM + [mob('goat', 6, 1, 3), mob('donkey', 3, 1, 2), mob('bee', 4, 1, 2)], ['is_hill']),
    'blossom_vale': (0.65, 0.8, '86b2ff', 'efdde6', '5aa8cf', '1f4a63', '92c060', '7fb552', 'cherry_grove', FARM[:2] + [mob('rabbit', 8, 2, 4), mob('bee', 8, 1, 3)], ['is_forest'], dict(motes='petal')),
    'golden_steppe': (1.6, 0.15, '79b0ff', 'e8dfc2', '4c93a8', '153a45', 'c9b45c', 'b0a04c', 'desert', FARM + [mob('horse', 6, 2, 6), mob('armadillo', 8, 2, 3), mob('donkey', 2, 1, 1)], ['is_savanna', 'spawns_warm_variant_farm_animals', 'spawns_warm_variant_frogs']),
    'dune_sea': (2.0, 0.0, '6eb1ff', 'f0dfb6', '3f9fae', '114650', 'c9b66a', 'b3a45a', 'desert', [mob('rabbit', 12, 2, 3), mob('camel', 2, 1, 2)], ['spawns_gold_rabbits', 'spawns_warm_variant_farm_animals'], dict(dry=True)),
    'painted_canyon': (2.0, 0.0, '74aeff', 'ecd2b4', '4a8f92', '163c3e', 'b9a35a', 'a8934e', 'badlands', [mob('armadillo', 8, 1, 2), mob('rabbit', 6, 2, 3), mob('goat', 3, 1, 2)], ['is_badlands', 'spawns_gold_rabbits', 'spawns_warm_variant_farm_animals'], dict(dry=True)),
    'verdant_rainforest': (0.95, 0.95, '7cb0ee', 'c4dcc4', '2f8f7c', '0a3a33', '5cb53a', '3f9f2c', 'jungle', FARM[2:3] + [mob('parrot', 40, 1, 3), mob('panda', 2, 1, 2), mob('ocelot', 4, 1, 2), mob('pig', 6, 2, 3)], ['is_jungle', 'spawns_warm_variant_farm_animals', 'spawns_warm_variant_frogs'], dict(fog=(14, 165))),
    'alpine_meadow': (0.28, 0.75, '6f9fff', 'c6dcf6', '3c86c4', '0f3553', '88b860', '74a450', 'meadow', [mob('goat', 10, 2, 4), mob('sheep', 8, 2, 4), mob('rabbit', 5, 2, 4)], ['is_mountain']),
    'stone_crags': (0.18, 0.5, '78a2f6', 'cad9ea', '3b78b4', '0f3350', '8aa572', '7a9862', 'jagged_peaks', [mob('goat', 10, 1, 3), mob('llama', 4, 2, 4)], ['is_mountain']),
    'glacial_peaks': (-0.6, 0.7, '6d9bf8', 'e2ecf8', '3a62b0', '0d2a50', '8fae9e', '7f9e8e', 'frozen_peaks', [mob('goat', 6, 1, 3)], ['is_mountain', 'spawns_white_rabbits'], dict(snowdust=True)),
    'pale_beach': (0.8, 0.4, '78a7ff', 'd3e4f2', '3a9cc8', '0d4058', '9dbb62', '88aa52', 'game', [mob('turtle', 5, 2, 5)], ['is_beach']),
    'shingle_shore': (0.35, 0.5, '8aaddc', 'c9d6df', '3b7496', '0f2f40', '8aa868', '78985a', 'game', [mob('chicken', 3, 1, 2)], ['is_beach']),
    'winding_river': (0.6, 0.6, '7aa8f8', 'c4d8ee', '4089b0', '0f3448', '80b352', '66a040', 'game', [], ['is_river']),
    'frozen_river': (-0.3, 0.5, '8fb2ea', 'd9e4ee', '3f6fa6', '10304c', '7fa286', '6a907a', 'game', [mob('rabbit', 6, 2, 3)], ['is_river', 'spawns_white_rabbits']),
}
COLD = {'heather_moor', 'highland_pinewood', 'mossy_conifer_forest', 'frostpine_forest', 'frozen_barrens', 'alpine_meadow', 'stone_crags', 'glacial_peaks', 'shingle_shore', 'frozen_river', 'aspen_grove'}


def biome(id, v):
    temp, rain, sky, fog, water, wfog, grass, leaf, music, animals, tags, *rest = v
    x = rest[0] if rest else {}
    a = {'minecraft:visual/sky_color': f'#{sky}', 'minecraft:visual/fog_color': f'#{fog}', 'minecraft:visual/water_fog_color': f'#{wfog}'}
    track = f'minecraft:music.overworld.{music}' if music != 'game' else 'minecraft:music.game'
    a['minecraft:audio/background_music'] = {'default': {'sound': track, 'min_delay': 12000, 'max_delay': 24000}}
    if 'fog' in x:
        a['minecraft:visual/fog_start_distance'] = float(x['fog'][0])
        a['minecraft:visual/fog_end_distance'] = x['fog'][1] * 1.6
    if x.get('dry'):
        a['minecraft:gameplay/snow_golem_melts'] = True
    if id in ('verdant_rainforest', 'cypress_swamp'):
        a['minecraft:gameplay/increased_fire_burnout'] = True
    if 'motes' in x:
        p = {'spore': ('minecraft:mycelium', 0.0016), 'petal': ('minecraft:cherry_leaves', 0.0009)}[x['motes']]
        a['minecraft:visual/ambient_particles'] = [{'particle': {'type': p[0]}, 'probability': p[1]}]
    if x.get('snowdust'):
        a['minecraft:visual/ambient_particles'] = [{'particle': {'type': 'minecraft:snowflake'}, 'probability': 0.0011}]
    mon = COLD_MONSTERS if id in ('frostpine_forest', 'frozen_barrens', 'glacial_peaks', 'frozen_river') else ARID_MONSTERS if x.get('dry') else SWAMP_MONSTERS if id in ('cypress_swamp', 'reed_marsh') else MONSTERS
    river = 'river' in id
    sp = {'ambient': [mob('bat', 10, 8, 8)], 'axolotls': [], 'creature': animals, 'misc': [], 'monster': mon + ([mob('drowned', 60, 1, 1)] if river else []), 'underground_water_creature': [mob('glow_squid', 10, 4, 6)],
          'water_ambient': [mob('salmon', 5, 1, 5), mob('cod', 2, 1, 3)] if river or 'marsh' in id else [], 'water_creature': [mob('squid', 2, 1, 4)] if river else []}
    h = f'{MOD}:'
    feats = [[], ['minecraft:lake_lava_underground'], ['minecraft:amethyst_geode'], ['minecraft:monster_room', 'minecraft:monster_room_deep'], [], [], UNDER, [], ['minecraft:spring_water', 'minecraft:spring_lava'],
             ['minecraft:glow_lichen', h + 'roadside', h + 'rocks', h + 'trees', h + 'undergrowth', h + 'details'], ['minecraft:freeze_top_layer']]
    dump(f'{DATA}/worldgen/biome/{id}.json', {'temperature': temp, 'downfall': rain, 'has_precipitation': not x.get('dry'), 'attributes': a, 'carvers': [], 'effects': {'water_color': f'#{water}', 'grass_color': f'#{grass}', 'foliage_color': f'#{leaf}'}, 'features': feats, 'spawners': sp, 'spawn_costs': {}})
    return tags


def main():
    shutil.rmtree(f'{DATA}/worldgen', ignore_errors=True)
    tags = {}
    ids = [f'{MOD}:{i}' for i in B]
    for i, v in B.items():
        for t in biome(i, v):
            tags.setdefault(t, []).append(f'{MOD}:{i}')
    tags['is_overworld'] = ids
    tags['has_structure/mineshaft'] = tags['has_structure/trial_chambers'] = tags['has_structure/stronghold'] = ids
    tags['has_structure/buried_treasure'] = [f'{MOD}:pale_beach', f'{MOD}:shingle_shore']
    tags['spawns_cold_variant_farm_animals'] = tags['spawns_cold_variant_frogs'] = [i for i in ids if i.split(':')[1] in COLD]
    for t, v in tags.items():
        dump(f'{MC}/tags/worldgen/biome/{t}.json', {'values': sorted(set(v))})
    for f in ('roadside', 'rocks', 'trees', 'undergrowth', 'details'):
        dump(f'{DATA}/worldgen/configured_feature/{f}.json', {'type': f'{MOD}:{f}', 'config': {}})
        dump(f'{DATA}/worldgen/placed_feature/{f}.json', {'feature': f'{MOD}:{f}', 'placement': []})
    dump(f'{DATA}/worldgen/structure_set/strongholds.json', {'placement': {'type': 'minecraft:random_spread', 'spacing': 96, 'separation': 52, 'salt': 71993321}, 'structures': [{'structure': 'minecraft:stronghold', 'weight': 1}]})
    kinds = 'village farmstead abandoned_factory abandoned_hospital research_laboratory underground_bunker office_tower shopping_center apartment_block abandoned_school military_base'.split()
    for k in kinds:
        dump(f'{DATA}/worldgen/structure/{k}.json', {'type': f'{MOD}:site', 'biomes': '#minecraft:is_overworld', 'step': 'surface_structures', 'spawn_overrides': {}, 'kind': k})
    dump(f'{DATA}/worldgen/structure_set/sites.json', {'placement': {'type': f'{MOD}:sites'}, 'structures': [{'structure': f'{MOD}:{k}', 'weight': 1} for k in kinds]})
    dump(f'{MC}/tags/worldgen/structure/village.json', {'values': [f'{MOD}:village']})
    n = json.load(open(f'{VANILLA_JAR}/data/minecraft/worldgen/world_preset/normal.json'))
    n['dimensions']['minecraft:overworld']['generator'] = {'type': f'{MOD}:landscape', 'biome_source': {'type': f'{MOD}:regions'}}
    dump(f'{DATA}/worldgen/world_preset/hearthwild.json', n)
    dump(f'{MC}/tags/worldgen/world_preset/normal.json', {'values': [f'{MOD}:hearthwild']})
    stone = ['minecraft:grass_block', 'minecraft:dirt', 'minecraft:coarse_dirt', 'minecraft:podzol', 'minecraft:mud', 'minecraft:clay', 'minecraft:sand', 'minecraft:red_sand', 'minecraft:gravel', '#minecraft:dirt']
    m = [f'{MOD}:{i}' for i in 'silt river_gravel scree limestone_scree trodden_path gravel_path wheel_rut'.split()]
    dump(f'{DATA}/tags/block/plant_soil.json', {'values': stone + m})
    hard = 'asphalt asphalt_worn asphalt_mossy asphalt_line_white asphalt_line_yellow cobble_setts mossy_cobble_setts flagstones paving_slabs cracked_paving_slabs herringbone_pavers concrete_raw concrete_formed concrete_stained concrete_cracked concrete_mossy tar_roofing trodden_path wheel_rut'.split()
    dump(f'{DATA}/tags/block/holds_puddles.json', {'values': [f'{MOD}:{i}' for i in hard] + ['minecraft:dirt_path', 'minecraft:coarse_dirt', 'minecraft:packed_mud', 'minecraft:mud']})
    print(len(B), 'biomes')


if __name__ == '__main__':
    main()
