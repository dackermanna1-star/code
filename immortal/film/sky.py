"""The sky turning over the village: Yale Bright Star Catalogue, carried back three thousand years by precession."""
from core import *
import gzip
@functools.lru_cache(1)
def stars():
    ra, de, mag, bv, pr, pd = [], [], [], [], [], []; r = np.random.default_rng(4)
    for l in gzip.open(f"{WORK}/data/bsc.gz", "rt", encoding="latin1"):
        try: a = (int(l[75:77]) + int(l[77:79]) / 60 + float(l[79:83]) / 3600) * 15; d = (int(l[84:86]) + int(l[86:88]) / 60 + int(l[88:90]) / 3600) * (-1 if l[83] == "-" else 1); m = float(l[102:107])
        except ValueError: continue
        ra.append(a); de.append(d); mag.append(m); bv.append(float(l[109:114]) if l[109:114].strip() else .5); pr.append(float(l[148:154] or 0)); pd.append(float(l[154:160] or 0))
    n = 5200; ra += list(r.random(n) * 360); de += list(np.degrees(np.arcsin(.2 + .8 * r.random(n)))); mag += list(6.4 + 1.5 * r.random(n) ** .6); bv += list(r.normal(.7, .4, n)); pr += [0] * n; pd += [0] * n         # faint ones the catalogue leaves out
    return tuple(np.array(q, np.float64) for q in (ra, de, mag, bv, pr, pd))
def at_year(y):
    """Position of each star seen from the pole of year y: distance from the pole (deg) and angle around it."""
    ra, de, mag, bv, pr, pd = stars(); dt = y - 2000.0; a = np.radians(ra + pr * dt / 3600 / np.maximum(np.cos(np.radians(de)), .1)); d = np.radians(np.clip(de + pd * dt / 3600, -90, 90)); T = dt / 100; e0 = math.radians(23.4393); e1 = math.radians(23.4393 - .0130042 * T); psi = math.radians((5029.0966 * T + 1.11113 * T * T) / 3600)
    x, yy, z = np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d); yy, z = yy * math.cos(e0) + z * math.sin(e0), -yy * math.sin(e0) + z * math.cos(e0); x, yy = x * math.cos(psi) - yy * math.sin(psi), x * math.sin(psi) + yy * math.cos(psi); yy, z = yy * math.cos(e1) - z * math.sin(e1), yy * math.sin(e1) + z * math.cos(e1); return np.degrees(np.arccos(np.clip(z, -1, 1))), np.arctan2(yy, x), mag, bv
POLARIS = int(np.argmin(np.where(np.arange(len(stars()[0])) < 9000, np.hypot((stars()[0] - 37.9546) * .013, stars()[1] - 89.2641), 9)))
_buf = np.zeros((H, W, 4), np.uint8); _sf = skia.Surface(_buf)
def sky(y, turn, trail, cx=W * .5, cy=H * .5, ppd=23.0, bright=1.0, pol=0.0, base=(.006, .010, .022)):
    """turn: how far the sky has turned (deg). trail: length of the light trails (deg)."""
    c = _sf.getCanvas(); c.clear(skia.Color(0, 0, 0, 255)); r, th, mag, bv = at_year(y); R = 2 * np.tan(np.radians(r) / 2) * 57.2958 * ppd; far = math.hypot(max(cx, W - cx), max(cy, H - cy)) + 20; A = np.degrees(th) + turn
    for i in np.where((r < 88) & (R < far))[0]:
        m = mag[i]; w = 1.25 + max(0, 4.2 - m) * .72; k = min(1.0, 10 ** (-.4 * (m - 3.4)) ** .62 if False else math.exp(-(m - 3.2) * .42)) * bright; b = min(max(bv[i], -.3), 1.8); q = (b + .3) / 2.1; col = (int(190 + 65 * min(1, q * 1.6)), int(208 + 26 * (1 - abs(q - .35))), int(255 - 105 * max(0, q - .25)))
        k *= (.55 if trail > 4 else 1.0); p = skia.Paint(AntiAlias=True, Color=skia.Color(*[min(255, v) for v in col], int(255 * min(1, k))), Style=skia.Paint.kStroke_Style, StrokeWidth=w, StrokeCap=skia.Paint.kRound_Cap, BlendMode=skia.BlendMode.kPlus)
        if trail < .6 or R[i] * math.radians(trail) < 1.2: a = math.radians(A[i]); p.setStyle(skia.Paint.kFill_Style); c.drawCircle(cx + R[i] * math.cos(a), cy + R[i] * math.sin(a), w * .85, p)
        else: c.drawArc(skia.Rect.MakeLTRB(cx - R[i], cy - R[i], cx + R[i], cy + R[i]), A[i] - trail, trail, False, p)
    _sf.flushAndSubmit(); im = _buf[..., :3].astype(np.float32) / 255; im = im ** 1.0; yy, xx = np.mgrid[0:H // 8, 0:W // 8].astype(np.float32); g = np.exp(-(((yy * 8 - H * 1.05) / (H * .9)) ** 2)); g = cv2.resize(g, (W, H))[..., None]; b = np.array(base, np.float32); im += b * (1 + 2.6 * g) + slide(cloud(12, base=150), 0, 0)[..., None] * b * 1.2
    a = math.radians(A[POLARIS]); return im, (cx + R[POLARIS] * math.cos(a), cy + R[POLARIS] * math.sin(a), r[POLARIS])
if __name__ == "__main__":
    for y in (-1008, 0, 1000, 2026): r, *_ = at_year(y); print(y, "Polaris is", round(float(r[POLARIS]), 2), "deg from the pole; brightest star within 6 deg:", round(float(stars()[2][(r < 6) & (np.arange(len(r)) < 9000)].min()), 1))
    import time; t = time.time(); a, _ = sky(-1008, 40, 38); print(time.time() - t); b, p = sky(2026, 0, 0, pol=1); cv2.imwrite(f"{WORK}/v2.jpg", np.hstack([cv2.resize(finish(q, 1), (960, 540)) for q in (a, b)])[..., ::-1])
