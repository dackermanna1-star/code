"""Scenes: cold open, The Arithmetic, Visitors, A Lit Window."""
from film import *


# ================================================================= COLD OPEN
@shot("chap:open", 0, x=0)
def dark(t, d, T):
    f = black(); stars(26000, 3).draw(f, .02 + t * .0035, .04, a=1.15 * ramp(t, .4, 5), fov=42, t=t)
    g = ramp(t, 3.0, d); glow(f, 1112, 498, 5 + 9 * g, (.62, .76, 1.), .34 * g); disc(f, 1112, 498, .9 + 1.9 * g, (.88, .92, 1.), g); return f

@shot("open2", -.5, x=1.0)
def trajectory(t, d, T):
    """Gravity assist, unlabelled on purpose: the planet is not named until the reveal."""
    f = black(); stars(9000, 3).draw(f, .1, .04, a=.28, fov=42); z = 1 + .05 * t / d; a = ramp(t, .2, 1.8)
    P = lambda x, y: (W / 2 + (x - W / 2) * z, H / 2 + (y - H / 2) * z)
    sx, sy = P(560, 1290); sw = ramp(t, .2, 3.2)
    for r in (330, 505, 760): ring(f, sx, sy, r * z, BONE, .20 * a, 1, -math.pi * (.04 + .92 * sw), -math.pi * .04)
    ring(f, sx, sy, 1790 * z, BONE, .16 * a, 1, -math.pi * .5 * sw, 0)
    disc(f, sx, sy, 20 * z, (1, .95, .85), a)
    u = np.linspace(0, 1, 400); px = 1005.; py = 675.                     # flyby point
    leg1 = np.stack([1055 - 700 * (1 - u) ** 1.0, 585 + 65 * np.sin((1 - u) * 2.4) * 2.2 - 40 * (1 - u)], 1); v0 = leg1[-1] - leg1[-2]
    leg2 = np.stack([1055 + 830 * u + 60 * u * u, 585 - 80 * u - 420 * u ** 1.6], 1); path = np.concatenate([leg1, leg2]); path = np.stack(P(path[:, 0], path[:, 1]), 1)
    k = clamp((t - .8) / (d - 1.2)); k = k ** 1.25; i = int(4 + k * (len(path) - 6)); polyline(f, path[:i], AMBER, .75 * a, 1.3)
    x, y = P(px, py); disc(f, x, y, 6.5 * z, BONE, a); ring(f, x, y, 40 * z, BONE, .28 * a, 1); point(f, *path[i], AMBER, a, 2.4); return f

@shot("open3", -.35, x=.9)
def released(t, d, T):
    return still("galdeploy2.jpg", tone="space").view(.40 + .012 * t / d, .53, lerp(.62, .54, t / d)) * .92

@shot("open4", -.5, x=1.0)
def spectrum(t, d, T):
    f = black(); s = still("antarctica.jpg", True); v = s.view(.42 + .10 * t / d, .52, .55); row = clamp(t / (d * .7)) * H
    yy = np.arange(H, dtype=np.float32)[:, None, None]; m = np.clip((row - yy) / 2, 0, 1); f += np.clip(v - .06, 0, 1) ** 1.5 * .17 * m; f += np.exp(-((yy - row) / 1.4) ** 2) * .10 * (row < H - 2)
    x0, x1, yb = 250, 1670, 760; a = ramp(t, .5, 1.8); lam = np.linspace(.40, 2.5, 1100); X = x0 + (lam - .4) / 2.1 * (x1 - x0); G = lambda c, w, q: q * np.exp(-((lam - c) / w) ** 2)
    refl = .30 + .10 * np.exp(-(lam - .4) / .12) + .26 / (1 + np.exp(-(lam - .715) / .012)) - .11 * np.clip(lam - .9, 0, 9) - G(.761, .007, .26) - G(.94, .03, .12) - G(1.13, .035, .16) - G(1.40, .06, .34) - G(1.88, .08, .34) - G(1.66, .018, .10) - G(2.31, .04, .12)
    refl = np.maximum(refl, .015); Y = yb - refl * 560; polyline(f, [(x0, yb), (x1, yb)], DIM, .5 * a, 1); k = int(clamp((t - .7) / 4.2) * 1100)
    if k > 3: polyline(f, np.stack([X[:k], Y[:k]], 1), BONE, .95, 1.6)
    for l in (.5, 1., 1.5, 2., 2.5): xx = x0 + (l - .4) / 2.1 * (x1 - x0); polyline(f, [(xx, yb), (xx, yb + 7)], DIM, .6 * a, 1); text(f, f"{l:.1f}", xx, yb + 32, 17, "mono", DIM, .9 * a, anchor="c")
    text(f, "wavelength, micrometres", x1, yb + 62, 17, "sans", DIM, .9 * a, anchor="r"); text(f, "Schematic", x0, yb + 62, 17, "sans", DIM, .7 * a)
    def tag(l, y1, s, s2, tt, dx=0):
        q = ramp(t, tt, tt + .7); xx = x0 + (l - .4) / 2.1 * (x1 - x0)
        if q > 0: polyline(f, [(xx, lerp(y1 + 60, y1, 1)), (xx, y1 + 12 + 90 * q)], AMBER, .8 * q, 1); text(f, s, xx + dx, y1 - 26, 30, "sans", BONE, q); text(f, s2, xx + dx, y1 + 0, 18, "sans", DIM, q)
    tag(.761, 300, "Oxygen", "0.76", T.w("open4", "oxygen"), 8); tag(1.66, 445, "Methane", "1.66", T.w("open4", "methane"), 8); q = T.w("open4", "pigment")
    al = ramp(t, q, q + .8)
    if al > 0:
        xx = x0 + (.712 - .4) / 2.1 * (x1 - x0); polyline(f, [(xx - 3, 470), (xx - 3, 720)], AMBER, .7 * al, 1); text(f, "0.71", xx - 16, 492, 30, "sans", BONE, al, anchor="r"); text(f, "no mineral match", xx - 16, 518, 18, "sans", DIM, al, anchor="r")
    return f

from shared import RADIO
@functools.lru_cache(1)
def _static():
    """Receiver noise: fine grain, slightly uneven gain from channel to channel, faint broadband swells."""
    r = np.random.default_rng(4); h, w = 275, 1900; g = r.gamma(1.6, 1.0, (h, w)).astype(np.float32); g = cv2.GaussianBlur(g, (0, 0), .7); band = np.interp(np.arange(h), np.arange(0, h + 20, 14), .85 + .3 * r.random(len(np.arange(0, h + 20, 14)))) * (.93 + .14 * r.random(h)); sw = np.interp(np.arange(w), np.arange(0, w + 60, 45), .88 + .26 * r.random(len(np.arange(0, w + 60, 45)))); return (g * band[:, None] * sw[None] * .034).astype(np.float32)
def receiver(off, pw, ph):
    s = _static(); M = np.float32([[2, 0, -(off % 1400)], [0, 2, 0]]); return np.clip(cv2.warpAffine(s, M, (pw, ph), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP), 0, 1)
@shot("open5", -.5, x=.8)
def radio(t, d, T):
    f = black(); sp = 118.; x0, x1, y0, y1 = 210, 1710, 250, 800; pw, ph = x1 - x0, y1 - y0
    a = ramp(t, .1, 1.0); p = receiver(t * sp, pw, ph); ys = np.arange(ph, dtype=np.float32)[:, None]; xs = np.arange(pw, dtype=np.float32)[None]; tt = t - (pw - xs) / sp; t0 = T.w("open5", "radio")
    for q, (fy, am) in enumerate(((.42, 1.), (.455, .5), (.70, .35))):
        on = np.zeros_like(xs)
        for s, l in RADIO: on = np.maximum(on, np.clip((tt - t0 - s - q * .02) / .03, 0, 1) * np.clip((t0 + s + l + q * .02 - tt) / .03, 0, 1))
        p = p + np.exp(-((ys - fy * ph) / 1.7) ** 2) * on * am * .85
    f[y0:y1, x0:x1] += p[..., None] * np.float32([.96, .93, .86]) * a
    for v, s in ((.12, "6"), (.42, "5"), (.72, "4")): text(f, s, x0 - 18, y0 + v * ph + 6, 17, "mono", DIM, a, anchor="r"); polyline(f, [(x0 - 10, y0 + v * ph), (x0, y0 + v * ph)], DIM, .6 * a, 1)
    text(f, "MHz", x0 - 18, y0 - 12, 17, "sans", DIM, a, anchor="r"); text(f, "Schematic", x0, y1 + 34, 17, "sans", DIM, .7 * a); text(f, "time", x1, y1 + 34, 17, "sans", DIM, a, anchor="r"); return f

def spin(f, t, cx, cy, k, a=1., sat=1.):
    """The real time-lapse: Galileo looking back at Earth, December 1990. The lab's burnt-in clock is masked off."""
    c = clip("galspin", fps=30, tone=None).at(6 + t); h, w = c.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    m = np.clip((262 - np.hypot(xx - 372, (yy - 283) * 1.02)) / 4, 0, 1); l = c @ np.float32([.3, .59, .11]); c = (l[..., None] + (c - l[..., None]) * sat) * np.float32([1.16, 1.02, .98]); c = np.clip(c * 1.12 - .012, 0, 1) * m[..., None]
    M = np.float32([[k, 0, cx - k * 372], [0, k, cy - k * 283]]); f += cv2.warpAffine(c, M, (W, H), flags=cv2.INTER_CUBIC) * a; return f

@shot("open6", -.3, x=.5)
def reveal(t, d, T):
    f = black(); q = T.w("open6", "planet"); r = clamp((t - .4) / (q - .2)); u = smooth((t - q + .3) / 2.4); g = black(); spin(g, t * .7, 960, 540, 1.62 + .012 * t, 1, .9 * u)
    yy = np.arange(H, dtype=np.float32)[:, None, None]; row = 100 + r * 900; m = np.clip((row - yy) / 2, 0, 1); f += g * m * lerp(.42, 1., u)
    if r < 1: f += np.exp(-((yy - row) / 1.3) ** 2) * .10 * (np.abs(np.arange(W, dtype=np.float32)[None, :, None] - 960) < 430)
    cap(f, "Earth, from the spacecraft", "NASA, December 1990", window(t, q + 1.4, d, 1, .8)); return f

@shot("open7", -.6, x=1.4)
def control_experiment(t, d, T):
    return still("antarctica.jpg", tone="muted").view(lerp(.40, .52, t / d), .46, .74) * edge_fade(y0=.25, y1=.12)

@shot("open8", -.4, x=1.2)
def worlds(t, d, T):
    """One mark per confirmed exoplanet, and one that is not an exoplanet."""
    f = black(); n = 6000; cols = 125; r = np.random.default_rng(2); order = r.permutation(n); i = np.arange(n); x = 335 + (i % cols) * 10.08; y = 208 + (i // cols) * 13.2
    k = smooth(t / 5.0) * n; q = T.b("open9"); u = ramp(t, q, q + 1.6); a = np.clip((k - order) / 160, 0, 1) * (.34 + .50 * r.random(n) ** 3) * (1 - .74 * u); splat(f, x, y, a, 1.15, BONE)
    text(f, "More than 6,000 planets confirmed around other stars", 335, 170, 21, "sans", DIM, window(t, 1, q + .6)); v = ramp(t, q + .5, q + 1.8); point(f, 200, 208 + 24 * 13.2, AMBER, v, 2.6)
    return f * (1 - ramp(t, d - 7.6, d - 5.4))

@shot("open9", ("end", 3.0), x=0)
def title(t, d, T):
    f = black(); a = window(t, 1.0, d - .3, 1.6, 1.5); stars(9000, 3).draw(f, .5 + t * .003, .1, a=.55 * window(t, .4, d, 2, 1.5), fov=42, t=t)
    text(f, "The Long Quiet", W / 2, 566, 88, "serif2", BONE, a, track=lerp(8, 22, t / d), anchor="c", blur=2.5 * (1 - ramp(t, .9, 2.4))); return f


# ================================================================= THE ARITHMETIC
@shot("arith1", -.6, x=.8)
def kinds(t, d, T):
    f = black(); out = 1 - ramp(t, d - 1.6, d - .4)
    for i, (k, w, s) in enumerate((("measured", "measured", "Measured"), ("argued", "argued", "Argued"), ("imagined", "imagined", "Imagined"))):
        q = T.w("arith1", w); a = ramp(t, q - .5, q + .5) * out; x = 960 + (i - 1) * 380; marker(f, x, 500, k, 34, a, BONE, 1.8); text(f, s, x, 602, 27, "sans", BONE, a, anchor="c")
    return f

@shot("arith2", -.6, x=1.2)
def new_mexico(t, d, T):
    c = clip("trinland", tone="archive_dark", start=9.5); f = c.full(t * .55, lerp(1.04, 1.12, t / d), .5, .56) * .72 * edge_fade(y0=.1, y1=.35)
    cap(f, "New Mexico", "U.S. Department of Energy film", window(t, 1.4, min(d, 6.5))); return f

@functools.lru_cache(4)
def smooth_x(a, b):
    v = np.clip((np.linspace(0, 1, W, dtype=np.float32) - a) / (b - a), 0, 1); return (v * v * (3 - 2 * v))[None, :, None]

@shot("arith2", ("word", "Enrico", -.7), x=1.1)
def fermi(t, d, T):
    f = black(); s = still("fermi.jpg", tone="archive"); f += s.view(lerp(.70, .72, t / d), lerp(.345, .335, t / d), lerp(1.34, 1.24, t / d)) * edge_fade(x0=.05, y1=.25) * (1 - smooth_x(.44, .665)) * .86
    q = T.w("arith2", "where"); text(f, "\u201cWhere is everybody?\u201d", 1130, 548, 58, "serifi", BONE, ramp(t, q - .1, q + 1.0)); cap(f, "Enrico Fermi", "U.S. Department of Energy", ramp(t, .8, 1.8)); return f

GX = dict(dist=2.55, az=.35, el=1.02, fov=42)
@shot("arith4", -.6, x=1.4)
def crossing(t, d, T):
    f = black(); cam = Cam((0, 0, .02), GX["dist"] - .10 * t / d, GX["az"] + .012 * t, GX["el"], 42); galaxy().draw(f, cam, .62 * ramp(t, 0, 1.6), .8)
    q = T.w("arith4", "slowly"); k = clamp((t - q) / (d - q - .8)); th = math.radians(24); A = np.array([-math.cos(th), 0, -math.sin(th)]) * 1.0; B = -A; u = np.linspace(0, max(k, 1e-3), 120)[:, None]; x, y, _ = cam(A + (B - A) * u)
    polyline(f, np.stack([x, y], 1), BONE, .85 * (k > 0), 1.4); point(f, x[-1], y[-1], AMBER, float(k > 0), 2.6); yr = int(k * 1000) * 10000
    a = ramp(t, q, q + .8); text(f, f"{yr:,}", 1770, 900, 46, "sans", BONE, a, anchor="r"); text(f, "years, at 1% of the speed of light", 1770, 934, 19, "sans", DIM, a, anchor="r"); return f

@shot("arith5", -.6, x=1.4)
def day(t, d, T):
    """13 billion years as 24 hours. The crossing is 66 seconds of it, drawn to scale."""
    f = black(); q = T.w("arith5", "crossing"); m = T.b("arith6"); zin = smoother((t - q + .6) / 3.4); Z = math.exp(lerp(0, math.log(26), zin)); R = 330 * Z; ang = -math.pi / 2; tx, ty = 960 + 330 * math.cos(ang), 540 + 330 * math.sin(ang)
    cx = 960 - (tx - 960) * (Z - 1); fy = lerp(540, 540, zin); cy = fy + 330 * Z - lerp(0, 0, zin) if zin > 0 else 540; cy = lerp(540, 540 + 330 * Z, zin) if zin < 1 else 540 + 330 * Z
    sw = smooth((t - .3) / 3.2); ring(f, cx, cy, R, BONE, .55, 1.2, ang - .55 if zin > .5 else ang, (ang + .55) if zin > .5 else ang + 2 * math.pi * sw)
    step = 1 if zin > .6 else 60; w66 = 66 / 86400 * 2 * math.pi
    for k in (range(-40, 41) if zin > .6 else range(0, 1440, 60)):
        th = ang + k * 2 * math.pi / 1440; L = (16 if k % 5 else 30) if zin > .6 else (12 if k % 360 else 24); aa = (.30 if zin > .6 else .5) * (1 if zin > .6 else float(sw * 1440 > k)) * (ramp(zin, .6, .9) if zin > .6 else 1 - ramp(zin, .3, .6))
        if aa > .01: polyline(f, [(cx + R * math.cos(th), cy + R * math.sin(th)), (cx + (R + L) * math.cos(th), cy + (R + L) * math.sin(th))], BONE, aa, 1)
    a0 = ramp(t, .8, 1.8) * (1 - ramp(zin, .02, .3)); text(f, "13 billion years", 960, 536, 34, "sans", BONE, a0, anchor="c"); text(f, "as one day", 960, 570, 20, "sans", DIM, a0, anchor="c")
    a1 = ramp(t, q, q + .6); ring(f, cx, cy, R, AMBER, a1, 4.5, ang, ang + max(w66, 2.2 / R), glow=.5); a2 = ramp(zin, .8, 1.) * (1 - .0 * t); lx = cx + R * math.cos(ang + w66 / 2)
    text(f, "10 million years", lx, 640, 30, "sans", AMBER, a2, anchor="c"); text(f, "66 seconds", lx, 672, 20, "sans", DIM, a2, anchor="c")
    if t > m - .2:      # the other minutes
        r = np.random.default_rng(8)
        for j in range(60):
            s = m + .15 + j * .075; th = ang + r.uniform(-.13, .13); al = window(t, s, s + 1.5, .15, 1.2) * .55
            if al > 0: ring(f, cx, cy, R, BONE, al, 3, th, th + w66)
    return f

@shot("arith7", -.6, x=1.4)
def habitable(t, d, T):
    f = black(); cam = Cam((0, 0, 0), 2.1 + .05 * t, .9 + .012 * t, .62, 42); galaxy().draw(f, cam, .34, .5); g = galaxy(); n = 14000; x, y, z = cam(g.p[:n] * 1.0); r = np.random.default_rng(3); rad = np.hypot(g.p[:n, 0], g.p[:n, 2])
    on = np.clip((t - .6 - rad * 3.2 - r.random(n) * 1.5) / .9, 0, 1); splat(f, x, y, on * .42 * np.clip(1.4 / np.maximum(z, .2), .3, 1.2), .95, COLD)
    a = ramp(t, T.w("arith7", "three"), T.w("arith7", "three") + 1); text(f, "300,000,000", 1770, 900, 46, "sans", BONE, a, anchor="r"); text(f, "potentially habitable worlds, one estimate", 1770, 934, 19, "sans", DIM, a, anchor="r"); return f

@shot("arith8", -.6, x=1.6)
def rift(t, d, T):
    q = T.b("arith9"); f = still("eso_mw.jpg", tone="space").view(lerp(.455, .505, t / d), .5, lerp(.36, .33, t / d)) * lerp(.95, .30, ramp(t, q, d - 1)); return f


# ================================================================= VISITORS
@shot("visit1", -.6, x=.8)
def dawn(t, d, T):
    f = black(); stars().draw(f, 1.2 + .001 * t, .3, a=.5); globe(f, "earth_day.jpg", 960, 1985, 1500, lon=32 + .16 * t, lat=22, sun=(.55, .74, -.62), night="earth_night.jpg", cloud="earth_clouds.jpg", atm=.020, nk=.9, gain=1.0); return f

@shot("visit2", ("word", "Carl", -.5), x=1.2)
def sagan1963(t, d, T):
    f = black(); a = ramp(t, .3, 1.5); y = 420 - 6 * t / d
    lines(f, ["\u201c\u2026there is the statistical likelihood that Earth was", "visited by an advanced extraterrestrial civilization", "at least once during historical times.\u201d"], 380, y, 42, 1.42, face="serif", color=BONE, a=a)
    text(f, "Carl Sagan, 1963", 380, y + 246, 21, "sans", DIM, ramp(t, 1.0, 2.0)); return f

@shot("visit3", -.6, x=1.2)
def apkallu(t, d, T):
    f = black(); s = still("apkallu.jpg", tone="archive"); f += s.view(lerp(.50, .50, t / d), lerp(.27, .36, t / d), 1.62, border=cv2.BORDER_CONSTANT) * 1.05 * edge_fade(y1=.30); cap(f, "Apkallu, clay figure, 9th to 8th century BC", "The Metropolitan Museum of Art", window(t, 1.2, d, 1, 1)); return f

@shot("visit4", ("word", "extraordinary", -1.2), x=1.2)
def evidence(t, d, T):
    f = black(); q = T.w("visit4", "extraordinary"); text(f, "Extraordinary claims require", 960, 520, 58, "serif", BONE, ramp(t, q - .1, q + .8), anchor="c"); text(f, "extraordinary evidence.", 960, 598, 58, "serif", BONE, ramp(t, q + 1.3, q + 2.2), anchor="c"); return f

@shot("visit6", -.6, x=1.2)
def giza(t, d, T):
    f = still("giza_loc2.tif", tone="archive", crop=(.05, .10, .96, .90)).view(.52, lerp(.60, .62, t / d), lerp(.90, .80, t / d)) * .8 * edge_fade(y0=.35, y1=.2); cap(f, "Giza", "Library of Congress", window(t, 1.0, d, 1, 1)); return f

@shot("visit6", ("word", "logbook", -.4), x=1.2)
def merer(t, d, T):
    f = black(); rows = [("25", "Hauls stones at Tura South, with his crew.", "Spends the night at Tura South."), ("26", "Casts off from Tura South, loaded with stone, for Giza.", "Spends the night at She-Khufu."), ("27", "Sails from She-Khufu, loaded with stone.", "Spends the night at Giza."), ("28", "Casts off from Giza in the morning.", "Sails upriver, back to Tura South.")]
    text(f, "Day", 430, 262, 19, "sans", DIM, ramp(t, .2, 1)); text(f, "Inspector Merer", 540, 262, 19, "sans", DIM, ramp(t, .2, 1))
    for i, (n, a, b) in enumerate(rows):
        q = .5 + i * 1.45; al = ramp(t, q, q + .9); y = 340 + i * 142 - 5 * t / d; polyline(f, [(430, y - 52), (1490, y - 52)], DIM, .28 * al, 1); text(f, n, 430, y + 4, 40, "serif", AMBER, al); text(f, a, 540, y, 30, "serif", BONE, al); text(f, b, 540, y + 42, 30, "serif", DIM, al)
    cap(f, "Diary of Merer, c. 2560 BC", "paraphrased, after P. Tallet", ramp(t, 2, 3)); return f

@shot("visit7", -.6, x=1.2)
def ground(t, d, T):
    f = still("negev.tif", tone="archive_dark", crop=(.515, .08, .965, .93)).view(lerp(.47, .53, t / d), .80, .80, border=cv2.BORDER_REFLECT) * edge_fade(y0=.45, y1=.35) * .85; q = T.w("visit8", "oldest"); a = ramp(t, q, q + 1); x0, x1, y = 200, 1720, 905
    if a > 0:
        polyline(f, [(x0, y), (lerp(x0, x1, ramp(t, q, q + 2)), y)], BONE, .7 * a, 1.2); w = 1.8 / 100 * (x1 - x0); polyline(f, [(x1 - w, y), (x1, y)], AMBER, ramp(t, q + 1.2, q + 2), 5); text(f, "oldest open ground", x1, y - 22, 19, "sans", AMBER, ramp(t, q + 1.2, q + 2), anchor="r")
        z = T.w("visit8", "hundred"); b = ramp(t, z, z + 1); polyline(f, [(x0, y - 9), (x0, y + 9)], BONE, b, 1.2); text(f, "100 million years ago", x0, y - 22, 19, "sans", BONE, b); text(f, "now", x1, y + 34, 17, "sans", DIM, a, anchor="r")
    return f

@shot("visit9", -.7, x=1.6)
def farside(t, d, T):
    f = black(); stars(9000, 4).draw(f, .3, .1, a=.45); k = smoother((t - 1.2) / (d * .72)); globe(f, "moon.jpg", 1290, 545, 395, lon=lerp(12, 178, k), lat=4, sun=(-.72, .24, lerp(.75, .45, k)), rough=.9, gain=1.12, amb=.002)
    q = T.w("visit9", "far"); a = ramp(t, q - 1.0, q + .4); lines(f, ["\u201cForthcoming high resolution", "photographic reconnaissance of the", "Moon \u2026 particularly of the back side \u2026", "might bear these possibilities in mind.\u201d"], 180, 470, 32, 1.45, face="serif", color=BONE, a=a); text(f, "Sagan, 1963", 180, 690, 20, "sans", DIM, ramp(t, q, q + 1.2)); return f

@shot("visit10", -.6, x=1.0)
def tracks(t, d, T):
    f = still("PIA12897.jpg", True).view(lerp(.33, .20, smooth(t / d)), lerp(.62, .675, smooth(t / d)), lerp(.62, .27, smooth(t / d))) * .82; cap(f, "Apollo 14 landing site, from orbit", "NASA / GSFC / Arizona State University", window(t, .8, d, .8, .8)); return f

@shot("visit11", -.5, x=1.2)
def bootprint(t, d, T): return still("bootprint.jpg", tone="muted").view(.53, lerp(.60, .57, t / d), lerp(.62, .74, smooth(t / d * .9))) * .85


# ================================================================= A LIT WINDOW
@shot("window1", -.6, x=.8)
def nightlimb(t, d, T):
    f = black(); stars().draw(f, 2.2, .3, a=.45); globe(f, "earth_day.jpg", 960, 1900, 1420, lon=78 + .2 * t, lat=20, sun=(-.9, .35, -.85), night="earth_night.jpg", cloud="earth_clouds.jpg", atm=.018, nk=1.1); return f

@shot("window2", -.6, x=1.4)
def bubble(t, d, T):
    """Radio bubble at true scale: 200 light years across on a galaxy 100,000 wide is under two pixels here."""
    f = black(); cam = Cam((0, 0, 0), 2.62, 0, 1.5607, 42, oy=-215); galaxy().draw(f, cam, .52, .7); q = T.w("window2", "whole"); x, y, _ = cam(np.array([Galaxy.SUN[0], 0, -Galaxy.SUN[1]])); a = ramp(t, q, q + 1.2); disc(f, x, y, 1.0, (1, .85, .6), 1); disc(f, x, y, 1.0, (1, .85, .6), 1)
    ring(f, x, y, 26, AMBER, .8 * a, 1.1); polyline(f, [(x + 26, y), (x + 26 + 330 * a, y)], AMBER, .6 * a, 1); text(f, "Every broadcast ever sent", x + 372, y - 2, 24, "sans", BONE, a); text(f, "200 light years across, to scale", x + 372, y + 28, 19, "sans", DIM, a); return f

@shot("window3", -.6, x=1.4)
def lamp(t, d, T):
    q = T.w("window3", "lamp"); return night_house(t, lit=ramp(t, q - 2.0, q + 1.2), push=t / d)

@shot("window4", -.6, x=1.4)
def transit(t, d, T):
    """Nearby stars, and the thin band from which Earth crosses the Sun."""
    f = black(); r = np.random.default_rng(12); n = 5200; p = r.normal(size=(n, 3)); p *= (r.random(n) ** (1 / 3) / np.linalg.norm(p, axis=1))[:, None]; cam = Cam((0, 0, 0), 3.3, .4 + .035 * t, .22, 40, oy=-90); x, y, z = cam(p); splat(f, x, y, .24 * np.clip(3 / z, .5, 1.6) * ramp(t, 0, 1.5), .95, BONE)
    m = 1715; q = r.normal(size=(m, 3)); rad = r.random(m) ** (1 / 2.4); th = r.random(m) * 6.283; b = np.stack([rad * np.cos(th), r.normal(0, .016, m) * rad + .0, rad * np.sin(th)], 1); x, y, z = cam(b); s = T.w("window4", "seventeen"); on = np.clip((t - s - rad * 2.2) / .8, 0, 1); splat(f, x, y, on * .95 * np.clip(3 / z, .5, 1.6), 1.15, COLD)
    cx, cy, _ = cam(np.zeros(3)); point(f, cx, cy, AMBER, 1, 2.4); k = int(1715 * smooth((t - s) / 2.6)); a = ramp(t, s, s + .8); text(f, f"{k:,}", 1770, 250, 46, "sans", BONE, a, anchor="r"); text(f, "stars that could have seen us pass", 1770, 284, 19, "sans", DIM, a, anchor="r")
    w = T.w("window4", "small"); u = np.linspace(0, 1, 700); fl = np.zeros(700)
    for c in (.18, .5, .82): fl += np.clip((.045 - np.abs(u - c)) / .012, 0, 1)
    fl = np.clip(fl, 0, 1); k = int(clamp((t - w + .6) / 3.4) * 700); X = 380 + u * 1160; Y = 905 + fl * 30 + r.normal(0, 1.1, 700)
    if k > 3: polyline(f, np.stack([X[:k], Y[:k]], 1), BONE, .85, 1.3)
    text(f, "brightness of the Sun, once a year", 380, 880, 17, "sans", DIM, ramp(t, w, w + 1)); return f

@shot("window5", -.6, x=1.4)
def lens(t, d, T):
    f = black(); m = T.w("window5", "map"); g = 1 - ramp(t, m - .9, m); y0 = 520
    if g > 0:
        sx, ex, tx = 830, 210, 1610; a = ramp(t, .3, 1.4) * g; disc(f, sx, y0, 46, (1, .95, .86), a); glow(f, sx, y0, 70, (1, .85, .6), .22 * a); disc(f, ex, y0, 7, COLD, a); k = clamp((t - .8) / 3.2)
        for s in (-1, 1):
            for j, h in enumerate((66, 84, 102)):
                u = np.linspace(0, 1, 160); xs = lerp(ex, tx, u); ys = np.where(xs < sx, (xs - ex) / (sx - ex) * h, h * (1 - (xs - sx) / (tx - sx - j * 0))); q = int(3 + k * 156); polyline(f, np.stack([xs, y0 + s * ys], 1)[:q], BONE, (.62 - .14 * j) * g, 1.1)
        b = ramp(t, 3.0, 4.0) * g; point(f, tx, y0, AMBER, b, 3); text(f, "distant world", ex, y0 + 44, 19, "sans", DIM, a, anchor="c"); text(f, "Sun", sx, y0 + 86, 19, "sans", DIM, a, anchor="c"); text(f, "telescope", tx, y0 + 44, 19, "sans", DIM, b, anchor="c"); text(f, "beyond 550 times the distance of the Earth", tx, y0 + 70, 17, "sans", DIM, b, anchor="c")
    if g < 1:
        h = 1 - g; e = black(); globe(e, "earth_day.jpg", 960, 540, 300, lon=-55 + 1.2 * t, lat=8, sun=(-.55, .3, .8), cloud="earth_clouds.jpg", atm=0.012); e = e[220:860, 640:1280]; steps = [6, 10, 16, 28, 48, 84, 150]; p = clamp((t - m) / 4.2) * (len(steps) - 1); i = int(p); n = steps[i]
        s = cv2.resize(cv2.resize(e, (n, n), interpolation=cv2.INTER_AREA), (640, 640), interpolation=cv2.INTER_NEAREST); f[220:860, 640:1280] += s * h * .92
    return f

@shot("window7", -.6, x=1.4)
def oldlight(t, d, T):
    f = black(); s = smoother(t / 5); cam = Cam((lerp(0, 0, s), 0, lerp(0, -Galaxy.SUN[1], s)), lerp(2.62, 1.05, s), 0, 1.5607, 42, oy=lerp(-215, 0, s)); galaxy().draw(f, cam, .42, .7); x, y, _ = cam(np.array([0, 0, -Galaxy.SUN[1]])); k = smooth((t - 1.6) / (T.w("window7", "pyramids") - 1.4)); x2, _, _ = cam(np.array([4500 * Galaxy.LY, 0, -Galaxy.SUN[1]])); R = abs(x2 - x) * k
    ring(f, x, y, R, AMBER, .9 * float(k > 0), 1.4, glow=.2); point(f, x, y, AMBER, 1, 2.2); q = ramp(t, 2, 3); yr = int(2026 - 4500 * k); lab = f"AD {yr}" if yr > 0 else f"{-yr + 1} BC"; text(f, lab, x + R + 26, y - 2, 34, "sans", BONE, q); text(f, f"{int(4500*k):,} light years", x + R + 26, y + 28, 19, "sans", DIM, q); return f

@shot("window8", -.6, x=1.4)
def forests(t, d, T):
    f = black(); stars(9000, 6).draw(f, .8, .1, a=.4); globe(f, "earth_day.jpg", 960, 540, lerp(176, 150, t / d), lon=-62 + .9 * t, lat=-4, sun=(-.62, .22, .62), cloud="earth_clouds.jpg", atm=.020, gain=.92); return f

@shot("window9", -.6, x=1.6)
def waiting(t, d, T):
    """Nothing is shown. A few stars go out, one after another, and come back."""
    f = black(); s = stars(120000, 8, 1.15); q = T.w("window9", "sent"); u = (t - q + .3) / (d - q); cx, cy = lerp(620, 1330, u), lerp(690, 470, u); th = -.30
    def m(x, y):
        dx, dy = x - cx, y - cy; X, Y = dx * math.cos(th) + dy * math.sin(th), -dx * math.sin(th) + dy * math.cos(th); return 1 - np.clip(1 - (np.hypot(X / 118, Y / 44) - 1) * 12, 0, 1) * float(u > 0)
    s.draw(f, .4 + t * .0006, -.2, a=1.7, fov=36, t=t, mask=m); return f
