"""The dogs as the film needs them: the game's body and gallop, a new head whose jaw opens, teeth, wet fur, the neck carried low."""
from gear import *
TOPS, FUR = {}, {}
def rot(ax, a): return np.array(Matrix.Rotation(a, 3, Vector(ax)))
def turn(M, p, R): A = M.copy(); A[:, :3] = R @ M[:, :3]; A[:, 3] = R @ (M[:, 3] - p) + p; return A
def low(h, bones):
    """a running dog drops its head; and the jaw works as it breathes"""
    n = [b['n'] for b in bones]; H = np.array([b['h'] for b in bones]); iN, iH, iJ, iS = [n.index(k) for k in ('neck', 'head', 'jaw', 'spine2')]; out = []; last = None; X = [np.array(a[1], float).reshape(-1, 3, 4) for a in h]; at = lambda M, i, p: M[i][:, :3] @ p + M[i][:, 3]; v = [np.linalg.norm(X[min(i + 3, len(X) - 1)][iS][:, 3] - X[max(i - 3, 0)][iS][:, 3]) * 10 for i in range(len(X))]
    for i, (a, M) in enumerate(zip(h, X)):
        run = min(1, np.mean(v[max(0, i - 12):i + 12]) / 3.); pn, ph = at(M, iN, H[iN]), at(M, iH, H[iH]); d = (ph - pn) / np.linalg.norm(ph - pn); side = M[iS][:, 0] / np.linalg.norm(M[iS][:, 0]); th = max(0, math.asin(np.clip(d[1], -1, 1)) - math.radians(16)) * .85 * run; R = rot(side, th)
        if (R @ d)[1] > d[1]: R = R.T; th = -th
        for k in (iN, iH, iJ): M[k] = turn(M[k], pn, R)
        q = rot(side, -th * .85)
        for k in (iH, iJ): M[k] = turn(M[k], at(M, iN, H[iH]), q)
        gape = run * (.36 + .10 * math.sin(i / 60 * 6.283 * 2.6)) + (1 - run) * .03; M[iJ] = turn(M[iJ], at(M, iH, H[iJ]), rot(M[iH][:, 0] / np.linalg.norm(M[iH][:, 0]), gape)); out.append((a[0], M.reshape(-1), a[2], a[3]))
    return out
def heads():
    if TOPS and TOPS['up'].users >= 0 and TOPS['up'].name in bpy.data.meshes: return TOPS
    hide, gum, tooth, nose, tong = paint('hide', (.012, .010, .009), .95), paint('gum', (.045, .012, .013), .25, coat=.6), paint('tooth', (.50, .44, .32), .22, coat=.5), paint('nose', (.006, .006, .007), .18, coat=.8), paint('tongue', (.12, .035, .038), .3, coat=.6)
    u = Shape('up'); u.ball((0, .834, .490), (.063, .055, .078), hide); u.ball((0, .800, .455), (.060, .060, .060), hide)
    for i in (-1, 1): u.ball((i * .036, .806, .505), (.034, .040, .050), hide).ball((i * .024, .852, .542), (.021, .018, .030), hide).ball((i * .018, .797, .600), (.0145, .016, .056), hide).ball((i * .013, .797, .645), (.013, .015, .022), hide)
    u.ball((0, .820, .568), (.032, .029, .050), hide).ball((0, .815, .620), (.0265, .023, .050), hide).ball((0, .813, .658), (.021, .019, .019), hide)
    for i in (-1, 1): e = Matrix.Rotation(-i * .22, 4, 'Z') @ Matrix.Rotation(-.18, 4, 'X'); g = bmesh.ops.create_cone(u.bm, cap_ends=True, segments=20, radius1=.027, radius2=.004, depth=.095)['verts']; u.put(g, Matrix.Translation((i * .046, .912, .462)) @ e @ Matrix.Diagonal((1, 1, .42, 1)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'), hide)
    u.shell(.0036, 5); u.mats.append(gum)
    for f in u.bm.faces:
        c = f.calc_center_median()
        if f.normal.y < -.35 and c.z > .53 and abs(c.x) < .021: f.material_index = 1
    F = Shape('jaw'); F.ball((0, .776, .515), (.032, .017, .045), hide).ball((0, .771, .570), (.025, .0145, .055), hide).ball((0, .769, .625), (.0195, .0125, .040), hide).ball((0, .771, .652), (.0155, .012, .012), hide); F.shell(.0032, 4); F.mats.append(gum)
    for f in F.bm.faces:
        c = f.calc_center_median()
        if f.normal.y > .45 and c.z > .52: f.material_index = 1
    U = [[v.co[:] for v in f.verts] for f in u.bm.faces]; J_ = [[v.co[:] for v in f.verts] for f in F.bm.faces]; TOPS['skinU'] = [(np.array(q)) for q, f in zip(U, u.bm.faces) if f.material_index == 0]; TOPS['skinJ'] = [np.array(q) for q, f in zip(J_, F.bm.faces) if f.material_index == 0]
    u.ball((0, .824, .677), (.0145, .0115, .010), nose)
    for i in (-1, 1):
        u.rod((i * .0155, .793, .646), (i * .0165, .765, .652), .0052, tooth, .0006); F.rod((i * .0125, .777, .638), (i * .0135, .804, .645), .0046, tooth, .0006)
        for k, z in enumerate((.626, .608, .589, .569)): u.rod((i * (.0185 + k * .0012), .789, z), (i * (.0185 + k * .0012), .776 - .002 * (k > 1), z + .001), .0042 + k * .0006, tooth, .0010, 8); F.rod((i * (.0155 + k * .0014), .779, z - .008), (i * (.0155 + k * .0014), .791, z - .007), .0038 + k * .0006, tooth, .0010, 8)
        for k in (0, 1): u.rod((i * (.0035 + k * .0062), .792, .664 - k * .003), (i * (.0035 + k * .0062), .780, .666 - k * .003), .0030, tooth, .0012, 8); F.rod((i * (.003 + k * .005), .779, .655 - k * .003), (i * (.003 + k * .005), .789, .657 - k * .003), .0026, tooth, .0010, 8)
    F.ball((0, .785, .595), (.0135, .0042, .055), tong); TOPS['up'], TOPS['jaw'] = u.done(), F.done(); return TOPS
def fur(o, ao, root, n=40000, seed=2):
    m, bones, si, sw = body(2); R = np.random.default_rng(seed); nm = [b['n'] for b in bones]; H = {b['n']: np.array(b['h']) for b in bones}; P = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', P); P = P.reshape(-1, 3).astype(float); dom = si[np.arange(len(si)), sw.argmax(1)]; I = np.empty(len(m.loops), np.int32); m.loops.foreach_get('vertex_index', I); I = I.reshape(-1, 3); gone = np.isin(dom, [nm.index('head'), nm.index('jaw')]) | ((P[:, 1] > .885) & (P[:, 2] > .40)); nv = np.empty(len(P) * 3, np.float32); m.vertices.foreach_get('normal', nv); nv = nv.reshape(-1, 3); fat = np.where(dom == nm.index('neck'), .013, np.where(dom == nm.index('spine2'), .008, 0.)) * np.clip((.47 - P[:, 2]) / .05, .2, 1); P += nv * fat[:, None]
    o.data.vertices.foreach_set('co', P.astype(np.float32).reshape(-1)); cut(o, gone); I = I[~gone[I].any(1)]; tr = P[I]; g0 = [dom[I[:, 0]], I[:, 0]]; T = heads(); quad = lambda L: np.array([t for q in L for t in ([q[0], q[1], q[2]], [q[0], q[2], q[3]]) if len(q) == 4] + [q for q in L if len(q) == 3]); hu, hj = quad(T['skinU']), quad(T['skinJ']); A = np.concatenate([tr, hu, hj]); bone = np.concatenate([g0[0], np.full(len(hu), nm.index('head')), np.full(len(hj), nm.index('jaw'))]); src = np.concatenate([g0[1], np.full(len(hu) + len(hj), -1)])
    X = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]); ar = np.linalg.norm(X, axis=1); N_ = X / np.maximum(ar, 1e-12)[:, None]; C = A.mean(1); names = np.array(nm)[bone]; hd = np.isin(names, ['head', 'jaw']); mid = np.where(hd[:, None], [0, .80, .56], 0); 
    if len(tr): f = np.sign((N_[:len(tr)] * nv[I[:, 0]]).sum(1)); N_[:len(tr)] *= np.where(f == 0, 1, f)[:, None]
    leg = np.array([k[:3] in ('flo', 'fpa', 'hlo', 'hme', 'hpa') for k in names]); up = np.array([k[:3] in ('fup', 'hup', 'sca') for k in names]); tail = np.char.startswith(names, 'tail'); neck = names == 'neck'; ear = hd & (C[:, 1] > .885); muz = hd & (C[:, 2] > .55)
    ln = np.full(len(A), .024); ln[neck] = .036; ln[up] = .017; ln[leg] = .008; ln[tail] = .034; ln[hd] = .013; ln[muz] = .0045; ln[ear] = .006; ln[(names == 'spine2') & (C[:, 1] > .62)] = .034; belly = ~leg & ~hd & (N_[:, 1] < -.5); ln[belly] = .016; D = np.tile([0., -.35, -1.], (len(A), 1)); D[neck] = [0, -.75, -.8]; D[leg | tail] = [0, -1, -.15]; D[up] = [0, -.9, -.45]; D[hd] = [0, .05, -1]; D[ear] = [0, 1, -.1]
    # no parting where one region ends and the next begins
    D /= np.linalg.norm(D, axis=1)[:, None]; from mathutils.kdtree import KDTree; kd = KDTree(len(C)); [kd.insert(c, i) for i, c in enumerate(C)]; kd.balance(); same = hd * 2 + (leg | up); sm = []
    for i in range(len(C)): q = [j for _, j, e in kd.find_n(C[i], 26) if e < .05 and same[j] == same[i]]; sm.append((D[q].mean(0), ln[q].mean(), N_[q].mean(0)))
    D, ln, Ns = np.array([x[0] for x in sm]), np.array([x[1] for x in sm]), np.array([x[2] for x in sm]); Ns /= np.maximum(np.linalg.norm(Ns, axis=1), 1e-6)[:, None]; N_ = np.where(((Ns * N_).sum(1) > .3)[:, None], Ns, N_)
    w = ar * np.where(muz, 5, np.where(hd, 3, np.where(leg, 1.3, 1.))); f = R.choice(len(A), n, p=w / w.sum()); u = R.random((n, 2)); fl = u.sum(1) > 1; u[fl] = 1 - u[fl]; p = A[f, 0] + (A[f, 1] - A[f, 0]) * u[:, :1] + (A[f, 2] - A[f, 0]) * u[:, 1:]; nn = N_[f]; d = D[f] + R.normal(0, .16, (n, 3)); d -= nn * (d * nn).sum(1, keepdims=True); d /= np.maximum(np.linalg.norm(d, axis=1), 1e-5)[:, None]; clump = np.sin(p[:, 0] * 170 + p[:, 2] * 60) * np.sin(p[:, 1] * 150 + p[:, 2] * 110); L = ln[f] * (.55 + .6 * R.random(n)) * (1 + .25 * clump); K = 5; S = np.zeros((n, K, 3))
    for k in range(K): t = k / (K - 1); S[:, k] = p + d * (L * t)[:, None] + nn * (L * (.62 * t - .40 * t * t) - .0008)[:, None] + np.array([0, -1, 0]) * (L * .10 * t * t)[:, None]
    V_ = S.reshape(-1, 3); e0 = (np.arange(n)[:, None] * K + np.arange(K - 1)).reshape(-1); me = bpy.data.meshes.new('fur'); me.vertices.add(len(V_)); me.vertices.foreach_set('co', V_.astype(np.float32).reshape(-1)); me.edges.add(len(e0)); me.edges.foreach_set('vertices', np.column_stack([e0, e0 + 1]).astype(np.int32).reshape(-1)); me.update(); ob = new('fur', me, root); sh = np.clip(.35 + .25 * clump + .5 * (R.random(n) - .5), 0, 1) * np.where(muz[f], .4, 1); t = me.attributes.new('strand', 'FLOAT', 'POINT'); t.data.foreach_set('value', np.repeat(sh, K).astype(np.float32)); t = me.attributes.new('thick', 'FLOAT', 'POINT'); t.data.foreach_set('value', (np.tile(np.linspace(1, .15, K), n) * np.repeat(np.where(hd[f], .00042, .00078), K)).astype(np.float32))
    sv = src[f]; B = np.where(sv[:, None] >= 0, si[sv], bone[f][:, None]); Wt = np.where(sv[:, None] >= 0, sw[sv], np.array([1., 0, 0, 0]))
    for b in np.unique(B):
        x = np.where(B == b, Wt, 0).sum(1); q = np.round(x * 20).astype(int)
        if not (q > 0).any(): continue
        g = ob.vertex_groups.new(name=nm[b])
        for z in np.unique(q[q > 0]): g.add((np.nonzero(q == z)[0][:, None] * K + np.arange(K)).reshape(-1).tolist(), float(z / 20), 'REPLACE')
    return strands(ob, ao, root, (.034, .026, .021), .32, .12)
def dress(take, q):
    T = heads(); root = take.root; q['hair'] = fur(q['o'], q['arm'], root); q['o'].data.materials[0] = paint('hide', (.012, .010, .009), .95)
    for k, b in (('up', 'head'), ('jaw', 'jaw')): o = new('dog_' + k, T[k], q['arm']); o.parent_type = 'BONE'; o.parent_bone = b; h = q['h'][q['names'].index(b)]; o.matrix_parent_inverse = Matrix(); o.location = (-h[0], -h[1] - .05, -h[2]); q['parts'] = q.get('parts', []) + [o]
PRE[2] = low; POST[2] = dress
