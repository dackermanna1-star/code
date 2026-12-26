"""Spheres and star fields: continents on real relief, the wobbling Earth, the old Sun, two galaxies, the last black hole."""
from stage import *
from stage import _pp
from scipy.io import netcdf_file
GEO2 = f"{WORK}/geo"

# ------------------------------------------------------------------ a sphere seen from far away
@functools.lru_cache(6)
def _disc(cx, cy, R):
    x = (XX - cx) / R; y = (cy - YY) / R; r2 = x * x + y * y; z = np.sqrt(np.clip(1 - r2, 0, 1)); cov = np.clip((1 - np.sqrt(r2)) * R + .5, 0, 1); return x, y, z, cov
def face(lon, lat, roll=0.0):
    """Matrix that takes camera space to the globe: (lon, lat) looks at us."""
    a, b, c = math.radians(lon), math.radians(lat), math.radians(roll); up = np.array([-math.sin(b) * math.sin(a), math.cos(b), -math.sin(b) * math.cos(a)]); fw = np.array([math.cos(b) * math.sin(a), math.sin(b), math.cos(b) * math.cos(a)]); rt = np.cross(up, fw); M = np.stack([rt, up, fw], 1); C = np.array([[math.cos(c), math.sin(c), 0], [-math.sin(c), math.cos(c), 0], [0, 0, 1]]); return M @ C
def uv(x, y, z, M, w, h):
    p = [M[i, 0] * x + M[i, 1] * y + M[i, 2] * z for i in range(3)]; return ((np.arctan2(p[0], p[2]) / 6.283185 + .5) * w - .5).astype(np.float32), ((.5 - np.arcsin(np.clip(p[1], -1, 1)) / 3.141593) * h - .5).astype(np.float32)
def look(tex, x, y, z, M): h, w = tex.shape[:2]; u, v = uv(x, y, z, M, w, h); return cv2.remap(tex, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
def shade(f, col, geom, cx, cy, R, sun, atm=(.36, .58, 1.0), amb=.012, rough=.8, k=1.0, air=.75):
    x, y, z, cov = geom; s = np.array(sun, float); s /= np.linalg.norm(s); mu = x * s[0] + y * s[1] + z * s[2]; li = np.clip(mu, 0, 1) ** rough * 1.08 + amb; o = col * li[..., None]; rim = (1 - z) ** 3 * np.clip(mu * 1.6 + .25, 0, 1); o = o + rim[..., None] * np.float32(atm) * air; f = f * (1 - cov[..., None] * k) + o * cov[..., None] * k
    if air: r = np.hypot(x, y); g = np.exp(-np.clip(r - 1, 0, None) / .016) * np.clip((x * s[0] + y * s[1]) / np.maximum(r, 1e-3) * 1.25 + .3 + s[2] * .55, 0, 1) ** 2 * (1 - cov) * .8; f = f + g[..., None] * np.float32(atm) * k * min(1, air * 1.3)
    return f

# ------------------------------------------------------------------ the real Earth: heights, and which land belongs to which plate
@functools.lru_cache(1)
def etopo():
    g = netcdf_file(f"{GEO2}/etopo.nc", "r", mmap=False); a = np.array(g.variables["altitude"][:], np.float32)[::-1]; lat = np.array(g.variables["latitude"][:])[::-1]; h, w = a.shape; dl = abs(lat[1] - lat[0]); pad = int(round((90 - lat.max()) / dl)); a = np.pad(a[:, :-1], ((pad, pad), (0, 0)), mode="edge"); return cv2.resize(a, (3600, 1800), interpolation=cv2.INTER_AREA)
def hill(a, k=.0011): gx = cv2.Sobel(a, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(a, cv2.CV_32F, 0, 1, ksize=3); return np.clip(1 - (gx + gy) * k * .16, .35, 1.7)
def ramp_col(v, xs, cs): cs = np.float32(cs); return np.stack([np.interp(v, xs, cs[:, i]) for i in range(3)], -1).astype(np.float32)
@functools.lru_cache(1)
def plates():
    a = etopo(); h, w = a.shape; la, lo = np.meshgrid(90 - (np.arange(h) + .5) / h * 180, (np.arange(w) + .5) / w * 360 - 180, indexing="ij"); I = np.full((h, w), 3, np.uint8)      # 0 N America, 1 S America, 2 Africa, 3 Eurasia, 4 Australia, 5 Antarctica
    I[(lo < -12) & (lo > -169) & (la > 7)] = 0; I[(lo > -82) & (lo < -30) & (la < 12.6) & ~((lo < -77.3) & (la > 7.2))] = 1; I[(lo < -30) & (lo > -110) & (la <= 7.2)] = 1
    red = np.interp(la, [10, 12.5, 15, 22, 28, 30, 31.5, 33], [52, 43.4, 41.8, 38, 34.4, 32.6, 33, 33]); med = np.interp(lo, [-20, -6, -1, 11.4, 12, 20, 33], [36, 35.9, 36.6, 37.6, 34, 33.9, 33.0]); I[(lo > -26) & (lo < red) & (la < med) & (la > -40)] = 2; I[(lo > 42) & (lo < 52) & (la < 12) & (la > -27)] = 2
    I[(la < -10.3) & (lo > 111)] = 4; I[(lo > 130.6) & (la < .5) & (la > -12)] = 4; I[(lo > 148) & (la < 2)] = 4; I[la < -60] = 5
    sh = hill(a); c = ramp_col(a, [-300, 0, 150, 700, 1800, 3500, 5500], [(.16, .24, .22), (.20, .27, .15), (.27, .29, .16), (.42, .36, .22), (.47, .38, .27), (.60, .55, .50), (.86, .86, .87)]); dry = np.exp(-((np.abs(la) - 24) / 9) ** 2) * np.clip((lo + 20) / 10, 0, 1) * np.clip((78 - lo) / 10, 0, 1) * (la > 0) + .9 * np.exp(-(((lo - 133) / 17) ** 2 + ((la + 25) / 8) ** 2)); c = c * (1 - dry[..., None] * .8) + np.float32([.62, .45, .27]) * dry[..., None] * .8; c[la < -60] = c[la < -60] * .1 + np.float32([.80, .84, .88]) * .9; c0 = c.copy(); grn = (I == 0) & (lo > -60) & (la > 60); c[grn] = np.float32([.78, .82, .86]); c0[la < -60] = np.float32([.34, .33, .22]); c0[grn] = np.float32([.30, .30, .18]); hot = c0 * .35 + np.float32([.62, .30, .15]) * (.35 + .35 * np.clip(a / 2500, 0, 1))[..., None]; c *= sh[..., None]; hot *= sh[..., None]; al = smarr((a + 60) / 60); out = []
    for i in range(6): m = cv2.GaussianBlur((al * (I == i)).astype(np.float32), (0, 0), .7); out.append((np.dstack([c, m]).astype(np.float32), hot.astype(np.float32) if i == 0 else None))
    out[0] = (out[0][0], hot.astype(np.float32)); return [(o[0], hot.astype(np.float32)) for o in out]
    return out
CEN = [(48, -98), (-14, -58), (3, 19), (48, 82), (-24, 137), (-86, 40)]      # rough centres now
# where they are: a middle moment (the Atlantic still opening, about +70 million years) and the end (+250): lat, lon, turn. After Scotese's Pangaea Proxima
MID = [(43, -112, 6), (-16, -74, 4), (14, 22, 4), (51, 84, -7), (2, 132, -22), (-79, 60, 10)]
FIN = [(14, -41, -16), (-34, -8, 72), (10, 8, 18), (54, 50, 20), (-24, 76, -80), (-44, 44, 60)]
def _rotm(c0, c1): a = face(c0[1], c0[0]); b = face(c1[1], c1[0], c1[2]); return b @ a.T
def _q(M): w = math.sqrt(max(0, 1 + np.trace(M))) / 2; w = max(w, 1e-6); return np.array([w, (M[2, 1] - M[1, 2]) / (4 * w), (M[0, 2] - M[2, 0]) / (4 * w), (M[1, 0] - M[0, 1]) / (4 * w)])
def _m(q): w, x, y, z = q / np.linalg.norm(q); return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def _sl(a, b, k): b = -b if a @ b < 0 else b; th = math.acos(min(1, a @ b)); return a if th < 1e-5 else (math.sin((1 - k) * th) * a + math.sin(k * th) * b) / math.sin(th)
@functools.lru_cache(1)
def _keys(): I = np.array([1., 0, 0, 0]); return [(I, _q(_rotm(CEN[i], MID[i])), _q(_rotm(CEN[i], FIN[i]))) for i in range(6)]
def drift_globe(t, d, q):
    k = clamp((t - .4) / (q("p25", "met") + .8 - .4)); u = smooth(k) * 250; cx, cy, R = 960, 540, 455; f = black(); stars(9000, 8).draw(f, .3 + t * .003, .1, a=.6, t=t); x, y, z, cov = _disc(cx, cy, R); lon, lat = lerp(-28, 10, smooth(t / d)) + t * .4, lerp(16, 3, smooth(t / d)); V = face(lon, lat)
    n = look(cv2.GaussianBlur(np.float32(cloudtex(101, 6, 6)), (0, 0), 1), x, y, z, V); col = np.float32([.012, .045, .085]) * (.75 + .6 * n)[..., None]
    dry = ramp(u, 20, 235)
    for i in range(6):
        a, m, e = _keys()[i]; s = _sl(a, m, smooth(u / 80)) if u < 80 else _sl(m, e, smoother((u - 80) / 170)); N_ = _m(s).T @ V; T = look(plates()[i][0], x, y, z, N_); al = T[..., 3:]; c_ = T[..., :3] * (1 - dry) + look(plates()[i][1], x, y, z, N_) * dry; col = col * (1 - al) + c_ * al
    f = shade(f, col * 1.35, (x, y, z, cov), cx, cy, R, (-.42, .40, .95)); a = ramp(t, .4, 1.4) * (1 - ramp(t, d - .8, d)); text(f, f"+ {int(round(u / 5)) * 5} million years", 100, H - 81, 24, "sans", (.80, .795, .77), a); return note(f, "after C. R. Scotese, Pangaea Proxima. One of four proposals", a * ramp(u, 40, 90))

@functools.lru_cache(1)
def _day():
    e = cv2.resize(cv2.imread(f"{TEX}/earth_day.jpg"), (4096, 2048), interpolation=cv2.INTER_AREA)[..., ::-1].astype(np.float32) / 255; h, w = e.shape[:2]; la, lo = np.meshgrid(90 - (np.arange(h) + .5) / h * 180, (np.arange(w) + .5) / w * 360 - 180, indexing="ij"); a = cv2.resize(etopo(), (w, h)); n = cv2.resize(cloudtex(55, 8, 6), (w, h)); m = smarr((la - 11 + 3 * n) / 4) * smarr((33 - la + 3 * n) / 5) * smarr((lo + 19) / 3) * smarr((np.interp(la, [10, 12.5, 15, 22, 28, 32], [50, 43.4, 41.8, 38, 34, 32.5]) - lo) / 1.5) * (a > 1); l = (e @ L3)[..., None]; g = np.float32([.20, .30, .10]) * (.45 + 1.0 * l) * (.7 + .5 * n[..., None]); lakes = np.zeros((h, w), np.float32)
    for y, x, ry, rx in ((13.6, 15.5, 3.6, 3.0), (27, 14, 1.5, 3.2), (33.2, 7.5, .5, 2.2), (21, -2.5, 1.5, 1.2), (17, 28.5, 1.2, 1.2)): lakes = np.maximum(lakes, smarr((1.25 - np.hypot((la - y) / ry, (lo - x) / rx) - .5 * (n - .5)) / .15))
    g = g * (1 - lakes[..., None]) + np.float32([.03, .10, .17]) * lakes[..., None]; return e.astype(np.float32), (e * (1 - m[..., None]) + g * m[..., None]).astype(np.float32), cv2.resize(cv2.imread(f"{TEX}/earth_clouds.jpg", 0), (4096, 2048), interpolation=cv2.INTER_AREA).astype(np.float32) / 255, la
def wobble(t, d, q):
    """The axis of the Earth goes round like the axis of a top, and the rains follow."""
    f = black(); cx, cy, R = 960, 590, 330; stars(9000, 18).draw(f, .5, .15, a=.6, t=t); e, g, c, la = _day(); ph = t / 5.2 * 6.2832; tl = 23.4; ax = np.array([math.sin(math.radians(tl)) * math.cos(ph), math.cos(math.radians(tl)), math.sin(math.radians(tl)) * math.sin(ph)]); k = ramp(t, q("p13", "rains") - 2.4, q("p13", "north") + 1.2); geom = _disc(cx, cy, R); x, y, z, cov = geom
    # globe frame: axis = ax, turning slowly so that Africa stays in view
    fw = np.array([0, 0, 1.0]); e2 = ax; e1 = np.cross(e2, fw); e1 /= np.linalg.norm(e1); e3 = np.cross(e1, e2); lo0 = math.radians(14 + 5 * math.sin(t * .3)); M = np.stack([math.cos(lo0) * e1 + math.sin(lo0) * e3, e2, -math.sin(lo0) * e1 + math.cos(lo0) * e3]); col = look(e, x, y, z, M) * (1 - k) + look(g, x, y, z, M) * k; cl = look(c, x, y, z, M); u_, v_ = uv(x, y, z, M, 360, 180); lat = 90 - v_; band_ = np.exp(-((lat - lerp(6, 18, k)) / 6.5) ** 2) * .35; cl = np.clip(cl * (.62 + band_ * 1.6), 0, 1)[..., None]; col = col * (1 - cl) + cl * .93; f = shade(f, col * 1.05, geom, cx, cy, R, (-.5, .35, .8)); T = lambda s: (cx + ax[0] * s, cy - ax[1] * s)
    al = ramp(t, .6, 1.6); th = np.linspace(0, 6.2832, 140); rr, hh = math.sin(math.radians(tl)) * 1.50 * R, math.cos(math.radians(tl)) * 1.50 * R; polyline(f, np.stack([cx + rr * np.cos(th), cy - hh + rr * .20 * np.sin(th)], 1), BONE, .35 * al, 1.0); a0 = np.linspace(ph - 2.2, ph, 60); polyline(f, np.stack([cx + rr * np.cos(a0), cy - hh + rr * .20 * np.sin(a0)], 1), AMBER, .8 * al, 1.4, .3); tip = (cx + rr * math.cos(ph), cy - hh + rr * .20 * math.sin(ph)); s0 = 1.0 * R; b = T(s0); polyline(f, [b, tip], BONE, .8 * al, 1.3); point(f, *tip, AMBER, al, 2.6); p = T(-1.0 * R); q_ = T(-1.28 * R); polyline(f, [p, q_], BONE, .5 * al, 1.2); note(f, "one turn takes about 26,000 years", al * (1 - ramp(t, d - .8, d))); return f

def whiteglobe(t, d, q):
    """The ocean goes up into the sky."""
    cx, cy, R = 960, 560, 430; f = black(); stars(9000, 28).draw(f, .3 + t * .003, .3, a=.55, t=t); geom = _disc(cx, cy, R); x, y, z, cov = geom; V = face(20 + t * 1.5, 8); a = look(cloudtex(111, 3, 7), x, y, z, V); b = look(cloudtex(112, 9, 5), x, y, z, V); land = smarr((a - .56) / .03); col = np.float32([.02, .07, .10]) * (1 - land[..., None]) + np.float32([.50, .36, .22]) * (.45 + .8 * b[..., None]) * land[..., None]; k = smooth((t + .5) / (d * .70)); V2 = face(20 + t * 3.2, 8); c1 = look(cloudtex(113, 4, 7), x, y, z, V2); c2 = look(cloudtex(114, 10, 6), x, y, z, face(20 + t * 2.4, 8)); q_ = .6 * c1 + .4 * c2; cl = smarr((q_ - lerp(.62, -.10, k)) / .28)[..., None]; lum = (.74 + .42 * (c2 - .4) + .34 * (c1 - .5))[..., None]; col = col * (1 - cl) + np.float32([1, .985, .96]) * lum * cl; return shade(f, col, geom, cx, cy, R, (-.6, .35, .72), atm=(.75, .85, 1.0), air=.6)

# ------------------------------------------------------------------ the Sun, now and later
def sunball(f, cx, cy, R, t, heat=1.0, a=1.0, glow_=1.0, scale=1.0):
    """heat 1: today's white-gold; 0: a deep red giant with slow, huge cells."""
    x0, x1, y0, y1 = max(0, int(cx - R - 4)), min(W, int(cx + R + 5)), max(0, int(cy - R - 4)), min(H, int(cy + R + 5)); r_ = np.hypot(XX - cx, YY - cy); col = np.float32([1.0, .93, .80]) * heat + np.float32([1.0, .30, .09]) * (1 - heat)
    if glow_: g = np.exp(-np.clip(r_ - R, 0, None) / (R * .22 + 14)) * .42 + np.exp(-np.clip(r_ - R, 0, None) / (R * .9 + 60)) * .14; f += (g * a * glow_ * (r_ > R))[..., None] * (col * np.float32([1, .82, .62]))
    if x1 <= x0 or y1 <= y0: return f
    x = (XX[y0:y1, x0:x1] - cx) / R; y = (cy - YY[y0:y1, x0:x1]) / R; r2 = x * x + y * y; z = np.sqrt(np.clip(1 - r2, 0, 1)); cov = np.clip((1 - np.sqrt(r2)) * R + .5, 0, 1)[..., None]; k = (3 + 4 * heat) * scale; u = np.arctan2(x, z + .18) * k * 60; v = np.arcsin(np.clip(y, -1, 1)) * k * 60; T = cloudtex(121, 6, 6); S = cloudtex(122, 5, 5); w1 = cv2.remap(S, ((u * .5 + t * 3) % 1023).astype(np.float32), ((v * .5 - t * 2) % 1023).astype(np.float32), cv2.INTER_LINEAR); n = cv2.remap(T, ((u + 90 * w1 + t * 5) % 1023).astype(np.float32), ((v + 90 * w1 + t * 2) % 1023).astype(np.float32), cv2.INTER_LINEAR); n2 = cv2.remap(T, ((u * 3.1 - t * 7) % 1023).astype(np.float32), ((v * 3.1 + 60 * w1) % 1023).astype(np.float32), cv2.INTER_LINEAR); n = .68 * n + .32 * n2; limb = .30 + .70 * z ** .6
    lo_, hi_ = np.float32([.50, .055, .012]) * (1 - heat) + np.float32([1.0, .76, .42]) * heat, np.float32([1.12, .50, .17]) * (1 - heat) + np.float32([1.10, 1.0, .82]) * heat; c = lo_ + (hi_ - lo_) * smarr((n - .18) / .62)[..., None]; c = c * (limb[..., None] ** np.float32([.55, .95, 1.3])); q = f[y0:y1, x0:x1]; q *= 1 - cov * a; q += c * cov * a; return f
def oldersun(t, d, q):
    """A tenth brighter, every billion years."""
    f = black(); u = clamp((t - q("p29", "gains") + .3) / 3.6); cx, cy, R = 960, 440, 232 * (1 + .03 * u); sunball(f, cx, cy, R, t, 1.0, glow_=.7 + 1.0 * u); f *= .84 + .26 * u; a = ramp(t, q("p29", "brighter") - .6, q("p29", "brighter") + .6); x0, x1, y = 560, 1360, 900; polyline(f, [(x0, y), (x1, y)], BONE, .5 * a, 1.0)
    for i in range(6):
        x = x0 + (x1 - x0) * i / 5; k = a * ramp(t, q("p29", "brighter") + .25 * i, q("p29", "brighter") + .25 * i + .8); disc(f, x, y - 58, 13 + 1.4 * i, tuple(np.float32([1, .84, .58]) * (.42 + .15 * i)), k, 1.2); glow(f, x, y - 58, 20 + 3 * i, (1, .8, .5), .05 * i * k); polyline(f, [(x, y - 8), (x, y)], BONE, .6 * k, 1.0); text(f, "now" if i == 0 else f"+{i}", x, y + 36, 24, "sans", AMBER if i == 0 else (.7, .695, .67), k, anchor="c")
    text(f, "billion years", x1 + 34, y + 36, 24, "sans", DIM, a * ramp(t, q("p29", "brighter") + 1.4, q("p29", "brighter") + 2.2)); return f
def swell(t, d, q):
    """Dawn, seven and a half billion years from now."""
    f = black(); hy = 800; k = ramp(t, q("p36", "swells") - 1.0, q("p36", "half", 1) + 1.4); k2 = smooth((t - q("p36", "then", 1) + .3) / max(1.5, d - q("p36", "then", 1) - 1.6)); R = math.exp(lerp(math.log(46), math.log(700), k)) * (1 + 1.6 * k2); rise = smooth((t + 1.2) / 6.5); cy = hy + R * lerp(1.05, -.02, rise * (1 - .0 * k)) - 520 * k2 * .4; heat = 1 - smooth(k * 1.25); sky = np.exp(-np.clip(hy - YY, 0, None) / (170 + 500 * k)) * (.10 + .30 * k); f += sky[..., None] * (np.float32([1, .55, .28]) * heat + np.float32([1, .16, .04]) * (1 - heat)); stars(9000, 33).draw(f, .2, .4, a=.5 * (1 - k) * (1 - .5 * rise), t=t); sunball(f, 960, cy, R, t * .7, heat, glow_=1.0 + .4 * k)
    g = YY > hy; dist = 1 / np.clip((YY - hy) / 280, .004, None); X, Y = (XX - 960) * dist * .25, dist * 210; n = cv2.remap(cloudtex(131, 5, 6), (X % 1023).astype(np.float32), (Y % 1023).astype(np.float32), cv2.INTER_LINEAR); cr = np.abs(cv2.remap(cloudtex(132, 8, 3), (X * 1.3 % 1023).astype(np.float32), (Y * 1.3 % 1023).astype(np.float32), cv2.INTER_LINEAR) - .5); lit = np.exp(-((XX - 960) / (240 + 900 * k)) ** 2) * (.25 + .75 * np.exp(-(YY - hy) / 200)) * (.35 + .65 * k) * rise; base = (.10 + .5 * n) * lit; melt = smarr((k2 - .25) / .6) * np.clip(1 - cr * 14, 0, 1) * 1.6; col = base[..., None] * (np.float32([1, .72, .5]) * heat + np.float32([1, .24, .08]) * (1 - heat)) + melt[..., None] * np.float32([1, .34, .07]); m = smarr((YY - hy) / 2.0)[..., None]; f = f * (1 - m) + col * m
    if k2 > 0: f = f * (1 - .85 * ramp(k2, .72, 1.0)) + np.float32([1.0, .42, .14]) * .85 * ramp(k2, .72, 1.0) * (.8 + .4 * drift(133, t * 20, 0, .9, 3, 4))[..., None]
    return f

# ------------------------------------------------------------------ two galaxies: test stars around two moving centres
@functools.lru_cache(1)
def _nbody():
    p = f"{WORK}/nbody.npz"
    if os.path.exists(p): z = np.load(p); return z["P"].astype(np.float32) / 1000, z["c"], z["g"], z["C"]
    r = np.random.default_rng(3); n = 15000; dt = .02; M = [1.0, .75]; X0 = np.array([[-3.1, -.55, .3], [3.1, .55, -.3]]); V0 = np.array([[.40, .10, .0], [-.54, -.13, 0]]); parts, vel, col, gid = [], [], [], []
    for g, (inc, m) in enumerate(((.35, 1.0), (1.05, .75))):
        rr = .10 + r.gamma(1.6, .33, n) * (1.0 if g == 0 else .8); th = r.uniform(0, 6.2832, n) ; arm = (th + 2.4 * np.log(rr + .15)) ; th = th + .42 * np.sin(2 * arm); v = np.sqrt(m * rr ** 2 / (rr ** 2 + .04) ** 1.5); x = np.stack([rr * np.cos(th), r.normal(0, .03, n), rr * np.sin(th)], 1); w = np.stack([-np.sin(th) * v, 0 * v, np.cos(th) * v], 1); c, s = math.cos(inc), math.sin(inc); T = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); parts.append(x @ T.T + X0[g]); vel.append(w @ T.T + V0[g]); h = np.clip(1.15 - rr * .75, 0, 1)[:, None]; col.append(np.float32([1, .80, .52]) * h + np.float32([.58, .74, 1.0]) * (1 - h)); gid.append(np.full(n, g))
    x, v, c = np.vstack(parts), np.vstack(vel), X0.copy(); cv = V0.copy(); out, C = [], []
    def acc(q, c): return sum(-m * (q - k) / (((q - k) ** 2).sum(1, keepdims=True) + .04) ** 1.5 for m, k in zip(M, c))
    def cacc(c): e = c[1] - c[0]; k = 1 / ((e @ e) + .10) ** 1.5; return np.array([M[1] * e * k, -M[0] * e * k]) - np.array([cv[0], cv[1]]) * (.30 / ((e @ e) + 1.0))        # with a little friction, so that they come back
    for i in range(1000):
        v += acc(x, c) * dt / 2; cv += cacc(c) * dt / 2; x += v * dt; c = c + cv * dt; v += acc(x, c) * dt / 2; cv += cacc(c) * dt / 2
        if i % 4 == 0: out.append((x * 1000).clip(-32000, 32000).astype(np.int16)); C.append(c.copy())
    np.savez(p, P=np.array(out), c=np.vstack(col).astype(np.float32), g=np.concatenate(gid), C=np.array(C)); return _nbody.__wrapped__()
def merger(t, d, q, i0=6, i1=118, zoom=1.0, a=1.0):
    P, c, g, C = _nbody(); s = lerp(i0, i1, clamp(t / d)); i = int(min(s, len(P) - 2)); k = s - i; p = P[i] * (1 - k) + P[i + 1] * k; f = black(); stars(7000, 38).draw(f, .1 + t * .002, .2, a=.35, t=t); cam = Cam((0, 0, 0), lerp(8.6, 7.0, smooth(t / d)) / zoom, .5 + t * .018, .62, 42); x, y, z = cam(p); sz = np.full(len(p), 1.0, np.float32); splat(f, x.astype(np.float32), y.astype(np.float32), np.clip(.30 * a * 6 / z, 0, .6).astype(np.float32), sz * .85, c); h = cv2.resize(cv2.GaussianBlur(cv2.resize(f, (W // 4, H // 4), interpolation=cv2.INTER_AREA), (0, 0), 7), (W, H)); f += h * 1.7
    cx, cy, cz = cam(C[i]);  [glow(f, cx[j], cy[j], 16, (1, .86, .62), .55 * a) for j in range(2)]; return f
def crowds(t, d, q):
    """Inside the meeting: two streams of stars pass through each other and nothing touches."""
    r = _pp(5200, 71); f = black(); g = np.arange(5200) % 2; z = .7 + 4.6 * r[:, 2]; sp = np.where(g == 0, 1, -1) * 1.15; x3 = (r[:, 0] * 12 + sp * t * .55) % 12 - 6; y3 = r[:, 1] * 7 - 3.5 + .06 * np.where(g == 0, 1, -1) * x3; x = W / 2 + x3 / z * 900; y = H / 2 + y3 / z * 900; a = np.clip(1.4 / z, .1, 1.3) * ramp(t, 0, 1); c = np.where(g[:, None] == 0, np.float32([1, .78, .50]), np.float32([.60, .78, 1.0])).astype(np.float32); splat(f, x.astype(np.float32), y.astype(np.float32), a.astype(np.float32), np.clip(2.2 / z, .7, 3).astype(np.float32), c)
    for i in np.where(z < 1.3)[0]: glow(f, x[i], y[i], 9 / z[i], c[i], .30 * ramp(t, 0, 1))
    return f

# ------------------------------------------------------------------ the ember, and the sky emptying
def ember(t, d, q):
    """Today's Sun as a thin circle; the ember that is left, to scale; and the shells it threw off."""
    f = black(); cx, cy = 960, 540; stars(9000, 42).draw(f, .4 + t * .002, .1, a=.6, t=t); R = np.hypot(XX - cx, (YY - cy) * 1.06); th = np.arctan2(YY - cy, XX - cx); u = clamp((t + 1) / (d + 1)); n = drift(141, t * 5, 0, .8, 4, 6); n2 = drift(142, -t * 4, t * 3, .4, 5, 5)
    for k, (r0, w, col, a) in enumerate((((.30 + .42 * u) * H, 46, (.16, .62, .62), .50), ((.40 + .60 * u) * H, 74, (.85, .22, .12), .34), ((.18 + .30 * u) * H, 30, (.35, .55, .95), .28))): rr = r0 * (1 + .09 * np.cos(2 * th + k) + .20 * (n - .5)); m = np.exp(-((R - rr) / (w * (1 + 1.4 * u))) ** 2) * (.25 + 1.1 * n * n2 * 2) * a * (1 - .75 * smooth(u)); f += m[..., None] * np.float32(col)
    s = ramp(t, .3, 1.5); ring(f, cx, cy, 436, BONE, .45 * s, 1.0); text(f, "the Sun, this evening", cx + 316, cy - 316, 24, "sans", (.75, .745, .72), s, anchor="l"); glow(f, cx, cy, 40, (.75, .86, 1), .16); glow(f, cx, cy, 9, (.92, .96, 1), .75); disc(f, cx, cy, 4.0, (1, 1, 1), 1.0, 1.0); return f
@functools.lru_cache(1)
def _gal():
    out = []; r = np.random.default_rng(9)
    for i in range(8):
        n = 160; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); x, y = (xx - n / 2) / (n / 2), (yy - n / 2) / (n / 2); a = r.uniform(0, 3.14); b = r.uniform(.28, .9); x, y = x * math.cos(a) + y * math.sin(a), (-x * math.sin(a) + y * math.cos(a)) / b; q = np.hypot(x, y); th = np.arctan2(y, x); arm = .5 + .5 * np.cos(2 * th + 7 * np.log(q + .08) + i); core = np.exp(-(q / .10) ** 2); disc_ = np.exp(-q / .24) * (.25 + .9 * arm * (i % 3 != 0)) * np.clip((1 - q) * 4, 0, 1); out.append((core[..., None] * np.float32([1, .86, .62]) + disc_[..., None] * (np.float32([.62, .76, 1]) if i % 3 else np.float32([1, .82, .6]))).astype(np.float32))
    return out
def recede(t, d, q):
    """Every other galaxy slides away and reddens. A few near stars stay."""
    f = black(); r = _pp(130, 81); G = _gal(); u = clamp(t / (d * .80)); e = math.exp(2.6 * u); tw = _pp(5, 83)
    for i in range(130):
        a = r[i, 0] * 6.2832; r0 = 60 + 640 * r[i, 1] ** .7; rr = r0 * (1 + (e - 1) * .32); x, y = 960 + rr * math.cos(a) * 1.35, 500 + rr * math.sin(a); z = clamp((u * 1.25 - .5 * r[i, 3])); al = (1 - smooth(z * 1.15)) * (.55 + .75 * r[i, 2]); s = (.24 + 1.25 * r[i, 2] ** 3) * (1 - .35 * u)
        if al < .01 or not (-90 < x < W + 90 and -90 < y < H + 90): continue
        g = G[i % 8]; w = max(3, int(160 * s)); im = cv2.resize(g, (w, w), interpolation=cv2.INTER_AREA); col = np.float32([1, lerp(1, .34, z), lerp(1, .10, z)]); x0, y0 = int(x - w / 2), int(y - w / 2); a0, b0, a1, b1 = max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + w)
        if a1 > a0 and b1 > b0: f[b0:b1, a0:a1] += im[b0 - y0:b1 - y0, a0 - x0:a1 - x0] * col * al
    for i in range(5): x, y = 960 + (tw[i, 0] - .5) * 520, 500 + (tw[i, 1] - .5) * 300; b = .6 + .4 * math.sin(t * 1.1 + i * 2); glow(f, x, y, 9, (1, .72, .46), .18 * b); glow(f, x, y, 2.2, (1, .88, .7), .9 * (.8 + .2 * b))
    return f

# ------------------------------------------------------------------ the last black hole
@functools.lru_cache(1)
def _deep():
    f = np.zeros((H, W, 3), np.float32); r = _pp(420, 91); G = _gal()
    for i in range(420): x, y = r[i, 0] * W, r[i, 1] * H; glow(f, x, y, 1.3 + 1.2 * r[i, 2], (1, .42 + .2 * r[i, 3], .22), .10 + .30 * r[i, 2] ** 3)
    return f + (drift(151, 0, 0, 1.1, 3, 6) ** 3 * .05)[..., None] * np.float32([.9, .40, .22])
def hole(t, d, q):
    f = black(); u = clamp((t - .5) / (q("p42", "small") - .8)); fl = t - q("p42", "flash") + .15; rs = 150 * (1 - u ** 3.2) ** .5 + .01; cx, cy = 960, 520; dx, dy = XX - cx, YY - cy; R = np.hypot(dx, dy) + 1e-3; E = rs * 2.1; k = 1 - (E / R) ** 2; bg = cv2.remap(_deep(), (cx + dx * k + t * 5).astype(np.float32), (cy + dy * k).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); fade = 1 - .85 * ramp(t, 1.0, q("p42", "leak") + 5); mag = np.clip(1 / np.maximum(np.abs(1 - (E / R) ** 4), .22), 0, 4.5); f = bg * (mag * fade)[..., None]
    if fl < 0: th = np.arctan2(dy, dx); w = max(1.3, rs * .020); r1 = np.exp(-((R - rs * 1.03) / w) ** 2) * (.55 + .40 * np.cos(th - 2.4 + t * .15)); r2 = np.exp(-((R - rs * 1.13) / (w * 3.6)) ** 2) * .22 * (.6 + .4 * np.cos(th - 2.4 + t * .15)); hot = u ** 5; f *= np.clip((R - rs) / 1.5, 0, 1)[..., None]; f += (r1 + r2)[..., None] * (np.float32([1, .62, .34]) * (1 - hot) + np.float32([.8, .9, 1]) * hot) * (.75 + .6 * hot); glow(f, cx, cy, 4 + 16 * hot, (.85, .92, 1), .9 * hot ** 3)
    else: b = math.exp(-fl * 1.5); f *= 0; f += (np.exp(-(R / (26 + 520 * fl ** .7)) ** 2) * b * 1.0)[..., None] * np.float32([.86, .92, 1.0]); f += (np.exp(-np.abs(dy) / 2.2) * np.exp(-(dx / 560) ** 2) * math.exp(-fl * 3.2) * .9)[..., None] * np.float32([.8, .9, 1]); f += (np.exp(-((R - 620 * fl) / (10 + 60 * fl)) ** 2) * .30 * math.exp(-fl * 1.6))[..., None] * np.float32([.7, .82, 1]); glow(f, cx, cy, 5, (1, 1, 1), 1.6 * math.exp(-fl * 1.1))
    return f
