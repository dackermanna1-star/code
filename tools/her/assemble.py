"""All pieces -> one skinned mesh: vertices, materials, weights, face morphs, soft shadowing baked per vertex."""
import sys, pickle, time, glob; from cloth import *; from subd import subdivide; from skin import skin_uv, pack, S_; from trim_j import Surf, bary, loop, ribbon
from scipy.spatial import cKDTree
MATS = ['skin', 'eye', 'lash', 'nail', 'hair', 'knit', 'leather', 'seam', 'zip', 'metal', 'cloth', 'tights', 'boot', 'sole', 'lining', 'bseam', 'waist', 'shorts']; MI = {n: i for i, n in enumerate(MATS)}
GR = ['head', 'hair', 'torso', 'armL', 'armR', 'legs']; NCH, CZ = 14, [1.082, .975, .86, .742]
HC = [(.100, .080, 'L1'), (.045, .125, 'L2'), (-.055, .100, 'L3'), (-.100, 0., 'B'), (-.055, -.100, 'R3'), (.045, -.125, 'R2'), (.100, -.080, 'R1')]; HZ_ = [1.545, 1.445, 1.335, 1.225]
def build():
    d = rest(); r, o, B, W, v = d['r'], list(d['o']), dict(d['B']), d['W'], d['v']; up = np.array([0, 0, d['dz']]); NBn = len(o); par = {n: B[n]['parent'] for n in o}
    ex = []
    for s, sg in (('L', 1), ('R', -1)): B['flap.' + s] = dict(head=np.array([.095, sg * .10, 1.300]), tail=np.array([.13, sg * .10, 1.10]), parent='spine02'); ex.append('flap.' + s)
    G_ = pickle.load(open('../garments.pkl', 'rb')); sv, sf, suv, sn = G_['skirt']; sc = np.array([.042, 0.]); sth = np.arctan2(sv[:, 1], sv[:, 0] - sc[0]); 
    TH = -np.pi + (np.arange(NCH) + .5) * 2 * np.pi / NCH; node = np.zeros((NCH, 4, 3))
    for k in range(NCH):
        for j, z in enumerate(CZ): q = (np.abs((sth - TH[k] + np.pi) % (2 * np.pi) - np.pi) < .20) & (np.abs(sv[:, 2] - z) < .03); R_ = np.hypot(sv[q, 0] - sc[0], sv[q, 1]).mean(); node[k, j] = [sc[0] + R_ * np.cos(TH[k]), R_ * np.sin(TH[k]), z]
        for j in range(3): n = f'skirt{k}.{j}'; B[n] = dict(head=node[k, j], tail=node[k, j + 1], parent='spine05' if j == 0 else f'skirt{k}.{j - 1}'); ex.append(n)
    for k, (x, y, _) in enumerate(HC):
        for j in range(3): n = f'hair{k}.{j}'; p = [np.array([x * a - .006 * (1 - 0), y * a, z]) for z, a in zip(HZ_, (.93, 1., 1.02, .98))]; B[n] = dict(head=p[j], tail=p[j + 1], parent='head' if j == 0 else f'hair{k}.{j - 1}'); ex.append(n)
    o = o + ex; ix = {n: i for i, n in enumerate(o)}; W = np.c_[W, np.zeros((len(W), len(ex)))]
    base = bvh(r[:NB], BT); PV, PF, PN, PU, PM, PG, PW, PT, PL = [], [], [], [], [], [], [], [], []; MO = {k: [] for k in MORPH}; cnt = 0
    mt = {k: room(sum(target(find(t)) for t in ((n,) if isinstance(n, str) else n))) for k, n in MORPH.items()}
    # head turned by nothing in rest, so targets apply directly
    def add(v_, f_, mat, grp, w_, uv=None, n=None, tone=None, morph=None, loose=0.):
        nonlocal cnt; v_ = np.asarray(v_, float); t = tri(f_) if len(f_) and len(f_[0]) != 3 or isinstance(f_, list) else np.asarray(f_); n = vnorm(v_, t) if n is None else n; m = len(v_)
        PV.append(v_); PF.append(t + cnt); PN.append(n); PU.append(np.zeros((m, 2)) if uv is None else uv); PM.append(np.full(m, MI[mat])); PG.append(np.full(len(t), GR.index(grp)) if isinstance(grp, str) else grp(v_, t)); PW.append(np.asarray(w_, np.float32)); PT.append(np.full(m, .5) if tone is None else tone); PL.append(np.full(m, loose))
        for k in MO: MO[k].append(np.zeros((m, 3)) if morph is None else morph[k])
        cnt += m
    def skw(p, drop=()):      # weights of the nearest skin
        t = np.array([base.find_nearest(Vector(q))[2] for q in p]); f = BT[t]; w = np.array([bary(q, r[f_]) for q, f_ in zip(p, f)]); w = np.clip(w, 0, 1); w /= w.sum(1, keepdims=True); M = (W[f] * w[..., None]).sum(1)
        for n in drop: M[:, ix[n]] = 0
        return M / np.maximum(M.sum(1, keepdims=True), 1e-9)
    def merge(M, frm, to): M[:, ix[to]] += M[:, ix[frm]]; M[:, ix[frm]] = 0
    def outw(p, f):
        n = fnorm(np.asarray(p), f); i = np.arange(0, len(p), 7); h = np.array([np.array(base.find_nearest(Vector(p[a]))[1]) for a in i]); return f if (n[i] * h).sum() > 0 else [list(x)[::-1] for x in f]
    # ---- skin
    armi = [ix[n] for n in o if n.startswith(('lowerarm', 'wrist', 'finger', 'metac'))]; aw = W[:, armi].sum(1); ax = (np.array(B['wrist.L']['head']) - B['lowerarm01.L']['head']); tl = np.linalg.norm(ax); fa = lambda p, s: ((p * [1, s, 1] - B['lowerarm01.L']['head']) @ ax) / tl ** 2
    ks = []
    for k, g in enumerate(FG):
        if g != 'body': continue
        p = r[F[k]]; c = p.mean(0); a = aw[F[k]].mean()
        if a > .5: keep = fa(c, np.sign(c[1])) > .70
        else: keep = (c[2] > 1.375 and abs(c[1]) < .135) or (c[2] > 1.325 and abs(c[1]) < .10 and c[0] > .03) or (1.075 < c[2] < 1.245 and abs(c[1]) < .21)
        if keep: ks.append(k)
    fs = [F[k] for k in ks]; ftk = [FT[k] for k in ks]; reg = [skin_uv(VT[t], VT[t].mean(0)) for t in ftk]
    # uv corners: unique per (uv index, mirrored hand) so that islands stay whole
    key = {}; UV = []; ft2 = []
    for t, q in zip(ftk, reg):
        c = VT[t].mean(0); side = int(1145 <= c[0] * 2048 < 1565 and (1 - c[1]) * 2048 > 1630); row = []
        for a, p in zip(t, q):
            if (a, side) not in key: key[a, side] = len(UV); UV.append(p)
            row.append(key[a, side])
        ft2.append(row)
    UV = np.array(UV); S, q, T, qt = subdivide(len(r), fs, len(UV), ft2); u2 = T @ UV; pr = {}; vi, ui, f3 = [], [], []
    for a, b in zip(q, qt):
        row = []
        for i, j in zip(a, b):
            if (i, j) not in pr: pr[i, j] = len(vi); vi.append(i); ui.append(j)
            row.append(pr[i, j])
        f3.append(row)
    vi, ui = np.array(vi), np.array(ui); sv_ = S @ r; sw = S @ W; T3 = tri(q); used = np.unique(T3); sn_ = vnorm(sv_, T3); mo = {k: (S @ m)[vi] for k, m in mt.items()}; hv = sv_[vi]
    # which limb
    def grp(p, t): c = p[t].mean(1); return np.where((abs(c[:, 1]) > .30) & (c[:, 2] < 1.3), np.where(c[:, 1] > 0, 3, 4), np.where(c[:, 2] > 1.44, 0, 2))
    add(hv, f3, 'skin', grp, sw[vi], u2[ui], sn_[vi], morph=mo)
    def fit(p): c = Fit(p, v); return c, room(c.v) + up, (W[c.I] * c.w[..., None]).sum(1), {k: (m[c.I] * c.w[..., None]).sum(1) for k, m in mt.items()}
    c, p, w, m = fit(S_ + 'eyes/high-poly/high-poly.mhclo'); vt = c.vt; al = cv2.imread(S_ + 'eyes/materials/green_eye.png', -1)
    fk = []
    for f, t in zip(c.f, c.ft):
        x, y = vt[t].mean(0); 
        if al[min(1023, int((1 - y) * 1024)), min(1023, int(x * 1024)), 3] > 128: fk.append((f, t))
    pr, vi, uv, f3 = {}, [], [], []
    for f, t in fk:
        right = vt[t].mean(0)[0] > .5; row = []       # both eyes read the same picture
        for i, j in zip(f, t):
            if (i, j, right) not in pr: pr[i, j, right] = len(vi); vi.append(i); x, y = vt[j, 0] * 1024, (1 - vt[j, 1]) * 1024; uv.append(pack('eye', x if right else x + 422, y if right else y - 415))
            row.append(pr[i, j, right])
        f3.append(row)
    w = np.zeros((len(p), len(o))); w[p[:, 1] > 0, ix['eye.L']] = 1; w[p[:, 1] < 0, ix['eye.R']] = 1; nn = vnorm(p, tri([f for f, _ in fk])); S1 = None
    add(p[vi], f3, 'eye', 'head', w[vi], np.array(uv), nn[vi])
    c, p, w, m = fit(S_ + 'eyelashes/eyelashes01/eyelashes01.mhclo'); uvl = np.zeros((len(p), 2)); [uvl.__setitem__(i, c.vt[j]) for f, t in zip(c.f, c.ft) for i, j in zip(f, t)]; add(p, c.f, 'lash', 'head', np.eye(len(o))[[ix['head']] * len(p)], pack('lash', uvl[:, 0] * 512, (1 - uvl[:, 1]) * 512), morph=m)
    c, p, w, m = fit(A + 'bodyparts04/clothes/mindfront_nails_01_short/mindfront_nails_01_short.mhclo'); nn = vnorm(p, tri(c.f)); add(p + nn * .00012, c.f, 'nail', lambda p, t: np.where(p[t].mean(1)[:, 1] > 0, 3, 4), w)
    jv, jq, *_ = pickle.load(open('../jdrape_a.pkl', 'rb')); jv = np.asarray(jv); jq = [list(map(int, x)) for x in jq]; TR_ = pickle.load(open('../trim.pkl', 'rb'))['parts']
    if ((jv - jv.mean(0)) * fnorm(jv, jq)).sum() < 0: jq = [x[::-1] for x in jq]
    # ---- clothes
    tv, tf = G_['top']; S, q = subdivide(len(tv), [list(map(int, x)) for x in tf]); q = outw(S @ tv, q); tq0 = q; tv = push(S @ tv, base, .0022); wt = skw(tv, [n for n in o if n.startswith(('upperarm', 'lowerarm', 'neck'))]); wt = lap(wt, q, 25, .5); ang = np.arctan2(tv[:, 1], tv[:, 0] - .03); jb_ = bvh(jv, tri(jq)); jl = jv[loop(jq, jv)[0]]; jt = cKDTree(jl); tn = fnorm(tv, q); hid = np.array([(lambda h: h[0] is not None and jt.query(np.array(h[0]))[0] > .016)(jb_.ray_cast(Vector(p + n_ * .001), Vector(n_), .10)) for p, n_ in zip(tv, tn)]); hid |= np.array([(lambda h: h[3] < .013 and jt.query(np.array(h[0]))[0] > .020)(jb_.find_nearest(Vector(p))) for p in tv]); q = [f for f in q if not all(hid[i] for i in f)]; add(tv, q, 'knit', 'torso', wt, np.c_[(ang + np.pi) * .135, tv[:, 2]])
    ST = Surf(tv, q); tw = cKDTree(tv)
    for L in [l for l in loop([list(map(int, x)) for x in tq0], tv) if not hid[l].mean() > .6]: P = tv[L]; P = np.vstack([P, P[:2]]); rv, rf, ru = ribbon(ST, P, .0085, .0003, max(40, len(L) // 2), 5, .0007); rh = hid[tw.query(rv)[1]]; rf = [f for f in rf if not all(rh[i] for i in f)]; add(rv, rf, 'knit', 'torso', wt[tw.query(rv)[1]], np.c_[ru[:, 0], ru[:, 1] + 3.], loose=1.)
    jb = push(jv, base, .0085); jv = jb; wj = skw(jv, ['neck01', 'neck02', 'neck03', 'head', 'wrist.L', 'wrist.R']); [merge(wj, f'wrist.{s}', f'lowerarm02.{s}') for s in 'LR']; wj = lap(wj, jq, 14, .5); fl = sm(1.29, 1.12, jv[:, 2]) * sm(.02, .10, jv[:, 0]) * (abs(jv[:, 1]) < .2) * sm(.165, .11, abs(jv[:, 1])) * .85
    for s, sg in (('L', 1), ('R', -1)): f_ = fl * (jv[:, 1] * sg > 0); wj *= (1 - f_)[:, None]; wj[:, ix['flap.' + s]] += f_
    ga = lambda p, t: (lambda c: np.where((abs(c[:, 1]) > .195) & (c[:, 2] < 1.40), np.where(c[:, 1] > 0, 3, 4), 2))(p[t].mean(1)); add(jv, jq, 'leather', ga, wj)
    tj = cKDTree(jv)
    for pv, pf, pu, pm in TR_:
        dd, ii = tj.query(pv, k=6); w_ = 1 / (dd + .002) ** 2; w_ /= w_.sum(1, keepdims=True); M = (wj[ii] * w_[..., None]).sum(1); M = np.repeat(M.mean(0)[None], len(pv), 0) if pm == 'metal' else M; add(pv, pf, pm, ga, M, pu)
    # ---- hair
    H = pickle.load(open('../hair.pkl', 'rb')); V, Fh, Uh, Nh, tone, layer, arc = H['M']; V = V + up + [0, 0, room(v)[:NB, 2].min()]
    # short strands laid flat on the scalp from the parting outwards, so no bare skin shows between the long ones
    Fh = np.array([list(map(int, q)) for q in Fh]); from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; e_ = np.vstack([Fh[:, [i, (i + 1) % 4]] for i in range(4)]); nc, lab = connected_components(coo_matrix((np.ones(len(e_)), (e_[:, 0], e_[:, 1])), (len(V), len(V)))); n0 = len(V); rg = np.random.default_rng(5); tm = [np.where(lab == i)[0] for i in range(nc)]; tf_ = [I for I in tm if layer[I[0]] == 2 and len(I) >= 57]; tm = [I for I in tm if layer[I[0]] == 0 and len(I) >= 57]; AV, AF, AU, AN, At, Aa = [], [], [], [], [], []; k0 = n0; print('crown', V[:, 2].max(), r[:NB, 2].max(), base.ray_cast(Vector((.0, 0, 1.95)), Vector((0, 0, -1)))[0], base.ray_cast(Vector((.10, 0, 1.95)), Vector((0, 0, -1)))[0], base.ray_cast(Vector((.3, 0, 1.72)), Vector((-1, 0, 0)))[0])
    for sg in (1, -1):
        for x0 in np.r_[np.linspace(1., 1.058, 26), np.linspace(.1065, .06, 18), np.linspace(.055, -.085, 20)]:
            fr0 = x0 > .5; y0 = x0 - 1. + rg.uniform(-.001, .001) if fr0 else 0; I = (tf_ if fr0 else tm)[rg.integers(len(tf_ if fr0 else tm))]; od = np.lexsort((np.asarray(Uh)[I, 0], np.round(arc[I], 5))); iv = np.argsort(od); arcs = np.unique(np.round(arc[I], 6)); nr = len(I) // 3; L = rg.uniform(.085, .115); f0 = Fh[(Fh >= I.min()) & (Fh <= I.max())].reshape(-1, 4) if 0 else Fh[np.isin(Fh[:, 0], I)] - I.min(); x1 = x0 + rg.uniform(-.0015, .0015); st = Vector((x1 * 1.6, sg * .0012, 2.0)); c0 = base.ray_cast(Vector((x1, sg * .0006 * rg.uniform(-2, 1), 1.95)), Vector((0, 0, -1))) if x1 < .112 else (None, None) if fr0 else base.find_nearest(Vector((x1, sg * .0006, 1.655 + (.137 - x1) * 2.0))); c0 = base.ray_cast(Vector((.3, sg * max(y0, 0), 1.7055 - 2.2 * y0 * y0 + rg.uniform(-.0022, .0022))), Vector((-1, 0, 0))) if fr0 else c0; c0 = c0 if c0[0] is not None else base.find_nearest(Vector((x1, 0, 1.78))); p = np.array(c0[0]); n_ = np.array(c0[1]); d = np.array([-1., sg * (.42 + 13 * y0 + .16 * rg.random()), .3]) if fr0 else np.array([-.42 - .25 * rg.random(), sg * 1., -.1]); P = [p]; NN = [n_]; h_ = L / (nr - 1)
            for q in range(nr - 1): d = d - n_ * (d @ n_); d /= np.linalg.norm(d); h4 = base.find_nearest(Vector(p + d * h_)); p = np.array(h4[0]); n_ = np.array(h4[1]); P.append(p); NN.append(n_); d = d + (np.array([0, sg * .11, -.02]) if fr0 else np.array([-.030, 0, -.012]))
            P = np.array(P); NN = np.array(NN); t_ = np.linspace(0, 1, nr)[:, None]; T_ = np.gradient(P, axis=0); C_ = np.cross(NN, T_); C_ /= np.linalg.norm(C_, axis=1, keepdims=True); hw = (.0065 if fr0 else .0085) * (1 - .25 * t_); lift = (.0004 + .0022 * np.minimum(t_ * 5, 1) if fr0 else .0012) + .0016 * np.sin(np.pi * t_) + rg.uniform(0, .0006); R_ = P + NN * lift; v3 = np.stack([R_ - C_ * hw, R_ + NN * .0007, R_ + C_ * hw], 1).reshape(-1, 3); u_ = np.asarray(Uh)[I][od].copy(); ra = np.round(np.linspace(0, 1, nr)[:, None] * L, 6); us = u_.reshape(nr, 3, 2); L0 = arc[I].max(); v_0 = .012 if fr0 else .07; o_ = np.linspace(v_0, min(.95, v_0 + L / L0), nr) * (nr - 1); i0 = np.minimum(o_.astype(int), nr - 2); fr_ = (o_ - i0)[:, None, None]; us = us[i0] * (1 - fr_) + us[i0 + 1] * fr_
            AV.append(v3[iv]); AF.append(f0 + k0); AU.append(us.reshape(-1, 2)[iv]); AN.append(np.repeat(NN, 3, 0)[iv]); At.append(np.asarray(tone)[I] * .92); Aa.append(np.repeat(np.linspace(0, L, nr), 3)[iv]); k0 += len(v3)
    V = np.vstack([V] + AV); Fh = np.vstack([Fh] + AF); Uh = np.vstack([Uh] + AU); Nh = np.vstack([Nh] + AN); tone = np.concatenate([tone] + At); layer = np.concatenate([layer, np.zeros(k0 - n0)]); arc = np.concatenate([arc] + Aa)
    w = np.zeros((len(V), len(o))); ang = np.arctan2(V[:, 1], V[:, 0] + .006); ha = np.array([np.arctan2(y, x) for x, y, _ in HC]); z = V[:, 2]; fz = np.interp(-z, [-1.60, -1.52, -1.445, -1.335], [0, 1, 1, 1]); free = sm(1.585, 1.49, z)
    # close the parting to a thin line
    tp = (V[:, 2] > 1.66) & (np.abs(V[:, 1]) < .05) & (np.arange(len(V)) < n0); bx = np.linspace(-.10, .13, 24); gp = np.array([np.percentile(np.abs(V[tp & (np.abs(V[:, 0] - x) < .012), 1]), 4) if (tp & (np.abs(V[:, 0] - x) < .012)).sum() > 8 else 0 for x in bx]); print('parting mm', np.round(gp * 1000, 1)); g_ = np.interp(V[:, 0], bx, gp); w_ = sm(1.60, 1.69, V[:, 2]) * np.exp(-(np.abs(V[:, 1]) / .035) ** 2); V = V.copy(); V[:, 1] -= np.sign(V[:, 1]) * np.minimum(np.abs(V[:, 1]), np.maximum(0, g_ - .0008 + .003 * sm(.045, .095, V[:, 0]))) * w_
    from base import rotm; cp, ct, k_ = [], [], 0; Rz_ = {sg: rotm([1, 0, 0], -sg * np.radians(37)) for sg in (1, -1)}
    def low(p, w_):      # arms down
        q_ = p.copy()
        for s_, sg in (('L', 1), ('R', -1)): c_ = np.array(B['upperarm01.' + s_]['head']); a_ = w_[:, [ix[x] for x in o if x.endswith('.' + s_) and x.startswith(('upperarm', 'lowerarm', 'wrist'))]].sum(1)[:, None]; q_ = q_ * (1 - a_) + ((p - c_) @ Rz_[sg].T + c_) * a_
        return q_
    cp.append(low(jv, wj)); ct.append(tri(jq)); k_ = len(jv)
    for pv, pf, pu, pm in TR_:
        if pm == 'leather' and pv[:, 2].min() > 1.18: ii = tj.query(pv)[1]; cp.append(low(pv, wj[ii])); ct.append(tri(pf) + k_); k_ += len(pv)
    cb = bvh(np.vstack(cp), np.vstack(ct)); d_ = sm(1.545, 1.455, V[:, 2]); ay = np.abs(V[:, 1]); l0 = np.where(V[:, 0] > .012, .096, .128); lim = l0 + .034 * np.tanh(np.maximum(ay - l0, 0) / .05); y2 = np.where(ay > l0, lim, ay); over = np.maximum(0, ay - y2) * d_; side_ = np.where(V[:, 0] + .10 * np.sin(np.round(V[:, 1] * 9)) * 0 > .012, 1., -1.); V = V.copy(); V[:, 1] = np.sign(V[:, 1]) * (ay - over); V[:, 0] += side_ * over * .42; V[:, 2] -= over * .55
    cp.append(low(np.asarray(tv), wt)); ct.append(np.asarray(tri(tq0)) + k_); k_ += len(tv); cb = bvh(np.vstack(cp), np.vstack(ct)); al = np.where((V[:, 2] < 1.57) & (V[:, 2] > 1.0))[0]; mv = np.zeros_like(V); D_ = np.stack([side_, 0 * side_, .45 + 0 * side_], 1); D_ /= np.linalg.norm(D_[0]); ps = np.zeros(len(V))
    for i in al:
        h_ = cb.ray_cast(Vector(V[i] + D_[i] * .35), Vector(-D_[i]), .60)
        if h_[0] is not None: ps[i] = max(0, (np.array(h_[0]) - V[i]) @ D_[i] + .005 + .010 * np.clip(layer[i] / 3, 0, 1))
    raw = ps.copy(); ps = np.minimum(ps, .16); nb = np.where((side_[al][:, None] == side_[al][(q_ := cKDTree(V[al]).query(V[al], k=40)[1])]), q_, np.arange(len(al))[:, None])
    for _ in range(6): a_ = ps[al]; ps[al] = np.maximum(a_[nb].mean(1), raw[al].clip(0, .16) * .995)
    for _ in range(2): ps[al] = ps[al][nb].mean(1) * .5 + ps[al] * .5
    ps = np.maximum(ps, raw.clip(0, .16)) * sm(1.57, 1.50, V[:, 2]); mv = D_ * ps[:, None]
    V = V + mv; aa = np.unwrap(np.r_[ha]); srt = np.argsort(ha); hs = ha[srt]
    for i in range(len(V)):
        a = np.clip(ang[i], hs[0], hs[-1]); b = min(len(hs) - 2, max(0, np.searchsorted(hs, a) - 1)); t = (a - hs[b]) / (hs[b + 1] - hs[b]); t = t * t * (3 - 2 * t)
        zz = np.interp(-z[i], [-HZ_[0], -HZ_[1], -HZ_[2], -HZ_[3]], [0, 1, 2, 3]); zz = np.clip(zz - .5, 0, 2); j = min(int(zz), 1); s = zz - j; s = s * s * (3 - 2 * s)
        for kk, wk in ((srt[b], 1 - t), (srt[b + 1], t)):
            w[i, ix[f'hair{kk}.{j}']] += free[i] * wk * (1 - s); w[i, ix[f'hair{kk}.{j + 1}']] += free[i] * wk * s
        w[i, ix['head']] = 1 - free[i]
    add(V, Fh, 'hair', 'hair', w, Uh, Nh, tone, loose=0.); PL[-1] = np.clip(layer / 3., 0, 1)
    nd = lambda th: (lambda x: (np.floor(x).astype(int) % NCH, (np.floor(x).astype(int) + 1) % NCH, x - np.floor(x)))((th - TH[0]) / (2 * np.pi / NCH))
    a, b, t = nd(sth); w = np.zeros((len(sv), len(o))); zz = np.interp(-sv[:, 2], [-c_ for c_ in CZ], [0, 1, 2, 3]); zb = np.clip(zz - .5, 0, 2); j = np.minimum(zb.astype(int), 1); s = zb - j; s = s * s * (3 - 2 * s); I = np.arange(len(sv))
    for kk, wk in ((a, 1 - t), (b, t)):
        for jj, ws in ((j, 1 - s), (j + 1, s)): np.add.at(w, (I, np.array([ix[f'skirt{x}.{y}'] for x, y in zip(kk, jj)])), wk * ws)
    nz = np.zeros_like(sv); q = np.array(sf); rows = len(sv) // sn; add(sv, sf, 'cloth', 'legs', w, np.c_[suv[:, 0], suv[:, 1]])
    bv, bf = G_['band']; w = skw(bv); w = lap(w, bf, 20, .5); add(bv, bf, 'waist', 'torso', w, np.c_[(np.arctan2(bv[:, 1], bv[:, 0] - .042) + np.pi) * .125, bv[:, 2]])
    lv, lf = G_['tights']; lv = np.asarray(lv, float); lv = lv - fnorm(lv, outw(lv, lf)) * (.0085 * sm(.845, .93, lv[:, 2]))[:, None]; lf = outw(lv, lf); w = skw(lv); [merge(w, f'lowerleg02.{s}', f'lowerleg01.{s}') for s in 'LR']; w = lap(w, lf, 3, .5); zc = lv[:, 2]; sg = np.sign(lv[:, 1]); kx = np.interp(zc, [.561, .942], [.048, .016]); ky = np.interp(zc, [.561, .942], [.137, .094]); add(lv, lf, 'tights', 'legs', w, np.c_[(np.arctan2(lv[:, 1] * sg - ky, lv[:, 0] - kx) + np.pi) * .062, zc])
    bt = pickle.load(open('../boot.pkl', 'rb'))['parts']; an, ba = np.array(B['foot.L']['head']), np.array(B['ball.L']['head'])
    for s, sg in (('L', 1), ('R', -1)):
        for pv, pf, pu, pm in bt:
            p = pv.copy(); wf = sm(.030, -.030, (p[:, 2] - .152) - .42 * (p[:, 0] - .03)); wb = sm(.070, .115, p[:, 0]) * sm(.085, .06, p[:, 2]) * (p[:, 0] > .06)
            if pm in ('sole',): wf[:] = 1
            if pm == 'heel': wf[:] = 1; wb[:] = 0
            if pm == 'metal': wf[:] = wf.mean(); wb[:] = 0
            w = np.zeros((len(p), len(o))); w[:, ix['lowerleg01.' + s]] = 1 - wf; w[:, ix['foot.' + s]] = wf * (1 - wb); w[:, ix['ball.' + s]] = wf * wb; p = p * [1, sg, 1]; f_ = pf if sg > 0 else [list(x)[::-1] for x in pf]; add(p, f_, dict(leather='boot', seam='bseam', heel='sole').get(pm, pm), 'legs', w, None if pu is None else pu + [0, 0])
    N_ = np.vstack(PN); N_[np.linalg.norm(N_, axis=1) < .5] = [0, 0, 1]
    M = dict(v=np.vstack(PV), f=np.vstack(PF), n=N_, uv=np.vstack(PU), mat=np.concatenate(PM), grp=np.concatenate(PG), W=np.vstack(PW), tone=np.concatenate(PT), layer=np.concatenate(PL), morph={k: np.vstack(m) for k, m in MO.items()}, o=o, B={n: B[n] for n in o})
    return M
import cv2
def top4(W): I = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, I, 1); return I.astype(np.uint8), w / w.sum(1, keepdims=True)
if __name__ == '__main__':
    t = time.time(); M = build(); M['wi'], M['ww'] = top4(M.pop('W')); pickle.dump(M, open('../her0.pkl', 'wb')); print('verts', len(M['v']), 'tris', len(M['f']), 'bones', len(M['o']), round(time.time() - t, 1))
    for i, n in enumerate(MATS): q = M['mat'][M['f'][:, 0]] == i; print(n, q.sum(), end='  ')
