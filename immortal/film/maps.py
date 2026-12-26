"""Europe as he knew it: dark, except where he had been."""
from core import *; from terrain import mosaic, mx, my
from skimage.graph import MCP_Geometric
LV = {6: (28, 41, 18, 27), 8: (128, 139, 85, 95), 10: (528, 535, 355, 362)}        # zoom level: tiles
@functools.lru_cache(3)
def level(z):
    p = f"{WORK}/data/relief_{z}.npz"
    if not os.path.exists(p):
        E = mosaic(z, *LV[z]); mpp = 156543.03 * math.cos(math.radians(46)) / 2 ** z; G = cv2.GaussianBlur(E, (0, 0), .7); gx = cv2.Sobel(G, cv2.CV_32F, 1, 0, scale=1 / 8) / mpp; gy = cv2.Sobel(G, cv2.CV_32F, 0, 1, scale=1 / 8) / mpp; ex = {6: 14, 8: 7, 10: 3.2}[z]; n = np.sqrt((gx * ex) ** 2 + (gy * ex) ** 2 + 1); L = np.array([-.62, -.52, .58]); sh = (-gx * ex * L[0] - gy * ex * L[1] + L[2]) / n
        flat = (np.abs(cv2.Sobel(E, cv2.CV_32F, 1, 0)) + np.abs(cv2.Sobel(E, cv2.CV_32F, 0, 1)) < .6).astype(np.uint8) if z > 6 else np.zeros(E.shape, np.uint8); flat = cv2.morphologyEx(flat, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8)); w = np.maximum((E < 0.5).astype(np.float32), flat); w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), .8); big = cv2.GaussianBlur(sh, (0, 0), 9)
        a = np.clip(sh * .75 + big * .25, 0, 1.2) * .62 + np.clip(E / 4200, 0, 1) * .30; np.savez(p, a=(np.clip(a, 0, 1) * 255).astype(np.uint8), w=(w * 255).astype(np.uint8))
    q = np.load(p); return q["a"], q["w"], (LV[z][0] * 256, LV[z][2] * 256)
class Map:
    """Camera over the relief. lon, lat in the middle; ppd = pixels per degree of longitude."""
    def __init__(s, lon, lat, ppd): s.lon, s.lat, s.ppd = lon, lat, ppd; s.z = 10 if ppd > 520 else 8 if ppd > 120 else 6
    def xy(s, lon, lat): k = s.ppd * 360 / 256; return (mx(lon, 0) - mx(s.lon, 0)) * k + W / 2, (my(lat, 0) - my(s.lat, 0)) * k + H / 2
    def _get(s, z):
        a, w, o = level(z); k = 256 * 2 ** z / 360 / s.ppd; cx, cy = mx(s.lon, z) - o[0], my(s.lat, z) - o[1]; M = np.float32([[k, 0, cx - W / 2 * k], [0, k, cy - H / 2 * k]]); fl = (cv2.INTER_LINEAR if k < 1.4 else cv2.INTER_AREA) | cv2.WARP_INVERSE_MAP
        if k > 1.6: a, w = (cv2.GaussianBlur(q, (0, 0), k * .35) for q in (a, w))
        m = cv2.warpAffine(np.full(a.shape, 255, np.uint8), M, (W, H), flags=fl) if z > 6 else None; return tuple(cv2.warpAffine(q, M, (W, H), flags=fl, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) / 255 for q in (a, w)) + (m,)
    def base(s, lit, warm=1.0, dim=.17, t=0.0):
        """lit: mask 0..1 of the known world."""
        a, w, _ = s._get(s.z); lo = {10: 520, 8: 120}.get(s.z)
        if lo and s.ppd < lo * 1.5 and s.z > 6: q = ss(s.ppd, lo, lo * 1.5); a2, w2, _ = s._get({10: 8, 8: 6}[s.z]); a = a * q + a2 * (1 - q); w = w * q + w2 * (1 - q)
        L = (dim + (1 - dim) * lit)[..., None]; land = a[..., None] ** 1.35 * (np.array([1.02, .84, .62], np.float32) * lit[..., None] * warm + np.array([.62, .72, .86], np.float32) * (1 - lit[..., None] * warm)) * 1.05; sea = np.array([.030, .050, .066], np.float32) * (1 + .9 * lit[..., None]); return ((land * (1 - w[..., None]) + sea * w[..., None]) * L).astype(np.float32)
    def light(s, pts, t=0.0):
        """pts: (lon, lat, radius in km, strength)."""
        yy, xx = np.mgrid[0:H // 4, 0:W // 4].astype(np.float32) * 4; n = slide(cloud(61, base=60), t * 2, t, 1.0, W // 4, H // 4); n2 = slide(cloud(62, base=24), -t * 2, 40, 1.0, W // 4, H // 4); o = np.zeros((H // 4, W // 4), np.float32); k = s.ppd / (111.32 * math.cos(math.radians(46)))
        for lon, lat, km, a in pts:
            if a <= 0 or km <= 0: continue
            x, y = s.xy(lon, lat); r = km * k; d = np.sqrt((xx - x) ** 2 + (yy - y) ** 2) / r + (n - .5) * .9 + (n2 - .5) * .35; o = np.maximum(o, a * (1 - ssa(d, .45, 1.15)))
        return cv2.resize(cv2.GaussianBlur(o, (0, 0), 2.5), (W, H))
HOME = (6.857, 46.941)
CITY = dict(Aventicum=(7.04, 46.88), Vindonissa=(8.22, 47.48), Lugdunum=(4.83, 45.76), Mediolanum=(9.19, 45.46), Roma=(12.49, 41.89), Massalia=(5.37, 43.30), Narbo=(3.0, 43.18), Burdigala=(-.58, 44.84), Lutetia=(2.35, 48.86), Treverorum=(6.64, 49.75), Agrippina=(6.96, 50.94), Londinium=(-.1, 51.51), Eboracum=(-1.08, 53.96), Gesoriacum=(1.61, 50.73), Durocortorum=(4.03, 49.26), Argentorate=(7.75, 48.58), Augusta=(10.9, 48.37), Lauriacum=(14.47, 48.22), Vindobona=(16.37, 48.21), Carnuntum=(16.86, 48.11), Aquincum=(19.05, 47.56), Sirmium=(19.61, 44.97), Singidunum=(20.46, 44.82), Naissus=(21.9, 43.32), Serdica=(23.32, 42.7), Philippopolis=(24.75, 42.14), Byzantium=(28.98, 41.01), Thessalonica=(22.94, 40.64), Dyrrachium=(19.45, 41.32), Athenae=(23.73, 37.98), Corinthus=(22.93, 37.91), Aquileia=(13.37, 45.77), Ravenna=(12.2, 44.42), Genua=(8.93, 44.41), Ariminum=(12.57, 44.06), Capua=(14.21, 41.11), Brundisium=(17.94, 40.63), Rhegium=(15.65, 38.11), Tarraco=(1.25, 41.12), Caesaraugusta=(-.88, 41.65), Toletum=(-4.02, 39.86), Emerita=(-6.34, 38.92), Corduba=(-4.78, 37.88), Gades=(-6.29, 36.53), Carthago_Nova=(-.98, 37.6), Asturica=(-6.06, 42.46), Olisipo=(-9.14, 38.72), Salonae=(16.48, 43.54), Tomis=(28.65, 44.17), Ratiaria=(22.8, 43.82), Ephesus=(27.34, 37.94), Smyrna=(27.14, 38.42), Ancyra=(32.86, 39.93), Tarsus=(34.89, 36.92), Antiochia=(36.16, 36.2), Damascus=(36.3, 33.51), Tyrus=(35.2, 33.27), Hierosolyma=(35.22, 31.78), Gaza=(34.46, 31.5), Alexandria=(29.9, 31.2), Memphis=(31.25, 29.85), Cyrene=(21.85, 32.82), Lepcis=(14.29, 32.64), Carthago=(10.33, 36.85), Cirta=(6.61, 36.37), Caesarea=(2.19, 36.61), Tingis=(-5.8, 35.78), Panormus=(13.36, 38.12), Syracusae=(15.29, 37.08))
ROADS = """Roma Ariminum Ravenna Aquileia|Ariminum Mediolanum Aventicum Vindonissa Argentorate Treverorum Agrippina|Mediolanum Genua Massalia Narbo Tarraco Caesaraugusta Toletum Emerita Olisipo|Tarraco Carthago_Nova Corduba Gades|Emerita Corduba|Caesaraugusta Asturica Emerita|Narbo Burdigala Lutetia Durocortorum Gesoriacum|Massalia Lugdunum Durocortorum Treverorum|Lugdunum Aventicum|Lugdunum Burdigala|Lutetia Lugdunum|Londinium Eboracum|Vindonissa Augusta Lauriacum Vindobona Carnuntum Aquincum Sirmium Singidunum Naissus Serdica Philippopolis Byzantium|Aquileia Carnuntum|Aquileia Sirmium|Aquileia Salonae Dyrrachium Thessalonica Byzantium|Naissus Thessalonica Athenae Corinthus|Singidunum Ratiaria Tomis Byzantium|Roma Capua Brundisium|Capua Rhegium|Roma Genua|Byzantium Ancyra Tarsus Antiochia Damascus Hierosolyma Gaza Alexandria Memphis|Antiochia Tyrus Gaza|Smyrna Ephesus Tarsus|Smyrna Byzantium|Smyrna Ancyra|Alexandria Cyrene Lepcis Carthago Cirta Caesarea Tingis|Panormus Syracusae"""
@functools.lru_cache(1)
def roads():
    """Least-effort paths over the real relief between the cities. A simplified network, but it bends where the ground makes it bend."""
    p = f"{WORK}/data/roads.npy"
    if os.path.exists(p): return np.load(p, allow_pickle=True)
    z = 6; E = mosaic(z, *LV[z]); E = cv2.resize(E, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); o = LV[z][0] * 256, LV[z][2] * 256; g = np.hypot(cv2.Sobel(E, cv2.CV_32F, 1, 0, scale=.125), cv2.Sobel(E, cv2.CV_32F, 0, 1, scale=.125)); cost = 1 + (g / 90) ** 1.5 + np.clip(E, 0, None) / 1300 + np.where(E < 1, 60, 0); out = []; px = lambda n: (int((my(CITY[n][1], z) - o[1]) / 2), int((mx(CITY[n][0], z) - o[0]) / 2)); inv = lambda q: (((q[1] + .5) * 2 + o[0]) / (256 * 2 ** z) * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * ((q[0] + .5) * 2 + o[1]) / (256 * 2 ** z))))))
    for ln in ROADS.split("|"):
        c = ln.split()
        for a, b in zip(c, c[1:]): m = MCP_Geometric(cost); m.find_costs([px(a)], [px(b)]); q = np.array([inv(v) for v in m.traceback(px(b))]); k = np.ones(5) / 5; q2 = np.column_stack([np.convolve(np.pad(q[:, i], 2, "edge"), k, "valid") for i in (0, 1)]) if len(q) > 6 else q; out.append((a, b, q2[::2] if len(q2) > 8 else q2))
    r = np.empty(len(out), object); r[:] = out; np.save(p, r, allow_pickle=True); return r
if __name__ == "__main__":
    import time; [level(z) for z in LV]; print(len(roads()), "roads"); ims = []
    m = Map(6.95, 46.93, 900); ims.append(m.base(m.light([(*HOME, 13, 1)]))); m = Map(7.3, 46.7, 160); ims.append(m.base(m.light([(*HOME, 60, 1)]))); t = time.time(); m = Map(13, 44, 34); im = m.base(m.light([(*HOME, 300, 1), (12.5, 41.9, 500, 1), (23, 38, 300, 1)])); print(time.time() - t); ims.append(im); im = m.base(np.ones((H, W), np.float32) * .5); k = Ink()
    for a, b, q in roads(): k.path(poly([m.xy(*v) for v in q]), 1.8, CLAY, .9)
    ims.append(k.over(im)); cv2.imwrite(f"{WORK}/v.jpg", np.vstack([np.hstack([cv2.resize(finish(q, 1), (960, 540), interpolation=cv2.INTER_AREA) for q in ims[i:i + 2]]) for i in (0, 2)])[..., ::-1], [1, 86])
