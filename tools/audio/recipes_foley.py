"""Foley, thunder, caves, footsteps, digging, debris, explosions and equipment.

usage: recipes_foley.py [family-prefix ...]        e.g. recipes_foley.py step. drip.

Every output is an explicit list of takes (source, time, length) and a processing chain; random
numbers are only used through fixed seeds, so a render is reproducible.
"""
import functools
import sys
from multiprocessing import Pool

import numpy as np

import dsp
from dsp import SR, bp, db, denoise, env, fade, hp, level, loudness, lp, make_loop, noise, resample, shelf, undb
from families import BY_ID, FAMILIES, paths

GROUPS = ("thunder", "drip", "cave", "structure", "step", "dig", "break", "debris", "collapse", "explosion", "gear")
used = []

# ---- sources --------------------------------------------------------------------------------
F = "ia/red_Footsteps_"
STONE, STONE2 = F + "2__R10-50-Footsteps_On_Hard_Stone.flac", F + "4__R27-45-Footsteps_on_Hard_Surface.flac"
WOODF, HOLLOW = F + "4__R22-31-Footsteps_Wood_Floor_with_Creaks.flac", F + "4__R19-07-Footsteps_on_wood_with_Leather.flac"
METALST = F + "4__R11-41-Walking_Up_Metal_Stairs.flac"
MUD, DEEPDIRT = F + "4__R25-21-Muddy_Footsteps_with_Bridle_Rattles.flac", F + "4__R19-19-Slow_Footsteps_Deep_Dirt.flac"
WADE, SNOWUSC = F + "2__R10-31-Walking_in_Water.flac", F + "2__R10-35-Footsteps_in_Deep_Snow.flac"
OUTDOOR, SLOWOUT = F + "2__R10-39-Outdoor_Footsteps.flac", F + "3__R11-06-Walking_Slowly_Outside.flac"
THUD, SLIDE = F + "2__R10-40-Muffled_Running_or_Jogging.flac", F + "1__R10-10-Sliding_Steps_on_Gravel.flac"
SNOW, LEAVES, LEAVES2, GRAVEL = "ia/apo_64986_75068.mp3", "ia/apo_16907_19692.mp3", "ia/apo_30121_34649.mp3", "ia/apo_59302_68062.mp3"
SNAP, SNAP2 = "ia/red_Foley_Props_4__R27-08-Snap_and_Break_Large_Stick_or_Limb.flac", "ia/red_Foley_Props_4__R27-09-Sticks_or_Bones_Break.flac"
STICKS = "ia/red_Foley_Props_4__R04-32-Wood_Sticks_Break.flac"
WALLHIT, WOODSMASH = "ia/red_Foley_Props_4__R26-22-Hitting_Objects_on_Stone_Wall_with_Breakage.flac", "ia/red_Foley_Props_4__R26-23-Smashing_Wood_on_Wall.flac"
KINDLING, SPLIT = "nps/YELLChopKindling20160913T0011.mp3", "nps/YELLSplitLogs20160913T002.mp3"
WOODMOVE, WOODHIT = "ia/red_Foley_Props_3__R22-42-Moving_Wood_Objects_in_Room.flac", "ia/red_Foley_Props_4__R22-35-Wood_Foley_-_Hollow_Flat_Surface.flac"
WOODPUT, SPLINTER = "ia/red_Foley_Props_3__R26-06-Large_Wood_Object_Put_onto_Wood_Floor.flac", "ia/red_Creaks__R27-16-Wood_Splinters_and_Creaks.flac"
CLANKS, CLANKS2 = "ia/red_Metal__R08-55-Metal_Clanks.flac", "ia/red_Metal__R27-39-Metal_Clanks_and_Hits.flac"
JINGLE, CHAINS = "ia/red_Metal__R17-14-Jingling_Metal.flac", "ia/red_Foley_Props_4__R26-19-Foley_Chains.flac"
DIRTMOVE, DIRTMOVE2 = "ia/red_Foley_Props_2__R19-20-Much_Movement_in_Dirt.flac", "ia/red_Foley_Props_3__R23-18-Movement_on_Dirt.flac"
CRUSH, CLOTH = "ia/red_Foley_Props_3__R22-38-Crush_Leaves_and_Twigs.flac", "ia/red_Foley_Props_3__R26-10-Shaking_Heavy_Cloth.flac"
SADDLE, BRIDLE = "ia/red_Foley_Props_1__R12-59-Saddle_and_Tack_Foley.flac", "ia/red_Foley_Props_1__R12-62-Bridle_and_Leather_Foley.flac"
DOORCREAK, FLOORCREAK = "ia/red_Creaks__R26-05-Very_Large_Door_Creaks.flac", "ia/red_Creaks__R29-31-Slow_Wood_Floor_Creaks.flac"
BIGCREAK = "ia/red_Foley_Props_3__R22-45-Big_Wood_Creaks.flac"
SQUEAK, SCREECH = "ia/red_Metal__R16-30-Large_Metal_Squeak.flac", "ia/red_Metal__R16-42-Metal_Scraping_and_Screeching.flac"
SCRAPE, RATTLE = "ia/red_Metal__R04-50-Metal_Scraping.flac", "ia/red_Metal__R16-43-Metal_Rattling_and_Dragging.flac"
DRAG = "ia/red_Foley_Props_1__R10-52-Large_Object_Dragged_on_Ground.flac"
STORM_A, STORM_B, STORM_C, STORM_D = "ia/apo_19025_22067.mp3", "ia/apo_41035_46829.mp3", "ia/apo_42979_49032.mp3", "ia/apo_50432_57522.mp3"
E = "ia/sse_EXPLOSIONS__EXPLReal_"
ATOM, ATOM2, ATOM3 = E + "Atom_bomb_explosion_CS_USC.flac", E + "Atom_bomb_explosion_brighter_CS_USC.flac", E + "Atomic_bomb_CHS_USC.flac"
QUAKE = "ia/red_Explosions__R29-03-Long_Rumble_for_Earthquake_or_Explosion.flac"
CRISP, DEBRIS = "ia/red_Explosions__R30-06-Big_Crisp_Explosions.flac", "ia/red_Explosions__R30-01-Large_Explosions_with_Debris.flac"
TREE_A, TREE_B = "ia/red_Nature_Rain__R22-33-Tree_Falls_and_Hits_Ground.flac", "ia/red_Nature_Rain__R22-44-Tree_Falls_and_Hits_Ground.flac"
DRIP, LAVACAVE, CAVEDRIP = "ia/apo_59212_67949.mp3", "ia/apo_51675_58977.mp3", "ia/apo_28106_32385.mp3"


@functools.lru_cache(maxsize=6)
def _decode(name, until):
    return dsp.load(name, 0, until).astype(np.float32)


def src(name, a, b):
    """Sample-accurate slice. Decodes from the start: seeking inside VBR MP3 is only approximate."""
    if name not in used:
        used.append(name)
    x = _decode(name, float(np.ceil((b + 1) / 60) * 60))
    return x[max(0, int(a * SR)):int(b * SR)].astype(np.float64)


# ---- processing blocks ----------------------------------------------------------------------
def tight(x, pre=0.005, at=0.07):
    """Move the start to just before the transient."""
    i = int(np.argmax(np.abs(x) > np.abs(x).max() * at))
    return x[max(0, i - int(pre * SR)):]


def T(name, t, d, lo=70, hi=None, dn=10, pitch=1.0, out=0.45, ctx=1.6, start=0.02, trim=True):
    """One take: denoised in context, filtered, cut, optionally repitched, fading over `out` of its length."""
    a = max(0.0, t - ctx)
    x = src(name, a, t + d + ctx)
    if dn:
        x = denoise(x, dn, floor_pct=12)
    x = hp(x, lo)
    if hi:
        x = lp(x, hi)
    x = x[max(0, int((t - a - start) * SR)):int((t - a + d) * SR)]
    if pitch != 1.0:
        x = resample(x, 1 / pitch)
    if trim:
        x = tight(x)
    return fade(x, 0.002, len(x) / SR * out)


def air(x, seed, g=-9.0, f=6500):
    """Restore the band above old tape: fresh noise that follows the 2.5-6 kHz envelope of the take."""
    e = env(bp(x, 2500, 6000), 0.004)
    n = lp(hp(noise(len(x) / SR + 0.01, seed)[:len(x)], f), 13000, 1)
    return x + n / n.std() * e * undb(g)


def rel(x, ref, gain):
    """x scaled to sit `gain` dB relative to the loudness of ref."""
    return x * undb(loudness(ref) + gain - loudness(x))


def mix(*layers):
    """Sum of (samples, offset seconds)."""
    n = max(int(o * SR) + len(x) for x, o in layers)
    y = np.zeros(n)
    for x, o in layers:
        i = int(o * SR)
        y[i:i + len(x)] += x
    return y


def thump(f, d, seed, noise_amt=0.6):
    """Soft low impact: falling sine plus low-passed noise."""
    t = np.arange(int(d * SR)) / SR
    e = np.exp(-t / (d / 5)) * np.minimum(1, t / 0.003)
    s = np.sin(2 * np.pi * (f * 0.7 * t + f * 0.3 * d / 6 * (1 - np.exp(-t * 6 / d))))
    n = lp(noise(d + 0.01, seed)[:len(t)], f * 2.5)
    return fade((s + noise_amt * n / n.std()) * e, 0.001, d * 0.4)


def drive(x, k):
    """Gentle saturation: harmonics keep very low rumbles audible on laptop speakers."""
    p = np.abs(x).max()
    return np.tanh(x / p * k) / np.tanh(k) * p


def curve(x, *pts):
    """Multiply by a smooth envelope given as (second, gain) points."""
    t = np.arange(len(x)) / SR
    k = np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
    return x * k * k * (3 - 2 * k)


def scatter(grains, d, n, seed, decay=0.4, pitch=(0.8, 1.3), gain=(-16, 0), at=0.0):
    """n grains thrown over d seconds, denser and louder at the start."""
    r = np.random.default_rng(seed)
    out = np.zeros(int((d + 1.0) * SR))
    for _ in range(n):
        t = at + min(r.exponential(decay * d), d * 0.98)
        g = resample(grains[r.integers(len(grains))], 1 / r.uniform(*pitch)) * undb(r.uniform(*gain) - 12 * t / d)
        i = int(t * SR)
        g = g[:len(out) - i]
        out[i:i + len(g)] += g
    return out[:int((d + 0.25) * SR)]


def bounces(grain, seed, n, gap, ratio, loss, pitch):
    """One object hopping: intervals shrink by `ratio`, level by `loss` dB per contact."""
    r = np.random.default_rng(seed)
    t, layers = 0.0, []
    for i in range(n):
        layers.append((resample(grain, 1 / (pitch * r.uniform(0.94, 1.06))) * undb(-loss * i * r.uniform(0.8, 1.2)), t))
        t += gap * ratio ** i * r.uniform(0.85, 1.15)
    return mix(*layers)


@functools.lru_cache(maxsize=None)
def _grains(kind):
    before = list(used)
    spec = {
        "stone": [(WALLHIT, t, 0.09, 500) for t in (7.50, 11.39, 15.28, 19.04, 24.03, 32.01, 36.67, 49.58)],
        "wood": [(WOODHIT, t, 0.13, 180) for t in (1.45, 10.03, 37.84, 47.69, 57.88, 64.63)] + [(KINDLING, t, 0.09, 180) for t in (6.39, 14.97, 20.15)],
        "grit": [(GRAVEL, t, 0.05, 900) for t in (131.21, 134.26, 161.33, 39.60, 2.61, 7.15)],
    }[kind]
    g = []
    for name, t, d, lo in spec:
        x = T(name, t, d, lo=lo, dn=12, out=0.7)
        g.append(x / np.abs(x).max())
    names = [s[0] for s in spec]
    used[:] = before
    return g, sorted(set(names))


def grains(kind):
    g, names = _grains(kind)
    for n in names:
        if n not in used:
            used.append(n)
    return g


# ---- recipes: family id -> one zero-argument callable per variant ---------------------------
R = {}


def each(fam, takes):
    R[fam] = takes


# steps
each("step.stone", [lambda a=a: air(T(STONE, *a, lo=80, out=0.6), 1, -8) for a in
                    ((5.04, .22), (13.82, .24), (30.98, .27), (13.09, .27), (4.30, .22), (7.53, .22), (17.47, .27), (28.19, .30))])
each("step.wood", [lambda a=a: air(T(WOODF, *a, lo=60, out=0.6), 2, -10) for a in
                   ((6.02, .34), (9.32, .32), (2.67, .28), (9.84, .27), (21.22, .36), (12.76, .36), (10.52, .34), (22.93, .36))])
each("step.metal", [lambda a=a: air(T(METALST, *a, lo=90, out=0.6), 3, -9) for a in
                    ((2.13, .40), (6.26, .40), (9.80, .45), (0.95, .42), (5.50, .38), (8.78, .42))])
each("step.gravel", [lambda a=a: T(GRAVEL, *a, lo=110, dn=14, out=0.5) for a in
                     ((161.33, .52), (134.26, .44), (131.21, .34), (131.83, .34), (159.03, .55), (132.36, .50), (56.97, .50), (95.85, .43))])
each("step.snow", [lambda a=a, i=i: air(T(SNOWUSC, *a, lo=110, dn=12, out=0.45), 40 + i, -8, 5500) for i, a in
                   enumerate(((4.89, .60), (14.36, .60), (47.54, .60), (10.63, .60), (33.34, .60), (43.59, .60), (29.44, .60), (15.42, .60)))])
each("step.leaves", [lambda a=a: T(a[0], a[1], a[2], lo=130, dn=14, out=0.45) for a in
                     ((LEAVES, 12.17, .38), (LEAVES, 14.08, .55), (LEAVES, 28.21, .36), (LEAVES, 24.61, .38), (LEAVES2, 3.19, .31),
                      (LEAVES2, 6.82, .36), (LEAVES2, 20.66, .60), (LEAVES2, 5.04, .36))])


def grass(t, d, th, i, wet=None):
    swish = air(T(OUTDOOR, t, d, lo=350, dn=12, out=0.5), 60 + i, -10)
    foot = rel(T(THUD, th, .24, lo=60, hi=900, out=0.6), swish, -4)
    if wet is None:
        return mix((swish, 0), (foot, 0.004))
    sq = rel(T(MUD, wet, .30, lo=300, hi=5200, pitch=1.25, out=0.6), swish, -1)
    return mix((lp(swish, 5200, 1) * undb(-3), 0), (foot, 0.004), (sq, 0.02 + 0.004 * i))


GRASS = ((22.04, .31), (21.18, .30), (2.44, .28), (16.54, .32), (10.34, .45), (15.18, .42), (7.54, .37), (5.20, .30))
THUDS = (13.28, 5.57, 18.34, 11.06, 4.26, 14.21, 6.19, 16.77)
MUDS = ((12.79, .34), (30.17, .38), (23.71, .40), (17.64, .36), (10.37, .46), (29.55, .45), (22.98, .40), (21.52, .40))
each("step.grass", [lambda a=a, th=th, i=i: grass(*a, th, i) for i, (a, th) in enumerate(zip(GRASS, THUDS))])
each("step.grass_wet", [lambda a=a, th=th, i=i, m=m: grass(*a, th, i, m[0]) for i, (a, th, m) in enumerate(zip(GRASS[3:] + GRASS[:3], THUDS[::-1], MUDS))])
each("step.dirt", [lambda a=a, th=th, i=i: mix((air(T(SLOWOUT, *a, lo=90, out=0.55), 80 + i, -12), 0),
                                              (T(THUD, th, .24, lo=55, hi=700, out=0.6) * 0.5, 0.0)) for i, (a, th) in
                   enumerate(zip(((14.69, .30), (17.68, .36), (16.04, .27), (16.93, .32), (11.79, .34), (11.14, .32), (2.44, .34), (9.78, .36)), THUDS[2:] + THUDS[:2]))])


def mud(t, d, i):
    x = T(MUD, t, d, lo=80, hi=6200, dn=12, out=0.5)
    low = rel(T(MUD, t, d, lo=80, hi=1400, dn=12, pitch=0.72, out=0.5), x, -2)       # suction, slowed copy underneath
    return mix((x, 0), (low, 0.03))


each("step.mud", [lambda a=a, i=i: mud(*a, i) for i, a in enumerate(MUDS)])


def sand(t, d, i):
    x = T(DEEPDIRT, t, d, lo=90, hi=3800, dn=12, out=0.55)
    n = bp(noise(len(x) / SR + 0.01, 100 + i)[:len(x)], 900, 7000, 1)
    return x + n / n.std() * env(x, 0.03) * 0.45


each("step.sand", [lambda a=a, i=i: sand(*a, i) for i, a in
                   enumerate(((1.51, .40), (7.01, .40), (9.13, .40), (18.26, .40), (19.86, .40), (22.66, .40), (21.45, .40), (3.03, .38)))])
each("step.water", [lambda a=a, i=i: air(T(WADE, *a, lo=140, dn=14, out=0.4), 120 + i, -8) for i, a in
                    enumerate(((1.89, .55), (18.41, .55), (10.79, .60), (26.09, .55), (21.14, .60), (12.02, .66), (19.88, .58), (27.51, .55)))])
each("step.twig", [lambda a=a: T(a[0], a[1], a[2], lo=250, dn=12, pitch=a[3], out=0.6) for a in
                   ((SNAP2, 1.78, .16, 1.15), (SNAP2, 2.76, .16, 1.0), (SNAP2, 4.03, .16, 1.2), (STICKS, 3.38, .20, 1.25), (SNAP, 5.36, .16, 1.35))])


# digging and breaking
def pick(t, metal, i):
    hit = T(WALLHIT, t, .34, lo=90, dn=12, out=0.7)
    tink = rel(T(CLANKS2, metal, .16, lo=1400, dn=10, pitch=1.3, out=0.8), hit, -9)
    chips = scatter(grains("stone"), .28, 5, 200 + i, pitch=(1.8, 3.0), gain=(-30, -20), at=0.05)
    return mix((hit, 0), (tink, 0), (rel(thump(110, .14, i), hit, -8), 0), (chips * np.abs(hit).max(), 0))


each("dig.stone", [lambda a=a, i=i: pick(*a, i) for i, a in
                   enumerate(((7.50, 2.45), (11.39, 4.56), (15.28, 5.12), (24.03, 14.36), (32.01, 13.99), (49.58, 19.69)))])
each("dig.wood", [lambda a=a, i=i: mix((T(a[0], a[1], a[2], lo=80, dn=8, out=0.6), 0),
                                       (rel(T(WOODPUT, a[3], .22, lo=60, hi=1200, dn=12, out=0.7), T(a[0], a[1], a[2], lo=80, dn=8, out=0.6), -5), 0.001)) for i, a in
                  enumerate(((KINDLING, 11.26, .22, 54.37), (KINDLING, 14.48, .22, 30.41), (KINDLING, 4.00, .24, 26.16),
                             (KINDLING, 28.65, .22, 18.91), (SPLIT, 2.35, .28, 50.05), (SPLIT, 18.51, .28, 72.93)))])


def soil(t, d, th, i, long=False):
    x = air(T(DEEPDIRT if not long else DIRTMOVE, t, d, lo=120, dn=12, out=0.5), 230 + i, -11)
    foot = rel(T(THUD, th, .26, lo=50, hi=600, pitch=0.8, out=0.6), x, -3)
    crumbs = scatter(grains("grit"), d * (1.4 if long else 0.9), 34 if long else 14, 240 + i, pitch=(0.5, 0.9), gain=(-26, -12), at=0.04)
    crumbs = rel(lp(crumbs, 3800), x, -7)
    return mix((x, 0), (foot, 0), (crumbs, 0.02))


each("dig.soil", [lambda a=a, i=i: soil(*a, THUDS[i], i) for i, a in
                  enumerate(((2.61, .38), (0.86, .38), (13.92, .38), (13.19, .40), (17.35, .40), (4.61, .42)))])
each("break.soil", [lambda a=a, i=i: soil(*a, THUDS[i + 2], 20 + i, True) for i, a in
                    enumerate(((0.94, .50), (6.35, .60), (1.39, .55), (4.11, .50), (5.82, .55)))])


def crumble(t, slide, i):
    hit = T(WALLHIT, t, .45, lo=70, dn=12, pitch=0.78, out=0.7)
    p = np.abs(hit).max()
    rub = rel(T(SLIDE, slide[0], slide[1], lo=250, dn=10, pitch=0.85, out=0.7), hit, -9)
    bits = scatter(grains("stone"), 1.1, 26, 300 + i, decay=0.33, pitch=(0.9, 2.2), gain=(-24, -8), at=0.05) * p
    return mix((hit, 0), (rel(thump(75, .30, 30 + i), hit, -5), 0), (rub, 0.06), (bits, 0))


each("break.stone", [lambda a=a, i=i: crumble(*a, i) for i, a in
                     enumerate(((19.04, (16.80, .40)), (36.67, (12.85, .45)), (51.74, (24.76, .30)), (38.76, (11.51, .50)), (11.39, (22.12, .35))))])


def splinter(t, d, smash, i):
    snap = T(SNAP, t, d, lo=90, dn=12, out=0.5)
    body = rel(T(WOODSMASH, smash, .35, lo=70, dn=12, out=0.6), snap, -3)
    bits = scatter(grains("wood"), .7, 9, 330 + i, pitch=(1.0, 1.9), gain=(-26, -14), at=0.12) * np.abs(snap).max()
    return mix((snap, 0), (body, 0.012), (bits, 0))


each("break.wood", [lambda a=a, i=i: splinter(*a, i) for i, a in
                    enumerate(((0.34, .55, 5.63), (3.27, .55, 16.87), (6.53, .60, 2.54), (9.79, .60, 20.74), (13.13, .60, 13.89)))])
each("break.leaves", [lambda a=a, i=i: mix((air(T(CRUSH, a[0], a[1], lo=250, dn=12, pitch=a[2], out=0.5, start=0), 350 + i, -7), 0),
                                           (rel(T(SNAP2, a[3], .14, lo=400, dn=12, pitch=1.5, out=0.7), T(CRUSH, a[0], a[1], lo=250, dn=12, start=0), -6), 0.05 + .03 * i)) for i, a in
                      enumerate(((12.86, .55, 1.1, 1.78), (9.70, .60, 1.05, 2.76), (10.22, .60, 1.15, 4.03), (14.85, .60, 1.05, 2.12), (15.42, .60, 1.1, 2.76)))])


# debris
def stones(i):
    g, r = grains("stone"), np.random.default_rng(400 + i)
    layers = []
    for k in range(3 + i % 3):
        layers.append((bounces(g[(i * 3 + k) % len(g)], 410 + 10 * i + k, 4 + (k + i) % 3, r.uniform(.13, .24), .68, 5, r.uniform(.9, 1.9)) * undb(-4 * k), r.uniform(.05, .16) * k * 2))
    layers.append((lp(scatter(grains("grit"), .9, 22, 420 + i, pitch=(.7, 1.3), gain=(-30, -16)), 7000), 0.05))
    return mix(*layers)


each("debris.stone", [lambda i=i: stones(i) for i in range(8)])
each("debris.dirt", [lambda i=i: mix((lp(scatter(grains("grit"), .8 + .1 * i, 90, 440 + i, decay=.36, pitch=(.45, 1.0), gain=(-22, -4)), 4200), 0),
                                     (rel(T(DIRTMOVE2, a[0], a[1], lo=200, hi=4200, dn=12, out=0.6), grains("grit")[0], -10), 0)) for i, a in
                     enumerate(((8.68, .7), (9.62, .65), (20.40, .5), (13.05, .55), (15.50, .4), (17.39, .5)))])


def boards(i):
    g, r = grains("wood"), np.random.default_rng(460 + i)
    layers = [(bounces(g[(i * 2 + k) % len(g)], 470 + 10 * i + k, 3 + (k + i) % 3, r.uniform(.12, .22), .66, 5, r.uniform(.75, 1.35)) * undb(-3 * k), r.uniform(.07, .18) * k) for k in range(3 + i % 2)]
    move = T(WOODMOVE, (5.28, 13.80, 24.10, 8.07, 18.28, 22.32)[i], .5, lo=120, dn=12, out=0.6)
    return mix(*layers, (move / np.abs(move).max() * 0.35, 0.03))


each("debris.wood", [lambda i=i: boards(i) for i in range(6)])


# collapses
def rubble(t, d, i, slow=1.0):
    x = T(DEBRIS, t, d, lo=45, hi=6500, dn=10, pitch=slow, out=0.5)
    p = np.abs(x).max()
    n = len(x) / SR
    g = grains("stone")
    big = scatter(g, n * .8, 30, 500 + i, decay=.45, pitch=(.35, .8), gain=(-22, -7), at=.08) * p
    small = scatter(g, n * .95, 60, 520 + i, decay=.5, pitch=(.8, 2.0), gain=(-32, -15), at=.15) * p
    return mix((x, 0), (big, 0), (small, 0))


each("collapse.stone", [lambda a=a, i=i: rubble(*a, i) for i, a in enumerate(((7.75, 4.0), (20.35, 5.2), (14.3, 5.0), (33.1, 5.2)))])


def tree(name, t, d, pitch, i):
    x = air(T(name, t, d, lo=50, dn=10, pitch=pitch, out=0.25, trim=False), 540 + i, -10)
    p = np.abs(x).max()
    crack = T(SPLINTER, (3.84, 40.75, 58.66, 43.31)[i], .6, lo=120, dn=12, pitch=0.85, out=0.5)
    impact = int(np.argmax(env(lp(x, 400), .15))) / SR
    return mix((x, 0), (crack / np.abs(crack).max() * p * .55, 0.0), (thump(48, .9, 550 + i) * p * .30, max(0, impact - .1)),
               (scatter(grains("wood"), 1.0, 10, 560 + i, pitch=(.6, 1.2), gain=(-24, -12)) * p, impact + .15))


each("collapse.wood", [lambda a=a, i=i: tree(*a, i) for i, a in
                       enumerate(((TREE_A, 5.0, 5.4, 1.0), (TREE_B, 7.6, 5.9, 1.0), (TREE_A, 18.3, 5.4, .86), (TREE_B, 19.0, 5.7, 1.18)))])


def rumble(name, t, d, pts, hi, slow, i, k=2.0):
    x = src(name, t, t + d)
    x = resample(lp(hp(x, 30), hi), slow)
    return fade(drive(curve(dsp.flatten(x, .6, 1.5), *pts), k), .05, .8)


each("collapse.rumble", [lambda a=a, i=i: rumble(*a, i) for i, a in enumerate((
    (QUAKE, 2.0, 5.0, ((0, 0), (.25, 1), (2, .8), (6, 0)), 420, 1.2),
    (ATOM2, 9.0, 6.0, ((0, 0), (.4, 1), (2.6, .7), (6.6, 0)), 380, 1.1),
    (ATOM3, 2.0, 6.5, ((0, 0), (.3, 1), (3, .75), (7.6, 0)), 340, 1.2)))])
each("cave.rumble", [lambda a=a, i=i: rumble(*a, i) for i, a in enumerate((
    (ATOM, 34.0, 7.5, ((0, 0), (3, 1), (5, .8), (9.7, 0)), 190, 1.3),
    (ATOM2, 26.0, 8.0, ((0, 0), (2, .9), (6, 1), (10.4, 0)), 170, 1.3),
    (QUAKE, 9.0, 8.0, ((0, 0), (4, 1), (6.5, .7), (11.2, 0)), 200, 1.4),
    (ATOM3, 10.0, 6.0, ((0, 0), (1.8, 1), (4, .6), (8.4, 0)), 160, 1.4)))])


# caves
def grind(t, d, slow, i):
    r = np.random.default_rng(600 + i)
    x = resample(denoise(src(DRAG, t, t + d), 8), slow)
    x = lp(hp(x, 45), 2200, 1)
    n, k = len(x), max(4, int(len(x) / SR * 5))
    jerk = np.interp(np.arange(n), np.linspace(0, n, k), np.concatenate([[0], r.uniform(.15, 1, k - 2), [0]]))
    hit = T(WALLHIT, (24.03, 32.01, 15.28, 7.50, 49.58)[i], .5, lo=60, hi=1800, dn=12, pitch=.45, out=.7)
    x = x * jerk ** 1.5
    settle = hit / np.abs(hit).max() * np.abs(x).max()
    return mix((x, 0), (settle * .7, n / SR * .82), (scatter(grains("stone"), .9, 8, 620 + i, pitch=(.6, 1.2), gain=(-30, -16)) * np.abs(x).max(), n / SR * .85))


each("cave.rockshift", [lambda a=a, i=i: grind(*a, i) for i, a in enumerate(((3.0, 1.2, 1.8), (9.0, 1.8, 1.7), (15.0, .9, 2.0), (24.0, 1.5, 1.6), (34.0, 2.0, 1.9)))])


def pebbles(i):
    g, r = grains("stone"), np.random.default_rng(640 + i)
    t, layers = 0.0, []
    for k in range(2 + i % 3):
        layers.append((bounces(g[(i + 3 * k) % len(g)], 650 + 10 * i + k, 3 + (i + k) % 4, r.uniform(.12, .30), .72, 4, r.uniform(1.1, 2.4)) * undb(-r.uniform(0, 7) * (k > 0)), t))
        t += r.uniform(.12, .45)
    return mix(*layers)


each("cave.pebbles", [lambda i=i: pebbles(i) for i in range(8)])


def moan(name, t, d, slow, hi, i):
    x = resample(denoise(src(name, t, t + d), 10), slow)
    x = lp(hp(x, 50), hi)
    n = len(x) / SR
    breath = bp(noise(n + .01, 660 + i, 1)[:len(x)], 90, 420, 1)
    x = x / x.std() + .22 * breath / breath.std()
    return fade(curve(x, (0, 0), (n * .38, 1), (n * .6, .85), (n, 0)), .3, 1.0)


W = "ia/red_Nature_Wind__"
each("cave.moan", [lambda a=a, i=i: moan(*a, i) for i, a in enumerate((
    ("ia/sse_WIND__WINDTonl_Eerie_wind_strong_whistling_very_tonal_CS_USC.flac", 9.0, 3.4, 2.4, 650),
    (W + "R22-12-Eerie_Whistling_Wind.flac", 1.5, 3.0, 2.8, 700),
    ("ia/sse_WIND__WINDDsgn_Eerie_wind_mainly_oscillating_tones_magic_CS_USC.flac", 23.0, 3.0, 3.0, 600),
    (W + "R27-28-Big_Cold_Winter_Wind.flac", 51.0, 4.0, 2.6, 520)))])


def drone(name, t, d, hi, tones, i, slow=1.0):
    """Two decorrelated halves of a real recording under four slowly breathing resonances."""
    n = int(d * SR)
    ch = []
    for c in range(2):
        a = src(name, t + c * 5.0, t + c * 5.0 + d / slow + .5)
        a = lp(hp(resample(a, slow) if slow != 1 else a, 38), hi)[:n]
        y = dsp.flatten(a / a.std(), .8, 2.0)
        for k, f in enumerate(tones):
            w = bp(noise(d + .1, 700 + 40 * i + 10 * c + k)[:n], f * .965, f * 1.035)
            am = .6 + .4 * np.sin(2 * np.pi * (np.arange(n) / SR * (.045 + .017 * k) + .13 * k + .21 * c))
            y = y + w / w.std() * am * (.75, .6, .45, .3)[k]
        b = lp(noise(d + .1, 720 + 40 * i + c, 2)[:n], 160)
        ch.append(y + .7 * hp(b, 35) / b.std())
    x = np.stack(ch, 1)
    m = x.mean(axis=1, keepdims=True)
    return make_loop(x + .25 * m, 4.0)


each("cave.drone", [lambda a=a, i=i: drone(*a, i) for i, a in enumerate((
    ("nps/050101NorrisGeyserBasinPorcelainBasinOverlookingHurricaneVentBinaural0101.mp3", 34.0, 26.0, 360, (61, 92, 138, 207)),
    ("ia/apo_44627_50724.mp3", 30.0, 28.0, 300, (55, 82, 110, 165)),
    (QUAKE, 1.0, 24.0, 420, (49, 73, 98, 185), )))])
R["cave.drone"][2] = lambda: drone(QUAKE, 1.0, 24.0, 300, (49, 73, 98, 185), 2, 2.0)


def draft(name, t, d, tones, i):
    x = denoise(src(name, t, t + d), 6)
    x = lp(hp(x, 70), 1500, 1)
    x = dsp.flatten(x / x.std(), .7, 1.5)
    for k, f in enumerate(tones):
        w = bp(x, f * .93, f * 1.07)
        x = x + w * 1.1
    return make_loop(x, 2.5)


each("cave.draft", [lambda: draft(W + "R22-15-Noisy_Dull_Wind.flac", 26.0, 16.5, (210, 335), 0),
                    lambda: draft(W + "R22-11-Blustery_Wind_Loop.flac", 20.0, 17.5, (165, 410), 1)])

# drips
each("drip.cave", [lambda a=a: T(a[0], a[1], a[2], lo=220, dn=16, pitch=a[3], out=0.6) for a in
                   ((DRIP, 95.50, .42, 1.0), (DRIP, 112.17, .42, 1.18), (DRIP, 62.43, .42, .88), (DRIP, 175.27, .45, 1.08), (DRIP, 20.06, .45, .95),
                    (DRIP, 173.17, .50, 1.3), (CAVEDRIP, 103.64, .50, .88), (CAVEDRIP, 73.59, .55, 1.16), (DRIP, 46.53, .42, .92), (DRIP, 77.38, .45, 1.12))])
each("drip.stone", [lambda a=a: T(LAVACAVE, a[0], a[1], lo=700, dn=18, pitch=a[2], out=0.7) for a in
                    ((102.92, .12, .8), (105.39, .10, .9), (44.73, .10, .75), (76.80, .12, .85), (111.32, .10, .8), (17.16, .10, .7), (27.26, .12, .9), (24.79, .10, .8))])


def leafdrop(t, i):
    tick = tight(T(LAVACAVE, t, .08, lo=500, hi=4500, dn=18, pitch=.45, out=0.7), .003, .5)
    return mix((tick / np.abs(tick).max(), 0), (thump(215 + 23 * i, .09, 740 + i, 1.2) * .28, 0.001))


each("drip.leaf", [lambda t=t, i=i: leafdrop(t, i) for i, t in enumerate((65.09, 44.73, 27.26, 102.92, 105.39, 17.16, 111.32, 86.37))])

# structures
each("structure.wood_creak", [lambda a=a: air(T(a[0], a[1], a[2], lo=90, dn=14, pitch=a[3], out=0.35, start=.05), 760, -14) for a in
                              ((DOORCREAK, 37.35, 1.05, .85), (DOORCREAK, 34.54, 1.0, .85), (DOORCREAK, 10.50, .85, .8), (FLOORCREAK, 7.32, 1.2, .8),
                               (FLOORCREAK, 5.41, 1.1, .85), (BIGCREAK, 67.40, .95, .9), (BIGCREAK, 56.88, .80, .85), (DOORCREAK, 41.89, .85, .75))])
each("structure.metal", [lambda a=a: lp(T(a[0], a[1], a[2], lo=80, dn=14, pitch=a[3], out=0.5, start=.04), 4200, 1) for a in
                         ((SQUEAK, 1.75, .62, .45), (SCREECH, 39.55, 1.30, .6), (CLANKS, 1.14, .85, .5), (SCRAPE, 3.10, .72, .45), (RATTLE, 44.58, .70, .55))])
each("structure.chain", [lambda a=a: T(CHAINS, a[0], a[1], lo=500, hi=9500, dn=12, pitch=.8, out=0.5) for a in ((5.86, .75), (8.24, .7), (23.97, .75), (12.82, .9))])

# equipment
each("gear.cloth", [lambda t=t: T(CLOTH, t, .42, lo=180, hi=7000, dn=12, out=0.5) for t in (6.06, 9.02, 13.58, 14.18, 7.81, 59.63, 69.32, 61.76)])
each("gear.leather", [lambda a=a: air(T(a[0], a[1], a[2], lo=150, dn=12, out=0.5), 780, -14) for a in
                      ((SADDLE, 37.90, .30), (SADDLE, 40.68, .28), (SADDLE, 46.19, .30), (SADDLE, 36.41, .34), (SADDLE, 37.38, .36), (SADDLE, 5.90, .32), (SADDLE, 39.81, .34), (SADDLE, 19.42, .34))])
each("gear.metal", [lambda a=a: lp(T(a[0], a[1], a[2], lo=220, dn=12, pitch=a[3], out=0.65), 6000, 1) for a in
                    ((CLANKS, 5.51, .34, .8), (CLANKS, 8.51, .30, .8), (CLANKS, 7.11, .30, .75), (CLANKS, 3.25, .30, .85), (CLANKS, 4.87, .34, .8),
                     (JINGLE, 7.63, .45, 1.0), (JINGLE, 14.43, .45, 1.0), (JINGLE, 11.00, .36, 1.0))])
each("gear.chain", [lambda a=a: T(CHAINS, a[0], a[1], lo=900, hi=10000, dn=12, pitch=a[2], out=0.55) for a in
                    ((10.07, .34, 1.1), (20.99, .30, 1.2), (37.74, .34, 1.05), (25.66, .32, 1.15), (34.05, .32, 1.1), (43.98, .32, 1.0))])


# explosions and thunder
def crackle(d, n, seed, lo=700):
    """Tearing onset: a burst of tiny shock fronts, dense at first."""
    r = np.random.default_rng(seed)
    y = np.zeros(int((d + .1) * SR))
    for _ in range(n):
        i, w = int(min(r.exponential(d * .3), d) * SR), int(r.uniform(.0004, .003) * SR)
        y[i:i + w] += np.linspace(1, -1, w) * r.uniform(.2, 1) * np.exp(-i / SR / (d * .45))
    return hp(y, lo)


def blast(name, t, d, i, debris=20):
    x = T(name, t, d, lo=32, dn=8, out=.55)
    p = np.abs(x).max()
    boom = lp(noise(1.4, 800 + i, 2), 110)
    boom = drive(boom / np.abs(boom).max() * np.exp(-np.arange(len(boom)) / SR / .33), 2.5)
    snap = crackle(.12, 70, 810 + i)
    bits = scatter(grains("stone"), min(d, 3.5) * .85, debris, 820 + i, decay=.45, pitch=(.5, 1.7), gain=(-34, -17), at=.45)
    return mix((drive(x, 2.2), 0), (fade(boom, .002, .4) * p * .8, 0), (snap / np.abs(snap).max() * p * .55, 0), (bits * p, 0))


each("explosion.near", [lambda a=a, i=i: blast(*a, i) for i, a in enumerate((
    (CRISP, 3.25, 4.5), (CRISP, 9.90, 4.5), (E + "Large_explosion_with_debris_CS_USC.flac", .05, 5.0), (E + "Violent_explosion_and_debris_2_takes_CHS_USC.flac", 12.6, 5.5)))])


def distant(name, t, d, hi, slow, dn=8, k=2.0, attack=.02):
    x = src(name, max(0, t - 1.0), t + d + .5)
    if dn:
        x = denoise(x, dn, floor_pct=10)
    x = x[int(min(1.0, t) * SR):][:int(d * SR)]
    x = lp(lp(hp(x, 30), hi, 1), hi * 2.2)
    x = resample(x, slow) if slow != 1 else x
    return fade(drive(x, k), attack, len(x) / SR * .4)


each("explosion.far", [lambda a=a: distant(*a) for a in (
    (E + "Single_heavy_explosions_2_CS_USC.flac", .05, 4.4, 420, 1.45), (E + "Heavy_explosion_with_reverberation_CS_USC.flac", .25, 5.6, 380, 1.3),
    (E + "Atomic_bomb_explosion_then_rumble_CS_USC.flac", .05, 7.5, 350, 1.1), (E + "Land_explosion_CS_USC.flac", .05, 6.0, 450, 1.25))])


def strike(name, t, d, dn, tear, i):
    x = src(name, t - 1.0, t + d + .5)
    x = denoise(x, dn, floor_pct=10) if dn else x
    x = hp(x[int(SR):][:int(d * SR)], 30)
    y = drive(x, 2.6)
    p = np.abs(y).max()
    c = crackle(.55, 260, 840 + i, 900)
    return fade(mix((y, 0), (lp(c, 9000, 1) / np.abs(c).max() * p * tear, 0)), .003, d * .4)


each("thunder.near", [lambda a=a, i=i: strike(*a, i) for i, a in enumerate((
    (STORM_A, 6.85, 11.5, 0, .35), (STORM_B, 98.48, 11.0, 14, .55), (STORM_B, 202.92, 10.5, 14, .55)))])
each("thunder.mid", [lambda a=a: distant(*a, k=2.4) for a in (
    (STORM_A, 58.7, 11.5, 2600, 1, 0), (STORM_A, 119.1, 13.0, 2600, 1, 0), (STORM_A, 191.9, 11.5, 2600, 1, 0), (STORM_D, 38.2, 12.5, 2200, 1, 12))])
each("thunder.far", [lambda a=a: distant(*a, 10, attack=.35) for a in (
    (STORM_C, 4.0, 14.0, 520, 1), (STORM_C, 99.2, 15.0, 480, 1), (STORM_C, 200.3, 15.0, 520, 1), (STORM_C, 269.4, 14.5, 480, 1), (STORM_D, .6, 13.5, 600, 1))])


# ---- rendering ------------------------------------------------------------------------------
# dsp.load() reads mono files 3 dB low (ffmpeg's mono-to-stereo pan law). Aiming 1.5 dB above the nominal
# target keeps every file inside validate.py's tolerance whether or not the loader compensates for that.
MONO_TRIM = 1.5
SLOW_START = ("thunder", "cave.rumble", "cave.moan", "cave.rockshift", "collapse", "explosion.far")


# Where a take is considered to start, as a fraction of its peak: footfalls must speak at once.
ONSET = {"step": .16, "dig": .16, "drip": .25, "step.sand": .38, "step.mud": .35, "step.gravel": .35, "step.snow": .3, "step.leaves": .3, "step.water": .3}


def finish(fam, x):
    f = BY_ID[fam]
    if f.kind == "shot":
        if not fam.startswith(SLOW_START):
            x = tight(x, .005, ONSET.get(fam, ONSET.get(fam.split(".")[0], .08)))
        a, b = f.seconds
        x = x[:int(b * 1.1 * SR)]
        x = fade(x, .002, min(.35 * len(x) / SR, 1.5))
        if len(x) < a * SR:
            x = np.pad(x, (0, int(a * SR) + 64 - len(x)))
    x = x - x.mean(axis=0)
    target = f.rms + (MONO_TRIM if x.ndim == 1 else 0)
    for _ in range(8):
        y = level(x, target)
        if abs(loudness(y) - target) < .5:
            break
        x = y
    return fade(y, .001, .004) if f.kind == "shot" else y


def job(a):
    fam, i, stem = a
    used.clear()
    y = finish(fam, R[fam][i]())
    dsp.save(stem, y, quality=5 if y.ndim == 1 and len(y) < 2 * SR else 4, sources=list(used))
    return stem, dsp.PROVENANCE[stem]


def main(prefixes):
    jobs = [(f.id, i, stem) for f in FAMILIES if f.id.split(".")[0] in GROUPS and (not prefixes or any(f.id.startswith(p) for p in prefixes))
            for i, stem in enumerate(paths(f))]
    for f in {j[0] for j in jobs}:
        assert len(R[f]) == BY_ID[f].count, f
    with Pool(2) as pool:
        for stem, names in pool.imap(job, jobs, chunksize=4):
            dsp.PROVENANCE[stem] = names
    dsp.write_provenance("foley")
    print(len(jobs), "rendered")


if __name__ == "__main__":
    main(sys.argv[1:])
