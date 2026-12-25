"""Recipes, loot tables, tags, advancements and the English language file."""
from __future__ import annotations

from common import ASSETS, DATA, write_json
from sounds import SOUNDS

NS = "casinocraft"
MACHINES = ("slot_machine", "roulette_table", "coin_pusher")


def recipe(name, value):
    write_json(DATA / f"{NS}/recipe/{name}.json", value)


def shaped(name, pattern, key, result, count=1, category="misc"):
    recipe(name, {"type": "minecraft:crafting_shaped", "category": category, "key": key, "pattern": pattern, "result": {"id": f"{NS}:{result}", "count": count}})


def shapeless(name, ingredients, result, count, group=None):
    value = {"type": "minecraft:crafting_shapeless", "category": "misc", "ingredients": ingredients, "result": {"id": result, "count": count}}
    if group:
        value["group"] = group
    recipe(name, value)


def recipes():
    coin, five, twenty, hundred = (f"{NS}:{name}" for name in ("casino_coin", "casino_bill_5", "casino_bill_20", "casino_bill_100"))
    # The currency is backed by gold: nine coins always equal one ingot, in both directions.
    shapeless("casino_coin_from_gold_ingot", ["minecraft:gold_ingot"], coin, 9, "casino_coin")
    shapeless("casino_coin_from_gold_nugget", ["minecraft:gold_nugget"], coin, 1, "casino_coin")
    shapeless("gold_ingot_from_casino_coins", [coin] * 9, "minecraft:gold_ingot", 1)
    shapeless("casino_bill_5", [coin] * 5, five, 1)
    shapeless("casino_bill_20", [five] * 4, twenty, 1)
    shapeless("casino_bill_100", [twenty] * 5, hundred, 1)
    shapeless("casino_coin_from_bill_5", [five], coin, 5, "casino_coin")
    shapeless("casino_bill_5_from_bill_20", [twenty], five, 4)
    shapeless("casino_bill_20_from_bill_100", [hundred], twenty, 5)
    shaped("slot_machine", ["GLG", "IRI", "IHI"], {
        "G": "minecraft:gold_ingot", "L": "minecraft:redstone_lamp", "I": "minecraft:iron_ingot", "R": "minecraft:comparator", "H": "minecraft:hopper"}, "slot_machine", category="redstone")
    shaped("roulette_table", ["GBG", "WCW", "PRP"], {
        "G": "minecraft:gold_ingot", "B": "minecraft:compass", "W": "minecraft:green_wool", "C": "minecraft:comparator", "P": "#minecraft:planks", "R": "minecraft:hopper"}, "roulette_table", category="redstone")
    shaped("coin_pusher", ["NLN", "GPG", "IHI"], {
        "N": "minecraft:gold_ingot", "L": "minecraft:redstone_lamp", "G": "minecraft:glass", "P": "minecraft:piston", "I": "minecraft:iron_ingot", "H": "minecraft:hopper"}, "coin_pusher", category="redstone")


def unlock(name, item):
    write_json(DATA / f"{NS}/advancement/recipes/{name}.json", {
        "parent": "minecraft:recipes/root",
        "criteria": {
            "has_item": {"trigger": "minecraft:inventory_changed", "conditions": {"items": [{"items": item}]}},
            "has_the_recipe": {"trigger": "minecraft:recipe_unlocked", "conditions": {"recipe": f"{NS}:{name}"}},
        },
        "requirements": [["has_the_recipe", "has_item"]],
        "rewards": {"recipes": [f"{NS}:{name}"]},
    })


def advancement(name, parent, icon, frame, trigger=None, hidden=False):
    value = {
        "display": {
            "icon": {"id": icon},
            "title": {"translate": f"advancements.{NS}.{name}.title"},
            "description": {"translate": f"advancements.{NS}.{name}.description"},
            "frame": frame, "hidden": hidden,
        },
        "criteria": {"done": trigger or {"trigger": "minecraft:impossible"}},
    }
    if parent:
        value["parent"] = f"{NS}:{parent}"
    else:
        value["display"].update({"background": f"{NS}:block/burgundy", "show_toast": False, "announce_to_chat": False})
    write_json(DATA / f"{NS}/advancement/{name}.json", value)


def advancements():
    coin = f"{NS}:casino_coin"
    for name in ("casino_coin_from_gold_ingot", "casino_coin_from_gold_nugget"):
        unlock(name, "minecraft:gold_ingot" if "ingot" in name else "minecraft:gold_nugget")
    for name in (*MACHINES, "casino_bill_5", "gold_ingot_from_casino_coins"):
        unlock(name, "minecraft:gold_ingot" if name in MACHINES else coin)
    for name, item in (("casino_bill_20", "casino_bill_5"), ("casino_coin_from_bill_5", "casino_bill_5"), ("casino_bill_100", "casino_bill_20"),
                       ("casino_bill_5_from_bill_20", "casino_bill_20"), ("casino_bill_20_from_bill_100", "casino_bill_100")):
        unlock(name, f"{NS}:{item}")
    holding = {"trigger": "minecraft:inventory_changed", "conditions": {"items": [{"items": coin}]}}
    advancement("root", None, coin, "task", holding)
    advancement("first_win", "root", f"{NS}:slot_machine", "task")
    advancement("straight_up", "first_win", f"{NS}:roulette_table", "goal")
    advancement("treasure", "first_win", f"{NS}:coin_pusher", "goal")
    advancement("jackpot", "first_win", f"{NS}:casino_bill_100", "challenge")


def loot():
    for name in MACHINES:
        write_json(DATA / f"{NS}/loot_table/blocks/{name}.json", {
            "type": "minecraft:block",
            "pools": [{
                "rolls": 1,
                # Only the main block of the machine drops the item.
                "conditions": [
                    {"condition": "minecraft:survives_explosion"},
                    {"condition": "minecraft:block_state_property", "block": f"{NS}:{name}", "properties": {"part": "0"}},
                ],
                "entries": [{"type": "minecraft:item", "name": f"{NS}:{name}"}],
            }],
        })
    write_json(DATA / "minecraft/tags/block/mineable/pickaxe.json", {"values": [f"{NS}:{name}" for name in MACHINES]})
    write_json(DATA / f"{NS}/tags/item/currency.json", {"values": [f"{NS}:casino_coin", f"{NS}:casino_bill_5", f"{NS}:casino_bill_20", f"{NS}:casino_bill_100"]})


LANG = {
    "itemGroup.casinocraft": "CasinoCraft",
    "block.casinocraft.slot_machine": "Slot Machine",
    "block.casinocraft.roulette_table": "Roulette Table",
    "block.casinocraft.coin_pusher": "Coin Pusher",
    "item.casinocraft.casino_coin": "Casino Coin",
    "item.casinocraft.casino_bill_5": "$5 Casino Bill",
    "item.casinocraft.casino_bill_20": "$20 Casino Bill",
    "item.casinocraft.casino_bill_100": "$100 Casino Bill",
    "tag.item.casinocraft.currency": "Casino Currency",
    "tooltip.casinocraft.value": "Worth %s",
    "tooltip.casinocraft.stack_value": "Stack worth %s",
    "tooltip.casinocraft.slot_machine": "5 reels, 9 paylines and a progressive jackpot",
    "tooltip.casinocraft.roulette_table": "Single-zero wheel, up to 8 players",
    "tooltip.casinocraft.coin_pusher": "Push coins and prizes off the edge to keep them",
    "tooltip.casinocraft.size": "Needs %s×%s×%s blocks",
    "message.casinocraft.no_space": "The %s needs %s×%s×%s free blocks",
    "message.casinocraft.in_use": "This machine is being used by %s",
    "message.casinocraft.inserted": "Inserted %s · Credit %s",
    "message.casinocraft.credit_limit": "This machine cannot hold more credit",
    "message.casinocraft.collected": "Collected %s",
    "message.casinocraft.nothing_to_collect": "Nothing to collect",
    "message.casinocraft.not_enough_credit": "Not enough credit – insert coins or bills",
    "message.casinocraft.spinning": "Wait for the reels to stop",
    "message.casinocraft.field_full": "The playfield is full, wait a moment",
    "message.casinocraft.bets_closed": "No more bets!",
    "message.casinocraft.table_limit": "Table limit reached",
    "message.casinocraft.table_full": "This table is full",
    "message.casinocraft.no_bets": "Place a bet first",
    "message.casinocraft.refund": "A machine holding your money was removed. You received %s.",
    "message.casinocraft.jackpot": "%1$s hit the %2$s jackpot and won %3$s!",
    "message.casinocraft.jackpot_token": "A crown token dropped! Win it to take the jackpot.",
    "gui.casinocraft.credit": "CREDIT",
    "gui.casinocraft.bet": "BET",
    "gui.casinocraft.win": "WIN",
    "gui.casinocraft.jackpot": "JACKPOT",
    "gui.casinocraft.tray": "TRAY",
    "gui.casinocraft.insert": "INSERT MONEY",
    "gui.casinocraft.insert.tooltip": "Click: insert one\nShift-click: insert all",
    "gui.casinocraft.insert.none": "You have none of these",
    "gui.casinocraft.cash_out": "CASH OUT",
    "gui.casinocraft.cash_out.tooltip": "Pay out all credit as coins and bills",
    "gui.casinocraft.close": "Leave machine",
    "gui.casinocraft.stats": "Your casino record",
    "gui.casinocraft.stats.wagered": "Wagered: %s",
    "gui.casinocraft.stats.won": "Won: %s",
    "gui.casinocraft.stats.net": "Net: %s",
    "gui.casinocraft.stats.biggest": "Biggest win: %s",
    "gui.casinocraft.stats.jackpots": "Jackpots: %s",
    "gui.casinocraft.slot.lines": "LINES",
    "gui.casinocraft.slot.line_bet": "BET / LINE",
    "gui.casinocraft.slot.total": "TOTAL BET",
    "gui.casinocraft.slot.spin": "SPIN",
    "gui.casinocraft.slot.spin.tooltip": "Space or Enter also spins",
    "gui.casinocraft.slot.max": "MAX BET",
    "gui.casinocraft.slot.auto": "AUTO",
    "gui.casinocraft.slot.auto.tooltip": "Keeps spinning until you stop it or run out of credit",
    "gui.casinocraft.slot.pays": "PAYS",
    "gui.casinocraft.slot.paytable": "PAYTABLE",
    "gui.casinocraft.slot.paytable.note": "Pays left to right, × bet per line",
    "gui.casinocraft.slot.paytable.wild": "Wild replaces everything but the crown",
    "gui.casinocraft.slot.paytable.scatter": "Crowns pay anywhere, × total bet",
    "gui.casinocraft.slot.paytable.jackpot": "5 crowns: progressive jackpot (full at a %s bet)",
    "gui.casinocraft.slot.good_luck": "GOOD LUCK!",
    "gui.casinocraft.slot.big_win": "BIG WIN",
    "gui.casinocraft.slot.jackpot_win": "JACKPOT!",
    "gui.casinocraft.roulette.chip": "CHIP",
    "gui.casinocraft.roulette.spin": "SPIN",
    "gui.casinocraft.roulette.waiting": "WAITING",
    "gui.casinocraft.roulette.clear": "CLEAR",
    "gui.casinocraft.roulette.rebet": "REBET",
    "gui.casinocraft.roulette.place": "PLACE YOUR BETS",
    "gui.casinocraft.roulette.countdown": "SPINNING IN %s",
    "gui.casinocraft.roulette.closed": "NO MORE BETS",
    "gui.casinocraft.roulette.result": "%s %s",
    "gui.casinocraft.roulette.you_win": "YOU WIN %s",
    "gui.casinocraft.roulette.total_bet": "ON TABLE",
    "gui.casinocraft.roulette.spot.number": "Number %s",
    "gui.casinocraft.roulette.spot.dozen": "Dozen %s–%s",
    "gui.casinocraft.roulette.spot.column": "Column %s",
    "gui.casinocraft.roulette.spot.low": "Low 1–18",
    "gui.casinocraft.roulette.spot.high": "High 19–36",
    "gui.casinocraft.roulette.spot.even": "Even",
    "gui.casinocraft.roulette.spot.odd": "Odd",
    "gui.casinocraft.roulette.spot.red": "Red",
    "gui.casinocraft.roulette.spot.black": "Black",
    "gui.casinocraft.roulette.pays": "Pays %s to 1",
    "gui.casinocraft.roulette.your_bet": "Your bet: %s",
    "gui.casinocraft.roulette.hint": "Click to bet · Right-click to take back",
    "gui.casinocraft.roulette.color.red": "RED",
    "gui.casinocraft.roulette.color.black": "BLACK",
    "gui.casinocraft.roulette.color.green": "GREEN",
    "gui.casinocraft.pusher.drop": "DROP COIN",
    "gui.casinocraft.pusher.drop.tooltip": "Space also drops a coin",
    "gui.casinocraft.pusher.aim": "AIM",
    "gui.casinocraft.pusher.collect": "COLLECT",
    "gui.casinocraft.pusher.collect.tooltip": "Take the coins and prizes out of the tray\nShift-click: keep playing with the coins",
    "gui.casinocraft.pusher.prizes": "PRIZES",
    "gui.casinocraft.pusher.token": "Gold token: worth %s",
    "gui.casinocraft.pusher.jackpot_token": "Crown token: wins the jackpot",
    "gui.casinocraft.pusher.gems": "Gems are yours to keep",
    "commands.casinocraft.stats.header": "Casino record of %s",
    "commands.casinocraft.stats.none": "%s has not gambled yet",
    "commands.casinocraft.jackpot.query": "Jackpots: slots %s, coin pusher %s",
    "commands.casinocraft.jackpot.set": "Set the %s jackpot to %s",
    "commands.casinocraft.reload": "Reloaded the CasinoCraft configuration",
    "commands.casinocraft.reload.failed": "Could not read casinocraft.json, see the log. The previous settings stay active.",
    "advancements.casinocraft.root.title": "CasinoCraft",
    "advancements.casinocraft.root.description": "Turn gold into casino coins",
    "advancements.casinocraft.first_win.title": "Beginner's Luck",
    "advancements.casinocraft.first_win.description": "Win anything on a casino machine",
    "advancements.casinocraft.straight_up.title": "Straight Up",
    "advancements.casinocraft.straight_up.description": "Win a single-number bet at the roulette table",
    "advancements.casinocraft.treasure.title": "Over the Edge",
    "advancements.casinocraft.treasure.description": "Push a bonus prize into the tray of a coin pusher",
    "advancements.casinocraft.jackpot.title": "Jackpot!",
    "advancements.casinocraft.jackpot.description": "Hit a progressive jackpot",
}


def language():
    entries = dict(LANG)
    for name, (_, _, subtitle) in SOUNDS.items():
        entries[f"subtitles.{NS}.{name}"] = subtitle
    write_json(ASSETS / "lang/en_us.json", entries)


def generate():
    recipes()
    loot()
    advancements()
    language()


if __name__ == "__main__":
    generate()
