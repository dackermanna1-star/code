"""Loot tables for containers found in buildings. Each table is a list of (item, weight, min, max)."""
import json
import os
import shutil

OUT = os.path.join(os.path.dirname(__file__), '../../src/main/resources/data/hearthwild/loot_table/chests')

T = {
    # Homes and villages
    'home': (3, 6, 'bread 6 1 3, candle 6 1 4, string 5 1 4, paper 5 1 5, book 4 1 2, emerald 3 1 2, leather 4 1 3, white_wool 4 1 3, clock 1 1 1, compass 1 1 1, bowl 4 1 2'),
    'kitchen': (4, 8, 'bread 8 1 4, apple 7 1 4, carrot 6 1 5, potato 6 1 6, wheat 6 2 7, cooked_beef 3 1 2, cooked_cod 3 1 2, honey_bottle 2 1 1, sugar 5 1 4, egg 4 1 3, bowl 4 1 2, cookie 3 2 6, pumpkin_pie 2 1 1'),
    'bedroom': (2, 4, 'candle 6 1 2, paper 5 1 3, feather 5 1 3, book 5 1 1, gold_nugget 5 2 9, emerald 3 1 2, amethyst_shard 2 1 2, name_tag 1 1 1'),
    'wardrobe': (2, 4, 'leather_chestplate 4 1 1, leather_leggings 4 1 1, leather_boots 5 1 1, leather_helmet 4 1 1, white_wool 5 1 3, string 6 1 4, leather 5 1 3, blue_dye 2 1 2, red_dye 2 1 2'),
    'cellar': (4, 8, 'potato 7 2 8, beetroot 6 2 6, wheat_seeds 5 2 6, honey_bottle 3 1 2, coal 6 2 6, candle 5 1 3, glass_bottle 5 1 4, iron_ingot 3 1 3, golden_carrot 1 1 2'),
    'alchemist': (3, 6, 'nether_wart 5 1 5, blaze_powder 3 1 2, glass_bottle 6 1 4, redstone 6 2 8, glowstone_dust 5 1 5, spider_eye 4 1 2, ghast_tear 1 1 1, experience_bottle 3 1 3, golden_apple 1 1 1'),
    'hidden_shrine': (3, 5, 'gold_ingot 5 1 4, emerald 5 1 4, enchanted_book! 4 1 1, amethyst_shard 5 2 6, golden_apple 2 1 1, totem_of_undying 1 1 1, candle 6 2 5'),
    'smuggler': (3, 6, 'emerald 6 2 7, gold_ingot 5 1 5, gunpowder 5 1 5, ender_pearl 3 1 2, spyglass 2 1 1, map 3 1 1, diamond 2 1 2, saddle 2 1 1, honey_bottle 4 1 2'),
    'attic': (3, 6, 'string 7 1 5, paper 6 1 4, book 5 1 3, painting 4 1 1, music_disc_cat 1 1 1, music_disc_13 1 1 1, clock 2 1 1, iron_sword 2 1 1, emerald 3 1 3, enchanted_book! 1 1 1'),
    'smithy': (3, 7, 'iron_ingot 9 1 5, coal 8 2 7, iron_pickaxe 4 1 1, iron_sword 4 1 1, iron_helmet 3 1 1, iron_chestplate 2 1 1, bucket 4 1 1, chain 0 1 1, gold_ingot 3 1 3, diamond 1 1 2, shears 3 1 1'),
    'shop': (3, 6, 'emerald 4 1 3, candle 5 1 4, string 5 1 4, paper 5 2 7, bread 5 1 3, lantern 3 1 2, leather 4 1 3, red_dye 3 1 3, map 2 1 1, bundle 2 1 1, spyglass 1 1 1'),
    'market': (3, 6, 'apple 7 2 6, carrot 6 2 6, sweet_berries 6 2 8, melon_slice 5 2 6, bread 5 1 3, cocoa_beans 3 1 4, emerald 2 1 2'),
    'camp': (3, 6, 'cooked_beef 5 1 2, bread 6 1 3, torch 7 2 8, map 3 1 1, compass 2 1 1, flint_and_steel 3 1 1, arrow 5 2 9, bow 2 1 1, coal 5 1 4, leather_boots 2 1 1, spyglass 1 1 1, emerald 2 1 2'),
    'farm': (3, 7, 'wheat 8 2 9, wheat_seeds 7 2 8, bone_meal 6 1 6, carrot 5 1 6, iron_hoe 3 1 1, lead 3 1 2, bucket 3 1 1, milk_bucket 1 1 1, egg 5 1 4, apple 4 1 4'),
    # Industry
    'factory': (3, 7, 'iron_ingot 8 1 5, copper_ingot 8 2 8, redstone 6 2 8, iron_nugget 7 3 12, coal 6 2 6, piston 3 1 2, hopper 2 1 1, rail 4 2 8, minecart 1 1 1, comparator 2 1 2, repeater 3 1 2'),
    'warehouse': (3, 7, 'iron_ingot 6 1 5, copper_ingot 6 2 7, glass 5 2 8, bricks 4 2 8, tnt 1 1 2, bread 3 1 3, white_wool 4 1 5, string 5 2 6, gold_ingot 2 1 3, diamond 1 1 1'),
    'locker': (1, 4, 'leather_boots 4 1 1, bread 5 1 2, paper 5 1 2, iron_nugget 5 1 6, candle 3 1 1, gold_nugget 4 1 6, iron_helmet 1 1 1, name_tag 1 1 1, music_disc_blocks 1 1 1, apple 4 1 1'),
    'tools': (2, 5, 'iron_pickaxe 3 1 1, iron_axe 3 1 1, iron_shovel 3 1 1, shears 4 1 1, iron_nugget 7 2 9, copper_ingot 6 1 5, flint_and_steel 3 1 1, bucket 4 1 1, brush 2 1 1'),
    # Medicine and science
    'medical': (2, 6, 'glass_bottle 7 1 3, honey_bottle 5 1 2, glistering_melon_slice 3 1 2, golden_apple 2 1 1, paper 5 1 4, white_wool 4 1 3, sugar 5 1 4, ghast_tear 1 1 1, golden_carrot 3 1 3, healing! 3 1 1'),
    'lab': (3, 6, 'glass_bottle 7 1 4, redstone 6 2 8, glowstone_dust 6 1 6, blaze_powder 3 1 2, amethyst_shard 4 1 5, echo_shard 1 1 1, ender_pearl 2 1 2, paper 5 1 5, experience_bottle 3 1 4, diamond 1 1 2, copper_ingot 4 1 5'),
    'specimen': (3, 6, 'echo_shard 3 1 2, ender_pearl 5 1 3, experience_bottle 5 2 6, diamond 3 1 3, enchanted_book! 4 1 1, slime_ball 5 1 4, phantom_membrane 3 1 2, netherite_scrap 1 1 1'),
    # Offices, schools, housing
    'office': (1, 5, 'paper 9 2 8, book 5 1 2, ink_sac 5 1 3, feather 4 1 2, gold_nugget 4 1 6, clock 2 1 1, emerald 2 1 2, name_tag 1 1 1, writable_book 2 1 1'),
    'archive': (2, 6, 'paper 9 3 9, book 7 1 3, map 4 1 1, enchanted_book! 1 1 1, writable_book 3 1 1, emerald 2 1 3'),
    'executive': (3, 6, 'gold_ingot 5 1 4, emerald 6 1 5, diamond 2 1 2, clock 3 1 1, spyglass 2 1 1, enchanted_book! 2 1 1, golden_apple 1 1 1, honey_bottle 4 1 2'),
    'school': (1, 5, 'paper 8 1 6, book 6 1 2, ink_sac 5 1 2, apple 6 1 2, red_dye 3 1 2, blue_dye 3 1 2, yellow_dye 3 1 2, slime_ball 2 1 1, cookie 4 1 4, bundle 1 1 1'),
    'food': (2, 6, 'bread 6 1 3, baked_potato 5 1 3, cookie 6 1 6, dried_kelp 6 2 8, honey_bottle 4 1 2, beetroot_soup 1 1 1, golden_carrot 1 1 2, apple 5 1 3, melon_slice 5 1 4'),
    'vending': (2, 5, 'cookie 8 1 5, dried_kelp 7 1 6, honey_bottle 5 1 2, sweet_berries 6 1 5, gold_nugget 4 2 9, melon_slice 4 1 3'),
    'retail': (2, 5, 'white_wool 5 1 4, leather_boots 3 1 1, clock 2 1 1, candle 5 1 4, paper 4 1 4, bundle 2 1 1, music_disc_far 1 1 1, gold_nugget 5 2 9, compass 2 1 1, painting 3 1 1, item_frame 3 1 2'),
    # Military
    'ammo': (2, 6, 'arrow 9 4 16, spectral_arrow 4 2 6, gunpowder 7 2 6, tnt 3 1 2, crossbow 3 1 1, iron_sword 3 1 1, firework_rocket 4 2 6, flint 5 1 5'),
    'armoury': (3, 6, 'iron_chestplate 4 1 1, iron_helmet 4 1 1, iron_leggings 4 1 1, chainmail_chestplate 4 1 1, shield 4 1 1, crossbow 4 1 1, diamond_sword 1 1 1, arrow 6 6 20, tnt 2 1 3, diamond 1 1 2'),
    'footlocker': (1, 4, 'bread 5 1 2, iron_boots 2 1 1, chainmail_boots 3 1 1, arrow 5 2 8, paper 4 1 2, gold_nugget 5 1 7, cooked_beef 4 1 2, name_tag 1 1 1'),
    'vault': (5, 8, 'gold_ingot 7 2 7, diamond 5 1 4, emerald 6 2 8, enchanted_golden_apple 1 1 1, netherite_scrap 2 1 2, enchanted_book! 5 1 1, totem_of_undying 1 1 1, ancient_debris 1 1 1, experience_bottle 4 3 9'),
}


def entry(item, weight, lo, hi):
    if item == 'enchanted_book!':
        return {'type': 'minecraft:item', 'name': 'minecraft:book', 'weight': weight, 'functions': [{'function': 'minecraft:enchant_randomly', 'options': '#minecraft:on_random_loot'}]}
    if item == 'healing!':
        return {'type': 'minecraft:item', 'name': 'minecraft:potion', 'weight': weight, 'functions': [{'function': 'minecraft:set_potion', 'id': 'minecraft:healing'}]}
    e = {'type': 'minecraft:item', 'name': f'minecraft:{item}', 'weight': weight}
    if hi > 1:
        e['functions'] = [{'function': 'minecraft:set_count', 'count': {'type': 'minecraft:uniform', 'min': lo, 'max': hi}}]
    return e


def main():
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(OUT)
    items = {f[:-5] for f in os.listdir(os.path.join(os.environ['MC_ASSETS'], 'assets/minecraft/items'))}
    for name, (lo, hi, text) in T.items():
        rows = []
        for r in text.split(','):
            item, w, a, b = r.split()
            if int(w) == 0:
                continue
            assert item.endswith('!') or item in items, f'{name}: {item}'
            rows.append(entry(item, int(w), int(a), int(b)))
        table = {'type': 'minecraft:chest', 'pools': [{'rolls': {'type': 'minecraft:uniform', 'min': lo, 'max': hi}, 'bonus_rolls': 0, 'entries': rows}], 'random_sequence': f'hearthwild:chests/{name}'}
        with open(f'{OUT}/{name}.json', 'w') as f:
            json.dump(table, f, separators=(',', ':'))
    print(len(T), 'loot tables')


if __name__ == '__main__':
    main()
