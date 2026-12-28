"""Sound for SOMEONE STAYED AWAKE, on the same clock as the picture.

usage: DOC_WORK=... FIELD=folder-of-recordings KNAP=knap.wav score.py      -> WORK/music.wav, WORK/sfx.wav (48 kHz stereo float)
Nearly everything outdoors is a real recording: lakes, reeds, frogs, owls, hyenas, hippos, fires, and the stone itself, struck in front of the camera. (Credits and licences: ../README.md.)
There is very little music: four notes, first heard on the beach, that come back when somebody is looking after somebody.
Instruments and reverb come from the first film (documentary/audio/score.py). Everything played is synthesised except the piano (Salamander Grand, Alexander Holm, CC BY 3.0).
"""
import functools, importlib.util, json, math, os, time
import numpy as np, soundfile as sf
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location("kit", HERE + "/../../documentary/audio/score.py"); K = importlib.util.module_from_spec(sp); sp.loader.exec_module(K)
b, e, w, pad, chain, piano, toll, swell, bed, put, pan, env, slow, filt, noise, db, bus, SR, TL, WORK, thump = (getattr(K, k) for k in "b e w pad chain piano toll swell bed put pan env slow filt noise db bus SR TL WORK thump".split())
R = np.random.default_rng(8); END, TOT = TL["story_end"], TL["total"]; FIELD, KNAP = os.environ["FIELD"], os.environ["KNAP"]; META = {os.path.relpath(x["file"], FIELD)[:-5].split("/")[-1]: x for x in json.load(open(FIELD + "/manifest.json"))}
SHOT = {}; [SHOT.setdefault(s["name"], s) for s in json.load(open(f"{WORK}/shots.json"))]; s0 = lambda n, o=0.0: SHOT[n]["start"] + o; s1 = lambda n, o=0.0: SHOT[n]["end"] + o
USED = set()

# ------------------------------------------------------------------ recordings
@functools.lru_cache(24)
def tape(name):
    x, sr = sf.read(META[name]["file"], dtype="float32", always_2d=True); x = x.T; x = signal.resample_poly(x, SR, sr, axis=1).astype(np.float32) if sr != SR else x; USED.add(name); return np.repeat(x, 2, 0) if x.shape[0] == 1 else x[:2]
def rec(name, t0, t1=None, g=-34.0, a=2.0, r=2.5, at=0.0, p=0.0, lo=None, hi=None, wet=.0, rate=1.0, back=False, breathe=0.0):
    """A stretch of a recording at loudness g (LUFS, whole recording). It loops with long crossfades if the scene is longer. lo, hi: cut-off frequencies; back: reversed, so that no word can be made out."""
    x = tape(name); L = META[name]["lufs"]; x = x[:, int(at * SR):]
    if back: x = x[:, ::-1]
    if rate != 1: n = int(x.shape[1] / rate); i = np.arange(n) * rate; x = np.stack([np.interp(i, np.arange(x.shape[1]), c) for c in x]).astype(np.float32)
    n = int(((t1 - t0) if t1 else x.shape[1] / SR) * SR)
    if x.shape[1] < n:
        F = min(int(3 * SR), x.shape[1] // 3); y = np.zeros((2, n + x.shape[1]), np.float32); i = 0; u = np.linspace(0, 1, F, dtype=np.float32); z = x.copy(); z[:, :F] *= np.sqrt(u); z[:, -F:] *= np.sqrt(1 - u)
        while i < n: y[:, i:i + z.shape[1]] += z[:, :y.shape[1] - i]; i += z.shape[1] - F
        x = y
    x = x[:, :n].copy(); x = np.stack([filt(c, "highpass", lo, 2) for c in x]) if lo else x; x = np.stack([filt(c, "lowpass", hi, 2) for c in x]) if hi else x; a, r = min(a, n / SR * .45), min(r, n / SR * .5); x *= env(n, a, r) * db(g - L); x = db(g + 19) * np.tanh(x / db(g + 19)) if name.startswith("fire") else x; x = x * slow(n, 6.0, 1 - breathe, 1 + breathe * .3, int(t0)) if breathe else x
    if p: x = x * np.float32([[math.cos((p + 1) * math.pi / 4)], [math.sin((p + 1) * math.pi / 4)]]) * 1.414
    put("fxdry", t0, x, 1 - wet * .6); put("fxwet", t0, x, wet) if wet else None
@functools.lru_cache(1)
def knap(): x, sr = sf.read(KNAP, dtype="float32", always_2d=True); x = signal.resample_poly(x.T, SR, sr, axis=1).astype(np.float32); return np.repeat(x, 2, 0) if x.shape[0] == 1 else x[:2]
def stones(t, at, n, g=0.0, wet=.12, a=.05, r=.3):
    """the sound that belongs to the picture of the stone being struck"""
    x = knap()[:, int(at * SR):int((at + n) * SR)].copy(); x = np.stack([filt(c, "highpass", 180, 2) for c in x]); x *= env(x.shape[1], a, r) * db(g); put("fxdry", t, x); put("fxwet", t, x, wet)
HITS = [3.88, 4.03, 4.47]
@functools.lru_cache(1)
def hits():
    """single strikes, cut out of the same recording"""
    m = filt(knap().mean(0), "highpass", 900, 2); q = np.abs(m); h = signal.oaconvolve(q, np.ones(240) / 240, "same"); p, _ = signal.find_peaks(h, height=np.percentile(h, 99.3), distance=int(.35 * SR)); return [i / SR for i in p if .1 < i / SR < len(m) / SR - .7]

# ------------------------------------------------------------------ four notes
Dm, Bb, F_, C_, Am, Gm, Dl, Fl = [38, 45, 53, 57, 64], [34, 46, 53, 57, 62], [41, 48, 53, 57, 60], [36, 48, 55, 60, 64], [33, 45, 52, 55, 60], [31, 43, 50, 58, 62], [38, 45, 52, 57, 62], [41, 48, 52, 57, 60]
M1 = [(0, 62, .44), (1.2, 69, .44), (2.6, 67, .40), (4.2, 64, .42)]; M2 = [(0, 62, .42), (1.2, 69, .42), (2.6, 72, .44), (4.2, 69, .40)]; M3 = M1 + [(5.9, 62, .42)]
def tune(t, sp_=.9, seq=M1, g=0.0, up=0, low=None, wet=.65, dark=1900):
    for o, m, v in seq: piano(t + o * sp_, m + up, v + R.normal(0, .012), g, wet, dark, p=(m + up - 66) / 50)
    if low: piano(t + .03, low, .42, g - 1, wet); piano(t + .07, low + 12, .30, g - 3, wet)

def compose():
    tune(e("p2", .3), .62, M1[:3], -1); pad(b("p3", 2), b("p4"), Dm[:3], "low", -25); chain(b("p4", -1), e("p5", 1), [Dm, Bb, F_], "warm", -23.5); tune(w("p4", "footprints") if False else e("p4", -.4), .75, M1, 0)
    z = e("p5"); swell(z + .6, 62, -25, 3.2); chain(z + .4, z + 10.5, [Bb, Dm], "warm", -19, ov=4); toll(z + 2.3, 26, -16); tune(z + 2.6, 1.0, M3, 2.5, 0, 34, .75, 2300); pad(z + 1.5, z + 9.5, [57, 62, 69], "choir", -28, a=3, r=5)
    # a fire that must not go out
    pad(b("p8"), e("p9"), [38, 45], "low", -27, a=5); pad(b("p10", 2), b("p11", 1), [34, 41, 46], "low", -24, a=6, r=6); q = w("p10", "somebody", -.2); piano(q, 62, .40); piano(q + 1.1, 69, .40); pad(q - 2, e("p10", 5), Dm, "warm", -25)
    # the old sky
    chain(b("p11", -1), e("p11", 5), [Am, F_, C_, Dm, Bb], "warm", -22.5); pad(b("p11"), e("p11", 4), [69, 76], "glass", -32, a=5, r=6)
    for i, m in enumerate((69, 76, 74, 81, 72, 79, 77)): piano(w("p11", "Plough", -.6) + i * .5, m, .32, -3, .9, 2500, p=-.6 + .2 * i)
    tune(w("p11", "Orion", .2), .72, M2, 1.5, low=34); tune(e("p11", .2), 1.0, M3, 1.5, low=38)
    pad(b("p12"), e("p12", 7), [50, 57, 62, 66], "warm", -25, a=4, r=6); pad(b("p13", 6), e("p13", 2), [38, 45], "low", -26); pad(b("p14"), e("p14", 2), [38, 45, 52], "bow", -27, a=4); tune(w("p14", "ten"), .8, M1[:3], -2)
    chain(b("p16"), e("p16", 3), [Gm, Dm], "warm", -24.5); tune(e("p16", .1), .85, M1, -1); chain(b("p17", 1), e("p17", 1), [F_, C_, Bb], "warm", -26); chain(w("p18", "nothing"), e("p18", 4), [Bb, F_, Dm], "warm", -23); tune(e("p18", -.2), .9, M3, .5, low=34)
    # the stone
    pad(e("p20", -2), e("p20", 7), [38, 45, 50], "low", -25, a=5); pad(b("p21", -.4), e("p21", 2), [57, 64, 69], "glass", -31, a=2, r=4); toll(b("p21", -.3), 26, -19); chain(b("p22"), e("p22", 1), [Dm, Bb, F_, C_, Am], "warm", -22.5); tune(w("p22", "hers", .1), .8, M1, 0)
    for i in range(12): piano(w("p22", "People", .2) + i * .62, (62, 69, 67, 64)[i % 4], .33 - .008 * i, -3, .8, 1700, p=-.7 + .12 * i)
    piano(e("p22", .25), 74, .34, -1, .8); piano(e("p22", .9), 73, .30, -2, .8)
    # the elephant
    pad(b("p23", 2), e("p23", 2), [38, 45, 50], "bow", -26, a=5); pad(b("p24"), e("p24", 2), [34, 41, 46, 53], "low", -22, a=4); q = w("p25", "now", 0, 1)
    for i in range(9): thump(q - 5.4 + i * .62, -31 + i * 1.1, 50, .2, .02)
    pad(b("p25", 3), q - .05, [38, 45, 50, 57], "bow", -23, a=6, r=.25); toll(q + 1.02, 26, -11); chain(q + 2, e("p25", 5), [Bb, F_], "warm", -22); tune(e("p25", .1), .9, M2, 1, low=41)
    # not at the top
    pad(b("p26"), b("p28"), [26, 38], "low", -23, a=3); pad(b("p27"), e("p28"), [38, 44, 50], "bow", -28, a=5); toll(w("p27", "chewed"), 25, -19); pad(b("p29", 1), e("p29", 3), [37, 38], "low", -25, a=6, r=6); toll(w("p29", "child"), 26, -20)
    chain(b("p30"), e("p30", 5), [Dm, Bb, Gm, F_, C_, Dm], "warm", -22); tune(w("p30", "living", .3), .95, M1, .5, low=34); tune(e("p30", .1), 1.0, M3, 2.0, low=38, wet=.7)
    # a rock, a sunset, a compass
    pad(b("p31", 3), w("p31", "It"), [38, 39], "bow", -26, a=6, r=1); pad(w("p31", "splashes", -.5), e("p31", 2), [62, 69, 74, 81], "glass", -28, a=2, r=5); chain(b("p32"), e("p32", 2), [Gm, Dm], "warm", -24); pad(b("p33"), e("p33", 4), [33, 45, 52], "low", -22, a=4)
    r = np.random.default_rng(4)
    for i in range(16): q = b("p33", 1.4) + i * .85 + r.uniform(-.1, .1); piano(q, int(r.choice([57, 64, 69, 71, 76])), .26, -4, .95, 1500, p=r.uniform(-.7, .7))
    chain(e("p33", -3), e("p34"), [Am, Dm], "warm", -24); tune(e("p33", .3), 1.0, M1, 0)
    # night
    pad(e("p34"), e("p35", 8), [26, 38], "low", -22, a=5, r=3); pad(b("p35"), e("p35", 7.8), [50, 51], "bow", -31, a=6, r=2); chain(b("p36", -.6), e("p36", 1), [Bb, F_], "warm", -22, ov=4); tune(w("p36", "changes", -.4), .8, M2, .5)
    chain(b("p37"), e("p38", 2), [Dm, Gm, Am], "warm", -26); chain(w("p38", "stories", -.8), e("p39", 5), [F_, C_, Bb, F_], "warm", -23); tune(w("p38", "stories", .1), .7, M2, 0); tune(w("p39", "favourite", -.6), .8, M3, 1, 0, 41)
    chain(b("p40", -1), e("p40", 4), [Dl, Bb, Gm, Dl], "warm", -21.5); pad(w("p40", "ember", -1), e("p40", 4), [62, 69, 74], "choir", -29, a=2, r=5); tune(w("p40", "ember", .4), 1.0, M1, 1.0, low=38); tune(e("p40", -.2), 1.0, M3, 1.0, low=34)
    # your turn: nothing at all, and then very little
    pad(e("p42", 5), b("p44", 2), [38, 45], "low", -25, a=4); chain(b("p44"), e("p44", 3), [Dm, Bb, F_, Am, Dm], "warm", -23); pad(w("p44", "everyone"), e("p44", 3), [69, 74, 76], "choir", -29, a=4, r=4); tune(e("p44", -.3), .9, M1, .5)
    chain(b("p45", 1), e("p45", 4), [Gm, Dm, Bb, F_, Dm], "warm", -23.5); tune(w("p45", "nobody", .2), .95, M1, -.5, low=31); tune(e("p45", .1), 1.05, M3, 1.0, low=34); pad(b("p46"), e("p46", 9), [26, 38], "low", -25, a=6, r=5)
    # and it's still lit
    z = b("p48"); chain(b("p47", -1), z - .5, [Bb, C_], "warm", -23); chain(z + .2, e("p48", 9.5), [Dm, F_, Bb, C_, Dm], "warm", -18.5, ov=4); pad(z + .8, e("p48", 8.5), [57, 62, 69, 74], "choir", -26, a=3, r=6); toll(z + 1.2, 26, -15); tune(e("p48", .1), 1.0, M3, 3.5, 0, 38, .7, 2400); tune(e("p48", .1), 1.0, M3, -6, 12, None, .9, 2600)
    # since
    chain(b("p49", -1), e("p49", 3), [Bb, F_, C_, Gm, Dm, Bb], "warm", -21.5)
    for i in range(22): piano(b("p49", .5) + i * .55, (62, 69, 67, 64, 62, 69, 72, 69)[i % 8], .34, -5, .85, 1800, p=.6 * math.sin(i))
    pad(b("p50"), e("p50", 3), [38, 45, 53], "warm", -26, a=4, r=4); tune(e("p50", -.2), .95, M1, .5, low=34)
    z = e("p51"); tune(z + .3, 1.05, M3, 2.5, 0, 38, .75, 2300); chain(b("p51", -.5), END - 1, [Bb, F_, Dm], "warm", -21.5)
    chain(END - 3, TOT - 1, [Bb, C_, Dm, F_, Bb, Dm], "warm", -20); tune(END + 1.5, .95, M1, 1.5, low=34); tune(END + 7.5, .95, M2, 1.5, low=41); tune(END + 13.5, .95, M1, 1.5, low=34); tune(END + 19.5, 1.05, M3, 1.5, low=38); piano(END + 27.3, 50, .4, 0, .8); piano(END + 27.4, 62, .36, 0, .8)

def fire(t0, t1, g=-38, name="fire_small_quiet_pops", at=0.0, a=2.5, r=2.5, **k): rec(name, t0, t1, g, a, r, at, lo=k.pop("lo", 60), **k)
def world():
    # the beach
    t = b("p5", 3); [bed(i, min(i + 8.4, t + 2), 90, 1500, -21, a=4.0, r=4.2, seed=int(i), color=1.2, gust=(3.5, .35, 1.0), wet=.1) for i in np.arange(0, t, 6.1)]; rec("lake_shore_lapping", 0, t + 2, -38, 3, 5, lo=180); rec("geese_far", 3.5, t - 4, -45, 4, 6, wet=.3); rec("feet_wet_sand_water", b("p4", .5), e("p4"), -42, 2, 3, lo=250, hi=3000, wet=.2)
    z = e("p5"); fire(z + .3, b("p6", 1), -39, a=1.0)
    # before light
    q = b("p12"); rec("night_crickets_italy", b("p6", -2.5), q + 6, -45, 4, 8, lo=300); rec("wind_dry_grass", b("p6", -2), b("p8"), -43, 3, 4); fire(b("p6", -1.5), b("p10"), -39, at=20); rec("lion_roar_distant", b("p7", -.5), None, -50, 2, 4, wet=.35, p=-.5); rec("lake_shore_lapping", b("p7"), b("p8"), -47, 3, 3, lo=150)
    fire(b("p10", -.6), b("p11", 1), -35, "fire_embers_sparse", lo=90, a=1.5); fire(w("p10", "if"), b("p11"), -38, at=70); rec("owl_scops_ambience", b("p11", 6), b("p11", 26), -50, 4, 5, wet=.4, p=.5); rec("wind_dry_grass", b("p11", -1), b("p12"), -46, 3, 4, at=60)
    # the birds all start at once
    k = e("p12"); rec("predawn_africa_kruger", b("p12", -3), k + 2, -42, 4, 3); fire(b("p12", -2), k + 9, -42, at=100); rec("dawn_africa_kruger_hippos", w("p12", "birds", -.3), b("p13", 9), -31, 1.4, 7); rec("garden_lake_tanzania_birds", w("p12", "all", 0), b("p13", 8), -35, 1.2, 6, p=.3); rec("dawn_chorus", w("p12", "start", -.2), k + 8, -35, .9, 5, p=-.3); rec("cranes_far", k + .6, k + 12, -34, 2, 6, at=20, wet=.25)
    rec("reeds_waves", b("p13", 4), b("p14", 1), -40, 4, 3); q = w("p13", "Most", -.8); rec("rain_distant_thunder", q, b("p14", 1.2), -31, 1.6, 2.5); rec("wind_dry_grass", b("p14"), b("p15"), -47, 2, 3, at=90, hi=1200)
    rec("lake_shore_lapping", b("p15", -1), b("p17"), -41, 3, 3, lo=120); rec("fire_crackle_birds", b("p15"), b("p17"), -42, 3, 3); rec("reeds_wind_lake", b("p16", -1), e("p18"), -42, 4, 4)
    # breakfast
    rec("cranes_close", s0("cranes", 1.6), None, -39, .3, 2, wet=.25, p=.15)
    rec("garden_lake_tanzania_birds", b("p17", -1), b("p18", 2), -43, 3, 4, at=60); rec("nut_crack_shell", w("p17", "Acorns", .25), None, -36, .02, .4, wet=.1); q = w("p17", "popcorn", -.5); rec("fire_crackle_dry", w("p17", "off", -.6), q + 3.2, -31, .5, 1.4); [rec("twig_breaks", q + o, q + o + .16, -30 + g, .002, .08, at=.6, lo=900, p=p) for o, g, p in ((.1, 0, -.4), (.42, -3, .5), (.55, 1, .1), (.95, -2, -.6), (1.1, 0, .6), (1.7, -4, 0), (2.3, -3, .3))]
    rec("lake_shore_lapping", b("p18"), b("p19"), -39, 3, 3, at=50, lo=120); rec("stone_splash_big", b("p18", 1.6), None, -40, .01, .8, wet=.3, hi=2500); fire(w("p18", "warmed", -.6), b("p19", 1), -36, "fire_dying_sizzle", a=1.5); fire(w("p18", "Cooked"), b("p19", 1), -39, at=140)
    # the stone: his own sound, on his own frames
    CL = json.load(open(f"{WORK}/clips/knap.json")); rec("reeds_wind_lake", b("p19", -1), b("p23"), -47, 3, 4, at=60)
    for n in ("knap_take", "knap_a"):
        if n in SHOT and n in CL:
            for o, at in CL[n]["hits"]: stones(s0(n) + o - .05, at - .05, .62, CL[n].get("g", -5), .16, .004, .35)
    H = hits(); ST = json.load(open(os.environ["STRIKES"])); z = s0("making"); r = np.random.default_rng(2)
    for i, t in enumerate(ST):
        if z + t < s1("making", -.3): stones(z + t - .035, H[int(r.integers(len(H)))] - .035, .42, -7 + 1.5 * r.normal(), .22, .004, .25)
    rec("midday_cicadas_soft", b("p22", 2), b("p23", 1), -48, 5, 4); rec("breath_calming", e("p22", 1.0), None, -48, .3, 1.5, at=2.5, lo=250)
    # the elephant
    rec("elephant_rumble_trumpet", b("p23", -1.2), b("p24"), -31, .5, 3, wet=.25, p=.2); rec("midday_cicadas", b("p23", -.5), b("p26"), -41, 3, 5); rec("feet_mud_puddles", b("p23", .5), b("p23", 9), -39, 1, 3, wet=.1); rec("flies_swarm", w("p23", "lying", -.5), b("p24", 4), -40, 1.5, 3); rec("wind_dry_grass", b("p24"), b("p26"), -44, 3, 3, at=40)
    rec("bone_crack", w("p24", "broken", -.1), None, -34, .02, .6, wet=.25); [thump(w("p24", x, -.05), g, f, .2, .35) for x, g, f in (("stone", -24, 70), ("boulder", -21, 52), ("oak", -23, 62))]; rec("wood_split", w("p24", "levers", -.2), w("p24", "levers", 1.8), -40, .3, .8, at=.8, hi=1600, wet=.2)
    q = w("p25", "now", 0, 1); [rec("branch_snap", w("p25", x, 0), w("p25", x, 1.2), -40, .3, .6, hi=1800, wet=.2) for x in ("log", "tusks")]; rec("breath_after_running", q - 5.2, q - .15, -41, 1.5, .1, lo=200); rec("foot_drag", q - 1.2, q, -36, .3, .1); rec("rockslide_small", q + .15, q + 3.4, -27, .25, 2.2, at=6); thump(q + 1.04, -8, 44, .34, .5); thump(q + 1.10, -12, 60, .22, .7); rec("dirt_rock_debris", q + 1.0, q + 8, -34, .05, 4, at=1); rec("feet_mud_jungle", q + 1.0, q + 1.9, -30, .01, .5, rate=.7); rec("flies_swarm", q + 3, b("p26", 2), -42, 3, 3)
    # not at the top
    rec("hippo_grunts", b("p26", -.4), None, -31, .3, 2, wet=.25, p=-.3); rec("wind_dry_grass", b("p26", -1), b("p30"), -41, 3, 5, at=20); rec("lion_sawing_grunts", w("p26", "somewhere", -.3), None, -37, .6, 4, wet=.45, p=.5); rec("bone_crack_wood", w("p27", "chewed", .05), None, -39, .02, .6, wet=.25, hi=3500); rec("night_hyena_close", w("p27", "hyena", -.2), None, -37, .8, 4, wet=.4, lo=250, p=-.4)
    rec("flies_near_ground", b("p28"), b("p29", 1), -45, 2, 3); rec("vulture_griffon", b("p28", 1), b("p29"), -48, 2, 3, wet=.3, lo=300); rec("wind_tree_leaves", b("p30", -1), b("p31", 1), -46, 4, 4, hi=5000); fire(w("p30", "somebody", -1), b("p31"), -42, at=30)
    # late
    rec("fire_big_crackle", s0("lava", -.1), s1("lava", .3), -27, .25, .7, rate=.55, lo=45, hi=2600, wet=.2)
    rec("midday_cicadas_soft", b("p31", -2), w("p31", "It", .4), -42, 4, 1.5); rec("wind_prairie", b("p31", -1), b("p33"), -44, 3, 4, lo=70); q = w("p31", "comes"); rec("thunder_big_clap", q + .1, q + 9, -30, 1.2, 6, hi=420, wet=.35, rate=.62); rec("boom_distant_a", q + .3, None, -30, .01, .5, rate=.45, wet=.6); rec("hail_shower", w("p31", "splashes", -.2), w("p31", "looking", 1), -39, 1.5, 3.5, lo=700, wet=.3); rec("cranes_far", b("p32", -1), e("p32", 3), -38, 3, 4, at=70, wet=.4)
    pulse_ = b("p33"); bed(pulse_, w("p33", "mud", -.4), 60, 260, -30, 3, 3, seed=9, color=1.6, gust=(5, .5, 1), wet=.4); rec("lake_shore_lapping", w("p33", "mud", -1.2), b("p34", 2), -36, 2, 4, hi=620, at=20)
    # night
    q = b("p34", -4); n1 = b("p35"); rec("reeds_waves", q, n1 + 1, -41, 3, 4); rec("owl_scops", b("p34", -1.2), None, -36, .1, 1, wet=.5, p=.55); rec("owl_scops_ambience", b("p34", 4), n1 + 4, -46, 3, 4, wet=.2, p=.4); rec("night_marsh_frogs", b("p34", -.5), e("p35", 2.2), -37, 5, .35); rec("night_crickets_italy", b("p34"), e("p35", 2.4), -42, 6, .5, lo=250); fire(q + 1, b("p36"), -37, at=10)
    z = e("p35"); rec("night_hyena_far", z + .4, z + 2.4, -40, .4, .3, wet=.3); rec("stick_break", z + 2.35, None, -29, .003, .3, wet=.35, p=.45); rec("breath_scared_short", z + 3.4, None, -43, .4, .8, lo=200); rec("hyena_whoop_clean", z + 4.0, None, -36, .1, 1, wet=.6, p=-.55); rec("night_crickets_italy", z + 5.6, b("p41"), -45, 5, 5, lo=300, at=60); rec("night_marsh_frogs", b("p36", 3), b("p40"), -46, 6, 5, at=40)
    # closer
    fire(b("p36", -.8), b("p40", 1), -33, "fire_big_crackle", a=2); fire(b("p37"), b("p40"), -39, at=60); [rec("murmur_small_group", t0, t1, -41, 1.5, 2, at=a_, back=True, lo=160, hi=1500, wet=.15) for t0, t1, a_ in ((w("p36", "closer"), b("p37", .5), 2), (w("p38", "wrote", .5), e("p39", 4), 0))]; rec("humming_alto_drone", w("p39", "laughs", .8), None, -47, 1.5, 4, hi=1800, wet=.4)
    fire(b("p40", -.6), b("p41", 1), -34, "fire_embers_sparse", lo=90); fire(b("p40"), b("p42"), -38, at=120)
    # your turn
    rec("breath_calming", b("p41", 2), None, -47, 1, 2, wet=.2, lo=200, rate=.8); fire(b("p41"), e("p42", 9), -40, at=150); rec("night_crickets_italy", b("p43", -1), b("p47", 2), -46, 4, 6, lo=300, at=20); fire(b("p43", -1), b("p44", 2), -38, at=12); fire(b("p45", -1), b("p47", 1), -38, at=40); fire(w("p45", "crumbs", -1.4), e("p45", 4), -36, "fire_embers_sparse", lo=90); rec("wind_dry_grass", b("p44"), b("p46"), -47, 4, 4, at=100)
    rec("jackals_howling", b("p46", .3), None, -46, 2, 4, at=2, wet=.6, p=.5); [rec("breath_calming", b("p46", o), None, -46, .8, 1.5, p=p, lo=180, rate=.72, wet=.1) for o, p in ((1.6, -.6), (6.2, -.4), (10.4, -.65))]; q = w("p46", "put", .9); rec("wood_split", q, q + .7, -35, .004, .5, at=.75, hi=1300, wet=.1); rec("fire_crackle_dry", q + .3, q + 9, -34, .3, 5); rec("night_marsh_frogs", b("p46"), b("p47", 3), -45, 5, 5, at=70); rec("night_hyena_far", e("p46", 2.5), e("p46", 9), -47, 2, 3, wet=.6, at=20, p=-.5); rec("breath_after_running", s0("wolf", .5), s0("wolf", 3.8), -40, .5, 1.2, rate=.52, hi=1100, lo=90, wet=.1); rec("feet_mud_jungle", s0("wolf", 1.0), s0("wolf", 2.6), -44, .1, .6, rate=.6, hi=900)
    # still lit
    q = b("p47"); rec("predawn_africa_kruger", q - 3, q + 10, -42, 4, 3, at=60); rec("dawn_africa_kruger_hippos", q + 3, b("p49", 2), -34, 4, 7, at=90); rec("garden_lake_tanzania_birds", b("p48"), b("p49", 2), -38, 3, 6, at=110); fire(q - 1, b("p49", 1), -35, at=80); rec("cranes_close", e("p48", 1.4), None, -37, .8, 2, wet=.45, p=.4)
    # since
    q = b("p49"); fire(q, w("p49", "nurse"), -43, "fire_embers_sparse", lo=120); s = w("p49", "nurse", -.3); bed(s, s0("ship", .4), 90, 900, -36, .8, .8, seed=31, color=1.4); [K.pulse(s + .35 + i * .92, .09, 780, -40, .4, .4) for i in range(int((s0("ship") - s) / .92))]; bed(s0("ship"), s0("room", .5), 34, 150, -24, .8, .8, seed=32, color=1.6, gust=(1.2, .8, 1)); bed(s0("ship"), s0("room", .5), 300, 1800, -38, 1, 1, seed=33, color=1.3, gust=(2.5, .3, 1)); rec("baby_4months", w("p49", "baby", .2), None, -39, .05, .5, hi=2600, wet=.3); bed(s0("room"), b("p50", 1), 80, 700, -40, .8, 1.5, seed=34, color=1.5)
    bed(b("p50", -.5), b("p51", 1), 70, 420, -36, 2, 3, seed=35, color=1.5, gust=(8, .8, 1)); q = b("p51"); fire(q - .6, END + 6, -34, "fire_small_quiet_pops", at=30, a=2.5, r=5); rec("night_crickets_italy", q + 1, END + 8, -45, 5, 8, lo=300, at=100); rec("predawn_africa_kruger", END + 1, TOT, -42, 6, 8, at=20); rec("lake_shore_lapping", END, TOT, -44, 5, 7, lo=150)

if __name__ == "__main__":
    t = time.time(); compose(); print("music", round(time.time() - t), "s", flush=True); world(); print("world", round(time.time() - t), "s", flush=True); json.dump(sorted(USED), open(f"{WORK}/used_sounds.json", "w"))
    m = bus["dry"] + K.space(bus["wet"], 8.0, 5) * .85; bus["dry"] = bus["wet"] = None; m = np.stack([filt(c, "highpass", 28, 2) for c in m]); sf.write(f"{WORK}/music.wav", m.T, SR, subtype="FLOAT"); del m
    x = bus["fxdry"] + K.space(bus["fxwet"], 4.0, 8) * .8; x = np.stack([filt(c, "highpass", 32, 2) for c in x]); h = np.abs(x); x = np.where(h > .5, np.sign(x) * (.5 + .4 * np.tanh((h - .5) / .4)), x).astype(np.float32); sf.write(f"{WORK}/sfx.wav", x.T, SR, subtype="FLOAT"); print("done", round(time.time() - t), "s")
