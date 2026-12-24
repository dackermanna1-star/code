"""MakeHuman CC0 base mesh -> clothed, skinned, decimated pedestrians + posed first-person hands. people.bin"""
import numpy as np, json, os, sys, bpy, bmesh, gzip, struct, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
R = os.environ.get('RAW', '/tmp/claude-0/s/802124868758/scratchpad/raw')+'/mh'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game', 'data')
V0, G, g = [], collections.defaultdict(list), None
for l in open(R+'/base.obj'):
    if l[:2] == 'v ': V0.append([float(q) for q in l.split()[1:4]])
    elif l[:2] == 'g ': g = l[2:].strip()
    elif l[:2] == 'f ': G[g].append([int(q.split('/')[0])-1 for q in l.split()[1:]])
V0 = np.array(V0); rig = json.load(open(R+'/rig.json')); W = json.load(open(R+'/w.json'))['weights']; NV = len(V0)
def target(n):
    D = np.zeros((NV, 3))
    for l in open(f'{R}/t/{n}'):
        if l[0] != '#' and l.strip(): a = l.split(); D[int(a[0])] = [float(q) for q in a[1:4]]
    return D
BONES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']; PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15]
HEAD = dict(pelvis='root', spine='spine04', chest='spine02', neck='neck01', head='head', armL='upperarm01.L', foreL='lowerarm01.L', handL='wrist.L', armR='upperarm01.R', foreR='lowerarm01.R', handR='wrist.R', thighL='upperleg01.L', shinL='lowerleg01.L', footL='foot.L', thighR='upperleg01.R', shinR='lowerleg01.R', footR='foot.R')
def mapb(b):
    while b:
        s = b[-1] if b[-2:] in ('.L', '.R') else ''; n = b.split('.')[0]
        for k, v in (('upperarm', 'arm'), ('lowerarm', 'fore'), ('wrist', 'hand'), ('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot')):
            if n.startswith(k): return v+s
        if n in ('head',): return 'head'
        if n.startswith('neck'): return 'neck'
        if n.startswith(('clavicle', 'shoulder', 'breast', 'spine01', 'spine02')): return 'chest'
        if n.startswith(('spine03', 'spine04')): return 'spine'
        if n.startswith(('root', 'pelvis', 'spine05')): return 'pelvis'
        b = rig['bones'][b]['parent']
    return 'pelvis'
WM = np.zeros((NV, len(BONES)))
for b, l in W.items():
    k = BONES.index(mapb(b))
    for i, w in l: WM[i, k] += w
WM /= np.maximum(WM.sum(1, keepdims=True), 1e-9)
jp = lambda V, n: V[rig['joints'][n]].mean(0); bh = lambda V, b: jp(V, rig['bones'][b]['head']); bt = lambda V, b: jp(V, rig['bones'][b]['tail'])
lips = np.zeros(NV)
for b in W:
    if b.startswith('oris'): 
        for i, w in W[b]: lips[i] += w
def used(F): return np.unique(np.concatenate([np.array(f) for f in F]))
def normals(V, F):
    N = np.zeros_like(V)
    for f in F: a, b, c = V[f[0]], V[f[1]], V[f[2]]; n = np.cross(b-a, c-a); N[f] += n
    return N/np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def smooth(V, F, it, sel=None, k=.5):
    nb = collections.defaultdict(set)
    for f in F:
        for i in range(len(f)): nb[f[i]].add(f[i-1]); nb[f[i-1]].add(f[i])
    ids = [i for i in nb if sel is None or sel[i]]; V = V.copy()
    for _ in range(it):
        U = V.copy()
        for i in ids: U[i] = V[i]*(1-k)+V[list(nb[i])].mean(0)*k
        V = U
    return V
def noise(P, s, seed): 
    r = np.random.default_rng(seed); o = 0
    for i in range(5): d = r.normal(size=3); d /= np.linalg.norm(d); d[1] *= 2.2; o = o+np.sin(P@d*s*(1+.4*i)+r.uniform(0, 6))
    return o/5
def build(var):
    V = V0.copy()
    for n, w in var['t'].items(): V += target(n)*w
    top = V[used(G['body'])][:, 1].max(); ank = bh(V, 'foot.L')[1]; hipy = bh(V, 'upperleg01.L')[1]; waist = bh(V, 'spine04')[1]; wr = bh(V, 'wrist.L'); neck = bh(V, 'neck01'); hd = bh(V, 'head'); kn = bh(V, 'lowerleg01.L')[1]; el = bh(V, 'lowerarm01.L')
    parts = []                                       # (verts, faces, part id, weights, tint)
    B = G['body']; ctr = lambda V, F: np.array([V[f].mean(0) for f in F]); c = ctr(V, B); wf = np.array([WM[f].mean(0) for f in B])
    hands = (wf[:, BONES.index('handL')]+wf[:, BONES.index('handR')]) > .35; headf = (wf[:, 4]+wf[:, 3]) > .4
    skin = [f for f, a, b, y in zip(B, hands, headf, c) if a or (b and y[1] > neck[1]-.35)]
    if var.get('sleeve') == 'short': skin += [f for f, a, y in zip(B, hands, wf) if not a and (y[6]+y[9]) > .3]
    tint = np.ones((NV, 3)); eye = V[used(G['helper-l-eye'])].mean(0); fr = V[:, 2] > hd[2]+.2
    tint = tint*(1-np.clip(lips*1.4, 0, 1)[:, None]*np.array([.12, .42, .38])*(fr & (V[:, 1] < eye[1]-.45))[:, None])
    for s in (-1, 1):                                # brows and lash line
        u = (V[:, 0]*s-abs(eye[0]))/.21; y = V[:, 1]-(eye[1]+.215-.03*u*u); tint[(np.abs(u) < 1.0) & (np.abs(y) < .045) & fr] = var.get('brow', .32); y = V[:, 1]-(eye[1]+.085-.06*u*u); tint[(np.abs(u) < .8) & (np.abs(y) < .022) & fr] = .45
    parts.append((V, skin, 0, WM, tint))
    for e in ('helper-l-eye', 'helper-r-eye'):
        ids = used(G[e]); cc = V[ids].mean(0); r = np.linalg.norm(V[ids]-cc, axis=1).max(); q = np.ones((NV, 3))*.92; d = (V-cc)/r; a = d[:, 2]; q[a > .84] = var.get('iris', (.22, .3, .28)); q[a > .955] = .02; w = np.zeros_like(WM); w[:, 4] = 1; parts.append((V, G[e], 5, w, q))
    T = [f for f in G['helper-tights']]; ct = ctr(V, T); wt = np.array([WM[f].mean(0) for f in T]); arm = wt[:, 5:11].sum(1) > .5
    # trousers / skirt
    P = [f for f, y, a in zip(T, ct, arm) if ank+.02 < y[1] < waist+.15 and not a]; Nt = normals(V, T); leg = np.clip((hipy-V[:, 1])/(hipy-ank), 0, 1)
    if var.get('skirt'):
        S = [f for f in G['helper-skirt'] if V[f][:, 1].mean() > (kn-.4 if var['skirt'] == 'long' else kn+.7)]; Q = V+normals(V, G['helper-skirt'])*.08; w2 = WM.copy(); parts.append((smooth(Q, S, 2), S, 2, w2, np.ones((NV, 3)))); infl = .02
    else: infl = var.get('baggy', .11)
    Q = smooth(V, P, 3); Q = Q+normals(Q, P)*(infl*(1+.5*leg)+.045*noise(V, 2.6, 1)*(leg > .1)*(.35+leg))[:, None]
    parts.append((Q, P, 2 if not var.get('skirt') else 6, WM, 1-.10*np.clip(noise(V, 2.6, 1), 0, 1)[:, None]*np.ones(3)))
    # top: shirt or jacket, hem below the waist
    hem = var.get('hem', .55); Sf = [f for f, y, a in zip(T, ct, arm) if a and (var.get('sleeve') != 'short' or np.linalg.norm(y*[1, 1, 1]-[np.sign(y[0])*el[0], el[1], el[2]]) > .0 and abs(y[0]) < abs(el[0])-.1) or (not a and y[1] > hipy-hem)]
    th = var.get('top', .16); Q = smooth(V, Sf, var.get('ts', 5)); wr_ = noise(V, 2.2, 4); body = np.clip((V[:, 1]-hipy)/(neck[1]-hipy), 0, 1); Q = Q+normals(Q, Sf)*(th*(1+.55*(1-body)*(WM[:, 5:11].sum(1) < .5))+.06*wr_*th/.16*(.4+WM[:, 5:11].sum(1)))[:, None]
    parts.append((Q, Sf, 1, WM, 1-.16*np.clip(wr_, 0, 1)[:, None]*np.ones(3)))
    if var.get('hood'):                              # hood lying on the shoulders
        A = np.linspace(-2.5, 2.5, 13); vs, fs = [], []; n0 = neck+np.array([0, .45, -.10])
        for i, a in enumerate(A):
            for k in range(8): b = k/8*2*np.pi; rr = .95+.33*np.cos(b); lift = .30*np.sin(b)+.12*np.cos(a); vs.append(n0+np.array([np.sin(a)*rr*.92, lift-.30*(abs(a)/2.5)**3, -np.cos(a)*rr*.95]))
        for i in range(12):
            for k in range(8): fs.append([i*8+k, (i+1)*8+k, (i+1)*8+(k+1) % 8, i*8+(k+1) % 8])
        w = np.zeros((len(vs), len(BONES))); w[:, 2] = 1; parts.append((np.array(vs), fs, 1, w, np.ones((len(vs), 3))*.92))
    # shoes from the foot skin
    F = [f for f, y in zip(B, c) if y[1] < ank+.32]; sel = V[:, 1] < ank+.4; Q = smooth(V, F, 45, sel, .6); Q = Q+normals(Q, F)*.10; floor = V[used(B)][:, 1].min()-.16; Q[:, 1] = np.where(Q[:, 1] < floor+.42, np.maximum(floor, floor+(Q[:, 1]-floor)*.35), Q[:, 1]); Q[:, 2] += np.where(Q[:, 2] > V[used(F)][:, 2].mean(), .06, -.03)*sel
    tn = np.ones((NV, 3)); tn[Q[:, 1] < floor+.17] = 2.2 if var.get('sole', 1) else .5; parts.append((Q, F, 3, WM, tn))
    # hair
    hs = var.get('hair', 'short'); hw = np.zeros((NV, len(BONES))); hw[:, 4] = 1
    if hs != 'none':
        if hs == 'long':                             # curtain of hair falling to the shoulders behind the ears
            n, m = 19, 7; vs, fs = [], []; hc = np.array([0, 0, hd[2]+.10])
            for r_ in range(m):
                q = r_/(m-1); y = eye[1]+.75-q*(eye[1]+.75-neck[1]+.35)
                for k_ in range(n):
                    a = (-1+2*k_/(n-1))*np.radians(112); wv = 1+.035*np.sin(a*17+q*3)+.03*np.sin(a*9-q*4); rx, rz = (.90+.12*q)*wv, (1.06-.22*q*q)*wv; vs.append(hc+np.array([np.sin(a)*rx, y-hc[1], -np.cos(a)*rz+(.0 if abs(a) < 1.4 else .10)]))
            for r_ in range(m-1):
                for k_ in range(n-1): a_, b_ = r_*n+k_, r_*n+k_+1; fs.append([a_, b_, b_+n, a_+n]); fs.append([a_, a_+n, b_+n, b_])
            w = np.zeros((len(vs), len(BONES))); w[:, 4] = .75; w[:, 2] = .25; tq = np.ones((len(vs), 3))*(.82+.18*np.abs(np.sin(np.arange(len(vs))*2.4)))[:, None]; parts.append((np.array(vs), fs, 4, w, tq)); hs = 'bob'
        if True:
            H = [f for f, a, y in zip(B, headf, c) if a and (y[1] > eye[1]+.62 or (y[1] > eye[1]-(.45 if hs == 'short' else .8) and y[2] < hd[2]+(.28 if y[1] > eye[1]-.1 else .05)))]
            Q = smooth(V, H, 6); Q = Q+normals(Q, H)*((.12 if hs == 'short' else .26)+.03*noise(V, 11, 3)+.12*np.clip((V[:, 1]-eye[1]-.6)/.8, 0, 1))[:, None]
        parts.append((Q, H, 4, hw, 1-.22*np.clip(noise(V, 14, 9), 0, 1)[:, None]*np.ones(3)))
    if var.get('hat'):
        hc = np.array([0, eye[1]+.30, hd[2]+.38]); r = np.array([.88, 1.12, 1.06]); vs, fs = [], []; n = 18; rings = [(1.0, 0), (1.02, .18), (1.0, .4), (.86, .72), (.55, .93), (.02, 1.0)]
        for a, h in rings:
            for k in range(n): t = 2*np.pi*k/n; vs.append(hc+np.array([np.cos(t)*a, h*.98, np.sin(t)*a])*r)
        for i in range(len(rings)-1):
            for k in range(n): fs.append([i*n+k, (i+1)*n+k, (i+1)*n+(k+1) % n, i*n+(k+1) % n])
        tn = np.ones((len(vs), 3)); tn[:n*2] = .8
        if var['hat'] == 'cap':
            b0 = len(vs); m = 9
            for q, e in ((0, 0), (1, .9)):
                for k in range(m): t = np.pi*(.5+(k/(m-1)-.5)*.86); vs.append(hc+np.array([np.cos(t)*(.90+.02*q), .10-.16*q, np.sin(t)*1.08+e*np.sin(t)**2]))
            for k in range(m-1): fs.append([b0+k, b0+k+1, b0+m+k+1, b0+m+k]); fs.append([b0+k, b0+m+k, b0+m+k+1, b0+k+1])
            tn = np.vstack([tn, np.ones((2*m, 3))*.8])
        w = np.zeros((len(vs), len(BONES))); w[:, 4] = 1; parts.append((np.array(vs), fs, 7, w, tn))
    J = np.array([bh(V, HEAD[b]) for b in BONES]); floor_ = floor
    return parts, J, floor_
def reduce(P, ratio):
    V, F, pid, Wt, T = P; ids = used(F); re = np.full(len(V), -1); re[ids] = np.arange(len(ids)); me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in V[ids]], [], [[int(re[i]) for i in f] for f in F]); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    if ratio < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_symmetry = False
    t = o.modifiers.new('t', 'TRIANGULATE'); dg = bpy.context.evaluated_depsgraph_get(); e = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); n = len(e.vertices); X = np.zeros(n*3); e.vertices.foreach_get('co', X); X = X.reshape(-1, 3); N = np.zeros(n*3); e.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); I = np.zeros(len(e.polygons)*3, int); e.polygons.foreach_get('vertices', I)
    from scipy.spatial import cKDTree
    _, k = cKDTree(V[ids]).query(X); k = ids[k]; bpy.data.objects.remove(o); return X, N, I.reshape(-1, 3), Wt[k], np.full(n, pid), T[k]
def pack(parts, J, fl, tris):
    size = [sum(len(f)-2 for f in p[1]) for p in parts]; share = {0: .36, 5: .04, 1: .22, 2: .13, 6: .08, 3: .09, 4: .12, 7: .06}; A = [reduce(p, min(1, tris*share[p[2]]/s)) for p, s in zip(parts, size)]
    off = 0; I = []
    for a in A: I.append(a[2]+off); off += len(a[0])
    X = np.vstack([a[0] for a in A]); X = (X-[0, fl, 0])*.1; Wt = np.vstack([a[3] for a in A]); top = np.argsort(-Wt, 1)[:, :3]; w = np.take_along_axis(Wt, top, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    return dict(P=X, N=np.vstack([a[1] for a in A]), I=np.vstack(I), J=(J-[0, fl, 0])*.1, B=top, W=w, K=np.concatenate([a[4] for a in A]), T=np.vstack([a[5] for a in A]))
Vv = [dict(n='m1', t={'caucasian-male-young': 1, 'u-male-young-averagemuscle-minweight': .3}, top=.24, ts=8, hood=1, hair='short', hem=.9, baggy=.10),
      dict(n='f1', t={'caucasian-female-young': 1, 'u-female-young-averagemuscle-minweight': .3}, top=.13, hair='long', hem=.4, baggy=.045),
      dict(n='m2', t={'african-male-young': 1, 'u-male-young-maxmuscle-averageweight': .35}, top=.18, hair='short', hem=.75, baggy=.13, iris=(.12, .07, .04)),
      dict(n='f2', t={'asian-female-young': 1}, top=.26, ts=9, hood=1, hair='long', hem=1.9, baggy=.05, iris=(.1, .06, .04)),
      dict(n='m3', t={'caucasian-male-old': 1, 'u-male-old-averagemuscle-maxweight': .55}, top=.20, ts=7, hair='none', hat='cap', hem=.7, baggy=.14, brow=.55),
      dict(n='f3', t={'african-female-young': 1, 'u-female-young-averagemuscle-maxweight': .35}, top=.15, hair='bob', skirt='long', hem=.3, iris=(.12, .07, .04)),
      dict(n='m4', t={'asian-male-young': 1}, top=.14, sleeve='short', hair='bob', hem=.7, baggy=.12, iris=(.1, .06, .04)),
      dict(n='f4', t={'caucasian-female-old': 1, 'u-female-old-averagemuscle-maxweight': .4}, top=.22, ts=8, hat='beanie', hair='bob', hem=1.2, baggy=.07, brow=.6)]
# ---- first-person hands, posed with the full finger rig
def rot(ax, a):
    ax = ax/np.linalg.norm(ax); c, s = np.cos(a), np.sin(a); x, y, z = ax; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3)*c+s*K+(1-c)*np.outer(ax, ax)
def hand(curl, thumb, spread=0):
    V = V0+target('caucasian-male-young'); s = '.L'; wr = bh(V, 'wrist'+s); k = [bh(V, f'finger{i}-1{s}') for i in range(2, 6)]; tip = bt(V, 'finger3-3'+s); fd = k[1]-wr; fd /= np.linalg.norm(fd); ac = k[0]-k[3]; ac -= fd*(ac@fd); ac /= np.linalg.norm(ac); up = np.cross(ac, fd)
    if up[1] < 0: up = -up                           # back of the hand
    M = {}; chain = lambda b: rig['bones'][b]['parent']
    def loc(b):
        n = b.split('.')[0]
        if n.startswith('finger') and b.endswith(s):
            f, j = int(n[6]), int(n[8])
            if f == 1: r = rot(ac, -thumb[1]*(1 if j > 1 else .4)*(1)) @ rot(up, thumb[0] if j == 1 else thumb[2]); return r
            c = curl[f-2][j-1] if hasattr(curl[0], '__len__') else curl[j-1]
            r = rot(ac, c*SG)
            if j == 1: r = rot(up, spread*(f-3.5)) @ r
            return r
        return np.eye(3)
    v = bt(V, 'finger3-3'+s)-bh(V, 'finger3-1'+s); SG = 1 if (rot(ac, .5)@v)@up < v@up else -1
    def glob(b):
        if b in M: return M[b]
        p = chain(b); h = bh(V, b)
        if p is None: M[b] = (np.eye(3), h, h); return M[b]
        Rp, hp, rp = glob(p); hh = Rp@(h-rp)+hp; M[b] = (Rp@loc(b), hh, h); return M[b]
    P = np.zeros_like(V); sw = np.zeros(NV)
    for b, l in W.items():
        R_, h, r = glob(b); ix = np.array([i for i, _ in l], int); w = np.array([q for _, q in l])
        if len(ix) == 0: continue
        P[ix] += w[:, None]*((V[ix]-r)@R_.T+h); sw[ix] += w
    P = np.where(sw[:, None] > 0, P/np.maximum(sw, 1e-9)[:, None], V)
    Fr = np.array([ac, up, -fd]); out = []; X = (P-wr)@Fr.T*.1; hi, fi = BONES.index('handL'), BONES.index('foreL')
    F = [f for f in G['body'] if WM[f][:, hi].mean() > .3]; F2 = [f for f in G['helper-tights'] if WM[f][:, fi].mean()+WM[f][:, hi].mean() > .55]; S = smooth(X, F2, 4); S = S+normals(S, F2)*.009+0; S += normals(S, F2)*(.003*noise(V, 4, 2))[:, None]
    nail = np.ones((NV, 3)); w0 = np.zeros((NV, len(BONES))); w0[:, 0] = 1; a = reduce((X, F, 0, w0, nail), .8); b = reduce((S, F2, 1, w0, nail), .9); o = len(a[0])
    return dict(P=np.vstack([a[0], b[0]]), N=np.vstack([a[1], b[1]]), I=np.vstack([a[2], b[2]+o]), K=np.r_[a[4], b[4]])
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); ar = collections.defaultdict(list); meta = dict(bones=BONES, par=PAR, people=[], hands={}); nv = ni = 0
    def put(d, full=True):
        global nv, ni
        lo = d['P'].min(0); s = np.maximum(d['P'].max(0)-lo, 1e-5); ar['P'].append(np.round((d['P']-lo)/s*65535).astype(np.uint16)); ar['N'].append(np.round(d['N']*127).astype(np.int8)); ar['K'].append(d['K'].astype(np.uint8)); ar['I'].append(d['I'].ravel().astype(np.uint16)); n = len(d['P'])
        ar['B'].append(d['B'].astype(np.uint8) if full else np.zeros((n, 3), np.uint8)); ar['W'].append(np.round(d['W']*255).astype(np.uint8) if full else np.zeros((n, 3), np.uint8)); ar['T'].append(np.clip(d['T']*110, 0, 255).astype(np.uint8) if full else np.full((n, 3), 110, np.uint8))
        e = dict(v=[nv, n], i=[ni, d['I'].size], lo=lo.round(5).tolist(), s=s.round(5).tolist()); nv += n; ni += d['I'].size; return e
    prev = []
    for v in Vv:
        parts, J, fl = build(v); L = [pack(parts, J, fl, t) for t in (6500, 1100)]; meta['people'].append(dict(n=v['n'], J=L[0]['J'].round(4).tolist(), lod=[put(l) for l in L], h=round(float(L[0]['P'][:, 1].max()), 3))); prev.append(L[0]); print(v['n'], [len(l['I']) for l in L], 'height', round(float(L[0]['P'][:, 1].max()), 2), flush=True)
    H = dict(grip=hand([1.0, 1.25, .8], (.25, .5, .35)), flat=hand([.22, .28, .2], (-.15, .1, 0), .05), phone=hand([[.55, .75, .5], [.6, .85, .6], [.65, .9, .6], [.7, .95, .6]], (.0, .25, .15)), point=hand([[.1, .15, .1], [.95, 1.3, .8], [1.05, 1.35, .8], [1.1, 1.35, .8]], (.25, .45, .4)))
    for k, h in H.items(): meta['hands'][k] = put(h, False); prev.append(h); print(k, len(h['I']))
    head = dict(meta=meta, arrays={}); body = b''
    for k in 'PNKIBWT':
        a = np.concatenate(ar[k]); a = np.ascontiguousarray(a.T if a.ndim > 1 else a); body += b'\0'*((-len(body)) % 8); head['arrays'][k] = [a.dtype.name, len(body), a.size]; body += a.tobytes()
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*((-(len(h)+4)) % 8); z = gzip.compress(struct.pack('<I', len(h))+h+body, 9, mtime=0); open(OUT+'/people.bin', 'wb').write(z); print('people.bin', len(z)//1024, 'KB')
    import pickle; pickle.dump(prev, open(R+'/prev.pkl', 'wb'))
