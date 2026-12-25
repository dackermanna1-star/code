#!/usr/bin/env python3
"""Writes recipes, loot tables, tags, advancements and the English language file."""
import json
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "main", "resources")
DATA = os.path.join(ROOT, "data")
MOD = "arcadecraft"

MACHINES = ["arcade_cabinet", "claw_machine", "whack_a_mole", "basketball_arcade", "ticket_redemption"]
PLUSHES = ["creeper", "pig", "slime", "bee", "fox", "panda", "axolotl", "enderman"]
PROPS = [f"{name}_plush" for name in PLUSHES] + ["golden_creeper_plush", "arcade_trophy"]


def save(path, data):
    path = os.path.join(DATA, path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as file:
        json.dump(data, file, indent=2)
        file.write("\n")


def unlock(name, ingredient):
    """Recipe book entry that appears once the player owns the key ingredient."""
    save(f"{MOD}/advancement/recipes/{name}.json", {
        "parent": "minecraft:recipes/root",
        "criteria": {
            "has_ingredient": {"trigger": "minecraft:inventory_changed", "conditions": {"items": [{"items": ingredient}]}},
            "has_the_recipe": {"trigger": "minecraft:recipe_unlocked", "conditions": {"recipe": f"{MOD}:{name}"}},
        },
        "requirements": [["has_the_recipe", "has_ingredient"]],
        "rewards": {"recipes": [f"{MOD}:{name}"]},
    })


def shaped(name, pattern, key, count=1, unlocked_by=f"{MOD}:arcade_circuit"):
    save(f"{MOD}/recipe/{name}.json", {
        "type": "minecraft:crafting_shaped", "category": "misc", "key": key, "pattern": pattern,
        "result": {"id": f"{MOD}:{name}", "count": count},
    })
    unlock(name, unlocked_by)


def recipes():
    circuit = f"{MOD}:arcade_circuit"
    save(f"{MOD}/recipe/arcade_token.json", {
        "type": "minecraft:crafting_shapeless", "category": "misc",
        "ingredients": ["minecraft:copper_ingot", "minecraft:gold_nugget"],
        "result": {"id": f"{MOD}:arcade_token", "count": 4},
    })
    unlock("arcade_token", "minecraft:gold_nugget")
    shaped("arcade_circuit", ["CRC", "RLR", "CRC"],
           {"C": "minecraft:copper_ingot", "R": "minecraft:redstone", "L": "minecraft:lapis_lazuli"}, 2, "minecraft:redstone")
    shaped("arcade_cabinet", ["PGP", "LCB", "PIP"],
           {"P": "#minecraft:planks", "G": "minecraft:glass_pane", "L": "minecraft:lever", "C": circuit, "B": "#minecraft:buttons", "I": "minecraft:iron_ingot"})
    shaped("claw_machine", ["IHI", "GCG", "IWI"],
           {"I": "minecraft:iron_ingot", "H": "minecraft:tripwire_hook", "G": "minecraft:glass", "C": circuit, "W": "#minecraft:wool"})
    shaped("whack_a_mole", ["LCL", "DDD", "PIP"],
           {"L": "minecraft:leather", "C": circuit, "D": "minecraft:dirt", "P": "#minecraft:planks", "I": "minecraft:iron_ingot"})
    shaped("basketball_arcade", ["IBI", "SCS", "PPP"],
           {"I": "minecraft:iron_ingot", "B": "minecraft:iron_bars", "S": "minecraft:string", "C": circuit, "P": "#minecraft:planks"})
    shaped("ticket_redemption", ["OGO", "HCH", "PPP"],
           {"O": "minecraft:gold_ingot", "G": "minecraft:glass", "H": "minecraft:chest", "C": circuit, "P": "#minecraft:planks"})


def loot():
    for name in MACHINES + PROPS:
        entry = {"type": "minecraft:item", "name": f"{MOD}:{name}"}
        if name in MACHINES:
            # Only the controller block drops, so breaking any part yields exactly one machine.
            entry["conditions"] = [{"condition": "minecraft:block_state_property", "block": f"{MOD}:{name}", "properties": {"part": "0"}}]
        save(f"{MOD}/loot_table/blocks/{name}.json", {
            "type": "minecraft:block",
            "pools": [{"rolls": 1, "entries": [entry], "conditions": [{"condition": "minecraft:survives_explosion"}]}],
        })


def tags():
    save("minecraft/tags/block/mineable/pickaxe.json", {"values": [f"{MOD}:{name}" for name in MACHINES + ["arcade_trophy"]]})
    save(f"{MOD}/tags/item/plushes.json", {"values": [f"{MOD}:{name}" for name in PROPS if name.endswith("plush")]})


def advancement(name, parent, icon, criteria, frame="task", any_of=False):
    data = {
        "display": {
            "icon": {"id": icon}, "frame": frame,
            "title": {"translate": f"advancements.{MOD}.{name}.title"},
            "description": {"translate": f"advancements.{MOD}.{name}.description"},
        },
        "criteria": {key: {"trigger": "minecraft:inventory_changed", "conditions": {"items": [{"items": item}]}} for key, item in criteria.items()},
        "requirements": [list(criteria)] if any_of else [[key] for key in criteria],
    }
    if parent:
        data["parent"] = f"{MOD}:{parent}"
    else:
        data["display"].update({"background": "minecraft:block/purple_concrete", "show_toast": True, "announce_to_chat": False})
    save(f"{MOD}/advancement/{name}.json", data)


def advancements():
    advancement("root", None, f"{MOD}:arcade_cabinet", {name: f"{MOD}:{name}" for name in MACHINES}, any_of=True)
    advancement("first_tickets", "root", f"{MOD}:arcade_ticket", {"ticket": f"{MOD}:arcade_ticket"})
    advancement("first_plush", "root", f"{MOD}:creeper_plush", {"plush": f"#{MOD}:plushes"})
    advancement("full_arcade", "root", f"{MOD}:claw_machine", {name: f"{MOD}:{name}" for name in MACHINES}, "goal")
    advancement("plush_collector", "first_plush", f"{MOD}:axolotl_plush", {name: f"{MOD}:{name}_plush" for name in PLUSHES}, "goal")
    advancement("golden_creeper", "plush_collector", f"{MOD}:golden_creeper_plush", {"golden": f"{MOD}:golden_creeper_plush"}, "challenge")
    advancement("champion", "first_tickets", f"{MOD}:arcade_trophy", {"trophy": f"{MOD}:arcade_trophy"}, "challenge")


LANG = {
    f"itemGroup.{MOD}": "ArcadeCraft",
    "block.arcade_cabinet": "Arcade Cabinet",
    "block.claw_machine": "Claw Machine",
    "block.whack_a_mole": "Whack-a-Mole",
    "block.basketball_arcade": "Basketball Arcade",
    "block.ticket_redemption": "Ticket Redemption Machine",
    "block.creeper_plush": "Creeper Plush",
    "block.pig_plush": "Pig Plush",
    "block.slime_plush": "Slime Plush",
    "block.bee_plush": "Bee Plush",
    "block.fox_plush": "Fox Plush",
    "block.panda_plush": "Panda Plush",
    "block.axolotl_plush": "Axolotl Plush",
    "block.enderman_plush": "Enderman Plush",
    "block.golden_creeper_plush": "Golden Creeper Plush",
    "block.arcade_trophy": "Arcade Trophy",
    "item.arcade_token": "Arcade Token",
    "item.arcade_ticket": "Arcade Ticket",
    "item.arcade_circuit": "Arcade Circuit",
    "tooltip.arcade_cabinet": "Four retro games. Needs 1 x 1 blocks, 2 high.",
    "tooltip.claw_machine": "Grab real prizes. Needs 1 x 1 blocks, 2 high.",
    "tooltip.whack_a_mole": "Bonk the moles. Needs 2 x 1 blocks, 2 high.",
    "tooltip.basketball_arcade": "Shoot hoops. Needs 1 x 3 blocks, 3 high.",
    "tooltip.ticket_redemption": "Trade tickets for prizes. Needs 2 x 1 blocks, 2 high.",
    "tooltip.operator": "Sneak + use with an empty hand for the operator panel.",
    "container.operator": "Operator: %s",
    "container.redemption": "Prize Corner",
    "message.occupied": "%s is playing right now - watch and wait your turn!",
    "message.in_service": "This machine is being serviced.",
    "message.not_operator": "Only the machine's owner can open the operator panel.",
    "message.busy": "The machine is in use.",
    "message.need_tokens": "This machine costs %s Arcade Token(s) per game.",
    "message.claw_empty": "All prizes are gone. New ones are on the way!",
    "message.tickets_inserted": "Inserted %s tickets. Balance: %s",
    "gui.start": "Start",
    "gui.play_again": "Play again",
    "gui.leave": "Leave",
    "gui.need_tokens": "Needs %s token(s)",
    "gui.sold_out": "Out of prizes",
    "gui.free_play": "Free play",
    "gui.price_tokens": "%s token(s) per game",
    "gui.machine_info": "%s - %s",
    "gui.difficulty.easy": "Easy",
    "gui.difficulty.normal": "Normal",
    "gui.difficulty.hard": "Hard",
    "gui.difficulty.expert": "Expert",
    "gui.high_scores": "High Scores",
    "gui.final_score": "Final score: %s",
    "gui.new_record": "New record!",
    "gui.new_rank": "Personal best - rank %s",
    "gui.tickets_won": "Tickets won: %s",
    "gui.score": "Score",
    "gui.time": "Time",
    "gui.combo": "Combo",
    "gui.streak": "Streak",
    "gui.power": "Power",
    "gui.claw.won": "You won a prize!",
    "gui.claw.lost": "No prize this time.",
    "gui.tagline.claw_machine": "Line it up and grab a prize!",
    "gui.tagline.whack_a_mole": "Bonk moles, spare the creepers!",
    "gui.tagline.basketball_arcade": "60 seconds. Sink them all!",
    "gui.controls.claw_machine": "WASD Move   |   Mouse Look   |   Space Drop, then grab   |   Esc Leave",
    "gui.controls.whack_a_mole": "Mouse Aim   |   Click or Space Swing   |   Esc Leave",
    "gui.controls.basketball_arcade": "Mouse Aim   |   Hold Click or Space, release at the mark   |   Esc Leave",
    "gui.controls.cabinet_menu": "A/D Game   |   W/S Mode   |   Space Start   |   Esc Leave",
    "gui.controls.cabinet_result": "Space Continue   |   Esc Leave",
    "gui.controls.void_raiders": "A/D Move   |   Space Fire   |   Esc Leave",
    "gui.controls.brick_blaster": "A/D Move   |   Space Launch   |   Esc Leave",
    "gui.controls.creeper_crawl": "WASD Steer   |   Esc Leave",
    "gui.controls.minecart_dash": "Space Jump, hold for higher   |   S Duck   |   Esc Leave",
    "gui.balance": "Tickets",
    "gui.cost": "Cost: %s",
    "gui.insert": "Insert",
    "gui.redeem": "Redeem",
    "gui.operator.difficulty": "Difficulty",
    "gui.operator.price": "Price (tokens)",
    "gui.operator.free": "Free",
    "gui.operator.coins": "Coin box: %s",
    "gui.operator.collect": "Collect",
    "gui.operator.stats": "Plays: %s   Tickets: %s",
    "gui.operator.claw_stats": "Plays: %s   Prizes won: %s",
    "gui.operator.auto_restock": "Auto-restock: %s",
    "gui.operator.fill": "Fill",
    "command.reload.success": "Reloaded config/arcadecraft.json",
    "command.reload.failed": "config/arcadecraft.json is not valid; see the log. Previous settings stay active.",
    "command.scores.none": "No high scores yet.",
    "command.scores.title": "Arcade records:",
    "command.scores.line": " %s - %s with %s",
    "command.scores.reset": "Cleared %s leaderboard(s).",
    "command.tickets": "%s has %s ticket(s) in their account.",
    "advancements.root.title": "ArcadeCraft",
    "advancements.root.description": "Build your first arcade machine",
    "advancements.first_tickets.title": "Winner, Winner",
    "advancements.first_tickets.description": "Earn tickets by playing a game",
    "advancements.first_plush.title": "It Held On!",
    "advancements.first_plush.description": "Win a plush toy",
    "advancements.full_arcade.title": "Open for Business",
    "advancements.full_arcade.description": "Own every kind of arcade machine",
    "advancements.plush_collector.title": "Stuffed Full",
    "advancements.plush_collector.description": "Collect all eight plush toys",
    "advancements.golden_creeper.title": "One in a Hundred",
    "advancements.golden_creeper.description": "Get your hands on the Golden Creeper Plush",
    "advancements.champion.title": "Arcade Champion",
    "advancements.champion.description": "Trade in enough tickets for the Arcade Trophy",
}


def language():
    path = os.path.join(ROOT, "assets", MOD, "lang", "en_us.json")
    existing = json.load(open(path)) if os.path.exists(path) else {}
    merged = {}
    for key, text in LANG.items():
        kind, _, rest = key.partition(".")
        merged[key if key.startswith("itemGroup") else f"{kind}.{MOD}.{rest}"] = text
    # Subtitles belong to generate_sounds.py.
    merged.update({key: text for key, text in existing.items() if key.startswith("subtitles.")})
    with open(path, "w") as file:
        json.dump(merged, file, indent=2, ensure_ascii=False)
        file.write("\n")


if __name__ == "__main__":
    recipes()
    loot()
    tags()
    advancements()
    language()
    print(f"data for {len(MACHINES)} machines and {len(PROPS)} props, {len(LANG)} strings")
