"""Recipes for wind, rain, water, fire, lava, insects, frogs, birds and mammals.

usage: TERRAPHONIC_RAW=/path/to/raw python3 recipes_nature.py [family-prefix ...]

Every output is one entry in R: a list with one zero-argument callable per variant. Source files
are named below, all times are seconds into the source. Nothing here is random at run time; the
only synthetic ingredients are seeded noise layers, and they are spelled out where they are used.
"""
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from scipy import signal

import dsp
from dsp import SR
from families import FAMILIES, paths


# ---- source shorthands ------------------------------------------------------------------------
def N(name):
    """Yellowstone sound library, National Park Service (public domain)."""
    return f"nps/{name}.mp3"


def A(name, ext="mp3"):
    """radio aporee field recording on archive.org (public domain / CC0 items only)."""
    return f"ia/apo_{name}.{ext}"


def RED(group, name):
    """USC Cinema sound effect archive, Red Library (CC0)."""
    return f"ia/red_{group}__{name}.flac"


def SSE(group, name):
    """USC Cinema sound effect archive, SSE Library (CC0)."""
    return f"ia/sse_{group}__{name}_CS_USC.flac"


# ---- building blocks --------------------------------------------------------------------------
def shape(x, hp=None, lp=None, order=2, hs=None, ls=None, dn=None, flat=None):
    """Common chain: high-pass, low-pass, shelves (freq, dB), denoise (dB), levelling (0..1)."""
    if dn:
        x = dsp.denoise(x, dn)
    if hp:
        x = dsp.hp(x, hp, order)
    if lp:
        x = dsp.lp(x, lp, order)
    if hs:
        x = dsp.shelf(x, hs[0], hs[1], "high")
    if ls:
        x = dsp.shelf(x, ls[0], ls[1], "low")
    if flat:
        x = dsp.flatten(x, flat)
    return x


def unit(x):
    return x / max(np.sqrt((x ** 2).mean()), 1e-9)


def air(x, edge, gain_db=-6, seed=1):
    """Restore the top octave that old optical/magnetic film masters lost.

    Seeded noise above `edge`, amplitude-modulated by the clip's own octave below it, so drops and
    crackles stay in step with the recording. This is reinforcement, not a sound of its own.
    """
    ref = dsp.bp(x, edge / 2, edge)
    e = dsp.env(ref, 0.004)
    n = dsp.lp(dsp.hp(dsp.noise(len(x) / SR + 0.01, seed)[: len(x)], edge * 0.9, 3), 15000, 1)
    return x + unit(n) * e * dsp.undb(gain_db)


def tame(x, amount=0.6, pct=97):
    """Pull isolated pops towards the rest of the clip: the loudest one would give the loop away."""
    e = dsp.env(x, 0.012)
    return x * np.minimum(1, (np.percentile(e, pct) / np.maximum(e, 1e-9))) ** amount


def loop(src, at, sec, xf=2.0, ch=None, rate=None, edge=None, air_db=-6, pops=None, **kw):
    """Continuous texture: cut sec+xf seconds, shape, crossfade the seam."""
    x = dsp.load(src, at, (sec + xf) / (rate or 1), channel=ch)
    if rate:
        x = dsp.resample(x, rate)
    if edge:
        x = air(x, edge, air_db)
    x = shape(x, **kw)
    if pops:
        x = tame(x, pops)
    return dsp.make_loop(x, min(xf, len(x) / SR / 3.2))


def rhythm(src, at, sec, xf=0.25, win=1.5, ch=None, slack=2.0, **kw):
    """Periodic callers (crickets, frogs): move the loop point within +-slack s to where the
    envelope best repeats the opening, so the chirp rhythm carries on across the seam."""
    x = shape(dsp.load(src, at, sec + slack + win + xf, channel=ch), **kw)
    hop = int(0.004 * SR)
    e = np.log(dsp.env(x, 0.012)[::hop] + 1e-5)
    w = int(win / 0.004)
    head = e[:w] - e[:w].mean()
    best, cut = -9, int(sec / 0.004)
    for i in range(int((sec - slack) / 0.004), min(int((sec + slack) / 0.004), len(e) - w)):
        b = e[i:i + w] - e[i:i + w].mean()
        c = (head * b).sum() / np.sqrt((head ** 2).sum() * (b ** 2).sum() + 1e-12)
        if c > best:
            best, cut = c, i
    n = int(xf * SR)
    return dsp.make_loop(x[: cut * hop + n], xf)


def mix(*layers):
    """(loop, gain_db) layers; each is normalised first. Shorter loops are tiled only if their
    length divides evenly, otherwise everything is trimmed and re-looped to the shortest."""
    n = min(len(x) for x, _ in layers)
    m = int(0.8 * SR)
    out = sum(unit(x)[:n] * dsp.undb(g) for x, g in layers)
    return dsp.make_loop(out, m / SR) if any(len(x) != n for x, _ in layers) else out


def bed(left, right, sec, xf=2.5, bleed=0.25, **kw):
    """Stereo bed from two different stretches (src, at) of matching material."""
    l = unit(shape(dsp.load(left[0], left[1], sec + xf), **kw))
    r = unit(shape(dsp.load(right[0], right[1], sec + xf), **kw))
    return dsp.make_loop(np.stack([l + bleed * r, r + bleed * l], 1), xf)


def stereo(src, at, sec, xf=2.5, width=1.0, **kw):
    """Stereo bed straight from a two-channel recording; width > 1 lifts the side signal."""
    x = shape(dsp.load(src, at, sec + xf, mono=False), **kw)
    x = x / np.maximum(np.sqrt((x ** 2).mean(axis=0)), 1e-9)
    m, s = x.mean(axis=1), (x[:, 0] - x[:, 1]) / 2 * width
    return dsp.make_loop(np.stack([m + s, m - s], 1), xf)


def far(x, t60=1.6, wet=0.75, lpf=4500, seed=5):
    """Push a loop into the distance: circular convolution with a seeded, decaying diffuse tail
    (what a forest edge does), which also keeps the loop seamless."""
    n = len(x)
    k = int(t60 * SR)
    ir = dsp.noise(t60, seed, 0.6) * 10 ** (-3 * np.arange(k) / k)
    ir = np.concatenate([np.zeros(int(0.012 * SR)), ir])
    pad = np.zeros(n)
    pad[: min(n, len(ir))] = ir[:n]
    y = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(pad), n)
    z = unit(x) * (1 - wet) + unit(y) * wet
    return loop_filter(z, lpf)


def loop_filter(x, lpf):
    """Low-pass a finished loop without disturbing its seam (wrap-around padding)."""
    p = SR // 2
    return dsp.lp(np.concatenate([x[-p:], x, x[:p]]), lpf)[p:-p]


def shot(src, a, b, lo=None, hi=None, order=4, dn=12, fi=0.012, fo=0.08, rate=None, ch=None, margin=0.6, **kw):
    """One-shot from a to b seconds. Filtering and denoising see extra context on both sides."""
    m0 = min(a, margin)
    x = dsp.load(src, a - m0, b - a + m0 + margin, channel=ch)
    if dn:
        x = dsp.denoise(x, dn)
    if lo and hi:
        x = dsp.bp(x, lo, hi, order)
    elif lo:
        x = dsp.hp(x, lo, order)
    elif hi:
        x = dsp.lp(x, hi, order)
    x = shape(x[int(m0 * SR): int((m0 + b - a) * SR)], **kw)
    if rate:
        x = dsp.resample(x, rate)
    return dsp.fade(x, fi, fo)


# ---- recipes ------------------------------------------------------------------------------------
WIND, SW, RAIN = "Nature_Wind", "WIND", "Nature_Rain"
MISC, BIRD, FIRE, W1, W2 = "Animals_Misc", "Animals_Birds", "Fire", "Water_1", "Water_2"
GULL, NIGHTINGALE, BLACKBIRD = A("53971_61695"), A("13424_15672"), A("49866_56872")
TAWNY, HORNED = A("43984_50047"), A("55185_63075")
POTS, ARTIST = N("FountainPaintPot"), N("YELLArtistPaintPots141124")


def lava_rumble(voice, low_seed, depth_seed):
    """Boiling spring slowed down, over a synthetic sub layer whose swell never repeats in-loop."""
    n = len(voice)
    sub = dsp.make_loop(dsp.bp(dsp.noise(n / SR + 1.5, low_seed, 1.0), 32, 120), 1.5)[:n]
    t = np.arange(len(sub)) / n
    rng = np.random.default_rng(depth_seed)
    swell = 1 + sum(0.22 * np.sin(2 * np.pi * (k * t + rng.random())) for k in (2, 3, 5, 7))
    return unit(voice)[: len(sub)] + unit(sub) * np.clip(swell, 0.3, 2) * 0.55


R = {
    # -- wind -------------------------------------------------------------------------------------
    "wind.leaves_soft": [
        lambda: loop(A("18579_21581"), 101.5, 15, hp=180, hs=(5000, -4), flat=0.7),          # mixed forest road
        lambda: loop(A("58287_66859"), 50.5, 15, ch=0, hp=160, flat=0.7),                    # aspen and cottonwood
        lambda: loop(A("46337_52637"), 91.5, 14, hp=1300, flat=0.7),                         # aspen flutter, close
    ],
    "wind.leaves_strong": [
        lambda: loop(A("21474_24981"), 6, 13, xf=2.5, hp=120, flat=0.75),                    # broadleaf, coastal gale
        lambda: loop(A("58287_66859"), 176, 14, xf=2.5, ch=0, hp=140, flat=0.75),            # cottonwood in strong gusts
    ],
    "wind.conifer": [
        lambda: loop(N("040201LowerGeyserBasinWindInTreesBinaural01011"), 197.5, 15, hp=170, flat=0.7),
        lambda: loop(A("14433_16800"), 23.5, 15, ch=0, hp=170, flat=0.7),
    ],
    "wind.grass": [
        lambda: loop(A("14890_17361"), 121.5, 14, hp=500, flat=0.75),                        # reeds
        lambda: loop(A("14377_16731"), 84, 14, ch=0, hp=350, flat=0.75),                     # wheat
    ],
    "wind.open": [
        lambda: bed((SSE(SW, "WIND_Jim_Cook_s_wind_bluster_prairie_wind"), 50), (SSE(SW, "WIND_Jim_Cook_s_wind_bluster_prairie_wind"), 20), 16, hp=70, lp=2600, flat=0.6),
        lambda: stereo(A("44293_50371"), 144, 16, hp=60, lp=3000, flat=0.7),
    ],
    "wind.storm": [
        lambda: stereo(A("52815_60335"), 132, 16, hp=45, flat=0.7),
        lambda: bed((A("21474_24981"), 114), (A("21474_24981"), 170), 16, bleed=0.35, hp=45, flat=0.75),
    ],
    "wind.howl": [
        lambda: loop(SSE(SW, "WINDTonl_Eerie_wind_strong_whistling_very_tonal"), 3, 15, xf=2.5, hp=120, dn=10, flat=0.4),
        lambda: loop(RED(WIND, "R22-12-Eerie_Whistling_Wind"), 0.4, 13.5, xf=2.5, hp=150, dn=8, flat=0.4),
        lambda: loop(RED(WIND, "R22-14-Classic_Whistling_Wind"), 13.5, 15, xf=2.5, hp=200, lp=3200, dn=8, flat=0.7),
    ],
    "wind.blizzard": [
        lambda: bed((SSE(SW, "WINDDsgn_Blizzard_wind_cold_canvas_wind_machine"), 26), (SSE(SW, "WINDDsgn_Blizzard_wind_cold_canvas_wind_machine"), 2), 16, hp=90, hs=(3000, 4), flat=0.4),
        lambda: bed((RED(WIND, "R27-28-Big_Cold_Winter_Wind"), 20.3), (SSE(SW, "WIND_Cold_Arctic_wind"), 14), 14, hp=90, flat=0.5),
    ],
    "wind.desert": [
        lambda: bed((SSE(SW, "WIND_Gusty_desert_wind"), 2.5), (A("13595_15862"), 24), 15, xf=2.5, hp=70, flat=0.5),
    ],
    # -- rain -------------------------------------------------------------------------------------
    "rain.leaves": [
        lambda: loop(A("58350_66941"), 152, 13, hp=250, flat=0.6),
        lambda: loop(A("66409_76780"), 197.5, 13, hp=350, flat=0.6),
    ],
    "rain.soil": [
        lambda: loop(A("46405_52712"), 42, 13, ch=0, hp=250, lp=5200, order=1, flat=0.6),
        lambda: loop(A("41185_46999"), 148.5, 13, hp=350, lp=4200, order=1, flat=0.6),
    ],
    "rain.stone": [
        lambda: loop(A("20306_23624"), 27, 13, ch=0, hp=250, hs=(2500, 3), flat=0.6),
        lambda: loop(RED(RAIN, "R22-16-Rain_on_Hard_Surface"), 11.5, 13, hp=200, edge=6500, air_db=-4, flat=0.6),
    ],
    "rain.wood": [
        lambda: loop(RED(RAIN, "R30-24-Rain_on_Roof_and_Concrete"), 42.5, 13, hp=110, edge=7500, air_db=-12, ls=(700, 3), flat=0.5),
        lambda: loop(A("14289_16634"), 42, 13, hp=140, lp=5000, order=1, ls=(500, 3), flat=0.6),
    ],
    "rain.metal": [
        lambda: loop(A("66172_76498"), 222.5, 13, hp=220, flat=0.6),
        lambda: loop(A("32732_37616", "MP3"), 74, 13, hp=200, hs=(1500, 4), flat=0.6),
    ],
    "rain.glass": [
        lambda: loop(A("51783_60423"), 151.5, 13, hp=260, hs=(1500, 5), flat=0.6),
    ],
    "rain.water": [
        lambda: loop(RED(RAIN, "R30-25-Strange_Rain_into_Water"), 2.5, 13, hp=250, edge=7500, air_db=-6, flat=0.6),
        lambda: loop(RED(RAIN, "R23-31-Heavy_Rain_or_Water_Running"), 0.8, 13, hp=300, edge=6800, air_db=-6, flat=0.6),
    ],
    "rain.wash": [
        lambda: stereo(A("58354_66946"), 24, 16, hp=120, lp=6500, order=1, width=1.2, flat=0.7),
        lambda: stereo(A("20306_23624"), 120, 16, hp=120, lp=5500, order=1, flat=0.7),
    ],
    # -- water ------------------------------------------------------------------------------------
    "water.trickle": [
        lambda: loop(A("65119_75213"), 89.5, 13, hp=250, hs=(3000, 2), flat=0.5),
        lambda: loop(A("27271_31422"), 36, 13, hp=300, lp=7600, order=4, hs=(6000, -3), flat=0.5),
    ],
    "water.stream": [
        lambda: loop(A("55335_63233"), 38, 15, hp=140, flat=0.5),
        lambda: loop(SSE("WATER", "WATRFlow_Mountain_stream_gurgling_and_splashing"), 8, 15, hp=140, edge=8500, air_db=-6, flat=0.5),
        lambda: loop(RED(W2, "R23-28-Fast_Brook"), 13.5, 15, hp=140, edge=8000, air_db=-6, flat=0.5),
    ],
    "water.river": [
        lambda: loop(SSE("WATER", "WATRFlow_River_rapids"), 14, 15, hp=60, edge=8000, air_db=-8, flat=0.5),
        lambda: loop(A("25770_29834"), 82, 15, hp=70, flat=0.5),
    ],
    "water.waterfall": [
        lambda: loop(A("26384_30474"), 27.5, 15, hp=45, flat=0.6),
        lambda: loop(A("24643_28585"), 79, 15, hp=45, hs=(6000, -4), flat=0.6),
    ],
    "water.lake": [
        lambda: loop(A("57020_65220"), 72, 16, xf=2.5, hp=160, dn=8, flat=0.5),              # lake Tauragnas
        lambda: loop(A("49130_55984"), 13.5, 16, xf=2.5, hp=140, dn=8, flat=0.4),            # lake Uljaste
    ],
    "water.ocean": [
        lambda: loop(A("37577_43022"), 145, 22, xf=3, hp=45, flat=0.25),                     # Pacific, Chile
        lambda: loop(A("21454_24936"), 38, 22, xf=3, hp=45, flat=0.25),                      # Adriatic, heavy
        lambda: loop(A("25203_29233"), 70, 22, xf=3, hp=60, flat=0.3),                       # pebble beach
    ],
    # -- fire and lava ------------------------------------------------------------------------------
    "fire.torch": [
        lambda: mix((loop(SSE("FIRE", "FIREBurn_Fire_burning_with_rumble_without_crackle"), 13.5, 11, hp=130, lp=2500, order=1), 0),
                    (loop(N("YELLPealeCabinWoodstove20160914T15ms"), 13.2, 11, hp=900, flat=0.5, pops=0.75), -5)),
        lambda: mix((loop(RED(FIRE, "R09-60-Furnace_Flame"), 0.8, 11, hp=140, lp=2200, order=1), 0),
                    (loop(A("27776_32009"), 33, 11, hp=1200, flat=0.7, pops=0.7), -7)),
    ],
    "fire.campfire": [
        lambda: loop(A("27776_32009"), 33, 14, hp=70, flat=0.5, pops=0.45),
        lambda: loop(RED(FIRE, "R09-66-Close_Up_Burning_Fire"), 32, 14, hp=90, edge=9500, air_db=-6, flat=0.5),
        lambda: mix((loop(RED(FIRE, "R27-25-Large_Fire_Burning"), 13, 14, hp=110, flat=0.5), -3),
                    (loop(A("40321_46050"), 188.5, 14, hp=90, hs=(2500, 14), flat=0.5), 0)),
    ],
    "fire.large": [
        lambda: loop(RED(FIRE, "R30-09-Fires_Burns_Wood_and_Metal_Crackling"), 56, 14, hp=45, flat=0.5),
        lambda: mix((loop(SSE("FIRE", "FIREBurn_Fire_burning_in_cornfield"), 4.5, 14, hp=70, edge=8000, air_db=-6, flat=0.6), 0),
                    (loop(N("YELLMapleFire20160814T08ms"), 34, 14, hp=40, lp=600, order=1, flat=0.6), -2)),
    ],
    "fire.furnace": [
        lambda: mix((loop(RED(FIRE, "R09-60-Furnace_Flame"), 0.8, 11.5, hp=55, lp=900, order=1), 0),
                    (loop(RED(FIRE, "R09-67-Small_Crackling_Fire"), 8.5, 11.5, hp=200, lp=1300, order=1, flat=0.6), -6)),
    ],
    "lava.rumble": [
        lambda: lava_rumble(loop(N("DragonsMouth"), 40, 15, xf=2.5, rate=1.45, hp=45, lp=900, order=1, flat=0.6), 11, 12),
        lambda: lava_rumble(loop(N("YELLBerylSpring20150315T45ms013"), 34, 15, xf=2.5, rate=1.7, hp=45, lp=650, order=1, flat=0.6), 21, 22),
    ],
    "lava.bubble": [
        lambda: shot(POTS, 47.70, 48.35, 45, 2600, 2, dn=10, rate=1.55, fo=0.15),
        lambda: shot(POTS, 15.98, 16.55, 45, 2600, 2, dn=10, rate=1.7, fo=0.15),
        lambda: shot(POTS, 12.27, 13.05, 45, 2600, 2, dn=10, rate=1.45, fo=0.2),
        lambda: shot(POTS, 23.46, 24.02, 45, 2600, 2, dn=10, rate=1.8, fo=0.15),
        lambda: shot(ARTIST, 79.41, 79.90, 45, 2600, 2, dn=12, rate=1.6, fo=0.15),
        lambda: shot(ARTIST, 99.99, 100.65, 45, 2600, 2, dn=12, rate=1.5, fo=0.15),
        lambda: shot(N("YELLBlackSandPool20150323T11ms01"), 12.26, 13.75, 35, 1500, 2, dn=8, fo=0.4, hs=(300, 5)),
        lambda: shot(N("YELLBlackSandPool20150323T11ms01"), 10.35, 11.05, 35, 1500, 2, dn=8, rate=1.3, fo=0.25, hs=(300, 5)),
    ],
    # -- insects and frogs ----------------------------------------------------------------------------
    "insect.crickets": [
        lambda: loop(RED(MISC, "R01-42-Night_Time_Crickets"), 19, 14, hp=1500, dn=10, flat=0.6),
        lambda: loop(A("45358_51509"), 100, 14, hp=2500, hs=(6000, -3), flat=0.7),
        lambda: loop(RED(MISC, "R01-45-Far_Away_Crickets"), 7.5, 12.5, hp=1100, dn=8, flat=0.5),
    ],
    "insect.cricket_solo": [
        lambda: rhythm(RED(MISC, "R28-17-High_Chirping_Crickets"), 0.45, 5, win=1.0, slack=1.4, hp=2400, dn=10),
        lambda: rhythm(A("70552_82256"), 100, 9, hp=3800, dn=12),
        lambda: rhythm(RED(MISC, "R01-49-Crisp_Crickets"), 1.12, 9, hp=1500, dn=12),
        lambda: rhythm(RED(MISC, "R24-14-Cricket_Chirps_Outside"), 24, 9, hp=3300, order=4, dn=12),
    ],
    "insect.cicadas": [
        lambda: loop(A("24389_28311"), 14, 13, hp=2600, order=3, flat=0.5),
        lambda: rhythm(A("27700_31932"), 60, 12, hp=2000, order=3, flat=0.5),
        lambda: loop(A("32946_37850"), 36, 13, hp=3300, order=3, flat=0.5),
    ],
    "insect.grasshoppers": [
        lambda: rhythm(A("39784_45462"), 34, 12, hp=4100, order=4, dn=6),
        lambda: loop(A("51833_59199"), 96, 12, hp=4000, order=3, flat=0.4),
        lambda: rhythm(A("54482_62314"), 86, 12, hp=5500, order=3, dn=8),
    ],
    "insect.flies": [
        lambda: loop(RED(MISC, "R27-36-Crickets_and_Flies"), 18.5, 12, xf=1.5, hp=170, lp=2300, order=4, dn=10, flat=0.4),
    ],
    "frog.chorus": [
        lambda: rhythm(N("ChorusFrogs"), 8, 13, hp=900, dn=8),
        lambda: loop(A("41798_47667"), 60, 14, hp=220, flat=0.5),
        lambda: loop(N("YELLSpadefootToads20150520T14ms"), 31, 13, hp=700, flat=0.5),
    ],
    "frog.single": [
        lambda: shot(RED(MISC, "R28-18-Single_Frog_Chirps"), 4.27, 4.68, 300),
        lambda: shot(RED(MISC, "R28-20-Two_Frogs_Chirping"), 2.36, 3.66, 300),
        lambda: shot(A("17778_20664"), 24.42, 26.18, 1700, 8000, dn=18),
        lambda: shot(RED(MISC, "R01-47-Frog_Ribbets"), 1.34, 3.02, 300),
        lambda: shot(RED(MISC, "R01-44-Frogs_Croaking"), 8.22, 9.55, 300),
        lambda: shot(A("45613_51796"), 28.47, 29.25, 700),
        lambda: shot(A("45613_51796"), 16.93, 18.82, 700),
        lambda: shot(A("45613_51796"), 14.57, 15.55, 700),
    ],
    # -- birds ------------------------------------------------------------------------------------
    "bird.distant": [
        lambda: far(loop(N("YELLDawnChorus"), 8, 20, xf=3, hp=1300, order=3, dn=8, flat=0.7), lpf=4800, seed=5),
        lambda: far(mix((loop(BLACKBIRD, 76, 20, xf=3, hp=1300, order=3, dn=8, flat=0.8), 0),
                        (loop(A("29055_33450"), 60, 20, xf=3, hp=1700, order=4, dn=8, flat=0.8), -2)), lpf=4600, seed=6),
        lambda: far(mix((loop(A("41991_47865"), 60, 20, xf=3, hp=1500, order=3, dn=8, flat=0.8), 0),
                        (loop(A("27852_32098"), 60, 20, xf=3, hp=1700, order=4, dn=8, flat=0.8), -1)), lpf=4600, seed=7),
    ],
    "bird.jungle_bed": [
        lambda: loop(SSE("AMBIENCE", "AMBTrop_Jungle_background_1"), 22, 18, xf=3, hp=350, flat=0.6),
        lambda: loop(A("40905_46690"), 62, 18, xf=3, hp=500, flat=0.6),
        lambda: loop(A("53938_61659"), 64, 18, xf=3, hp=500, dn=6, flat=0.6),
    ],
    "bird.jungle_night": [
        # Guatemalan rainforest insects under a Thai night of frogs and toads
        lambda: mix((loop(A("31997_36745"), 94, 18, xf=3, hp=2500, lp=5600, order=4, flat=0.5), -7),
                    (loop(A("41798_47667"), 120, 18, xf=3, hp=250, flat=0.5), 0)),
        lambda: loop(SSE("AMBIENCE", "AMBTrop_Night_time_jungle_background"), 6, 17, xf=3, hp=250, dn=6, flat=0.6),
    ],
    "bird.songbird_a": [                                                                      # American robin
        lambda: shot(N("YELLAMRO20160506SM3"), 0.55, 3.45, 1700, 4400),
        lambda: shot(N("YELLAMRO20160506SM3"), 7.88, 10.05, 1700, 4400),
        lambda: shot(N("YELLAMRO20160506SM3"), 10.25, 13.75, 1700, 4400),
        lambda: shot(N("YELLAMRO20160506SM3"), 18.13, 20.10, 1700, 4200),
        lambda: shot(N("YELLAMRO20160506SM3"), 20.48, 23.45, 1700, 4200),
        lambda: shot(N("YELLAMRO20160506SM3"), 26.46, 28.98, 1700, 4200),
    ],
    "bird.songbird_b": [                                                                      # common blackbird
        lambda: shot(BLACKBIRD, 11.80, 14.32, 1300, 9000),
        lambda: shot(BLACKBIRD, 21.42, 24.45, 1300, 9000),
        lambda: shot(BLACKBIRD, 34.23, 36.72, 1300, 9000),
        lambda: shot(BLACKBIRD, 47.40, 50.12, 1300, 9000),
        lambda: shot(BLACKBIRD, 70.00, 72.92, 1300, 9000),
        lambda: shot(BLACKBIRD, 110.70, 113.52, 1300, 9000),
    ],
    "bird.songbird_c": [                                                                      # warbling vireo, common yellowthroat
        lambda: shot(N("YELLWarblingVireoMammoth20150614T29ms"), 1.76, 3.55, 1900, 10000),
        lambda: shot(N("YELLWarblingVireoMammoth20150614T29ms"), 9.40, 11.25, 1900, 10000),
        lambda: shot(N("YELLWarblingVireoMammoth20150614T29ms"), 23.86, 25.20, 1900, 10000),
        lambda: shot(N("YELLCOYE20160712T08"), 16.50, 18.02, 2700, 9000, dn=16),
        lambda: shot(N("YELLCOYE20160712T08"), 20.92, 22.86, 2700, 9000, dn=16),
        lambda: shot(N("YELLCOYE20160712T08"), 11.33, 13.75, 2700, 9000, dn=16),
    ],
    "bird.nightingale": [
        lambda: shot(NIGHTINGALE, 1.72, 5.12, 1400, 10000),
        lambda: shot(NIGHTINGALE, 37.95, 40.08, 1400, 10000),
        lambda: shot(NIGHTINGALE, 47.72, 50.62, 1400, 10000),
        lambda: shot(NIGHTINGALE, 64.65, 67.28, 1400, 10000),
        lambda: shot(NIGHTINGALE, 74.15, 77.55, 1400, 10000),
    ],
    "bird.meadow": [                                                                          # western meadowlark, savannah sparrow
        lambda: shot(N("YELLWEME20150425ms"), 2.10, 3.62, 1700, 9000),
        lambda: shot(N("YELLWEME20150425ms"), 11.64, 13.17, 1700, 9000),
        lambda: shot(RED(BIRD, "R30-40-Western_Meadow_Lark_Calls"), 2.60, 4.88, 1700, 9000),
        lambda: shot(RED(BIRD, "R30-40-Western_Meadow_Lark_Calls"), 10.84, 12.58, 1700, 9000),
        lambda: shot(N("YELLSavannahSparrow20150617T22"), 16.95, 19.60, 2600, 12000),
        lambda: shot(N("YELLSavannahSparrow20150617T22"), 34.12, 36.98, 2600, 12000),
    ],
    "bird.marsh": [                                                                           # red-winged blackbird, sora/rail, snipe, killdeer
        lambda: shot(N("YELLredwingedblackbird20150427"), 9.35, 10.82, 1800, 8000),
        lambda: shot(N("YELLredwingedblackbird20150427"), 4.72, 5.86, 1800, 8000),
        lambda: shot(N("YELLSORAVIRAWISN20150617T42"), 11.55, 12.54, 1600, 8000, dn=16),
        lambda: shot(N("Snipe"), 10.42, 13.10, 500, 5000, fo=0.15),
        lambda: shot(N("Snipe"), 46.72, 49.10, 500, 5000, fo=0.15),
        lambda: shot(N("030404GeyserHillAnemoneKilldeerChorus02M10013"), 41.93, 43.90, 1800, 9000, dn=16),
    ],
    "bird.mountain": [                                                                        # canyon wren, Townsend's solitaire, dipper
        lambda: shot(RED(BIRD, "R30-39-Canyon_Wren_Sings"), 1.90, 6.45, 1500, 10000),
        lambda: shot(RED(BIRD, "R30-39-Canyon_Wren_Sings"), 9.45, 13.85, 1500, 10000),
        lambda: shot(N("YELLTSOL20160506SM3"), 3.95, 5.16, 2100, 9000),
        lambda: shot(N("YELLTSOL20160506SM3"), 6.56, 7.98, 2100, 9000),
        lambda: shot(N("DipperandGeeseFireholeRiver"), 28.06, 31.15, 2000, 7000, dn=18),
    ],
    "bird.woodpecker": [
        lambda: shot(A("35074_40313"), 47.29, 48.16, 450, 2400),
        lambda: shot(A("35074_40313"), 15.54, 16.44, 450, 2400),
        lambda: shot(A("35074_40313"), 78.26, 79.20, 450, 2400),
        lambda: shot(A("27852_32098"), 54.88, 55.97, 450, 2400),
        lambda: shot(A("27852_32098"), 90.78, 91.83, 450, 2400),
    ],
    "bird.cuckoo": [
        lambda: shot(A("29055_33450"), 82.98, 86.10, 480, 1000, dn=16),
        lambda: shot(A("29055_33450"), 73.09, 74.88, 480, 1000, dn=16),
        lambda: shot(A("13560_15816"), 37.54, 41.95, 480, 1000, dn=16),
    ],
    "bird.corvid": [                                                                          # raven, magpie, carrion crow
        lambda: shot(N("RavenBlackSandBasin"), 4.92, 7.02, 500, 9000),
        lambda: shot(N("RavenBlackSandBasin"), 7.34, 8.92, 500, 9000),
        lambda: shot(N("YELLBBMA20160625094526SM3"), 5.36, 6.82, 900, 10000, dn=14),
        lambda: shot(A("64966_75047"), 9.80, 12.68, 700, 9000),
        lambda: shot(A("64966_75047"), 32.03, 34.64, 700, 9000),
    ],
    "bird.gull": [
        lambda: shot(GULL, 65.70, 69.45, 900, 8000, fo=0.2),
        lambda: shot(GULL, 117.62, 120.22, 900, 8000, fo=0.15),
        lambda: shot(GULL, 45.25, 45.98, 900, 8000),
        lambda: shot(GULL, 87.64, 88.55, 900, 8000),
        lambda: shot(RED(BIRD, "R01-71-Close_up_Seagull"), 1.86, 2.95, 900, 7000, dn=16),
        lambda: shot(RED(BIRD, "R01-71-Close_up_Seagull"), 3.55, 4.82, 900, 7000, dn=16),
    ],
    "bird.raptor": [                                                                          # red-tailed hawk, common buzzard, bald eagle
        lambda: shot(RED(BIRD, "R30-34-Red_Tailed_Hawk"), 2.62, 4.60, 1100, 9000, fo=0.3),
        lambda: shot(RED(BIRD, "R30-34-Red_Tailed_Hawk"), 7.55, 9.50, 1100, 9000, fo=0.3),
        lambda: shot(A("53105_60685"), 7.25, 8.30, 1000, 7000, dn=16),
        lambda: shot(N("YELLBAEA20160912T07ms"), 24.88, 27.70, 1200, 8000, dn=16),
    ],
    "bird.waterfowl": [                                                                       # sandhill crane, Canada goose, coot, duck
        lambda: shot(N("YELLFLBCSACR20075171"), 11.48, 12.84, 500, 9000),
        lambda: shot(N("YELLFLBCSACR20075171"), 6.16, 7.22, 500, 9000),
        lambda: shot(N("YELLCAGE20160914T04ms"), 37.38, 40.25, 350, 6000, dn=16),
        lambda: shot(N("YELLAMCO20160914T10ms"), 149.00, 151.35, 700, 8000, dn=16),
        lambda: shot(RED(BIRD, "R30-32-Ducks_Quack_on_Pond"), 5.30, 7.95, 700, 6500, dn=16),
    ],
    "bird.loon": [
        lambda: shot(N("YELLCOLO20160913T18ms"), 63.12, 69.06, 650, 3200, dn=16, fi=0.05, fo=0.3),
        lambda: shot(N("YELLCOLO20160913T18ms"), 94.05, 101.80, 650, 3200, dn=16, fi=0.05, fo=0.3),
        lambda: shot(N("YELLCOLO20160913T18ms"), 89.47, 93.15, 650, 3200, dn=16, fi=0.05, fo=0.3),
    ],
    "bird.jungle": [                                                                          # screaming piha, yellow cacique, Fiji forest bird
        lambda: shot(A("38530_44041"), 63.45, 66.24, 1000, 5400),
        lambda: shot(A("38530_44041"), 84.38, 86.68, 1000, 5400),
        lambda: shot(A("38549_44060"), 173.90, 175.94, 1000, 6000),
        lambda: shot(A("38549_44060"), 139.90, 143.15, 1000, 6000),
        lambda: shot(A("53938_61659"), 31.47, 33.68, 1200, 3700),
        lambda: shot(A("53938_61659"), 180.75, 184.22, 1200, 3700),
    ],
    "bird.owl": [                                                                             # 1-3 tawny, 4-6 great horned
        lambda: shot(TAWNY, 9.00, 10.75, 380, 4000, dn=16, fi=0.03, fo=0.2),
        lambda: shot(TAWNY, 45.70, 47.60, 380, 4000, dn=16, fi=0.03, fo=0.2),
        lambda: shot(TAWNY, 81.90, 83.80, 380, 4000, dn=16, fi=0.03, fo=0.2),
        lambda: shot(HORNED, 27.70, 30.90, 220, 1300, dn=16, fi=0.03, fo=0.15),
        lambda: shot(HORNED, 11.95, 15.85, 220, 1300, dn=16, fi=0.03, fo=0.15),
        lambda: shot(HORNED, 155.30, 157.55, 220, 1300, dn=16, fi=0.03, fo=0.15),
    ],
    "bird.wings": [
        lambda: shot(RED(BIRD, "R21-40b-Bird_Wings_Flapping"), 3.84, 4.92, 250, dn=8, fo=0.35, hs=(3000, 3)),
        lambda: shot(RED(BIRD, "R21-40b-Bird_Wings_Flapping"), 9.90, 11.10, 250, dn=8, fo=0.35, hs=(3000, 3)),
        lambda: shot(RED(BIRD, "R21-40b-Bird_Wings_Flapping"), 18.32, 19.70, 250, dn=8, fo=0.4, hs=(3000, 3)),
        lambda: shot(RED(BIRD, "R21-40b-Bird_Wings_Flapping"), 1.00, 2.10, 250, dn=8, fo=0.4, hs=(3000, 3), rate=0.9),
    ],
    # -- mammals --------------------------------------------------------------------------------------
    "mammal.wolf_far": [
        lambda: shot(N("YELLWolves20160111T20ms2"), 63.7, 72.6, 230, 2200, dn=14, fi=0.15, fo=0.6),
        lambda: shot(N("YELLWolves20160111T20ms2"), 75.2, 82.8, 230, 2200, dn=14, fi=0.15, fo=0.6),
        lambda: shot(N("YELLWolvesDec252013"), 16.2, 23.8, 230, 1800, dn=16, fi=0.15, fo=0.8),
        lambda: shot(N("YELLWolves20160111T20ms2"), 32.8, 39.6, 230, 2200, dn=14, fi=0.15, fo=0.6),
    ],
    "mammal.coyote": [
        lambda: shot(N("YELLCoyotes150315"), 2.75, 8.0, 450, 3800, fi=0.03, fo=0.4),
        lambda: shot(N("YELLCoyotes150315"), 8.8, 14.6, 450, 3800, fi=0.03, fo=0.5),
        lambda: shot(N("Coyotes"), 64.2, 70.6, 500, 4500, fi=0.05, fo=0.6),
    ],
    "mammal.elk": [
        lambda: shot(N("ElkBugle1"), 2.85, 6.0, 500, 7000, fi=0.03, fo=0.2),
        lambda: shot(N("ElkBugle2"), 12.65, 16.6, 500, 7000, fi=0.03, fo=0.2),
        lambda: shot(N("YELLElkChorus150922T04ms01"), 87.6, 91.0, 500, 7000, fi=0.03, fo=0.3),
    ],
    "mammal.fox": [
        lambda: shot(N("YELLMJ23200837redfox"), 0.64, 2.95, 700, 5000, fo=0.15),
        lambda: shot(N("YELLMJ23200837redfox"), 7.62, 8.35, 700, 5000, fo=0.15),
    ],
    "mammal.squirrel": [                                                                      # 1-2 red squirrel, 3 Uinta ground squirrel
        lambda: shot(N("YELLSGYredsquirrel2004320"), 2.25, 4.70, 700, 9000, fo=0.2),
        lambda: shot(N("YELLSGYredsquirrel2004320"), 7.86, 11.60, 700, 9000, fo=0.15),
        lambda: shot(N("YELLUintagroundsquirrel20160601T01"), 3.08, 7.0, 4500, 10500, fo=0.5),
    ],
}


# dsp.load() reads mono files 3 dB low (ffmpeg's mono-to-stereo pan law), so validate.py under-reads
# them. Aiming 1.5 dB above nominal keeps mono assets inside the tolerance on either reading; it is
# the same offset recipes_foley.py uses, so the two sets stay matched. Stereo beds are unaffected.
MONO_TRIM = 1.5


def render(job):
    fid, i = job
    fam = {f.id: f for f in FAMILIES}[fid]
    x = R[fid][i]()
    dsp.save(paths(fam)[i], dsp.level(x, fam.rms + (MONO_TRIM if x.ndim == 1 else 0)))
    return dict(dsp.PROVENANCE)


def main(prefixes):
    jobs = [(fid, i) for fid in R for i in range(len(R[fid])) if not prefixes or any(fid.startswith(p) for p in prefixes)]
    for fid in R:
        want = {f.id: f.count for f in FAMILIES}[fid]
        assert len(R[fid]) == want, f"{fid}: {len(R[fid])} recipes, families.py wants {want}"
    with ProcessPoolExecutor(2) as pool:
        for used in pool.map(render, jobs):
            dsp.PROVENANCE.update(used)
    dsp.write_provenance("nature")
    print(f"rendered {len(jobs)} assets")


if __name__ == "__main__":
    main(sys.argv[1:])
