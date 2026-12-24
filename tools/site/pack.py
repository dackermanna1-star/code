"""site.pkl + bake -> quantised geometry, light maps, light volumes, manifest. usage: pack.py site.pkl BAKE_DIR OUT_RAW ASSETS"""
from scipy.spatial import cKDTree
import sys, os, json, pickle, math, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import atlas, mats, plan as P
from kit import *
import materials as WM
bp, BD, RAW, AS = sys.argv[1:5]; os.makedirs(RAW, exist_ok=True); os.makedirs(AS, exist_ok=True); S = pickle.load(open(bp, "rb")); ld = lambda n: pickle.load(open(f"{BD}/{n}.pkl", "rb")); AO = ld("ao"); LV = [ld("g0v"), ld("g1v")]; LM = [ld("g0map"), ld("g1map")]; VO = ld("vol"); lum = np.array([.3, .5, .2], np.float32); rn = np.random.default_rng(1)
u8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.uint8); u16 = lambda x: np.round(np.clip(x, 0, 1) * 65535).astype(np.uint16)
def octa(n): n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9); o = n[:, :2].copy(); neg = n[:, 2] < 0; s = np.where(o >= 0, 1, -1); o[neg] = ((1 - np.abs(n[:, 1::-1])) * s)[neg]; return np.round(np.clip(o, -1, 1) * 32767).astype(np.int16)
def rgbe(e): m = np.maximum(e.max(1), 2.**-13); k = np.clip(np.ceil((np.log2(m) + 13) * 13), 0, 255); return np.c_[np.round(np.clip(e / (2. ** (k / 13 - 13))[:, None], 0, 1) * 255), k].astype(np.uint8)
# ---- light volumes: one small box per zone, points inside solids filled from their neighbours
vol, off, VB = {}, 0, []
for z, (g, lo, hi) in VO["grid"].items():
    n = g[0] * g[1] * g[2]; E = []
    for q in (0, 1):
        e = VO[q][off * 18:(off + n) * 18].astype(np.float32).reshape(*g, 6, 3, 3).mean(4); e = np.minimum(e, 6.); ok = (e.sum((3, 4)) > 6e-4) if q == 0 else ok0 | (e.sum((3, 4)) > 6e-4); ok0 = ok.copy()
        for _ in range(12):
            if ok.all(): break
            acc, w = np.zeros_like(e), np.zeros(g)
            for ax in range(3):
                for s in (1, -1): sl = [slice(None)] * 3; sl[ax] = slice(1, None) if s > 0 else slice(None, -1); dl = [slice(None)] * 3; dl[ax] = slice(None, -1) if s > 0 else slice(1, None); o = ok[tuple(sl)]; acc[tuple(dl)] += e[tuple(sl)] * o[..., None, None]; w[tuple(dl)] += o
            b = ~ok & (w > 0); e[b] = acc[b] / w[b][:, None, None]; ok = ok | b
        for ax in range(3):   # a light blur along the walls takes the sampling noise out
            f = np.moveaxis(e, ax, 0); f[1:-1] = f[1:-1] * .6 + (f[:-2] + f[2:]) * .2 if len(f) > 3 else f[1:-1]
        E.append(e)
    off += n; vol[z] = (E, g, lo, hi); t = np.ones((12 * g[2], g[1], g[0], 4), np.float16); t[..., :3] = np.stack(E).astype(np.float16).transpose(0, 4, 3, 2, 1, 5).reshape(-1, g[1], g[0], 3); VB.append((z, t.tobytes(), g, lo, hi))
def lean(z, p):
    """how much the light changes with the direction a surface faces: gradient / mean, for normal maps under baked light"""
    E, g, lo, hi = vol[z]; e = ((E[0] + E[1]) @ lum); q = np.clip((p - lo) / (hi - lo), 0, 1) * (np.array(g) - 1); i = np.minimum(q.astype(int), np.array(g) - 2); f = q - i; r = 0
    for a in range(8): o = [(a >> k) & 1 for k in range(3)]; w = np.prod([f[:, k] if o[k] else 1 - f[:, k] for k in range(3)], 0); r = r + e[i[:, 0] + o[0], i[:, 1] + o[1], i[:, 2] + o[2]] * w[:, None]
    b = np.stack([(r[:, 0] - r[:, 1]) / 2, (r[:, 2] - r[:, 3]) / 2, (r[:, 4] - r[:, 5]) / 2], 1) / np.maximum(r.mean(1), 1e-4)[:, None]; return np.round(np.clip(b / 1.5, -1, 1) * 127).astype(np.int8)
G = []; blob = bytearray(); ID = np.isin(np.arange(256), [MAT["model"], MAT["leafm"]])
def put(a): a = np.ascontiguousarray(a); o = len(blob); blob.extend(a.tobytes()); blob.extend(b"\0" * (-len(blob) % 4)); return [o, int(a.shape[1] * a.itemsize) if a.ndim > 1 else a.itemsize, len(a)]
def mesh(name, kind, zone, m, light=None, ao=None, tl=None, sel=None, **k):
    f = m.f if sel is None else m.f[sel]
    if not len(f): return
    u = np.unique(f); mp = np.zeros(len(m.v), np.int64); mp[u] = np.arange(len(u)); f = mp[f]; v, n, mt, rnd, mask, uv = (np.asarray(getattr(m, a))[u] for a in ("v", "n", "mat", "rnd", "mask", "uv")); lo, hi = v.min(0), v.max(0); s = float(max((hi - lo).max(), 1e-3)); ao = np.ones(len(v)) if ao is None else ao[u]
    ul, us = uv.min(0), float(max((uv.max(0) - uv.min(0)).max(), 1e-4)); r0 = np.where(ID[mt], rnd[:, 0] / 255, rnd[:, 0])
    st = dict(pos=put(np.c_[u16((v - lo) / s), (mt.astype(np.uint16) + (u8(ao).astype(np.uint16) << 8))].astype(np.uint16)), nrm=put(octa(n)), uv=put(u16((uv - ul) / us)), aux=put(np.c_[u8(r0), u8(rnd[:, 1:]), np.zeros(len(v), np.uint8), u8(mask)]))
    if light is not None: st["lit"] = put(np.c_[rgbe(light[0][u]), rgbe(light[1][u])])
    if zone in vol and kind in ("surf", "prop", "dyn", "dec", "ddec"): st["dl"] = put(np.c_[lean(zone, v if "wp" not in k else k.pop("wp")[u]), np.zeros(len(v), np.int8)])
    if tl is not None: st["tl"] = put(tl[u].astype(np.uint16))
    k.pop("wp", None); G.append(dict(name=name, kind=kind, zone=zone, n=len(v), idx=put(f.astype(np.uint32).ravel()), lo=[round(float(x), 6) for x in lo], s=s, uv=[*[round(float(x), 6) for x in ul], us], st=st, **k))
def light(key):
    out = []
    for g in (0, 1): out.append(LV[g][key, "dir"].astype(np.float32) + LV[g][key, "ind"].astype(np.float32))
    return out
def fixed(l, m):   # vertices buried in a neighbour bake black: borrow from the rest of their triangle
    for g in (0, 1):
        x = l[g]; bad = (l[0] + l[1]).sum(1) < 1e-4; b = bad[m.f]; mix = b.any(1) & ~b.all(1); acc, w = np.zeros_like(x), np.zeros(len(x)); fm = m.f[mix]; ok = ~bad[fm]; mean = (x[fm] * ok[..., None]).sum(1) / np.maximum(ok.sum(1), 1)[:, None]
        for i in range(3): np.add.at(acc, fm[:, i], mean); np.add.at(w, fm[:, i], 1)
        q = bad & (w > 0); y = x.copy(); y[q] = acc[q] / w[q][:, None] * .8; l = [y, l[1]] if g == 0 else [l[0], y]
    return l
def calm(l, m, it=5, R=.05):   # sampling noise: average along the surface, never across a crease or a long edge
    v = m.v; k = np.round(np.c_[v / 1e-4, m.n * 6]).astype(np.int64); _, w = np.unique(k, axis=0, return_inverse=True); w = w.reshape(-1); nw = w.max() + 1; f = w[m.f]; e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); e = e[e[:, 0] != e[:, 1]]; c = np.bincount(w, minlength=nw).astype(np.float32); avg = lambda x: np.stack([np.bincount(w, x[:, i], nw) for i in range(x.shape[1])], 1) / c[:, None]
    p, N = avg(v), avg(m.n); d = np.linalg.norm(p[e[:, 0]] - p[e[:, 1]], axis=1); q = np.exp(-(d / R) ** 2) * np.clip(((N[e[:, 0]] * N[e[:, 1]]).sum(1) - .6) / .3, 0, 1); den = 1 + np.bincount(e[:, 0], q, nw) + np.bincount(e[:, 1], q, nw); out = []
    # and, where vertices are far apart, over neighbours that lie in the same plane and face the same way, whichever part they belong to
    D_, KI = cKDTree(p).query(p, 14, distance_upper_bound=.5, workers=-1); bad = ~np.isfinite(D_); KI = np.where(bad, np.arange(nw)[:, None], KI); R_ = np.clip(np.sort(np.where(bad, .5, D_), 1)[:, 6], .02, .34)[:, None]
    dn = np.abs(((p[KI] - p[:, None]) * N[:, None]).sum(-1)); KW = np.exp(-(np.where(bad, 9., D_) / R_) ** 2) * np.clip((np.einsum('ijk,ik->ij', N[KI], N) - .85) / .12, 0, 1) * np.exp(-(dn / (.15 * R_ + .004)) ** 2); KW[:, 0] = np.maximum(KW[:, 0], 1.); KW /= KW.sum(1, keepdims=True)
    for a in l:
        x = avg(a)
        for _ in range(it): x = (x + np.stack([np.bincount(e[:, 0], q * x[e[:, 1], i], nw) + np.bincount(e[:, 1], q * x[e[:, 0], i], nw) for i in range(3)], 1)) / den[:, None]
        for _ in range(2): x = (KW[..., None] * x[KI]).sum(1)
        out.append(x[w].astype(np.float32))
    return out
# ---- light maps
N = LM[0]["dir"].shape[0]; K = N / atlas.S_; RNG = np.zeros((len(S.charts), 2)); LMO = []
for g in (0, 1):
    e = (LM[g]["dir"].astype(np.float32) + LM[g]["ind"].astype(np.float32)); o = np.zeros((N, N, 3), np.float32)
    for c in S.charts:
        w, h = (c.h, c.w) if c.rot else (c.w, c.h); x0, y0, x1, y1 = c.x * K, c.y * K, (c.x + w * c.ppm) * K, (c.y + h * c.ppm) * K; a, b, d, f = math.ceil(x0) + 1, math.ceil(y0) + 1, math.floor(x1) - 1, math.floor(y1) - 1; s = e[b:f, a:d]; r = float(max(np.percentile(s.max(2), 99.9) * 1.08, .004)); RNG[c.id, g] = r; X0, Y0, X1, Y1 = max(0, int(x0) - 2), max(0, int(y0) - 2), min(N, int(x1) + 3), min(N, int(y1) + 3); o[Y0:Y1, X0:X1] = s[np.clip(np.arange(Y0, Y1) - b, 0, s.shape[0] - 1)][:, np.clip(np.arange(X0, X1) - a, 0, s.shape[1] - 1)] / r
    q = np.clip(o, 0, 1) ** (1 / 2.2) * 255 + rn.random((N, N, 1)) - .5; cv2.imwrite(f"{AS}/slm{g}.webp", np.clip(np.round(q), 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 93])
rtl = lambda i, u, v: np.c_[u16(u), u16(v), np.full(len(u), round(min(RNG[i, 0] / 16, 1) * 65535)), np.full(len(u), round(min(RNG[i, 1] / 16, 1) * 65535))]
for c in S.charts:
    u, v = atlas.uv(c, c.m.uv[:, 0], c.m.uv[:, 1]); mesh(c.tag or f"ch{c.id}", "surf", c.zone, c.m, tl=rtl(c.id, u, v), fl=int(c.kind == "floor"))
# ---- things
for z, ms in S.props.items():
    m = join(ms); L = calm(fixed(light(("prop", z)), m), m); ao = AO["prop", z].astype(np.float32); z0 = z.rstrip("+"); c = m.v[m.f].mean(1); sm = {"sm": 1} if z[-1] == "+" else {}
    if z == "hall": cell = np.where(c[:, 2] > 4.3, 6, (c[:, 0] > 9).astype(int) + (c[:, 0] > 15.8) + 3 * (c[:, 1] > -9))
    elif z in ("hall+", "yard", "yard+"): cell = (c[:, 0] > 9).astype(int) + (c[:, 0] > 15.8)
    elif z in ("corr", "corr+"): cell = (c[:, 0] > 1).astype(int) + (c[:, 0] > 5.5)
    else: cell = np.zeros(len(c), int)
    for q in np.unique(cell): mesh(f"p_{z}{q}", "prop", z0, m, L, ao, sel=cell == q, **sm)
off = {}
for z in sorted({z for z, _ in S.decs}):
    ms = [q for a, q in S.decs if a == z]; m = join(ms); L = calm(light(("dec", z)), m); tl = np.zeros((len(m.v), 4)); o = 0; hit = 0
    for q in ms:
        c0, n0 = q.v.mean(0), q.n.mean(0)
        for c in S.charts:
            if (c.n @ n0) < .99 or abs(((q.v - c.o) @ c.n)).min() > .008: continue
            a, b = c.to(q.v); a0, b0 = c.to(c0)
            if not (0 < a0 < c.w and 0 < b0 < c.h) or any(h[0] - .02 < a0 < h[2] + .02 and h[1] - .02 < b0 < h[3] + .02 for h in c.holes): continue
            u, v = atlas.uv(c, np.clip(a, .02, c.w - .02), np.clip(b, .02, c.h - .02))
            e = LM[0]["dir"][np.clip((v * N).astype(int), 0, N - 1), np.clip((u * N).astype(int), 0, N - 1)].mean() + LM[0]["ind"][np.clip((v * N).astype(int), 0, N - 1), np.clip((u * N).astype(int), 0, N - 1)].mean()
            if e < .4 * L[0][o:o + len(q.v)].mean(): print("  own light", z, c0.round(2), round(float(e), 4), round(float(L[0][o:o + len(q.v)].mean()), 4)); break   # hangs on something that shades the wall behind it
            tl[o:o + len(q.v)] = rtl(c.id, u, v); hit += 1; break
        o += len(q.v)
    print("decals", z, len(ms), "on walls", hit); mesh(f"d_{z}", "dec", z.rstrip("+"), m, L, tl=tl, **({"sm": 1} if z[-1] == "+" else {}))
for z in sorted({z for z, _ in S.glass}):
    m = join([q for a, q in S.glass if a == z]); c = m.v[m.f].mean(1); mesh(f"g_{z}", "glass", z, m)
if S.sky: mesh("grp", "glass", "hall", join(S.sky), grp=1)
if S.skyc: mesh("grpc", "glass", "corr", join(S.skyc), grp=1)
for z in sorted({z for z, _ in S.leaf}): m = join([q for a, q in S.leaf if a == z]); mesh(f"l_{z}", "leaf", z, m)
js = lambda d: {a: (b.tolist() if isinstance(b, np.ndarray) else [float(q) for q in b] if isinstance(b, (tuple, list)) else float(b) if isinstance(b, (np.floating, float)) else int(b) if isinstance(b, (np.integer,)) else b) for a, b in d.items() if a != "m"}
import scene_pose as SP
for n, d in S.dyn.items():
    m = d["m"]; R, p = SP.pose(d); L = calm(fixed(light(("dyn", n)), m), m); wv = m.v @ R.T + p; mesh(n, "dyn", d["zone"], m, L, AO["dyn", n].astype(np.float32), wp=wv, info=dict(js(d["info"]), p=[float(x) for x in d["p"]]))
    if d.get("dec") is not None and (not isinstance(d["dec"], list) or d["dec"]): ds = d["dec"]; q = join(ds) if isinstance(ds, list) else ds; e = np.full((len(q.v), 3), .02, np.float32); near = np.array([np.argmin(((m.v - x) ** 2).sum(1)) for x in q.v]); mesh(n, "ddec", d["zone"], q, [L[0][near], L[1][near]], wp=wv[near])
for i, k in enumerate(S.kicks): mesh("k_" + k["name"], "kick", "yard" if k["p"][1] < -15.2 else "hall", k["m"], info=js(k))
for i, l in enumerate(S.lamps): m = join(l["tubes"]); mesh("lamp" + str(i), "lamp", next((z for z in P.ZN if P.ZONES[z][0] - .2 < m.v[:, 0].mean() < P.ZONES[z][2] + .2 and P.ZONES[z][1] - .2 < m.v[:, 1].mean() < P.ZONES[z][3] + .2 and P.ZONES[z][4] - .2 < m.v[:, 2].mean() < P.ZONES[z][5] + .4), "hall"), m, lamp=dict(name=l["name"], g=l["g"], c=list(map(float, l["c"])), e=float(l["e"])))
# where standing water lies, for footsteps: a coarse grid per floor
WET = {}; ctl = cv2.imread(os.path.join(os.path.dirname(os.path.abspath(bp)), "tex", "ctl.png"), cv2.IMREAD_UNCHANGED)
for c in S.charts:
    if c.kind != "floor" or ctl is None: continue
    w, h = c.w, c.h; nx, ny = int(w / .25), int(h / .25); a, b = np.meshgrid((np.arange(nx) + .5) * .25, (np.arange(ny) + .5) * .25); u, v = atlas.uv(c, a.ravel(), b.ravel()); q = ctl[np.clip((v * ctl.shape[0]).astype(int), 0, ctl.shape[0] - 1), np.clip((u * ctl.shape[1]).astype(int), 0, ctl.shape[1] - 1), 0]
    X = c.o + a.ravel()[:, None] * c.u + b.ravel()[:, None] * c.v; assert abs(X[1][0] - X[0][0] - .25) < 1e-3, c.zone; WET[c.zone] = [float(c.o[0]), float(c.o[1]), .25, nx, ny, "".join("1" if x > 110 else "0" for x in q)]
open(f"{RAW}/geo.raw", "wb").write(bytes(blob)); o = 0; VM = {}
with open(f"{AS}/svol.bin", "wb") as fh:
    for z, b, g, lo, hi in VB: fh.write(b); VM[z] = dict(at=o, g=list(g), lo=lo.tolist(), hi=hi.tolist()); o += len(b)
T = mats.T; man = dict(geo=G, rng=1, vol=VM, mats=dict(order=list(mats.MAT), T={n: {a: b for a, b in T[n].items() if a != "avg"} for n in mats.MAT}, layers=mats.LAYERS), cells=[[l, x / 1024, y / 1024, s / 1024] for l, x, y, s in (S.cells[k] for k in S.cellsrc)], zones=P.ZONES, doors=P.DOORS, win=P.WIN, sky=P.SKY, hole=P.HOLE, pit=P.PIT, gal=P.GAL, stair=P.STAIR, walk=P.WALK, sun=P.SUN, wet=WET, roof=[P.EAVE, P.RIDGE, P.YR], boxes=S.boxes, items=S.items, water=S.water, stove=S.stove, vend=[list(map(float, v)) for v in S.vend], hook=js(dict(h=S.hook))["h"])
json.dump(man, open(f"{RAW}/man.json", "w"), default=lambda x: x.tolist() if hasattr(x, "tolist") else float(x)); print(len(G), "meshes", round(len(blob) / 1e6, 1), "MB raw", "tris", sum(g["idx"][2] for g in G) // 3, "verts", sum(g["n"] for g in G), "ranges", RNG.max(0).round(2), "vol MB", round(o / 1e6, 2))
