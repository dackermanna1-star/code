"""Real graffiti, lifted off openly licensed photographs (sources and licences in CREDITS.md).
The bare wall behind each tag is modelled from the unpainted pixels, then the ink is un-mixed from it
(colour-to-alpha), leaving a transparent RGBA cutout with the original paint edges, fades and drips.
usage: cutouts.py RAW_DIR OUT.pkl [sheet.jpg]"""
import sys, os, pickle, numpy as np, cv2
RAW = sys.argv[1]
def fr(ox, oy, sx, sy, x0=0., y0=0.): return lambda b: (x0 + (b[0]-ox)*sx, y0 + (b[1]-oy)*sy, x0 + (b[2]-ox)*sx, y0 + (b[3]-oy)*sy)
A = fr(0, 0, .56/735, .71/700, 0, .15); B = fr(736, 0, 1/1061, .88/700, 0, .10); D = fr(0, 0, .53/353, .70/700, .15, .25); E = fr(599, 0, .6/932, .6/700, .3, 0); G = fr(624, 620, 1/620, 1/422); H5 = fr(0, 0, 1/480, 1/640); H13 = fr(480, 0, 1/360, 1/640); H24 = fr(840, 0, 1/482, 1/640); H28 = fr(1322, 0, 1/480, 1/640); H44 = fr(0, 0, 1/462, 1/616); H46 = fr(462, 0, 1/461, 1/616); I = lambda b: b
# name: (photo, box, kind[k=dark ink, w=light ink, c=colour], stretch-x, class[big|mid|small])
T = dict(
 ego=("c11", A((0,35,250,212)), "k", 1, "big"), raver=("c11", A((0,186,196,388)), "k", 1, "big"), koser=("c11", A((62,395,254,655)), "k", 1, "big"), sho=("c11", A((122,395,240,472)), "k", 1, "small"), bsy=("c11", A((310,86,565,264)), "k", 1, "big"), cts=("c11", A((604,178,690,272)), "k", 1, "small"),
 gbs=("c11", A((306,268,402,362)), "c", 1, "small"), guak=("c11", A((400,262,516,362)), "k", 1, "small"), futa=("c11", A((495,240,655,484)), "k", 1, "mid"), chez=("c11", A((334,384,482,548)), "k", 1, "mid"), kremz=("c11", A((480,412,672,648)), "k", 1, "mid"), shenz=("c11", A((314,505,462,690)), "k", 1, "mid"), gsc=("c11", A((470,535,606,676)), "c", 1, "small"),
 ale=("c6", B((770,22,1008,212)), "c", 1, "mid"), must=("c6", B((1018,82,1218,192)), "k", 1, "mid"), once=("c6", B((1244,74,1440,170)), "k", 1, "mid"), reik=("c6", B((1128,160,1532,306)), "k", 1, "big"), subma=("c6", B((1472,68,1776,226)), "k", 1, "big"), beware=("c6", B((1500,210,1768,284)), "c", 1, "mid"), titaf=("c6", B((1545,272,1792,322)), "k", 1, "small"), n140=("c6", B((1030,298,1246,422)), "k", 1, "mid"), dondo=("c6", B((1230,318,1492,456)), "c", 1, "mid"), hello=("c6", B((1488,318,1702,422)), "k", 1, "mid"), saz=("c6", B((1303,464,1418,692)), "c", 1, "small"),
 heart=("c13", (.212,.198,.545,.300), "c", 1, "mid"), hobo=("c13", (.462,.186,.628,.268), "k", 1, "mid"), skull=("c13", D((246,46,314,154)), "c", 1, "small"), askew=("c13", D((216,150,314,384)), "k", 1, "mid"), tusk=("c13", D((50,384,322,518)), "k", 1, "big"), blood=("c13", D((60,284,142,408)), "c", 1, "small"), wscrib=("c13", D((30,342,100,464)), "w", 1, "small"),
 arrow=("c18", (.555,.10,.985,.655), "k", 1.7, "big"), oyc=("c14", E((640,60,1350,480)), "k", 1, "big", [E((a,b,a,b))[:2] for a,b in ((712,62),(1135,62),(1350,205),(1350,385),(1090,398),(1062,345),(1062,478),(898,478),(888,392),(835,395),(826,302),(714,250))]),
 crazy=("c16", G((656,806,742,872)), "k", 1, "small"), red=("c16", G((882,768,942,810)), "k", 1, "small"), bebop=("c16", G((922,792,1172,942)), "k", 1, "mid"), red2=("c16", G((905,902,980,970)), "k", 1, "small"), boob=("c16", G((1118,902,1202,938)), "k", 1, "small"),
 sig1=("w5", H5((330,404,474,546)), "k", 1, "mid"), sig2=("w5", H5((78,458,248,636)), "k", 1, "mid"), sig3=("w5", H5((22,376,136,458)), "k", 1.1, "small"), kaos=("w13", H13((550,352,748,562)), "w", 1, "big"), body=("w13", H13((578,252,750,332)), "c", 1, "small"), pasig=("w24", H24((980,208,1184,402)), "k", 1, "big"),
 morcks=("w28", H28((1446,146,1692,206)), "w", 1, "big"), avec=("w28", H28((1454,204,1522,270)), "k", 1, "small"), pink=("w28", H28((1325,184,1388,292)), "w", 1.5, "small"), lunats=("w28", H28((1594,334,1668,418)), "w", 1, "mid"), wtag=("w28", H28((1464,328,1522,366)), "w", 1, "small"), wtag2=("w28", H28((1498,364,1602,436)), "w", 1, "mid"), funky=("w28", H28((1722,262,1800,332)), "k", 1.5, "small"), regn=("w28", H28((1688,174,1750,262)), "c", 1.6, "small"), piko=("w28", H28((1512,48,1612,92)), "k", 1, "small"),
 shc=("w44", H44((60,516,144,572)), "c", 1, "small"), fba=("w44", H44((294,506,380,552)), "c", 1, "small"), veni=("w44", H44((178,232,208,372)), "w", 1, "small"), hype=("w46", H46((482,88,748,256)), "w", 1, "big"), beaut=("w46", H46((494,262,642,478)), "w", 1, "mid"), stick=("w46", H46((574,424,652,578)), "w", 1, "small"), ama=("w46", H46((646,506,728,566)), "w", 1, "small"),
)
if os.path.exists(f"{RAW}/c12.jpg"): T.update(sham=("c12", (.225,.02,.70,.17), "k", 1, "mid"), swb=("c12", (.17,.69,.37,.87), "c", 1, "small"), cepi=("c12", (.0,.18,.42,.70), "p", 1, "big"), blu=("c12", (.70,.0,1.,1.), "k", 1, "big"))
LINED = dict(n140="h", dondo="h", hello="h", saz="h", hobo="h", crazy="h", fba="h", shc="h", red2="h", ama="h", wtag="h")
EDGE = dict(ale=(0, .07, 1, 1), subma=(0, .16, 1, 1), hobo=(.08, .05, .92, 1), heart=(.17, 0, .82, 1), raver=(0, .07, 1, 1), shenz=(0, 0, 1, .97), avec=(0, .5, 1, .96), piko=(0, 0, 1, .86), regn=(0, .3, .6, .95), pasig=(0, .12, 1, 1), chez=(0, 0, .78, .74), kremz=(.32, 0, 1, 1), futa=(0, 0, 1, .74), skull=(0, 0, 1, .86), koser=(0, .165, 1, 1), sho=(.08, 0, 1, 1), hello=(.02, .1, 1, .9), blood=(.1, 0, .82, 1), fba=(0, .1, 1, .9), shc=(.03, .12, 1, .92), arrow=(.16, 0, 1, 1), sham=(.09, 0, 1, 1), wtag=(0, .06, 1, 1), hype=(0, 0, 1, .95), n140=(0, .06, 1, .94), dondo=(0, .16, 1, 1), stick=(0, 0, .9, 1), ama=(0, .12, 1, .92))
for _n in ("morcks", "boob", "swb", "red2", "wtag2", "gsc", "n140"): T.pop(_n, None)
_i = {}
def im(n):
    if n not in _i: _i[n] = cv2.imread(f"{RAW}/{n}.jpg")[..., ::-1].astype(np.float32) / 255
    return _i[n]
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4).astype(np.float32)
def cut(name):
    src, b, kind, sx, cls = T[name][:5]; P = im(src); H, W = P.shape[:2]; x0, y0, x1, y1 = [int(max(0, min(1, v)) * s) for v, s in zip(b, (W, H, W, H))]; c = P[y0:y1, x0:x1]; s = min(1, 1500 / max(c.shape[:2])); c = cv2.resize(c, (max(8, int(c.shape[1]*s*sx)), max(8, int(c.shape[0]*s))), interpolation=cv2.INTER_AREA if s*sx < 1 else cv2.INTER_CUBIC).clip(0, 1); h, w = c.shape[:2]
    if len(T[name]) > 5: m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.array([((px*W - x0)/(x1-x0)*w, (py*H - y0)/(y1-y0)*h) for px, py in T[name][5]], np.int32)], 255); poly = cv2.GaussianBlur(m, (0, 0), 2).astype(np.float32) / 255
    else: poly = np.ones((h, w), np.float32)
    # wall model: iteratively blur only the pixels that look like bare wall
    q = .35; sc = q; S = cv2.resize(c, None, fx=q, fy=q, interpolation=cv2.INTER_AREA); L = S.mean(-1); sig = max(S.shape[:2]) * .09
    m = (L > np.quantile(L, .45)).astype(np.float32) if kind in "kc" and name not in ("regn", "body", "heart", "skull", "blood", "shc", "fba") else (L < np.quantile(L, .55)).astype(np.float32) if kind == "w" else np.ones_like(L)
    m *= cv2.resize(poly, (S.shape[1], S.shape[0])) > .5
    for it in range(9):
        B = cv2.GaussianBlur(S * m[..., None], (0, 0), sig) / np.maximum(cv2.GaussianBlur(m, (0, 0), sig), 1e-3)[..., None]; d = np.abs(S - B).max(-1); t = .22 - .015 * it; m = (cv2.GaussianBlur((d > t).astype(np.float32), (0, 0), 1.2) < .2).astype(np.float32) * (cv2.resize(poly, (S.shape[1], S.shape[0])) > .5); sig = max(sig * .93, max(S.shape[:2]) * .05)
    B = cv2.resize(B, (w, h)); lc, lb = lin(c), lin(B); noise = float(np.quantile(np.abs(S - cv2.resize(B, (S.shape[1], S.shape[0]))).max(-1)[m > 0], .9)) if m.any() else .1
    dk = (B - c) / np.maximum(B, .05); lt = (c - B) / np.maximum(1 - B, .05); a = dk.max(-1) if kind == "k" else lt.max(-1) if kind == "w" else np.maximum(dk.max(-1), lt.max(-1) * .9)
    lo = max(.14, noise * 1.9 / max(.25, float(np.median(B))) if kind != "w" else noise * 1.9); hi = max(lo + .2, float(np.quantile(a, .985)) * .86); al = np.clip((a - lo) / (hi - lo), 0, 1)
    ar = np.clip(a / max(hi, .3), .15, 1)[..., None]; col = np.clip((lc - (1 - ar) * lb) / ar, 0, 1); sol = (al > .75).astype(np.float32); cb = cv2.GaussianBlur(col * sol[..., None], (0, 0), 3) / np.maximum(cv2.GaussianBlur(sol, (0, 0), 3), 1e-3)[..., None]; k = np.clip(cv2.GaussianBlur(sol, (0, 0), 3) * 8, 0, 1)[..., None]; med = np.median(col[al > .8], 0) if (al > .8).any() else np.array([.02]*3); col = cb * k + med * (1 - k)
    if name in LINED:   # joints of the source cladding: long, thin, level
        for ax in LINED[name]:
            n = int((w if ax == "h" else h) * .22); k = np.ones((1, n) if ax == "h" else (n, 1), np.uint8); t = cv2.dilate(al, np.ones((5, 1) if ax == "h" else (1, 5), np.uint8)); o = cv2.morphologyEx(t, cv2.MORPH_OPEN, k); fat = cv2.morphologyEx(o, cv2.MORPH_OPEN, np.ones((22, 1) if ax == "h" else (1, 22), np.uint8)); core = cv2.morphologyEx(al, cv2.MORPH_OPEN, np.ones((13, 13), np.uint8))
            al = al * np.clip(1 - 1.6 * np.clip(o - .0 * fat, 0, 1) * (1 - np.clip(cv2.dilate(core, np.ones((5, 5), np.uint8)) * 1.6, 0, 1)), 0, 1)
    if name in EDGE:   # soft crop away from neighbouring tags
        q = EDGE[name]; gx, gy = np.arange(w) / w, np.arange(h) / h; rp = lambda g, a_, b_: np.clip((g - a_) / .05 if a_ > 0 else np.ones_like(g), 0, 1) * np.clip((b_ - g) / .05 if b_ < 1 else np.ones_like(g), 0, 1); al = al * np.outer(rp(gy, q[1], q[3]), rp(gx, q[0], q[2])).astype(np.float32)
    # drop dust, and neighbours that merely poke in from the edge of the crop
    al *= poly; n, lab, st, _ = cv2.connectedComponentsWithStats((al > .3).astype(np.uint8), connectivity=8); keep = np.zeros(n, bool); A_ = h * w
    for i in range(1, n): x, y, ww, hh, ar_ = st[i]; edge = x <= 2 or y <= 2 or x + ww >= w - 2 or y + hh >= h - 2; keep[i] = ar_ > A_ * .00018 and not (edge and (max(ww / w, hh / h) < .30 or min(ww, hh) < 6))
    near = cv2.dilate(keep[lab].astype(np.uint8), np.ones((9, 9), np.uint8)); al = al * cv2.GaussianBlur(near.astype(np.float32), (0, 0), 1.5); f = max(3, int(.02 * min(h, w))); e = np.minimum(np.minimum.outer(np.arange(h), np.full(w, 1e9)), np.minimum(np.arange(w), np.arange(w)[::-1])[None]); e = np.minimum(e, np.arange(h)[::-1][:, None]); al *= np.clip(e / f, 0, 1)
    ys, xs = np.where(al > .25)
    if len(ys) < 50: return None
    p = 4; sl = (slice(max(0, ys.min()-p), ys.max()+p), slice(max(0, xs.min()-p), xs.max()+p)); q = min(1, 1100 / max(xs.max()-xs.min(), ys.max()-ys.min())); rs = lambda t: cv2.resize(t, None, fx=q, fy=q, interpolation=cv2.INTER_AREA) if q < 1 else t; u8 = lambda t: (np.clip(t, 0, 1) * 255 + .5).astype(np.uint8)
    return dict(name=name, rgb=u8(rs(col[sl]) ** (1 / 2.2)), a=u8(rs(al[sl])), cls=cls, kind=kind)
if __name__ == "__main__":
    from multiprocessing import Pool
    with Pool(4) as p: R = [r for r in p.map(cut, list(T), 1) if r]
    # neutral hand lettering from "Russian graffiti labels and tags" (CC0), already transparent
    import glob
    for i in (5, 12, 16, 17, 24, 49, 84):
        f = glob.glob(f"{RAW}/../oga/ru/*/img_{i:02d}.png")
        if f: t = cv2.imread(f[0], cv2.IMREAD_UNCHANGED); t = cv2.resize(t, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC); R.append(dict(name=f"ru{i}", rgb=t[..., 2::-1].copy(), a=t[..., 3], cls="small", kind="w"))
    R = [r for r in R if r]; pickle.dump(R, open(sys.argv[2], "wb"), protocol=4); print(len(R), "cutouts")
    if len(sys.argv) > 3:
        n = 11; W = np.zeros((((len(R)+n-1)//n)*170, n*170, 3), np.float32); W[:] = .45; W[:, ::2] = .47
        for r in R: r["a"] = r["a"].astype(np.float32) / 255; r["rgb"] = (r["rgb"].astype(np.float32) / 255) ** 2.2
        for i, r in enumerate(R):
            s = min(164 / r["a"].shape[1], 148 / r["a"].shape[0]); a = cv2.resize(r["a"], None, fx=s, fy=s, interpolation=cv2.INTER_AREA)[..., None]; c = cv2.resize(r["rgb"], None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
            y, x = i//n*170, i%n*170; t = W[y:y+a.shape[0], x:x+a.shape[1]]; t[:] = t*(1-a) + c*a
        W = (W.clip(0, 1) ** (1/2.2) * 255).astype(np.uint8).copy()
        for i, r in enumerate(R): cv2.putText(W, r["name"], (i%n*170+2, i//n*170+165), 0, .4, (255, 230, 25), 1)
        cv2.imwrite(sys.argv[3], W[..., ::-1])
