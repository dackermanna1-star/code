"""Merge geometry + bakes into assets/house/*.  pack_house.py <work>"""
import sys, os, json, pickle, math, ctypes, glob
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__)); from hiu import *
W = sys.argv[1]; G = pickle.load(open(W + '/house_geo.pkl', 'rb')); out = ROOT + '/assets/house'; os.makedirs(out, exist_ok=True); MAT = json.load(open(ROOT + '/assets/materials.json'))
RNG = dict(day=3.0, lamp=2.0)
def oidn(img):
    lib = glob.glob(os.path.dirname(os.path.dirname(sys.executable)) + '/lib/python*/site-packages/bpy/lib/libOpenImageDenoise.so*')
    L = ctypes.CDLL(lib[0]); P = ctypes.c_void_p
    for n, r, a in (('oidnNewDevice', P, [ctypes.c_int]), ('oidnCommitDevice', None, [P]), ('oidnNewFilter', P, [P, ctypes.c_char_p]), ('oidnCommitFilter', None, [P]), ('oidnExecuteFilter', None, [P]), ('oidnNewBuffer', P, [P, ctypes.c_size_t]), ('oidnGetBufferData', P, [P]), ('oidnSetFilterImage', None, [P, ctypes.c_char_p, P, ctypes.c_int] + [ctypes.c_size_t] * 5), ('oidnSetFilterBool', None, [P, ctypes.c_char_p, ctypes.c_bool]), ('oidnGetDeviceError', ctypes.c_int, [P, ctypes.POINTER(ctypes.c_char_p)])): f = getattr(L, n); f.restype = r; f.argtypes = a
    d = L.oidnNewDevice(0); L.oidnCommitDevice(d); h, w = img.shape[:2]; a = np.ascontiguousarray(img, 'f4'); b = L.oidnNewBuffer(d, a.nbytes); o = L.oidnNewBuffer(d, a.nbytes); ctypes.memmove(L.oidnGetBufferData(b), a.ctypes.data, a.nbytes)
    f = L.oidnNewFilter(d, b'RT'); L.oidnSetFilterImage(f, b'color', b, 3, w, h, 0, 0, 0); L.oidnSetFilterImage(f, b'output', o, 3, w, h, 0, 0, 0); L.oidnSetFilterBool(f, b'hdr', True); L.oidnCommitFilter(f); L.oidnExecuteFilter(f); e = ctypes.c_char_p(); c = L.oidnGetDeviceError(d, ctypes.byref(e)); assert c == 0, e.value
    r = np.empty_like(a); ctypes.memmove(r.ctypes.data, L.oidnGetBufferData(o), a.nbytes); return r
def fill(L, m, it=10):
    L = L * m[..., None]; m = m.astype('f4')
    for _ in range(it):
        a = np.zeros_like(L); k = np.zeros_like(m)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): a += np.roll(L, (dy, dx), (0, 1)); k += np.roll(m, (dy, dx), (0, 1))
        n = (m == 0) & (k > 0); L[n] = a[n] / k[n][:, None]; m[n] = 1
    return L
enc = lambda x, r: np.clip(np.sqrt(np.clip(x / r, 0, 1)) * 255 + .5, 0, 255).astype('u1')
B = {p: (np.load(f'{W}/bake_{p}_v.npz'), np.load(f'{W}/bake_{p}_l.npz')['L']) for p in ('day', 'sun', 'lamp')}
def dead(v):  # vertices whose sample point ended up inside something: borrow later
    return v.sum(1) <= 1e-5
Vd = np.maximum(0, B['day'][0]['V'] - B['sun'][0]['V']); Vl = B['lamp'][0]['V']; counts = B['day'][0]['counts']; off = np.concatenate([[0], np.cumsum(counts)])
for nm in ('day', 'lamp'):
    L = B[nm][1]; m = L[..., 3] > .5; X = L[..., :3].copy()
    if nm == 'day': X = np.maximum(0, X - B['sun'][1][..., :3])
    X = fill(X, m, 12); X = oidn(X); X = fill(X, m, 12); I = Image.fromarray(enc(X, RNG[nm]))
    if I.width < 2048 and '--final' in sys.argv: print('warning: low-res lightmap')
    I.save(f'{out}/lm_{nm}.webp', lossless=True, method=4); print(nm, 'mean', X[m].mean(0).round(3), 'p99', np.percentile(X[m], 99).round(2), os.path.getsize(f'{out}/lm_{nm}.webp') // 1024, 'KB')
def smooth_v(P, N, I, V):
    """Edge-aware one-ring smoothing plus hole filling for per-vertex irradiance."""
    T = I.reshape(-1, 3); e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); w = np.clip((N[e[:, 0]] * N[e[:, 1]]).sum(1), 0, 1) ** 4; V = V.copy(); ok = ~dead(V)
    for it in range(6):
        a = np.zeros_like(V); k = np.zeros(len(V)); ww = w * ok[e[:, 1]]; np.add.at(a, e[:, 0], V[e[:, 1]] * ww[:, None]); np.add.at(k, e[:, 0], ww); avg = a / np.maximum(k, 1e-6)[:, None]; bad = ~ok & (k > 0); V[bad] = avg[bad]; g = ok & (k > 0); V[g] = V[g] * .55 + avg[g] * .45; ok = ok | bad
    return V
prims, c = [], 0
for (part, room, mat, kind), g in G['groups']:
    r = dict(P=g['P'], N=g['N'], U=g['U'], I=g['I'], C=g['C'], L=g['L'], hasL=kind == 'L', hasC=bool(MAT[mat].get('vc')))
    if kind == 'V': a, b = off[c], off[c + 1]; assert b - a == len(g['P']); r['D0'] = enc(smooth_v(g['P'], g['N'], g['I'], Vd[a:b]), RNG['day']); r['D1'] = enc(smooth_v(g['P'], g['N'], g['I'], Vl[a:b]), RNG['lamp']); c += 1
    prims.append((dict(part=part, room=room, mat=mat, kind=kind), r))
place, vl, vo = [], [], 0; packs = {}
for p in G['place']:
    if p['m'] not in packs: packs[p['m']] = read_pack(f"{ROOT}/assets/models/{p['m']}.bin")
    h, prim = packs[p['m']]; v = h['variants'][p.get('v', 0)]; q = {k: x for k, x in p.items() if x is not None and k != 'c'}; q['vl'] = []
    ext = [np.full(3, 9e9), np.full(3, -9e9)]
    for e in v['prims']:
        a, b = off[c], off[c + 1]; assert b - a == e['nv']; r = prim(e); ext = [np.minimum(ext[0], r['P'].min(0)), np.maximum(ext[1], r['P'].max(0))]; d = np.concatenate([enc(smooth_v(r['P'], r['N'], r['I'], Vd[a:b]), RNG['day']), enc(smooth_v(r['P'], r['N'], r['I'], Vl[a:b]), RNG['lamp'])]).tobytes(); vl.append(d); q['vl'].append(vo); vo += len(d); c += 1
    ext = [x * p['s'] for x in ext]; q['box'] = [x.round(3).tolist() for x in ext]
    if p['c'] and ext[0][1] + p['p'][1] < BOXY[p['room']] + .9 if (BOXY := {n: r['box'][1] for n, r in G['rooms'].items()} | {'ext': -.1}) else 0: q['col'] = 1
    place.append(q)
open(out + '/house_vl.bin', 'wb').write(b''.join(vl)); write_pack(out + '/house.bin', dict(range=RNG), prims)
write_pack(out + '/doors.bin', {}, [(dict(part=k[0], mat=k[2]), dict(P=g['P'], N=g['N'], U=g['U'], I=g['I'])) for k, g in G['kit']])
rng = np.random.RandomState(3); lamps = {n: 0 for n in G['rooms']}
js = dict(rooms=G['rooms'], doors=[{k: (v if not isinstance(v, np.ndarray) else v.tolist()) for k, v in d.items()} for d in G['doors']], parts=G['parts'], col=G['col'], floors=G['floors'], items=G['items'], place=place, openings=G['openings'], extra=G['extra'], lights=[l for l in G['lights'] if l['k'] in ('point', 'spot', 'fire')])
json.dump(js, open(out + '/house.json', 'w'), separators=(',', ':'), default=lambda o: o.tolist() if hasattr(o, 'tolist') else float(o)); [print(f, os.path.getsize(f'{out}/{f}') // 1024, 'KB') for f in sorted(os.listdir(out))]
