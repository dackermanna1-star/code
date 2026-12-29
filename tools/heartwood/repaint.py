"""Fixed-layout assets: remaining blocks, and every mob, chest, bed, boat and sign."""
import os
from mats import *
from reg import REG, put, Anim
from wood import WOOD
from terrain import STONE
import guide, structure

VM = structure.vanilla_meta(os.environ.get('MC_JAR')); ALL = lambda L: np.ones(L.shape[:2], bool)
def go(name, **k):
    an = VM.get(name, {}).get('animation')
    if an is None: return guide.repaint(name, **k)
    v = guide.vanilla(name); h, w = v.shape[:2]; fh = an.get('height', min(w, h)); m = dict(an)
    if 'height' in m: m['height'] *= 2
    if 'width' in m: m['width'] *= 2
    return Anim([guide.repaint(name, src=v[y:y + fh], **k) for y in range(0, h, fh)], **m)

SKIP = ('block/destroy_stage_', 'block/debug')          # crack overlay must stay neutral
for n in guide.vanilla_names():
    if not n.startswith('block/') or n in REG or n.startswith(SKIP): continue
    k = dict(sigma=.06, sat=1.0, con=1.04); b = n[6:]
    if b.endswith('_shelf'): k.update(ramps=[(ALL, WOOD[b[:-6]])], mat='wood')
    elif any(t in b for t in ('smoker', 'blast', 'dispenser', 'dropper', 'piston_side', 'piston_bottom', 'observer', 'stonecutter', 'lodestone')): k['mat'] = 'stone'
    elif any(t in b for t in ('lectern', 'loom', 'cartography', 'fletching', 'composter', 'jukebox', 'note_block', 'beehive', 'piston_top')): k['mat'] = 'wood'
    put(n, lambda n=n, k=k: go(n, **k))

FAM = [  # path fragment -> material, strength
    ('sheep_wool', 'wool', .05), ('entity/sheep', 'shortfur', .03), ('entity/pig/', 'skin', .026), ('entity/cow/', 'fur', .036), ('entity/chicken', 'feather', .035), ('entity/parrot', 'feather', .04),
    ('entity/wolf', 'fur', .04), ('entity/cat', 'fur', .036), ('entity/fox', 'fur', .04), ('entity/rabbit', 'fur', .034), ('entity/horse', 'shortfur', .028), ('entity/llama', 'wool', .034), ('entity/camel', 'shortfur', .03), ('entity/goat', 'fur', .04), ('entity/panda', 'fur', .036), ('entity/bear', 'fur', .032),
    ('entity/bat', 'fur', .036), ('entity/hoglin', 'fur', .036), ('entity/sniffer', 'fur', .04), ('entity/bee', 'fur', .036), ('entity/armadillo', 'scale', .03), ('entity/fish', 'scale', .03), ('entity/turtle', 'scale', .03), ('entity/guardian', 'scale', .034), ('entity/silverfish', 'scale', .034), ('entity/endermite', 'scale', .034), ('entity/enderdragon/dragon', 'scale', .03), ('entity/nautilus', 'scale', .024), ('entity/strider', 'fur', .034),
    ('entity/creeper', 'rot', .034), ('entity/zombie', 'rot', .03), ('entity/skeleton', 'bone', .034), ('entity/wither', 'bone', .034), ('entity/spider', 'fur', .04), ('entity/enderman', 'skin', .02), ('entity/phantom', 'skin', .026), ('entity/warden', 'stone', .03), ('entity/ghast', 'skin', .02), ('entity/piglin', 'skin', .026), ('entity/blaze', 'metal', .03), ('entity/slime', 'slime', .035),
    ('entity/villager', 'cloth', .026), ('entity/illager', 'cloth', .028), ('entity/witch', 'cloth', .028), ('entity/wandering', 'cloth', .026), ('entity/iron_golem', 'stone', .03), ('entity/copper_golem', 'metal', .03), ('entity/snow_golem', 'skin', .022), ('entity/dolphin', 'skin', .02), ('entity/squid', 'skin', .026), ('entity/axolotl', 'skin', .02), ('entity/frog', 'skin', .026),
    ('entity/chest/', 'wood', .03), ('entity/boat', 'wood', .03), ('entity/chest_boat', 'wood', .03), ('entity/signs', 'wood', .026), ('entity/armorstand', 'woodv', .026), ('entity/bed', 'cloth', .026), ('entity/minecart', 'metal', .024), ('_saddle/', 'leather', .03), ('entity/equipment', 'metal', .022)]
EYES = ('eyes', 'emissive', 'bioluminescent', 'heart', 'pulsating', 'beam', 'experience_orb', 'end_portal', 'riptide', '_glow', 'charging', 'wind')
OUT = ('entity/player', 'entity/banner', 'entity/shield', 'entity/banner_base', 'entity/end_portal')          # default skins and heraldic masks stay as Mojang ships them
for n in guide.vanilla_names():
    if not n.startswith('entity/') or n.startswith(OUT) or n in REG: continue
    k = dict(sigma=.07, sat=1.02, con=1.08, step=.03)
    if any(e in n for e in EYES): k = dict(sigma=.04, sat=1.0, con=1.0)
    else:
        for f, m, a in FAM:
            if f in n: k.update(mat=m, amt=a); break
    if any(t in n for t in ('leather', 'wolf_collar', 'armadillo_scute_overlay', 'sheep')): k.update(sat=1.0)
    put(n, lambda n=n, k=k: go(n, **k))
