"""Pack everything for the browser: assets/world.bin + world.json, maps as JPEG."""
import os, sys, json, pickle, glob, time, numpy as np, cv2
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from core import *
from layout import *
BLD = os.environ.get('BUILD', '/tmp/claude-0/s/219663119348/scratchpad/build') + '/'; OUT = '/home/user/code/assets/'; MAP = OUT + 'map/'
SKYMAX, LMAX, GLMAX = 1.25, 5., 3.
to3 = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)
BIN, META, OFF = [], {}, 0


def put(a):
    global OFF
    b = np.ascontiguousarray(a).tobytes(); pad = -len(b) % 4; BIN.append(b + b'\0' * pad); o = OFF; OFF += len(b) + pad; return [o, int(a.size), {'uint16': 'u2', 'uint8': 'u1', 'int8': 'i1', 'float32': 'f4', 'uint32': 'u4', 'int16': 'i2'}[a.dtype.name]]


def jpg(n, a, q=90, full=True): cv2.imwrite(n, a, [1, q, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444 if full else cv2.IMWRITE_JPEG_SAMPLING_FACTOR_420, cv2.IMWRITE_JPEG_OPTIMIZE, 1])


def enc(L, mx, g): return np.clip(np.clip(L / mx, 0, 1) ** (1 / g) * 255 + np.random.default_rng(1).uniform(-.5, .5, L.shape[:2] + (1,) * (L.ndim - 2)) + .5, 0, 255).astype(np.uint8)


def smooth_pts(v, n, i, L):
    """Fill buried samples from their neighbours, then one pass of smoothing along the surface."""
    m = len(v); e = np.concatenate([i[:, [0, 1]], i[:, [1, 2]], i[:, [2, 0]]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (m, m)).tocsr(); A = A + A.T; A.data[:] = 1
    for _ in range(4):
        dark = L[:, 0] < .012
        if not dark.any(): break
        ok = (~dark).astype(float); w = A @ ok; f = (A @ (L * ok[:, None])) / np.maximum(w, 1)[:, None]; q = dark & (w > 0); L[q] = f[q] * .55
    d = A.tocoo(); wt = np.clip((n[d.row] * n[d.col]).sum(1), 0, 1) ** 6 * np.exp(-np.linalg.norm(v[d.row] - v[d.col], axis=1) / .25); S = coo_matrix((wt, (d.row, d.col)), (m, m)).tocsr(); w = np.asarray(S.sum(1)).ravel()
    for _ in range(2): L = (L + (S @ L) * .9) / (1 + w * .9)[:, None]
    return L


def pack(v, n, t, a, s, L, i, t2=None, x=None, tq=None):
    """One chunk: 16-bit positions in its own box, 8-bit normals, metres uv as 16-bit."""
    V, N = to3(v), to3(n); lo, hi = V.min(0), V.max(0); ex = np.maximum(hi - lo, 1e-3); tl, th = t.min(0), t.max(0); te = np.maximum(th - tl, 1e-4)
    N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
    d = dict(n=len(V), lo=lo.round(5).tolist(), ex=ex.round(6).tolist(), tl=tl.round(5).tolist(), te=te.round(6).tolist(), pos=put(np.concatenate([np.round((V - lo) / ex * 65535), np.round(s[:, None] * 65535)], 1).astype(np.uint16)), nor=put(np.concatenate([np.round(N * 127), np.zeros((len(N), 1))], 1).astype(np.int8)), uv=put(np.round((t - tl) / te * 65535).astype(np.uint16)), mat=put(np.concatenate([a[:, :1], np.clip(np.round(a[:, 1:] * 255), 0, 255)], 1).astype(np.uint8)))
    if L is not None: d['lit'] = put(np.concatenate([enc(L[:, :1], SKYMAX, 2), enc(L[:, 1:], LMAX, 3)], 1))
    if t2 is not None: d['uv2'] = put(np.round(np.clip(t2, 0, 1) * 65535).astype(np.uint16))
    if x is not None: d['ext'] = put(x.astype(np.float32))
    d['idx'] = put(i.astype(np.uint16 if len(V) < 65536 else np.uint32)); return d


def split(c, ids, lim):
    if len(ids) <= lim: return [ids]
    p = c[ids]; ax = int(np.argmax((p.max(0) - p.min(0)) * [1, 1, .7])); o = np.argsort(p[:, ax], kind='stable'); h = len(ids) // 2; return split(c, np.sort(ids[o[:h]]), lim) + split(c, np.sort(ids[o[h:]]), lim)


def sub(m, L, f, key=()):
    i = m['i'][f]; u, inv = np.unique(i, return_inverse=True); return dict(v=m['v'][u], n=m['n'][u], t=m['t'][u], a=m['a'][u], s=m['s'][u], L=L[u], i=inv.reshape(-1, 3), **{k: m[k][u] for k in key})


def main():
    t0 = time.time(); W = pickle.load(open(BLD + 'world.pkl', 'rb')); from bake import targets; from denoise import denoise; suf = os.environ.get('SUF', ''); os.makedirs(MAP, exist_ok=True)
    G = np.load(BLD + 'ground.npz'); H = G['H']
    # ---- ground height: smooth base + fine residual
    lo = cv2.resize(H, (GW // 4, GH // 4), interpolation=cv2.INTER_AREA); lo = cv2.GaussianBlur(lo, (0, 0), .7); up = cv2.resize(lo, (GW, GH), interpolation=cv2.INTER_LINEAR); res = H - up; RS = .26; print('residual', res.min(), res.max(), np.abs(res).mean(), (np.abs(res) > RS / 2).mean()); h0, h1 = float(lo.min()), float(lo.max())
    jpg(MAP + 'relief.jpg', np.clip((res / RS + .5) * 255 + .5, 0, 255).astype(np.uint8)[::-1], 93); META['height'] = dict(data=put(np.round((lo - h0) / (h1 - h0) * 65535).astype(np.uint16)), w=GW // 4, h=GH // 4, lo=h0, hi=h1, rs=RS)
    fl = lambda a: a[::-1]
    gs, gl = denoise(np.load(BLD + f'bk_sky_ground{suf}.npy')), denoise(np.load(BLD + f'bk_lamp_ground{suf}.npy')); print('ground light', gs.shape, np.percentile(gl, [50, 99, 99.9]))
    sp = np.clip(G['splat'], 0, 1); jpg(MAP + 'splat.jpg', (fl(sp[..., [3, 1, 0]]) * 255).astype(np.uint8), 88)          # r packed, g dirt, b bare asphalt
    ic = cv2.resize(sp[..., 2], (gs.shape[1], gs.shape[0]), interpolation=cv2.INTER_AREA); jpg(MAP + 'groundsky.jpg', (np.stack([np.zeros_like(ic) + .5, ic, enc(gs, SKYMAX, 2) / 255.], -1)[::-1] * 255).astype(np.uint8), 92); jpg(MAP + 'groundlamp.jpg', fl(enc(gl, GLMAX, 3))[..., ::-1], 92)
    O = W['outer']; jpg(MAP + 'outer.jpg', fl(np.clip(O['splat'][..., [3, 1, 0]], 0, 1) * 255).astype(np.uint8), 88)
    # ---- walls
    wp = np.zeros((2048, 2048), np.uint8)
    for p in W['planes']:
        wp[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']] = 1
        for a, b, c, d in p.get('holes', []): q = lambda s: int(round(p['x'] + (s - p['s0']) * p['ppm'])); u = lambda z: int(round(p['y'] + (z - p['z0']) * p['ppm'])); wp[u(c) + 1:max(u(d) - 1, 0), q(a) + 1:q(b) - 1] = 0
    def fill(a, m):
        m = cv2.resize(m, a.shape[1::-1], interpolation=cv2.INTER_NEAREST).astype(np.float32); m = np.where((a if a.ndim == 2 else a.sum(2)) > 1e-5, m, 0); o = a.copy()
        for s in (1, 2, 4, 9, 20): w = cv2.GaussianBlur(m, (0, 0), s); g = cv2.GaussianBlur(a * (m if a.ndim == 2 else m[..., None]), (0, 0), s); q = (m == 0) & (w > 1e-3) & ((o if a.ndim == 2 else o.sum(2)) <= 1e-5 * (1 if s == 1 else 1)); o[q] = (g / np.maximum(w, 1e-3)[(...,) + (None,) * (a.ndim - 2)])[q]
        return o
    ws, wl = np.load(BLD + f'bk_sky_wall{suf}.npy'), np.load(BLD + f'bk_lamp_wall{suf}.npy'); ws, wl = (denoise(fill(a * wp[(...,) + (None,) * (a.ndim - 2)] if a.shape[0] == 2048 else a, wp)) for a in (ws, wl)); jpg(MAP + 'wallsky.jpg', fl(enc(ws, SKYMAX, 2)), 90); jpg(MAP + 'walllamp.jpg', fl(enc(wl, GLMAX, 3))[..., ::-1], 90)
    a = cv2.imread(MAP + 'wallpaint.jpg'); META['skymax'], META['lmax'], META['glmax'] = SKYMAX, LMAX, GLMAX
    # ---- per vertex light
    T = targets(W); ps, pl = np.load(BLD + f'bk_sky_pts{suf}.npy'), np.load(BLD + f'bk_lamp_pts{suf}.npy'); LI = {}; o = 0
    for nm, v, n, i in T: L = np.concatenate([ps[o:o + len(v), None], pl[o:o + len(v)]], 1).astype(float); o += len(v); LI[nm] = smooth_pts(v, n, i, L) if nm not in ('glass', 'decal') else L
    assert o == len(ps), (o, len(ps))
    me = W['meshes']; S = me['solid']; m = len(S['v']); i = S['i']; nc, lb = connected_components(coo_matrix((np.ones(len(i) * 2), (np.r_[i[:, 0], i[:, 1]], np.r_[i[:, 1], i[:, 2]])), (m, m)), False)
    mn, mx = np.full((nc, 3), 1e9), np.full((nc, 3), -1e9); np.minimum.at(mn, lb, S['v']); np.maximum.at(mx, lb, S['v']); small = np.linalg.norm(mx - mn, axis=1)[lb[i[:, 0]]] < .17; cen = S['v'][i].mean(1); ch = []
    for det, ids in ((0, np.nonzero(~small)[0]), (1, np.nonzero(small)[0])):
        for f in split(cen, ids, 11000): q = sub(S, LI['solid'], f); ch.append(dict(pack(q['v'], q['n'], q['t'], q['a'], q['s'], q['L'], q['i']), det=det))
    META['solid'] = ch; w = me['wall']; META['wall'] = []; cw = w['v'][w['i']].mean(1)
    for f in split(cw, np.arange(len(w['i'])), 2600): q = sub(w, np.zeros((len(w['v']), 4)), f, ('t2',)); META['wall'].append(pack(q['v'], q['n'], q['t'], q['a'], q['s'], None, q['i'], q['t2']))
    g = me['glass']; META['glass'] = pack(g['v'], g['n'], g['t'], g['a'], g['s'], LI['glass'], g['i'], x=g['x'])
    dj = json.load(open(BLD + 'decals.json')); inv = {v: k for k, v in W['names'].items()}; d = me['decal']; R = np.array([dj[inv[int(k)]] for k in d['x'][:, 0]]); t = np.stack([R[:, 0] + R[:, 2] * d['t'][:, 0], R[:, 1] + R[:, 3] * (1 - d['t'][:, 1])], 1); em = np.array([inv[int(k)] in ('sign_main', 'led24') for k in d['x'][:, 0]]); aa = d['a'].copy(); aa[:, 0] = em; META['decal'] = pack(d['v'], d['n'], t, aa, d['s'], LI['decal'], d['i'])
    g = me['glow']; META['glow'] = pack(g['v'], g['n'], g['t'], g['a'], g['s'], None, g['i']); nt = me['net']; a = nt['a'].copy(); a[:, 0] = nt['x'][:, 0]; META['net'] = pack(nt['v'], nt['n'], nt['t'], a, nt['s'], LI['net'], nt['i'])
    META['swings'] = [dict(pack(s['mesh']['v'] - s['pivot'], s['mesh']['n'], s['mesh']['t'], s['mesh']['a'], s['mesh']['s'], LI['swing%d' % k], s['mesh']['i']), pivot=to3(np.array(s['pivot'])).tolist(), axis=to3(np.array(s['axis'])).tolist()) for k, s in enumerate(W['swings'])]
    # ---- cars
    os.makedirs(OUT + 'cars', exist_ok=True); META['models'] = {}; META['cars'] = []
    for j, c in enumerate(W['cars']):
        key = f"{c['model']}{c['snow']}"; D = np.load(BLD + 'cars/%s.npz' % c['model'])
        if key not in META['models']:
            k = c['snow']; nb = len(D['v']); sv = D[f'sv{k}']; v = np.concatenate([D['v'], sv]); n = np.concatenate([D['n'], D[f'sn{k}']]); t = np.concatenate([np.stack([D['t'][:, 0], D['t'][:, 1]], 1), sv[:, :2] * 0]); g = np.concatenate([D['g'], np.full(len(sv), .75)]); a = np.full((len(v), 4), .5); a[:, 0] = np.round(g * 200)
            META['models'][key] = dict(pack(v, n, t, a, np.zeros(len(v)), None, np.concatenate([D['i'], D[f'si{k}'] + nb])), tex=c['model'])
            for s, e, q in (('c', '_c', 88), ('n', '_n', 90)): jpg(OUT + 'cars/%s%s.jpg' % (c['model'], e), cv2.imread(BLD + 'cars/%s%s.png' % (c['model'], e)), q, s == 'n')
        L = np.concatenate([LI['car%d' % j], LI['carsnow%d' % j]]); M = c['M']; C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]]); M3 = C @ M @ C.T; META['cars'].append(dict(model=key, m=M3.round(6).ravel().tolist(), p=to3(np.array(c['pos'])).tolist(), paint=c['paint'], seed=c['seed'], out=bool(c['out']), lit=put(np.concatenate([enc(L[:, :1], SKYMAX, 2), enc(L[:, 1:], LMAX, 3)], 1))))
    # ---- trees
    META['wood'] = {}
    for k, (w, r) in W['wood'].items():
        R = r.copy(); R[:, :3] = to3(r[:, :3]); R[:, 3:6] = to3(r[:, 3:6]); META['wood'][k] = dict(rib=put(R.astype(np.float32)), mesh=None if w is None else pack(w['v'], w['n'], w['t'], w['a'], w['s'], None, w['i']))
    def at(L, x, y): u, v = (x - GX0) / (GX1 - GX0), (y - GY0) / (GY1 - GY0); return float(np.median(L[int(np.clip(v, 0, .999) * L.shape[0]) + np.arange(-9, 10, 3).clip(-int(np.clip(v, 0, .999) * L.shape[0]), 0), int(np.clip(u, 0, .999) * L.shape[1])])) if 0 < u < 1 and 0 < v < 1 else .9
    META['trees'] = [dict(k=q['sp'] + str(q['var']), p=[q['x'], q['z'], -q['y']], s=q['sc'], yaw=q['yaw'], out=q['out']) for q in W['trees']]
    O = W['outer']; META['outer'] = dict(R=O['R'], n=len(O['v']), pos=put(to3(O['v']).astype(np.float32)), idx=put(O['i'].astype(np.uint16)))
    META['far'] = W['far']; META['wires'] = [dict(p=to3(np.array(p)).round(3).tolist(), r=r) for p, r in W['wires']]
    col = []
    for c in W['col']:
        f = lambda v: [float(v[0]), -float(v[1])]
        if c[0] == 'rect': col.append(['rect', c[1], c[2], -c[4], -c[3]])
        elif c[0] == 'circle': col.append(['circle', *f(c[1]), float(c[2])])
        elif c[0] == 'obb': col.append(['obb', float(c[1]), -float(c[2]), float(c[3]), float(c[4]), -float(c[5])])
        elif c[0] == 'ramp': col.append(['ramp', *f(c[1]), *f(c[2]), *map(float, c[3:])])
    META['col'] = col; lamps = []
    for L in W['lights']: lamps.append(dict(kind=L[0], p=to3(np.array(L[1], float)).round(3).tolist(), w=float(L[3]), c=list(map(float, L[4])), t=L[5] if L[0] == 'street' else None))
    META['lamps'] = lamps; META['vents'] = [to3(np.array(v, float)).round(3).tolist() for v in W['vents']]; META['marks'] = {k: to3(np.array(v, float)).round(3).tolist() for k, v in W['marks'].items()}
    sf = G['surf']; META['surf'] = dict(data=put(sf.astype(np.uint8)), w=sf.shape[1], h=sf.shape[0]); from textures import L as TL; META['tile'] = [TL[n][1] for n in LAYERS]; META['layers'] = LAYERS; META['map'] = [GX0, GX1, GY0, GY1]
    open(OUT + 'world.bin', 'wb').write(b''.join(BIN)); json.dump(META, open(OUT + 'world.json', 'w'), separators=(',', ':'))
    dm = cv2.imread(BLD + 'decals.png', -1); cv2.imwrite(MAP + 'decals.webp', dm, [cv2.IMWRITE_WEBP_QUALITY, 90])
    rm = np.vstack([np.hstack([cv2.resize(cv2.imread(BLD + 'rooms/%02d.png' % (a * 4 + b)), (384, 384)) for b in range(4)]) for a in range(3)]); jpg(MAP + 'rooms.jpg', rm, 90, False); jpg(MAP + 'shop.jpg', np.hstack([cv2.imread(BLD + 'rooms/%02d.png' % k) for k in (12, 13, 14)]), 90, False)
    print('chunks', len(ch), 'bin %.1f MB' % (OFF / 1e6), {f.split('/')[-1]: round(os.path.getsize(f) / 1e6, 2) for f in sorted(glob.glob(MAP + '*'))}, round(time.time() - t0, 1), 's')


if __name__ == '__main__': main()
