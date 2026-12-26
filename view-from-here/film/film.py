"""The View From Here: the edit. Every shot starts on a spoken word."""
import bisect, json, re
from stage import *
import drawn as D, space as S
TL = json.load(open(f"{WORK}/timeline.json")); B = TL["beats"]; TOTAL, STORY_END = TL["total"], TL["story_end"]; SHOTS = []

def key(s): return re.sub(r"[^a-z0-9]", "", s.lower())
def said(p, word, n=0):
    h = [s for x, s, e in B[p]["words"] if key(x).startswith(key(word))]; assert h, (p, word); return h[min(n, len(h) - 1)]
def when(p, at):
    if at is None: return B[p]["start"]
    if isinstance(at, (int, float)): return B[p]["start"] + at
    if at[0] == "end": return B[p]["end"] + at[1]
    return said(p, at[0], at[2] if len(at) > 2 else 0) + at[1]
def shot(p, at=None, x=1.2, mix="fade", **mk):
    """Begin a shot at a passage, a number of seconds into it, at a word ("word", offset), or after it ("end", offset). x: how long it takes to replace the last one; mix: how."""
    def deco(fn): SHOTS.append(dict(name=fn.__name__, start=when(p, at) if p else 0.0, x=x, mix=mix, mk=mk, fn=fn)); return fn
    return deco
def Q(t0): return lambda p, w, n=0: (B[p]["end"] if w == "end." else said(p, w, n)) - t0

def still(name, dx=(-14, 14), dy=(0, 0), zoom=(1.03, 1.09), push=(0, .06), c=(.5, .5), pivot=.25, fx=None, **g):
    """A painting with a slow camera and something alive in it."""
    def scene(t, d, q):
        u = t / max(d, .1); P = paint(name); rp = fx and fx.get("water"); f, dd = P.view(lerp(*dx, u), lerp(*dy, u), lerp(*zoom, u), lerp(*push, u), *c, pivot, ripples(t, rp(), fx.get("amp", 2.0)) if rp else None)
        if g: f = grade(f, **g)
        if fx and "do" in fx: f = fx["do"](f, dd, t, d, q)
        return f
    return scene
def add_shot(name, p, at=None, x=1.2, mix="fade", mk=None, **k): fn = still(name, **k); fn.__name__ = name; SHOTS.append(dict(name=name, start=when(p, at), x=x, mix=mix, mk=mk or {}, fn=fn))
def blk(shot_, p, at=None, x=1.2, speed=1.0, zoom=1.0, oy=0, after=None, t0=0.0, mix="fade", **mk):
    """The block of world, played as it was rendered, or fitted to the length of the shot (speed=0)."""
    def scene(t, d, q): b = block(shot_); f = b.at(t0 + (t * speed if speed else t / d * b.sec), zoom, oy); return after(f, t, d, q) if after else f
    scene.__name__ = "block_" + shot_; SHOTS.append(dict(name=scene.__name__, start=when(p, at), x=x, mix=mix, mk=mk, fn=scene))

# ------------------------------------------------------------------ this evening
@shot(None)
def open_hill(t, d, q): return D.open_hill(t, d, q)
@shot("p2", -.8, 2.6)
def evening(t, d, q):
    f, dd = D.evening(t, d, q, start=.30, rate=20); k0 = q("p2", "ten") - .4; a = ramp(t, k0, k0 + .8) * (1 - ramp(t, d - .9, d - .1)); footlight(f, .6 * a, .62)
    for i, v in enumerate((10, 100, 1000, 10000, 100000, 1000000)): al = window(t, k0 + .32 * i, d, .5, .9); text(f, commas(v), 400 + i * 225, H - 112, 38, "serif", BONE, al * (1 - .07 * i), anchor="c")
    return f
@shot("p3", ("pictures", -1.4), 1.0)
def points(t, d, q): return D.points(t, d, q)
add_shot("strata", "p3", ("worked", -.4), 1.2, dx=(-26, 26), zoom=(1.10, 1.04), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 60, .35, wind=14)))
add_shot("icecore", "p3", ("ice", -.5), .9, dx=(20, -20), zoom=(1.12, 1.06), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 40, .4, (.7, .88, 1), rise=-9, wind=3)))
@shot("p3", ("light", .1), .9)
def starlight(t, d, q): return D.starlight(t, d, q)
@shot("p4", -.4, 1.0)
def thursday(t, d, q): return D.thursday(t, d, q)
def title(f, t, d, q):
    a = window(t, 2.6, d - 1.0, 1.8, 1.0); text(f, "The View From Here", W / 2, 208, 92, "serif2", BONE, a, track=22, anchor="c", blur=3.0 * (1 - ramp(t, 2.6, 4.2))); return f
blk("intro", "p4", ("end", .9), 1.4, speed=1.0, zoom=.95, oy=66, after=title)
# ------------------------------------------------------------------ ten, a hundred
blk("ten", "p5", -.6, 1.6, speed=.9, oy=40)
@shot("p6", -.7, 1.2)
def everyone(t, d, q): return D.everyone(t, d, q)
def twopeople(f, dd, t, d, q): rays(f, t, .16, .85, -.1); return motes(f, t, 90, .45, (1, .85, .6), d=dd)
add_shot("hill_100", "p6", ("There", -.5), 1.6, dx=(18, -18), zoom=(1.04, 1.12), c=(.35, .7), fx=dict(do=twopeople))
@shot("p7", -.5, 1.2)
def triptych(t, d, q): return D.triptych(t, d, q)
# ------------------------------------------------------------------ a thousand
blk("empty", "p8", -.9, 1.4, speed=1.4, t0=.9, oy=40)
add_shot("door", "p8", ("Nobody", .1), 1.4, dx=(-16, 16), zoom=(1.05, 1.13), c=(.55, .5), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 170, .6, (1, .9, .72), (1, 3.4), 5, -3, 18, d=dd)))
add_shot("table", "p8", ("People", -.4), 1.2, dx=(16, -16), zoom=(1.10, 1.04), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 140, .5, (1, .93, .8), (1, 3.4), 6, -3, 16, 5, d=dd)))
def flood(f, dd, t, d, q): return caustics(f, t, .10, (.6, 1, .85), (YY < 520).astype(np.float32) * .8)
add_shot("metro", "p9", -.5, 1.2, dx=(-20, 20), zoom=(1.03, 1.12), fx=dict(do=flood, water=lambda: smarr((YY - 640) / 120), amp=5.0))
@shot("p9", ("first", -.5), 1.2)
def frost(t, d, q): return D.frost(t, d, q)
add_shot("gutter", "p9", ("second", -.5), 1.2, dx=(-22, 22), zoom=(1.04, 1.10), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 80, .5, (1, 1, .95), (1, 3.2), 34, -8, d=dd)))
add_shot("bank", "p9", ("something", -.5), 1.2, dx=(12, -12), zoom=(1.03, 1.12), c=(.5, .6), fx=dict(do=lambda f, dd, t, d, q: motes(rays(f, t, .12, .5), t, 90, .5, d=dd)))
add_shot("birch", "p10", -.5, 1.2, dx=(-26, 26), zoom=(1.03, 1.10), fx=dict(do=lambda f, dd, t, d, q: rain(fog(f, dd, t, .45), t, .16)))
@shot("p10", ("root", -.7), 1.0)
def rootcrack(t, d, q): return D.rootcrack(t, d, q)
@shot("p10", ("Steel", -.5), 1.0)
def rebar(t, d, q): return D.rebar(t, d, q)
blk("forest", "p10", ("One", -1.3), 1.2, speed=0, oy=40)
add_shot("hill_1000", "p11", -.5, 1.8, dx=(-20, 20), zoom=(1.03, 1.09), fx=dict(do=lambda f, dd, t, d, q: motes(fog(f, dd, t, .55, (.95, .88, .76)), t, 70, .5, (1, .72, .35), (1.2, 3.6), 30, 22, 40, d=dd)))
add_shot("street_leaves", "p11", ("autumn", -.6), 1.4, dx=(-6, 6), zoom=(1.02, 1.12), push=(0, .04), fx=dict(do=lambda f, dd, t, d, q: motes(rays(fog(f, dd, t, .35, (1, .9, .72)), t, .14), t, 80, .7, (1, .68, .25), (1.6, 4.4), 16, 60, 46, d=dd)))
add_shot("leaves", "p11", ("leaves", -.5), 1.6, dx=(0, 0), dy=(-26, 26), zoom=(1.16, 1.04), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 40, .8, (.95, .95, 1), (1.4, 2.6), 60, -14, 60, 19)))
# ------------------------------------------------------------------ ten thousand
add_shot("dam", "p12", ("stone", -.6), 1.4, dx=(-20, 20), dy=(8, -8), zoom=(1.03, 1.10), fx=dict(do=lambda f, dd, t, d, q: fog(f, dd, t, .45, (.9, .94, .97), speed=34, near=.7)))
add_shot("cathedral", "p12", ("cathedral", -.5), 1.2, dx=(-14, 14), zoom=(1.03, 1.12), push=(0, .12), fx=dict(do=lambda f, dd, t, d, q: motes(rays(f, t, .16, .6), t, 90, .5, d=dd)))
def rush(f, dd, t, d, q): a = window(t, 1.0, d - .4, .8, .8); return note(footlight(f, .68 * a, .66), "\u2212 2.5 cm in ten thousand years", a)
add_shot("rushmore", "p12", ("faces", -.8), 1.2, dx=(7, -7), zoom=(1.02, 1.10), push=(0, .05), c=(.49, .42))            # two real photographs, see photos.py
add_shot("rushmore_close", "p12", ("two", -.4), 1.0, dx=(16, -14), dy=(4, -4), zoom=(1.07, 1.02), push=(.03, 0), fx=dict(do=rush))
add_shot("sahara_dry", "p13", -.5, 1.2, dx=(-18, 0), zoom=(1.02, 1.05), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 60, .35, (1, .9, .7), wind=80, rise=0)))
@shot("p13", ("Earth", -.8), 1.2)
def wobble(t, d, q): return S.wobble(t, d, q)
def greening(t, d, q):
    u = t / d; A, B_ = paint("sahara_dry"), paint("sahara_green"); k = clamp((t - .6) / 3.6); m = (lerp(0, 18, u), 0, lerp(1.05, 1.09, u), .05 * u); a, da = A.view(*m); b, db = B_.view(*m, ripple=ripples(t, band(560, 800, 60) * (B_.D < .6), 1.2)); return motes(age(a, b, k, None, 17, .20), t, 26, .8 * ramp(t, 3, 5), (1, 1, 1), (1.4, 2.4), 50, -6, 60, 19)
SHOTS.append(dict(name="greening", start=when("p13", ("There", -1.0)), x=1.2, mix="fade", mk={}, fn=greening))
add_shot("pyramids", "p14", -.6, 1.6, dx=(-24, 24), zoom=(1.02, 1.16), push=(0, .10), c=(.52, .42), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 90, .5, (1, .97, .85), (1, 3), 20, -5, d=dd), water=lambda: band(640, 1000, 60, 1200, 1920), amp=1.6))
# ------------------------------------------------------------------ a hundred thousand
@shot("p15", ("Look", -.8), 1.6)
def plough(t, d, q): return D.plough(t, d, q)
add_shot("icefront", "p16", -.4, 1.4, dx=(-18, 18), dy=(10, -6), zoom=(1.03, 1.10), fx=dict(do=lambda f, dd, t, d, q: snow(f, t, .7, 300, 60, 60, dd)))
blk("ice", "p16", ("All", -.6), 1.4, speed=0, oy=30)
add_shot("hill_ice", "p16", ("kilometre", -.7), 1.6, dx=(-18, 18), zoom=(1.03, 1.08), fx=dict(do=lambda f, dd, t, d, q: snow(fog(f, dd, t, .4, (.85, .90, .96), speed=40), t, .85, 420, 90, 55, dd)))
add_shot("ice_cave", "p17", -.5, 1.4, dx=(-22, 22), zoom=(1.02, 1.12), push=(0, .14), fx=dict(do=lambda f, dd, t, d, q: caustics(f, t, .10, (.5, .85, 1), dd < .7), water=lambda: band(700, 1080, 90), amp=2.5))
blk("thaw", "p17", ("planes", -.8), 1.2, speed=0, oy=30)
add_shot("hill_lake", "p17", ("lake", -.3), 1.6, dx=(-18, 18), zoom=(1.03, 1.08), fx=dict(do=lambda f, dd, t, d, q: glint(f, t, band(440, 900, 90) * (dd < .3), .09), water=lambda: band(420, 900, 60), amp=1.5))
add_shot("brick", "p17", ("gravel", -.5), 1.6, dx=(-16, 16), zoom=(1.12, 1.04), fx=dict(do=lambda f, dd, t, d, q: caustics(f, t, .34, mask=band(470, 1150, 240)), water=lambda: band(400, 1000, 160), amp=4.0))
# ------------------------------------------------------------------ a million
blk("moon", "p18", ("Though", -.7), 1.4, speed=0)
def visitor(f, dd, t, d, q):
    a = (1 - smarr((dd - .16) / .06)) * smarr((620 - YY) / 260); g = black(); stars(15000, 52).draw(g, .3 + t * .003, .3, a=1.0, t=t); u = clamp(t / d); x, y = lerp(560, 1330, u), 360 - 190 * math.sin(math.pi * lerp(.12, .72, u)); b = math.sin(math.pi * lerp(.10, .80, u)) ** 1.5; polyline(g, [(lerp(560, 1330, v), 360 - 190 * math.sin(math.pi * lerp(.12, .72, v))) for v in np.linspace(0, u, 40)], AMBER, .22, 1.0); glow(g, x, y, 34 * b + 4, (1, .52, .20), .30 * b); glow(g, x, y, 7 * b + 1.5, (1, .66, .36), 1.0 * b + .1); f += g * a[..., None]; al = window(t, q("p19", "new"), d, 1, .8); return note(f, "Gliese 710, in about 1.3 million years", al)
add_shot("million_night", "p19", -.5, 1.4, dx=(-10, 10), zoom=(1.02, 1.05), fx=dict(do=visitor), gain=.8)
add_shot("fox", "p20", -.4, 1.4, dx=(-18, 18), zoom=(1.03, 1.11), c=(.5, .5), fx=dict(do=lambda f, dd, t, d, q: motes(fog(f, dd, t, .3, (.95, .9, .82)), t, 60, .5, d=dd)))
add_shot("crows", "p20", ("crows", -.5), 1.4, dx=(18, -18), zoom=(1.03, 1.11), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 40, .4, (.7, .8, 1), d=dd)))
# ------------------------------------------------------------------ ten million
@shot("p21", ("end", -13.5) if B["p21"]["end"] - B["p21"]["start"] < 14 else ("about", -.8), 1.4)
def treeoflife(t, d, q): return D.treeoflife(t, d, q)
seeds = lambda f, dd, t, d, q: motes(f, t, 120, .8, (1, .86, .56), (1.2, 4.6), 9, -16, 34, 7, d=dd, glowr=2.4)
blk("tenm", "p21", ("This", -.6, 1), 1.6, speed=0, oy=30)
add_shot("f_hall", "p21", ("We", -.6, 1), 1.8, dx=(-20, 20), dy=(14, -10), zoom=(1.03, 1.13), push=(0, .12), fx=dict(do=lambda f, dd, t, d, q: seeds(rays(f, t, .16, .55), dd, t, d, q)))
add_shot("f_flowers", "p21", ("end", 1.6), 1.8, dx=(22, -22), zoom=(1.03, 1.11), push=(0, .12), fx=dict(do=seeds))
add_shot("f_canopy", "p21", ("end", 4.8), 1.8, dx=(-20, 20), dy=(-14, 10), zoom=(1.12, 1.03), fx=dict(do=lambda f, dd, t, d, q: seeds(fog(f, dd, t, .35, (1, .86, .76)), dd, t, d, q)))
add_shot("hill_10m", "p22", ("will", 0), 1.8, dx=(-18, 18), zoom=(1.03, 1.09), fx=dict(do=lambda f, dd, t, d, q: seeds(fog(f, dd, t, .3, (1, .85, .8)), dd, t, d, q)))
add_shot("f_herd", "p22", ("isn't", -.3, 1), 1.6, dx=(20, -20), zoom=(1.03, 1.10), fx=dict(do=lambda f, dd, t, d, q: fog(f, dd, t, .35, (1, .9, .76)), water=lambda: band(620, 1080, 90), amp=2.0))
add_shot("f_night", "p22", ("just", -.1), 1.8, dx=(-20, 20), zoom=(1.03, 1.11), push=(0, .1), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 90, 1.0, (.7, 1, .72), (1.2, 3.4), 5, -4, 60, 21, 1.0, dd, glowr=3), water=lambda: band(700, 1080, 90), amp=2.0))
add_shot("f_falls", "p22", ("end", .6), 1.8, dx=(18, -18), dy=(16, -10), zoom=(1.03, 1.10), fx=dict(do=lambda f, dd, t, d, q: fog(f, dd, t, .4, (.95, .97, 1), speed=30)))
add_shot("f_birds", "p22", ("end", 4.2), 1.6, dx=(-20, 20), zoom=(1.03, 1.09), fx=dict(water=lambda: band(640, 1080, 90), amp=2.0))
# ------------------------------------------------------------------ a hundred million
@shot("p23", ("far", -1.6), 1.4)
def mirror(t, d, q): return D.mirror(t, d, q)
blk("hundredm", "p24", -.7, 1.4, speed=0, oy=20)
add_shot("cliff", "p24", ("line", -.9), 1.6, dx=(-26, 26), zoom=(1.03, 1.12), c=(.5, .5), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 14, .8, (1, 1, 1), (1.4, 2.4), 50, -10, 70, 19), water=lambda: band(880, 1080, 60), amp=2.5))
add_shot("cliff_close", "p24", ("Rust", -.5), 1.4, dx=(-30, 30), zoom=(1.10, 1.16), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 40, .35)))
# ------------------------------------------------------------------ two hundred and fifty million
@shot("p25", ("continents", -1.0), 1.6)
def drift_globe(t, d, q): return S.drift_globe(t, d, q)
sand = lambda f, dd, t, d, q: motes(haze(f, dd, .10, (1, .62, .40)), t, 220, .5, (1, .72, .48), (.8, 2.6), 210, -8, 22, 14, .3)
blk("dunes", "p26", -.6, 1.4, speed=0, oy=20)
add_shot("dunes", "p26", ("Fifty", -.7), 1.5, dx=(-22, 22), zoom=(1.03, 1.10), fx=dict(do=sand))
add_shot("volcano", "p26", ("volcanoes", -1.0), 1.4, dx=(18, -18), zoom=(1.03, 1.10), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 170, 1.0, (1, .42, .12), (1, 3.4), 26, -46, 40, 10, .7, dd, glowr=2)))
add_shot("dunes_dawn", "p27", -.5, 1.6, dx=(-22, 22), zoom=(1.03, 1.09), fx=dict(do=lambda f, dd, t, d, q: fog(f, dd, t, .25, (1, .86, .82))))
def desertnight(f, dd, t, d, q): a = (1 - smarr((dd - .14) / .05)) * smarr((760 - YY) / 160); g = black(); stars(26000, 61, .95).draw(g, .3 + t * .012, .35 + t * .004, a=1.7, t=t); mw = np.exp(-((YY - 330 + (XX - 960) * .34) / 170) ** 2) * (.4 + .9 * drift(62, t * 6, 0, .8, 4, 6)); lane = smarr((drift(63, t * 6, 0, 1.4, 5, 5) - .50) / .16) * np.exp(-((YY - 345 + (XX - 960) * .34) / 70) ** 2); g = g * (1 + 2.2 * mw * (1 - .7 * lane))[..., None] + (mw * .24 * (1 - .75 * lane))[..., None] * np.float32([.78, .80, 1]); f += g * a[..., None]; return f
add_shot("dunes_night", "p27", ("night", -.8), 1.8, dx=(-14, 14), zoom=(1.02, 1.06), fx=dict(do=desertnight), gain=.85)
add_shot("burrow", "p27", ("small", -1.4), 1.6, dx=(-14, 14), zoom=(1.03, 1.12), c=(.5, .55), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 40, .4, (.7, .8, 1), d=dd)))
@shot("p27", ("end", .4), 2.0)
def nightsky(t, d, q): f = black(); f += (np.clip((YY - 200) / 900, 0, 1) ** 2 * .06)[..., None] * np.float32([.35, .5, .95]); return desertnight(f, np.zeros((H, W), np.float32), t + 20, d, q)
# ------------------------------------------------------------------ six hundred million
@shot("p28", -.5, 1.6)
def shadowcone(t, d, q): return D.shadowcone(t, d, q)
def eclipse(t, d, q):
    P = paint("eclipse_land"); u = t / d; f, dd = P.view(lerp(-12, 12, u), 0, lerp(1.02, 1.06, u), .04 * u, ripple=ripples(t, band(700, 1080, 90), 1.6)); T0 = q("p28", "touches") - .1; T1 = q("p28", "time", 1) + .05; off = np.interp(t, [0, T0, T1, T1 + 1.5], [420, 12, -12, -260]); dark = 1 - smooth(abs(off) / 260); f = grade(f, lerp(1.0, .52, dark)); cx, cy = 960, 330; g = black()
    D.eclipse_disc(g, cx, cy, 86, 88.5, off, lerp(.9, 1.0, dark)); out = 1 - ramp(t, T1 + 1.0, T1 + 1.8)      # between the two passes the Sun is whole, so the dissolve is not seen
    if out < 1: g2 = black(); D.eclipse_disc(g2, cx, cy, 86, 73, np.interp(t, [T1 + 1.2, T1 + 3.6, d + 2], [230, 0, -26]), .95, True); g = g * out + g2 * (1 - out); f = f * lerp(1, .78, 1 - out)
    st = black(); stars(7000, 64).draw(st, .2, .3, a=.8 * dark * out, t=t); sky = smarr((560 - YY) / 160)[..., None]; hole_ = np.clip(1 - np.clip(88 - np.hypot(XX - cx - off * .93, YY - cy - off * .36), 0, 1) * clamp((dark - .84) / .14), 0, 1)[..., None]; return (f + st * sky) * hole_ + g
SHOTS.append(dict(name="eclipse", start=when("p28", ("So", -.7)), x=1.6, mix="fade", mk={}, fn=eclipse))
# ------------------------------------------------------------------ a billion
@shot("p29", ("something", -1.2), 1.6)
def oldersun(t, d, q): return S.oldersun(t, d, q)
heatair = lambda f, dd, t, d, q: motes(haze(f, dd, .12, (1, .92, .78)), t, 80, .35, (1, .93, .8), (1, 3), 60, -4)
add_shot("hill_billion", "p30", -.5, 1.4, dx=(-16, 16), zoom=(1.03, 1.08), fx=dict(do=heatair, water=lambda: band(300, 620, 120), amp=2.2))
add_shot("forest_dead", "p30", ("plants", -.2), 1.4, dx=(-5, 5), zoom=(1.03, 1.12), push=(0, .01), fx=dict(do=heatair))
@shot("p30", ("Then", -.4), 1.2)
def lastgrass(t, d, q): return D.lastgrass(t, d, q)
add_shot("moss", "p30", ("last", .1), 1.6, dx=(-14, 14), zoom=(1.03, 1.20), c=(.5, .55), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 40, .3)))
def fading(t, d, q):
    u = t / d; A, B_ = paint("sea_pale"), paint("sea_orange"); s = q("p31", "orange") - 2.6; k = smooth((t - s) / 5.5); w_ = band(520, 1080, 90); m = (lerp(-14, 14, u), 0, lerp(1.03, 1.08, u), .04 * u); a, _ = A.view(*m, ripple=ripples(t, w_, 2.0)); a = grade(a, 1.0, 1.0, 1 - .5 * ramp(t, 0, s))
    if k <= 0: return a
    b, _ = B_.view(*m, ripple=ripples(t, w_, 2.0)); y = smarr((k * 1.7 - (1 - YY / H) * .7) / .9)[..., None]; return a * (1 - y) + b * y
SHOTS.append(dict(name="fading", start=when("p31", -.5), x=1.6, mix="fade", mk={}, fn=fading))
add_shot("sea_steam", "p32", -.5, 1.6, dx=(-18, 18), dy=(-14, 14), zoom=(1.03, 1.10), fx=dict(do=lambda f, dd, t, d, q: fog(f, dd, t, .5, (.96, .95, .94), speed=22, near=.9), water=lambda: band(760, 1080, 90), amp=2.0))
@shot("p32", ("while", -1.2), 1.8)
def whiteglobe(t, d, q): return S.whiteglobe(t, d, q)
blk("salt", "p33", -.8, 1.6, speed=0, oy=20)
blk("atlantic", "p33", ("deep", -1.0), 1.6, speed=0, after=lambda f, t, d, q: note(footlight(f, .42 * window(t, 1.3, d - .4, .9, .9), .74), "the real floor of the Atlantic, heights exaggerated", window(t, 1.5, d - .5, .8, .8)))
add_shot("seabed", "p33", ("mountains", -.9), 1.8, dx=(-20, 20), dy=(18, -10), zoom=(1.03, 1.11), fx=dict(do=lambda f, dd, t, d, q: motes(haze(f, dd, .15, (1, .86, .66)), t, 60, .35, wind=30)))
add_shot("deep_rock", "p34", -.5, 1.6, dx=(-18, 18), zoom=(1.03, 1.14), push=(0, .1), fx=dict(do=lambda f, dd, t, d, q: caustics(f, t, .06, (.5, 1, .9)), water=lambda: band(760, 1080, 90), amp=2.0))
@shot("p34", ("last", -.6), 1.6)
def cells(t, d, q): return D.cells(t, d, q)
# ------------------------------------------------------------------ five billion
add_shot("galaxy_salt", "p35", ("another", -1.0), 1.8, dx=(-16, 16), zoom=(1.03, 1.09), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 30, .3, (.8, .88, 1), wind=4)))
@shot("p35", ("sure", -1.0), 1.6)
def merger(t, d, q): f = S.merger(t, d, q); return note(f, "the chance is now put at about one in two", window(t, q("p35", "Lately"), d, 1, .8))
@shot("p35", ("stars", -.8), 1.4)
def crowds(t, d, q): return S.crowds(t, d, q)
@shot("p36", -.6, 1.6)
def swell(t, d, q): return S.swell(t, d, q)
@shot("p37", -.7, 1.4)
def swallow(t, d, q): return D.swallow(t, d, q)
blk("recall", "p38", -.7, 1.6, speed=0, oy=20, after=lambda f, t, d, q: f + (smooth((t - d + 3.4) / 3.0) * np.float32([1.0, .60, .30]) * .9)[None, None])
@shot("p38", ("end", 5.6), 2.6)
def dark(t, d, q): f = black(); glow(f, 960, 540, 9, (.92, .96, 1), .5 * ramp(t, 2.6, 5)); disc(f, 960, 540, 1.8, (1, 1, 1), ramp(t, 2.6, 5)); return f
# ------------------------------------------------------------------ after
@shot("p40", -.5, 2.0)
def ember(t, d, q): return S.ember(t, d, q)
@shot("p40", ("other", -.9), 1.6)
def recede(t, d, q): return S.recede(t, d, q)
def dwarf(f, dd, t, d, q): return glint(f, t, band(668, 1000, 50, 640, 1280, 200), .16, (1, .22, .10))
add_shot("red_dwarf", "p41", -.5, 1.8, dx=(-14, 14), zoom=(1.03, 1.08), fx=dict(do=dwarf, water=lambda: band(664, 1080, 50), amp=2.0))
@shot("p41", ("trillions", -1.4), 1.8)
def laststars(t, d, q): return D.laststars(t, d, q)
def window_out(f, dd, t, d, q):
    e = q("p41", "end.") + 2.1; L_ = lights("last_window", .12, .35, .1); k = 1 - ramp(t, e, e + .12)
    if k < 1: m = cv2.GaussianBlur(cv2.dilate(smarr((f[..., 0] - f[..., 2] - .06) / .12), np.ones((15, 15), np.uint8)), (0, 0), 7)[..., None]; f = f * (1 - m * (1 - k) * .94)
    return snow(f, t, .5, 200, 10, 34, dd)
add_shot("last_window", "p41", ("dramatic", -.9), 2.0, dx=(-10, 10), zoom=(1.02, 1.10), c=(.5, .5), fx=dict(do=window_out))
@shot("p42", -.5, 2.0)
def hole(t, d, q): return S.hole(t, d, q)
@shot("p43", -1.6, 2.2)
def longline(t, d, q): return D.longline(t, d, q)
REEL = ["hill_now", "hill_100", "city_green", "city_drowned", "metro", "bank", "birch", "hill_1000", "street_leaves", "dam", "cathedral", "rushmore", "sahara_green", "pyramids", "icefront", "ice_cave", "hill_lake", "brick", "fox", "crows", "f_hall", "f_flowers", "city_lights", "f_canopy", "f_herd", "f_night", "f_falls", "f_birds", "cliff", "dunes", "dunes_dawn", "burrow", "moss", "sea_steam", "seabed", "deep_rock", "galaxy_salt", "red_dwarf", "volcano", "forest_dead", "sea_orange", "hill_10m", "hill_ice", "strata", "gutter"]
@shot("p43", ("All", -1.0, 1), 1.0)
def spark(t, d, q): return D.spark(t, d, q, REEL)
add_shot("city_lights", "p44", ("late", -2.4), 2.0, dx=(-18, 18), zoom=(1.03, 1.12), c=(.5, .6), fx=dict(do=lambda f, dd, t, d, q: f))
@shot("p45", -.6, 2.4)
def back(t, d, q): return D.evening(t, d, q, .96, start=.45, rate=8, zoom0=1.10, zoom1=1.03)[0]
add_shot("bench_close", "p46", -.6, 1.8, dx=(-12, 12), zoom=(1.03, 1.08), fx=dict(do=lambda f, dd, t, d, q: motes(f, t, 24, .5, (1, .8, .5), (1.2, 3), 6, -4, d=dd)))
@shot("p47", -.9, 2.6)
def stay(t, d, q): f, dd = D.evening(t, d, q, .92, start=.60, rate=5, zoom0=1.03, zoom1=1.0); g = black(); stars(9000, 77).draw(g, .3 + t * .002, .5, a=.9 * ramp(t, 1.5, 8), t=t); f += g * (smarr((330 - YY) / 160) * (dd < .10))[..., None]; return f

SHOTS.sort(key=lambda s: s["start"])
for i, s in enumerate(SHOTS): s["end"] = SHOTS[i + 1]["start"] + SHOTS[i + 1]["x"] if i + 1 < len(SHOTS) else TOTAL
_st = [s["start"] for s in SHOTS]
# ------------------------------------------------------------------ the ruler, and where we are
def _age(p, word, k, lead=2.6): return when(p, (word, -lead)) if word else when(p, -lead), k
STEPS = [(when("p5", -1.9), 0), (when("p6", -1.8), 1), (when("p8", -3.6), 2), (when("p12", -3.8), 3), (when("p15", -3.8), 4), (when("p18", -3.8), 5), (when("p21", -3.6), 6), (when("p23", -3.8), 7), (when("p25", -3.8), 8), (when("p28", ("six", -1.6)), 9), (when("p29", -3.8), 10), (when("p35", -4.2), 11), (when("p36", ("seven", -1.4)), 12), (when("p41", ("hundred", -1.4)), 13)]
LONG = {3, 4, 5, 6, 7, 8, 10, 11, 2}
MARK = [(STEPS[i][0] + 4.4, (STEPS[i + 1][0] if i + 1 < len(STEPS) else when("p42", -1)), "in " + AGES[STEPS[i][1]][1]) for i in range(len(STEPS))]
NOMARK = {"red_dwarf", "mirror", "drift_globe", "treeoflife", "ember", "recede", "everyone", "swallow", "dark", "laststars", "block_recall", "triptych", "shadowcone", "oldersun"}
def quiet(t, k):
    """Shots with a caption of their own carry no date; around them it goes before the cut and returns after the dissolve."""
    s = SHOTS[k]; g = 0.0 if s["name"] in NOMARK else 1.0
    if k and SHOTS[k - 1]["name"] in NOMARK: g *= ramp(t, s["start"] + s["x"], s["start"] + s["x"] + .7)
    if k + 1 < len(SHOTS) and SHOTS[k + 1]["name"] in NOMARK: g *= 1 - ramp(t, SHOTS[k + 1]["start"] - .6, SHOTS[k + 1]["start"])
    return g
def overlay(f, t, k):
    for a, b, s in MARK:
        if a < t < b: yearmark(f, s, window(t, a, b, .8, .8) * quiet(t, k))
    for a, k in STEPS:
        if k in LONG and a < t < a + 5.2: ruler(f, t - a, k, 5.0)
    return f

CREDITS_ = [("The View From Here", None), ("Pictures", "Painted for this film by a machine (FLUX.2 klein), and built in three dimensions (Blender). They are guesses. The only photographs are the two of Mount Rushmore, by the National Park Service."), ("Data", "Relief and sea floor: ETOPO, NOAA. Star positions and motions: Hipparcos. Earth map: Solar System Scope, CC BY 4.0."), ("Science", "Scotese. Farnsworth et al. 2023. Ozaki and Reinhard 2021. Schroeder and Smith 2008. Sawala et al. 2025. Adams and Laughlin 1997. Zalasiewicz 2008. Ganopolski et al. 2016."), ("Music", "Composed and synthesised for this film. Piano: Salamander Grand by Alexander Holm, CC BY 3.0."), ("Voice", "A synthetic narrator.")]
def credits(f, t):
    a = window(t, .8, TOTAL - STORY_END - .5, 1.2, 1.4); y = 236
    if a <= 0: return
    for h, b in CREDITS_:
        if b is None: text(f, h, 430, y, 46, "serif", BONE, a); y += 84; continue
        text(f, h, 430, y, 23, "sans", (.72, .715, .69), a); cur = ""
        for w_ in b.split():
            if len(cur) + len(w_) > 84: text(f, cur, 610, y, 23, "sans", DIM, a); y += 34; cur = ""
            cur = (cur + " " + w_).strip()
        text(f, cur, 610, y, 23, "sans", DIM, a); y += 62

def run(s, t): return s["fn"](t - s["start"], s["end"] - s["start"], Q(s["start"]))
def frame(i):
    t = i / FPS; k = max(0, bisect.bisect_right(_st, t) - 1); s = SHOTS[k]; f = run(s, t)
    if k and t < s["start"] + s["x"]: u = smooth((t - s["start"]) / s["x"]); f = run(SHOTS[k - 1], t) * (1 - u) + f * u
    f = overlay(np.ascontiguousarray(f, np.float32), t, k)
    if t > STORY_END - 4: f *= 1 - ramp(t, STORY_END - 4, STORY_END); credits(f, t - STORY_END) if t > STORY_END else None
    return finish(f, i, bloom=.12, grain=.012)
