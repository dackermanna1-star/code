"""The contract between the audio pipeline and the mod.

Every sound family the Java code can ask for is declared here once. `build_sounds_json.py`
turns it into assets/terraphonic/sounds.json, and `validate.py` checks the rendered files
against it.

kind   loop  mono, seamless, spatialised in the world
       bed   stereo, seamless, head-relative (wide, non-directional layers only)
       shot  mono one-shot, spatialised
rms    target loudness in dBFS (measured on the loudest 400 ms windows, see dsp.loudness)
range  distance in blocks at which a voice becomes inaudible (sounds.json attenuation_distance)
"""
from collections import namedtuple

Family = namedtuple("Family", "id kind count seconds rms range subtitle desc")


def F(id, kind, count, seconds, rms, range, desc, subtitle=None):
    return Family(id, kind, count, seconds, rms, range, subtitle, desc)


STEP = "subtitles.block.generic.footsteps"
HIT = "subtitles.block.generic.hit"
BREAK = "subtitles.block.generic.break"

FAMILIES = [
    # ---- wind -----------------------------------------------------------------------------
    F("wind.leaves_soft", "loop", 3, (10, 18), -30, 28, "light breeze in broadleaf foliage"),
    F("wind.leaves_strong", "loop", 2, (10, 18), -25, 36, "strong gusts in broadleaf trees"),
    F("wind.conifer", "loop", 2, (10, 18), -27, 32, "wind hiss in pine/spruce canopy"),
    F("wind.grass", "loop", 2, (10, 18), -32, 16, "wind through tall grass"),
    F("wind.open", "bed", 2, (12, 20), -30, 16, "broad low wind on open ground"),
    F("wind.storm", "bed", 2, (12, 20), -23, 16, "heavy storm wind"),
    F("wind.howl", "loop", 3, (8, 18), -28, 30, "tonal howl through gaps, cave mouths"),
    F("wind.blizzard", "bed", 2, (12, 20), -25, 16, "cold driving snowstorm wind"),
    F("wind.desert", "bed", 1, (12, 20), -29, 16, "dry gusty wind carrying sand"),
    # ---- rain -----------------------------------------------------------------------------
    F("rain.leaves", "loop", 2, (8, 16), -28, 22, "rain on foliage"),
    F("rain.soil", "loop", 2, (8, 16), -30, 18, "soft rain on grass and earth"),
    F("rain.stone", "loop", 2, (8, 16), -28, 20, "rain on hard ground"),
    F("rain.wood", "loop", 2, (8, 16), -27, 20, "rain drumming on a wooden roof"),
    F("rain.metal", "loop", 2, (8, 16), -27, 24, "rain on a tin roof"),
    F("rain.glass", "loop", 1, (8, 16), -28, 18, "drops on a window"),
    F("rain.water", "loop", 2, (8, 16), -29, 20, "rain on open water"),
    F("rain.wash", "bed", 2, (12, 20), -28, 16, "dense distant wash of heavy rain"),
    # ---- water ----------------------------------------------------------------------------
    F("water.trickle", "loop", 2, (8, 16), -32, 14, "tiny flow over stone"),
    F("water.stream", "loop", 3, (10, 18), -28, 24, "babbling brook"),
    F("water.river", "loop", 2, (10, 18), -26, 32, "fast river, rapids"),
    F("water.waterfall", "loop", 2, (10, 18), -23, 48, "waterfall"),
    F("water.lake", "loop", 2, (12, 20), -32, 18, "small waves lapping a shore"),
    F("water.ocean", "loop", 3, (16, 26), -25, 56, "ocean surf"),
    # ---- fire and lava --------------------------------------------------------------------
    F("fire.torch", "loop", 2, (8, 14), -36, 7, "small flame flutter and tick"),
    F("fire.campfire", "loop", 3, (10, 18), -29, 18, "crackling campfire"),
    F("fire.large", "loop", 2, (10, 18), -24, 32, "large fire, roar and crackle"),
    F("fire.furnace", "loop", 1, (8, 16), -31, 12, "muffled fire in an iron or stone box"),
    F("lava.rumble", "loop", 2, (10, 18), -27, 26, "deep viscous churning"),
    F("lava.bubble", "shot", 8, (0.3, 2.5), -26, 22, "single thick bubble or burp"),
    # ---- insects and frogs ----------------------------------------------------------------
    F("insect.crickets", "loop", 3, (8, 18), -34, 26, "field cricket chorus at some distance"),
    F("insect.cricket_solo", "loop", 4, (3, 14), -33, 16, "one clearly audible cricket"),
    F("insect.cicadas", "loop", 3, (8, 18), -32, 30, "cicadas in heat"),
    F("insect.grasshoppers", "loop", 3, (8, 18), -34, 16, "daytime grasshoppers"),
    F("insect.flies", "loop", 1, (6, 14), -38, 8, "a few flies or bees"),
    F("frog.chorus", "loop", 3, (8, 18), -30, 36, "distant frog chorus"),
    F("frog.single", "shot", 8, (0.2, 3), -27, 26, "one or two individual frog calls"),
    # ---- birds ----------------------------------------------------------------------------
    F("bird.distant", "loop", 3, (14, 26), -36, 48, "many far birds, dawn chorus depth layer"),
    F("bird.jungle_bed", "loop", 3, (12, 24), -33, 44, "rainforest day texture"),
    F("bird.jungle_night", "loop", 2, (12, 24), -33, 44, "rainforest night texture"),
    F("bird.songbird_a", "shot", 6, (0.6, 5), -26, 44, "American robin or similar warbler phrases"),
    F("bird.songbird_b", "shot", 6, (0.6, 5), -26, 44, "blackbird phrases"),
    F("bird.songbird_c", "shot", 6, (0.6, 5), -26, 44, "vireo / yellowthroat / bluebird phrases"),
    F("bird.nightingale", "shot", 5, (0.6, 6), -26, 48, "nightingale phrases (night)"),
    F("bird.meadow", "shot", 6, (0.6, 5), -26, 44, "meadowlark / savannah sparrow"),
    F("bird.marsh", "shot", 6, (0.4, 5), -26, 44, "red-winged blackbird, snipe, sora, killdeer"),
    F("bird.mountain", "shot", 5, (0.6, 6), -27, 48, "solitaire, canyon wren, dipper"),
    F("bird.woodpecker", "shot", 5, (0.4, 3), -26, 52, "drumming on a trunk"),
    F("bird.cuckoo", "shot", 3, (0.8, 5), -28, 60, "distant cuckoo"),
    F("bird.corvid", "shot", 5, (0.4, 4), -25, 56, "raven, magpie"),
    F("bird.gull", "shot", 6, (0.4, 4), -26, 56, "gull calls"),
    F("bird.raptor", "shot", 4, (0.6, 4), -27, 72, "eagle, hawk, buzzard"),
    F("bird.waterfowl", "shot", 5, (0.4, 5), -26, 52, "goose, crane, coot, duck"),
    F("bird.loon", "shot", 3, (1, 8), -27, 72, "common loon wail"),
    F("bird.jungle", "shot", 6, (0.4, 5), -26, 52, "tropical calls: piha, cacique, howls"),
    F("bird.owl", "shot", 6, (0.6, 6), -27, 60, "tawny and great horned owl"),
    F("bird.wings", "shot", 4, (0.3, 2.5), -28, 18, "small bird flushing out of a tree"),
    # ---- mammals --------------------------------------------------------------------------
    F("mammal.wolf_far", "shot", 4, (2, 10), -30, 96, "distant wolf howl"),
    F("mammal.coyote", "shot", 3, (1.5, 8), -30, 80, "distant coyotes"),
    F("mammal.elk", "shot", 3, (1.5, 7), -30, 80, "distant elk bugle"),
    F("mammal.fox", "shot", 2, (0.5, 4), -30, 56, "fox bark"),
    F("mammal.squirrel", "shot", 3, (0.5, 5), -28, 30, "squirrel chatter"),
    # ---- weather one-shots ----------------------------------------------------------------
    F("thunder.near", "shot", 3, (4, 12), -14, 160, "close crack followed by rolling tail", "subtitles.entity.lightning_bolt.thunder"),
    F("thunder.mid", "shot", 4, (5, 14), -18, 240, "clap a few hundred metres off", "subtitles.entity.lightning_bolt.thunder"),
    F("thunder.far", "shot", 5, (6, 18), -22, 400, "long distant roll", "subtitles.entity.lightning_bolt.thunder"),
    # ---- drips and caves ------------------------------------------------------------------
    F("drip.cave", "shot", 10, (0.1, 1.5), -30, 24, "single drop into a pool, dry (no baked reverb if possible)"),
    F("drip.stone", "shot", 8, (0.05, 0.8), -33, 18, "single drop on wet stone"),
    F("drip.leaf", "shot", 8, (0.05, 0.6), -34, 12, "heavy drop on a leaf or soil"),
    F("cave.drone", "bed", 3, (16, 28), -36, 16, "very low, slowly moving underground air tone"),
    F("cave.draft", "loop", 2, (10, 18), -34, 26, "air moving through a passage"),
    F("cave.pebbles", "shot", 8, (0.3, 3), -30, 32, "a few small stones coming loose"),
    F("cave.rockshift", "shot", 5, (0.8, 6), -28, 48, "stone grinding or settling far away"),
    F("cave.rumble", "shot", 4, (3, 12), -28, 80, "very deep far rumble"),
    F("cave.moan", "shot", 4, (3, 12), -32, 64, "faint tonal resonance of a deep passage"),
    # ---- structures -----------------------------------------------------------------------
    F("structure.wood_creak", "shot", 8, (0.4, 5), -30, 22, "timber creaking under load"),
    F("structure.metal", "shot", 5, (0.4, 5), -31, 32, "old metal groan, rattle, distant clank"),
    F("structure.chain", "shot", 4, (0.4, 3), -32, 20, "chain stirring in a draft"),
    # ---- footsteps ------------------------------------------------------------------------
    F("step.grass", "shot", 8, (0.12, 0.6), -28, 16, "dry grass", STEP),
    F("step.grass_wet", "shot", 8, (0.12, 0.7), -28, 16, "wet grass, slight squelch", STEP),
    F("step.dirt", "shot", 8, (0.12, 0.6), -28, 16, "packed earth", STEP),
    F("step.mud", "shot", 8, (0.15, 0.8), -27, 16, "mud with suction", STEP),
    F("step.gravel", "shot", 8, (0.12, 0.7), -27, 18, "gravel crunch", STEP),
    F("step.sand", "shot", 8, (0.12, 0.6), -30, 14, "soft sand", STEP),
    F("step.snow", "shot", 8, (0.15, 0.8), -28, 16, "deep dry snow crunch", STEP),
    F("step.leaves", "shot", 8, (0.15, 0.8), -28, 18, "dry leaf litter", STEP),
    F("step.stone", "shot", 8, (0.08, 0.5), -28, 18, "boot on stone", STEP),
    F("step.wood", "shot", 8, (0.08, 0.5), -28, 18, "boot on timber", STEP),
    F("step.metal", "shot", 6, (0.08, 0.7), -28, 20, "boot on iron grate or plate", STEP),
    F("step.water", "shot", 8, (0.2, 1.0), -27, 18, "ankle-deep wade", STEP),
    F("step.twig", "shot", 5, (0.05, 0.6), -28, 20, "twig snapping underfoot"),
    # ---- digging, breaking, debris --------------------------------------------------------
    F("dig.stone", "shot", 6, (0.08, 0.6), -24, 24, "pick biting stone", HIT),
    F("dig.wood", "shot", 6, (0.08, 0.6), -24, 26, "axe chop", HIT),
    F("dig.soil", "shot", 6, (0.1, 0.6), -27, 16, "spade in earth", HIT),
    F("break.stone", "shot", 5, (0.3, 1.8), -23, 28, "stone block giving way and crumbling", BREAK),
    F("break.wood", "shot", 5, (0.2, 1.5), -23, 30, "timber splitting", BREAK),
    F("break.soil", "shot", 5, (0.2, 1.2), -26, 18, "clod of earth falling apart", BREAK),
    F("break.leaves", "shot", 5, (0.2, 1.2), -28, 16, "foliage and twigs torn", BREAK),
    F("debris.stone", "shot", 8, (0.2, 2.5), -28, 26, "small stones bouncing and settling"),
    F("debris.dirt", "shot", 6, (0.2, 2.0), -31, 16, "loose earth trickling"),
    F("debris.wood", "shot", 6, (0.2, 2.0), -29, 24, "wood fragments landing"),
    F("collapse.stone", "shot", 4, (1.5, 7), -19, 72, "masonry or rock collapse"),
    F("collapse.wood", "shot", 4, (1.5, 7), -20, 64, "tree falling, timber structure failing"),
    F("collapse.rumble", "shot", 3, (2, 9), -21, 96, "low ground rumble under a collapse"),
    F("explosion.near", "shot", 4, (1.5, 7), -13, 96, "close blast with debris", "subtitles.entity.generic.explode"),
    F("explosion.far", "shot", 4, (2, 9), -19, 240, "distant boom and roll", "subtitles.entity.generic.explode"),
    # ---- equipment ------------------------------------------------------------------------
    F("gear.cloth", "shot", 8, (0.1, 0.7), -35, 8, "clothing rustle"),
    F("gear.leather", "shot", 8, (0.1, 0.7), -34, 10, "leather creak"),
    F("gear.metal", "shot", 8, (0.1, 0.8), -33, 12, "plate armour shifting"),
    F("gear.chain", "shot", 6, (0.1, 0.8), -34, 12, "chain mail jingle"),
]

BY_ID = {f.id: f for f in FAMILIES}


def paths(family):
    """File stems (without extension) relative to assets/terraphonic/sounds."""
    group, name = family.id.split(".")
    return [f"{group}/{name}_{i + 1}" for i in range(family.count)]
