"""build + bake -> quantised geometry, light maps, probe volume, manifest. usage: pack.py BUILD2.pkl BAKE_DIR OUT_RAW ASSETS"""
import sys, os, json, pickle, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import layout as L, materials
from meshlib import MAT, rot
bp, BD, RAW, AS = sys.argv[1:5]; os.makedirs(RAW, exist_ok=True); os.makedirs(AS, exist_ok=True); B = pickle.load(open(bp, "rb")); R = {}
for g in ("g0", "g1"): R.update(pickle.load(open(f"{BD}/bake_{g}.pkl", "rb")))
ZN = ["front", "back", "s1", "s2", "s3", "alc"]
def zone(p, n):
    q = p + n * .06; x, y = q[:, 0], q[:, 1]; z = np.where(y < 2.8, 0, 1); high = q[:, 2] > L.PH + .02; inn = x > L.SX + .02
    for i, (a, b) in enumerate(L.STALLS): z = np.where(inn & ~high & (y >= a - .05) & (y < b + .05), 2 + i, z)
    return np.where(inn & ~high & (y < 2.05), 5, z)
def octa(n):
    n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9); o = n[:, :2].copy(); neg = n[:, 2] < 0; s = np.where(o >= 0, 1, -1); o[neg] = ((1 - np.abs(n[:, 1::-1])) * s)[neg]; return np.round(np.clip(o, -1, 1) * 32767).astype(np.int16)
def rgbe(e):   # 8-bit mantissas under a shared 1/16-stop exponent, rounded up
    m = np.maximum(e.max(1), 2.**-13); k = np.clip(np.ceil((np.log2(m) + 13) * 13), 0, 255); return np.c_[np.round(np.clip(e / (2. ** (k / 13 - 13))[:, None], 0, 1) * 255), k].astype(np.uint8)
u8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.uint8); u16 = lambda x: np.round(np.clip(x, 0, 1) * 65535).astype(np.uint16)
G = []; blob = bytearray()
def put(a): a = np.ascontiguousarray(a); o = len(blob); blob.extend(a.tobytes()); blob.extend(b"\0" * (-len(blob) % 4)); return [o, int(a.shape[1] * a.itemsize) if a.ndim > 1 else a.itemsize, len(a)]
def mesh(name, kind, m, light=None, **k):
    v, n = m["v"], m["n"]; lo, hi = v.min(0), v.max(0); s = float(max((hi - lo).max(), 1e-3)); ao = m["ao"] if m.get("ao") is not None else np.ones(len(v))
    st = dict(pos=put(np.c_[u16((v - lo) / s), (m["mat"].astype(np.uint16) + (u8(ao).astype(np.uint16) << 8))].astype(np.uint16)), nrm=put(octa(n)), uv=put(u16(m["uv"])))
    df = np.zeros((len(v), 2)); 
    if light is not None:
        e = [light[g, "dir"].astype(np.float32) + light[g, "ind"].astype(np.float32) for g in (0, 1)]; d = [light[g, "dir"].astype(np.float32) for g in (0, 1)]; lum = np.array([.3, .5, .2]); df = np.stack([np.clip((d[g] @ lum) / np.maximum(e[g] @ lum, 1e-5), 0, 1) for g in (0, 1)], 1); st["lit"] = put(np.c_[rgbe(e[0]), rgbe(e[1])])
    st["aux"] = put(np.c_[u8(m["rnd"]), u8(df[:, :1]), u8(m["mask"])]); st["df1"] = put(np.c_[u8(df[:, 1:]), np.zeros((len(v), 3), np.uint8)]) if light is not None else None
    if kind in ("page", "floor", "door"): st["tl"] = put(np.clip(np.round(m["tl"] * 1e5), 0, 65535).astype(np.uint16))
    G.append(dict(name=name, kind=kind, n=len(v), idx=put(m["f"].astype(np.uint32).ravel()), lo=[round(float(x), 6) for x in lo], s=s, st={a: b for a, b in st.items() if b}, **k))
def split(name, kind, m, light=None, **k):
    f = m["f"]; c = m["v"][f].mean(1); z = zone(c, m["n"][f].mean(1))
    if kind == "prop": z = z + 6 * ((m["mat"][f[:, 0]] == MAT["tex"]) & (np.round(m["rnd"][f[:, 0], 0] * 255) >= 11))
    for q in range(12):
        t = f[z == q]
        if not len(t): continue
        u = np.unique(t); mp = np.zeros(len(m["v"]), np.int64); mp[u] = np.arange(len(u)); mesh(f"{name}.{ZN[q % 6]}" + (".st" if q > 5 else ""), kind, {**{a: m[a][u] for a in ("v", "n", "mat", "rnd", "mask", "uv", "tl", "ao") if m.get(a) is not None}, "f": mp[t]}, None if light is None else {a: b[u] for a, b in light.items()}, zone=q % 6, **({"stick": 1} if q > 5 else {}), **k)
Lt = lambda key: {(g, c): R["v", key, g, c] for g in (0, 1) for c in ("dir", "ind")}
def fixed(l, m):   # single vertices buried in a neighbour bake black: borrow from the rest of their triangle
    for g in (0, 1):
        e = (l[g, "dir"].astype(np.float32) + l[g, "ind"].astype(np.float32)).sum(1); bad = (e < 1e-4); f = m["f"]; b = bad[f]; mix = b.any(1) & ~b.all(1)
        for c in ("dir", "ind"):
            x = l[g, c].astype(np.float32); acc, w = np.zeros_like(x), np.zeros(len(x)); fm = f[mix]; ok = ~bad[fm]; mean = (x[fm] * ok[..., None]).sum(1) / np.maximum(ok.sum(1), 1)[:, None]
            for i in range(3): np.add.at(acc, fm[:, i], mean); np.add.at(w, fm[:, i], 1)
            q = bad & (w > 0); x[q] = acc[q] / w[q][:, None] * .8; l[g, c] = x
    return l
def calm(l, m, it=4, R=.011):   # sampling noise: average the light along the surface, never across a crease or a long edge
    v = m["v"]; k = np.round(np.c_[v / 2e-5, m["n"] * 6]).astype(np.int64); _, w = np.unique(k, axis=0, return_inverse=True); w = w.reshape(-1); nw = w.max() + 1; f = w[m["f"]]; e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); e = e[e[:, 0] != e[:, 1]]; c = np.bincount(w, minlength=nw).astype(np.float32); avg = lambda x: np.stack([np.bincount(w, x[:, i], nw) for i in range(x.shape[1])], 1) / c[:, None]
    P, N = avg(v), avg(m["n"]); d = np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1); big = np.bincount(w, np.isin(m["mat"], [MAT["mosaic"], MAT["grout"]]), nw) / c > .5; q = np.exp(-(d / np.where(big[e].all(1), .05, R)) ** 2) * np.clip(((N[e[:, 0]] * N[e[:, 1]]).sum(1) - .6) / .3, 0, 1); den = 1 + np.bincount(e[:, 0], q, nw) + np.bincount(e[:, 1], q, nw)
    for a in l:
        x = avg(l[a].astype(np.float32))
        for _ in range(it): x = (x + np.stack([np.bincount(e[:, 0], q * x[e[:, 1], i], nw) + np.bincount(e[:, 1], q * x[e[:, 0], i], nw) for i in range(3)], 1)) / den[:, None]
        l[a] = x[w].astype(np.float32)
    return l
for p, m in B["pages"].items(): split(f"page{p}", "floor" if p == 4 else "page", m, page=int(p))
P = B["props"]; KS = list(P); off = np.cumsum([0] + [len(P[k]["v"]) for k in KS]); al = {a: np.concatenate([P[k][a] for k in KS]) for a in ("v", "n", "mat", "rnd", "mask", "uv", "ao")}; al["f"] = np.vstack([P[k]["f"] + off[i] for i, k in enumerate(KS)]); ll = [calm(fixed(Lt(("props", k)), P[k]), P[k]) for k in KS]; split("props", "prop", al, {a: np.concatenate([l[a] for l in ll]) for a in ll[0]})
for k, m in B["dec"].items(): split(f"dec_{k}", "dec", m, Lt(("dec", k)))
for k, d in B["dyn"].items():
    kw = {a: (b.tolist() if isinstance(b, np.ndarray) else [float(q) for q in b] if isinstance(b, (tuple, list)) else b) for a, b in d.items() if a not in ("m",)}; mesh(k, "kick" if k.startswith(("kick", "held")) else "dyn", d["m"], None if k.startswith(("kick", "held")) else calm(fixed(Lt(("dyn", k)), d["m"]), d["m"]), info=kw)
for (dk, n), (pg, m) in B["doors"].items(): mesh(n, "door", m, page=int(pg), door=dk)
mr = B["mirror"]; mesh("mirror", "mirror", {**mr, "ao": None})
for n, t in B["tubes"].items(): mesh(n, "tube", {**t, "ao": None})
open(f"{RAW}/geo.raw", "wb").write(bytes(blob))
# ---- light maps: x = (E / RNG) ^ (1/2.2) with a little dither; alpha = share of direct light
RNG = 1.6; rn = np.random.default_rng(1); lum = np.array([.3, .5, .2], np.float32)
def charts(p, W, H):
    for n, a in L.ATLAS.items():
        if a["page"] == p: q = L.BY[n]; w, h = q["w"] * a["k"], q["h"] * a["k"]; w, h = (h, w) if a["rot"] else (w, h); yield int(np.ceil(a["x"] * W / L.PAGE_W)), int(np.ceil(a["y"] * H / L.PAGE_H)), int((a["x"] + w) * W / L.PAGE_W), int((a["y"] + h) * H / L.PAGE_H)
for p in range(5):
    for g in (0, 1):
        d, i = (R["lm", p, g, c].astype(np.float32) for c in ("dir", "ind")); H, W = d.shape[:2]
        for t in (d, i):   # rows on the rim of a chart are half outside the wall: replace with their inner neighbours and spread outwards
            for x0, y0, x1, y1 in (charts(p, W, H) if p < 4 else [(0, 0, W, H)]):
                e = 2; s = t[y0+e:y1-e, x0+e:x1-e]; m = 5; X0, Y0, X1, Y1 = max(0, x0 - m), max(0, y0 - m), min(W, x1 + m), min(H, y1 + m); t[Y0:Y1, X0:X1] = s[np.clip(np.arange(Y0, Y1) - y0 - e, 0, s.shape[0]-1)][:, np.clip(np.arange(X0, X1) - x0 - e, 0, s.shape[1]-1)]
        e = d + i; a = np.clip((d @ lum) / np.maximum(e @ lum, 1e-5), 0, 1); q = np.dstack([np.clip(e / RNG, 0, 1) ** (1/2.2), a]) * 255 + rn.random((H, W, 1)) - .5; cv2.imwrite(f"{AS}/lm{p}{g}.webp", np.clip(np.round(q[::-1]), 0, 255).astype(np.uint8)[..., [2, 1, 0, 3]], [cv2.IMWRITE_WEBP_QUALITY, 97])
# ---- ambient-cube volume (x, y, z, face): fill points inside solids from their neighbours
Gd, lo, hi = R["volgrid"]; vol = []
for g in (0, 1):
    e = (R["v", ("vol", 0), g, "dir"].astype(np.float32) + R["v", ("vol", 0), g, "ind"].astype(np.float32)).reshape(*Gd, 6, 3, 3).mean(4); e = np.minimum(e, 2.5); ok = e.sum((3, 4)) > 6e-4
    for _ in range(12):
        if ok.all(): break
        acc, w = np.zeros_like(e), np.zeros(Gd)
        for ax in range(3):
            for s in (1, -1):
                sl = [slice(None)] * 3; sl[ax] = slice(1, None) if s > 0 else slice(None, -1); dl = [slice(None)] * 3; dl[ax] = slice(None, -1) if s > 0 else slice(1, None); o = ok[tuple(sl)]; acc[tuple(dl)] += e[tuple(sl)] * o[..., None, None]; w[tuple(dl)] += o
        q = ~ok & (w > 0); e[q] = acc[q] / w[q][:, None, None]; ok |= q
    vol.append(e)
v = np.stack(vol).astype(np.float16)   # g, x, y, z, face, rgb -> texture 3-D: width x, height y, depth = g*60 + face*10 + z
t = np.ones((2 * 6 * Gd[2], Gd[1], Gd[0], 4), np.float16); t[..., :3] = v.transpose(0, 4, 3, 2, 1, 5).reshape(-1, Gd[1], Gd[0], 3); open(f"{AS}/vol.bin", "wb").write(t.tobytes())
gain = json.load(open(f"{RAW}/../tex/gain.json"))
at = {n: [a["page"], a["x"], a["y"], int(a["rot"]), a["k"]] for n, a in L.ATLAS.items()}; man = dict(geo=G, atlas=at, page=[L.PAGE_W, L.PAGE_H], rng=RNG, vol=dict(g=list(Gd), lo=lo.tolist(), hi=hi.tolist()), tubes=[list(t) for t in L.TUBES], mats=dict(order=list(MAT), T=materials.T, layers=materials.LAYERS, gain=gain), room=dict(RX=L.RX, RY=L.RY, WH=L.WH, PH=L.PH, SX=L.SX, PT=L.PT, stalls=L.STALLS, doors=L.DOORS, dw=L.DOOR_W, dh=L.DOOR_H, dz=L.DOOR_Z, counter=[L.COUNTER_D, L.COUNTER_Z, *L.COUNTER_Y], sinks=L.SINK_Y, entr=L.ENTR, urinals=L.URINAL_Y))
json.dump(man, open(f"{RAW}/man.json", "w")); print(len(G), "meshes", round(len(blob) / 1e6, 1), "MB raw", "tris", sum(g["idx"][2] for g in G) // 3)
