"""Stage 7: tiles -> web/data (4x4 km packs, skyline, overview ground, relief, index).

usage: stage_pack.py WORK DL OUT
"""
import sys, os, json, math, glob, pickle, struct, collections, zlib, time
import numpy as np
from multiprocessing import Pool
from PIL import Image, ImageDraw
from scipy import ndimage
sys.path.insert(0, os.path.dirname(__file__)); from grid import *
WORK, DL, OUT = sys.argv[1:4]; PK = 4; PX = 64
PAL = np.load(f'{WORK}/palette.npy')
COL = {0: (150, 147, 140), 1: (104, 128, 70), 2: (66, 88, 48), 3: (122, 124, 104), 4: (120, 122, 78), 5: (176, 158, 122), 6: (112, 112, 112), 8: (112, 146, 72), 9: (196, 184, 150), 10: (112, 124, 86), 11: (116, 108, 98), 12: (160, 146, 122), 13: (100, 118, 66), 14: (150, 108, 84), 15: (124, 124, 126), 16: (96, 160, 190), 17: (160, 156, 148)}
WATER = (58, 84, 92); ROAD = (92, 92, 94); WALK = (142, 137, 128)


def defl(b): c = zlib.compressobj(9, zlib.DEFLATED, -15, 9); return c.compress(b) + c.flush()


def tile(k):
    """overview pixels (64 px per km) and skyline candidates for one tile"""
    tx, ty = k; m = pickle.load(open(f'{WORK}/tiles/{tx}_{ty}.meta', 'rb')); s = 4 * PX; ox, oy = tx * 1000, ty * 1000; im = Image.new('RGB', (s, s), COL[0]); d = ImageDraw.Draw(im)
    f = lambda r: [((x - ox) * s / 1000, s - (y - oy) * s / 1000) for x, y in r]
    def poly(P, c):
        if len(P) == 1 or len(P[1:]) == 0: d.polygon(f(P[0]), fill=c); return
        a = Image.new('1', (s, s)); q = ImageDraw.Draw(a); q.polygon(f(P[0]), fill=1); [q.polygon(f(h), fill=0) for h in P[1:]]; im.paste(c, (0, 0), a)
    for g in sorted(m['G']): [poly(P, COL.get(g, COL[0])) for P in m['G'][g]]
    [poly(P, ROAD) for P in m['U']]; [poly(P, WALK) for P in m['S']]
    for (cx, cy, hx, hy, a), h, ci, u in m['sky']:
        c, sn = math.cos(a), math.sin(a); d.polygon(f([(cx + x * hx * c - y * hy * sn, cy + x * hx * sn + y * hy * c) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]), fill=tuple(int(v) for v in PAL[ci]))
    [poly(P, WATER) for P in m['W']]
    for xy, w, c in m['el']: d.line(f(xy), fill=(134, 132, 128) if c < 14 else (120, 112, 104), width=max(1, int(w * s / 1000)))
    sky = [(b, h, ci, u) for b, h, ci, u in m['sky'] if h >= 24 or (h >= 9 and b[2] * b[3] * 4 > 5000)]
    return k, np.asarray(im.resize((PX, PX), Image.BOX)), sky, m['st'], m['sizes']


if __name__ == '__main__':
    t0 = time.time(); os.makedirs(OUT, exist_ok=True); D = np.load(f'{WORK}/dem.npy'); W, H = (TX1 - TX0) * PX, (TY1 - TY0) * PX
    keys = sorted(tuple(map(int, os.path.basename(p)[:-4].split('_'))) for p in glob.glob(f'{WORK}/tiles/*.bin')); keys = [k for k in keys if TX0 <= k[0] < TX1 and TY0 <= k[1] < TY1]
    # tint for land without vector data: slope shaded forest green
    small = ndimage.zoom(D[::4, ::4], (H / D[::4, ::4].shape[0], W / D[::4, ::4].shape[1]), order=1); gy, gx = np.gradient(small); ov = np.empty((H, W, 3), np.float32); low = np.clip((90 - small[::-1]) / 60, 0, 1)[..., None]; ov[:] = np.array(COL[2]) * (1 - low) + np.array((128, 130, 112)) * low
    sky = {}; tot = collections.Counter(); sz = collections.Counter()
    with Pool(4) as p:
        for (tx, ty), px, s, st, sizes in p.imap_unordered(tile, keys, 8):
            r = (TY1 - 1 - ty) * PX; c = (tx - TX0) * PX; ov[r:r + PX, c:c + PX] = px; sky[(tx, ty)] = s; tot += st; [sz.__setitem__(i, sz[i] + n) for i, n in sizes.items()]
    Image.fromarray(np.clip(ov, 0, 255).astype(np.uint8)).save(f'{OUT}/overview.webp', quality=82, method=5)
    # overview relief: 100 m samples, dm, plus a wide 1 km relief to the mountains
    G = np.round(D[::10, ::10] * 5).astype(np.int32); e = np.diff(np.diff(np.pad(G, ((1, 0), (1, 0))), axis=0), axis=1); e = ((e << 1) ^ (e >> 31)).astype(np.uint16); open(f'{OUT}/relief.bin', 'wb').write(defl((e & 255).astype(np.uint8).tobytes() + (e >> 8).astype(np.uint8).tobytes()))
    from pyproj import Transformer
    inv = Transformer.from_crs(6677, 4326, always_xy=True); FX0, FX1, FY0, FY1, FS = -150000, 110000, -130000, 70000, 1000; X, Y = np.meshgrid(np.arange(FX0, FX1 + 1, FS), np.arange(FY0, FY1 + 1, FS)); lon, lat = inv.transform(X.ravel(), Y.ravel()); n = 2 ** 9 * 256; px = ((lon + 180) / 360 * n).astype(int); py = ((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n).astype(int); far = np.zeros(len(px), np.float32); cache = {}
    for i, (a, b) in enumerate(zip(px, py)):
        k = (a >> 8, b >> 8)
        if k not in cache:
            q = f'{DL}/demz9/{k[0]}_{k[1]}.png'; v = np.asarray(Image.open(q).convert('RGB')).astype(int) if os.path.exists(q) else None
            if v is not None: v = v[..., 0] * 65536 + v[..., 1] * 256 + v[..., 2]; v = np.where(v == 2 ** 23, 0, np.where(v < 2 ** 23, v, v - 2 ** 24)) * .01; v = ndimage.maximum_filter(v, 3)
            cache[k] = v
        if cache[k] is not None: far[i] = cache[k][b & 255, a & 255]
    open(f'{OUT}/far.bin', 'wb').write(defl(np.round(np.clip(far, 0, 4000)).astype('<u2').tobytes())); print('far relief max', far.max())
    # skyline: every building >= 24 m or very large, as oriented boxes; 14 bytes each, grouped by tile, tallest first
    rec, cnt = [], []
    for k in keys:
        s = sorted(sky[k], key=lambda t: -t[1]); cnt.append(len(s))
        for (cx, cy, hx, hy, a), h, ci, u in s:
            zb = D[min(NY - 1, max(0, int((cy - TY0 * 1000) / 10))), min(NX - 1, max(0, int((cx - TX0 * 1000) / 10)))]; rec.append((int((cx - k[0] * 1000) * 32) & 65535, int((cy - k[1] * 1000) * 32) & 65535, int(max(zb, 0) * 8), min(65535, int(h * 10)), min(65535, int(hx * 4)), min(255, max(1, int(hy * 2))), int((a % math.pi) / math.pi * 256) & 255, ci, u))
    A = np.array(rec, dtype='<u2,<u2,<u2,<u2,<u2,u1,u1,u1,u1'); open(f'{OUT}/skyline.bin', 'wb').write(defl(b''.join(A[f].tobytes() for f in A.dtype.names))); print('skyline', len(A))
    packs = collections.defaultdict(dict)
    for (tx, ty) in keys: packs[(math.floor(tx / PK), math.floor(ty / PK))][(tx % PK) + (ty % PK) * PK] = open(f'{WORK}/tiles/{tx}_{ty}.bin', 'rb').read()
    for f in glob.glob(f'{OUT}/p_*.bin'): os.remove(f)
    idx = {}
    for (a, b), T in packs.items():
        off = 16 * 8; h = []; body = b''
        for i in range(16): t = T.get(i, b''); h += [off if t else 0, len(t)]; off += len(t); body += t
        open(f'{OUT}/p_{a}_{b}.bin', 'wb').write(struct.pack('<32I', *h) + body); idx[f'{a}_{b}'] = len(body) + 128
    json.dump(dict(version=1, crs='EPSG:6677', grid=[TX0, TX1, TY0, TY1], pack=PK, origin=[-6000, -36000], far=[FX0, FX1, FY0, FY1, FS], palette=[[int(round(v)) for v in c] for c in PAL], skyN=len(A), tiles=[[*k, c] for k, c in zip(keys, cnt)], packs=idx, base={f: os.path.getsize(f'{OUT}/{f}') for f in ('overview.webp', 'relief.bin', 'far.bin', 'skyline.bin')}, stats={k: v for k, v in tot.items()}), open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
    json.dump(tot, open(f'{WORK}/tiles_stats.json', 'w'), indent=1); print('section MB', {k: round(v / 1e6, 1) for k, v in sorted(sz.items(), key=lambda t: -t[1])}); print('tiles', len(keys), 'packs', len(packs), 'biggest pack %.1f MB' % (max(idx.values()) / 1e6), 'total %.1f MB' % (sum(idx.values()) / 1e6), '%.0fs' % (time.time() - t0)); print(dict(tot))
