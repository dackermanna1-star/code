"""MakeHuman CC0 base mesh -> clothed, skinned, decimated people with modelled eyes, lashes, brows and hair. people.bin"""
import numpy as np, json, os, sys, bpy, bmesh, gzip, struct, collections
from mathutils.bvhtree import BVHTree
from mathutils import Vector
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
    l = np.linalg.norm(N, axis=1, keepdims=True); N = np.where(l > 1e-9, N, [0, 0, 1.]); return N/np.where(l > 1e-9, l, 1)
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
def planar(Q, F, k=1.):                              # every open edge (hem, cuff, collar) becomes a clean straight cut
    E = collections.Counter(tuple(sorted((f[i], f[i-1]))) for f in F for i in range(len(f))); nb = collections.defaultdict(list)
    for (a, b), n in E.items():
        if n == 1: nb[a].append(b); nb[b].append(a)
    seen = set(); Q = Q.copy()
    for a in nb:
        if a in seen: continue
        L, st = [], [a]; seen.add(a)
        while st:
            x = st.pop(); L.append(x)
            for y in nb[x]:
                if y not in seen: seen.add(y); st.append(y)
        if len(L) < 6: continue
        P = Q[L]; c = P.mean(0); n = np.linalg.svd(P-c)[2][2]; Q[L] = P-np.outer((P-c)@n, n)*k
    return Q
def tree(V, F): return BVHTree.FromPolygons([tuple(v) for v in V], [[int(i) for i in f] for f in F])
sst = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
def one(n, *b):                                      # rigid weights
    w = np.zeros((n, len(BONES)))
    for k, v in b: w[:, k] = v
    return w
def eyeball(c, r, iris):
    th = np.radians([0, 8.5, 9.6, 16, 24, 28, 30, 34, 52, 76, 100]); iris = np.array(iris)*.8; sc = np.array([.78, .74, .71]); ring = [np.full(3, .012)]*2+[iris*.75, iris*1.35, iris*.95, iris*.30, sc*.55, sc*.96, sc, sc*[.95, .84, .80], sc*.6]; n = 18; vs, fs, q = [], [], []
    for i, (t, cl) in enumerate(zip(th, ring)):
        for k in range(n):
            a = 2*np.pi*k/n; d = np.array([np.sin(t)*np.cos(a), np.sin(t)*np.sin(a), np.cos(t)]); bulge = 1+.035*(1-sst(0, np.radians(30), t)); vs.append(c+d*r*bulge); fb = 1+(.22*np.sin(a*7+i*2.1) if 2 <= i <= 4 else 0); q.append(cl*fb*(1-.62*sst(.12, .75, d[1])))
    for i in range(len(th)-1):
        for k in range(n): fs.append([i*n+k, (i+1)*n+k, (i+1)*n+(k+1) % n, i*n+(k+1) % n])
    return np.array(vs), fs, 5, one(len(vs), (4, 1)), np.array(q)
class Head:                                          # polar map of the bare skull, for growing hair on
    def __init__(s, V, B, ec):
        s.bb = tree(V, B); ids = used(B); H = V[ids]; H = H[H[:, 1] > ec[1]-.05]; s.top = H[:, 1].max(); s.ey = ec[1]; s.k = (s.top-s.ey)/1.06; b = H[(np.abs(H[:, 0]) < .4) & (H[:, 1] < s.ey+.7*s.k)]; s.C = np.array([0, s.ey+.18*s.k, (b[:, 2].min()+b[:, 2].max())/2-.02])
    def r(s, az, el):                                # az 0 = face, el 90 = crown
        d = np.array([np.sin(az)*np.cos(el), np.sin(el), np.cos(az)*np.cos(el)]); h = s.bb.ray_cast(Vector(s.C+d*5), Vector(-d)); return (5-h[3] if h[0] is not None else .8), d
    def front(s, x, y):                              # drop a point onto the face from the front
        h = s.bb.ray_cast(Vector((x, y, 6)), Vector((0, 0, -1))); return np.array(h[0]), np.array(h[1])
HLA = [0, 25, 45, 58, 66, 73, 82, 89, 100, 112, 126, 150, 180]
HL = dict(m=[.66, .72, .60, .44, .20, -.14, -.14, .22, .25, .12, -.30, -.52, -.55], f=[.70, .68, .56, .40, .22, .02, .02, .20, .24, .10, -.36, -.62, -.66], fringe=[.40, .42, .40, .32, .12, -.10, -.10, .16, .20, .06, -.40, -.62, -.66])
def scalp(H, line, top, side, rough, seed, n=52, m=15):
    """hair shell that sinks under the skin at the hairline, so the line itself is smooth"""
    rg = np.random.default_rng(seed); az = np.linspace(0, 2*np.pi, n, endpoint=False); vs, fs, q = [], [], []; cl = rg.normal(size=n); cl = (cl+np.roll(cl, 1)*.6)/1.2
    for i, a in enumerate(az):
        d = np.degrees(min(a, 2*np.pi-a)); hy = H.ey+H.k*np.interp(d, HLA, HL[line])+.018*np.sin(i*2.7)*(d < 70); lo = -1.2
        for e in np.linspace(1.4, -1.1, 90):
            r, v = H.r(a, e)
            if (H.C+v*r)[1] < hy-.07: lo = e; break
        for j in range(m):
            e = np.pi/2*.985+(lo-np.pi/2*.985)*(j/(m-1))**.92; r, v = H.r(a, e); P = H.C+v*r; sd = P[1]-hy; up = sst(.1, .75, (P[1]-H.ey)/H.k/1.06); th = side+(top-side)*up; o = th*sst(-.02, .30, sd)-.05*(1-sst(-.07, .03, sd)); o += rough*(cl[i]*.7+np.sin(a*9+j*1.1)*.5+rg.normal()*.35)*sst(.05, .3, sd); vs.append(P+v*o); q.append(.80+.16*cl[i]*.5+.10*np.sin(j*1.9+i)+.12*up)
    for i in range(n):
        for j in range(m-1): k = (i+1) % n; fs.append([i*m+j, i*m+j+1, k*m+j+1, k*m+j])
    vs = np.array(vs); q = np.clip(np.array(q), .45, 1.2)[:, None]*np.ones(3); return vs, fs, 4, one(len(vs), (4, 1)), q
def curtain(H, T, length, curl, seed, n=46, m=15):
    """hair falling from the temples round the back, resting on whatever is below"""
    rg = np.random.default_rng(seed); vs, fs, q, wy = [], [], [], []; A = np.radians(np.linspace(60, 300, n)); c = rg.normal(size=n); c = (c+np.roll(c, 1)*.7)/1.2; long = length > 1.4; ax = H.C-[0, 0, .10]
    for i, a in enumerate(A):
        d = np.degrees(min(a, 2*np.pi-a)); yt = H.ey+.62*H.k; L = length if not long else 1.10+(length-1.10)*sst(108, 138, d); ye = H.ey-L+.07*c[i]+(.10 if d < 75 else 0); R = 0; hv = np.array([np.sin(a), 0, np.cos(a)])
        for j in range(m):
            t = j/(m-1); y = yt+(ye-yt)*t; o = np.array([ax[0], y, ax[2]]); best = 0
            for tr in T:
                h = tr.ray_cast(Vector(o+hv*5), Vector(-hv), 5)
                if h[0] is not None and (y > H.ey-1.15 or d > 118): best = max(best, 5-h[3])
            off = (.03+.15*sst(0, .55, t))*(1+.25*c[i]*t)+.03*np.sin(i*1.9+j*.35)*t; R = max(best+off, R*(.985 if y < H.ey-.3 else 1)); vs.append(o+hv*(R-curl*sst(.72, 1, t))); q.append((.86+.20*c[i]*.6+.10*np.sin(i*2.3))*(1-.16*t)); wy.append(sst(H.ey-.9, H.ey-1.9, y))
    for i in range(n-1):
        for j in range(m-1): a, b = i*m+j, (i+1)*m+j; fs.append([a, a+1, b+1, b])
    N0 = len(vs); vs = np.array(vs); q = np.clip(np.array(q), .4, 1.25); wy = np.array(wy); inn = vs-(vs-ax)*[.035, 0, .035]; fs += [[f[3]+N0, f[2]+N0, f[1]+N0, f[0]+N0] for f in fs]; w = np.zeros((N0, len(BONES))); w[:, 4] = 1-wy; w[:, 2] = wy
    return np.vstack([vs, inn]), fs, 4, np.vstack([w, w]), np.r_[q, q*.45][:, None]*np.ones(3)
def brow(H, ec, s, fem, seed):
    rg = np.random.default_rng(seed); vs, fs = [], []; x0, x1 = (.105, .545) if not fem else (.12, .53); lift = .200 if fem else .160; ar, dr = (.055, .040) if fem else (.030, .012)
    ln = lambda u: (s*(x0+(x1-x0)*u)*abs(ec[0])/.31, ec[1]+(lift+ar*np.sin(np.pi*(u*.86+.02))-dr*u*u)*H.k)
    def put(P):
        b = len(vs)
        for x, y in P: h, n = H.front(x, y); vs.append(h+n*.007)
        m = len(P); a = np.array(vs[b:b+3]); out = np.cross(a[1]-a[0], a[2]-a[0])@n > 0; fs.append(list(range(b, b+m)) if out else list(range(b+m-1, b-1, -1)))
    th = lambda u: (.028 if fem else .037)*(.55+.9*np.sin(np.pi*min(1, u*.8+.12)))*(1-.55*sst(.6, 1, u)); U = np.linspace(0, 1, 11)
    for a, b in zip(U[:-1], U[1:]): (xa, ya), (xb, yb) = ln(a), ln(b); ta, tb = th(a)*.62, th(b)*.62; put([(xa, ya-ta), (xb, yb-tb), (xb, yb+tb), (xa, ya+ta)])
    for u in np.linspace(.0, .98, 24):
        x, y = ln(u); t = th(u); an = np.radians(np.interp(u, [0, .35, 1], [82, 48, 8])+rg.normal()*8); l = .085*(1-.3*u); y -= t*rg.uniform(.2, .9); dx, dy = s*np.cos(an)*l, np.sin(an)*l; put([(x-.008, y), (x+.008, y), (x+dx, y+dy*.8)])
    return np.array(vs), fs, 4, one(len(vs), (4, 1)), np.full((len(vs), 3), .85)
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
    ec = (V[used(G['helper-l-eye'])].min(0)+V[used(G['helper-l-eye'])].max(0))/2; er = np.ptp(V[used(G['helper-l-eye'])], axis=0).max()/2; HD = Head(V, B, ec); fem = var['n'][0] == 'f'; k_ = HD.k; ax_, dy = np.abs(V[:, 0]), (V[:, 1]-ec[1])/k_
    bl = np.exp(-((ax_-.42)/.17)**2-((dy+.42)/.17)**2)*fr; ns = np.exp(-(ax_/.12)**2-((dy+.36)/.12)**2)*fr; tint *= 1-(bl*.5+ns*.6)[:, None]*np.array([.0, .16, .14])          # cheeks, nose
    un = np.exp(-((ax_-abs(ec[0]))/.17)**2-((dy+.135)/.07)**2)*fr; tint *= 1-un[:, None]*np.array([.10, .13, .10])                                                                # under the eyes
    if not fem: jaw = sst(-.52, -.66, dy)*sst(1.25, .9, -dy)*(1-np.clip(lips*3, 0, 1))*sst(HD.C[2]-.1, HD.C[2]+.35, V[:, 2])*(V[:, 1] > neck[1]); tint *= 1-jaw[:, None]*np.array([.20, .17, .13])*var.get('beard', 1)
    parts.append((V, skin, 0, WM, tint))
    for sd in (1, -1):
        parts.append(eyeball(ec*[sd, 1, 1], er, var.get('iris', (.20, .27, .27)))); L = G['helper-l-eyelashes-2' if sd > 0 else 'helper-r-eyelashes-2']; ids = used(L); Q = V.copy(); o = Q[ids]-ec*[sd, 1, 1]; d_ = np.linalg.norm(o, axis=1, keepdims=True); d0 = np.minimum(d_, er*1.12); Q[ids] = ec*[sd, 1, 1]+o/d_*(d0+(d_-d0)*(.75 if fem else .42)); parts.append((Q, L+[f[::-1] for f in L], 5, one(NV, (4, 1)), np.full((NV, 3), .03))); parts.append(brow(HD, ec, sd, fem, 3))
    T = [f for f in G['helper-tights']]; ct = ctr(V, T); wt = np.array([WM[f].mean(0) for f in T]); arm = wt[:, 5:11].sum(1) > .5
    Vb = V.copy(); hipz = lambda V_: None               # cloth bridges the cleft instead of following it
    for y0 in np.arange(hipy-1.6, waist+.4, .1):
        q = (np.abs(V[:, 1]-y0) < .12) & (V[:, 2] < bh(V, 'spine05')[2]); z = V[q & (np.abs(V[:, 0]) > .3) & (np.abs(V[:, 0]) < .8)]
        if len(z): i_ = (np.abs(V[:, 1]-y0) <= .05) & (V[:, 2] < bh(V, 'spine05')[2]+.05) & (np.abs(V[:, 0]) < .5); Vb[i_, 2] = np.minimum(V[i_, 2], z[:, 2].min()*.96+.04*V[i_, 2]-.02)
    # trousers / skirt
    P = [f for f, y, a in zip(T, ct, arm) if ank+.02 < y[1] < waist+.15 and not a]; Nt = normals(V, T); leg = np.clip((hipy-V[:, 1])/(hipy-ank), 0, 1)
    if var.get('skirt'):
        S = [f for f in G['helper-skirt'] if V[f][:, 1].mean() > (kn-.4 if var['skirt'] == 'long' else kn+.7)]; Q = V+normals(V, G['helper-skirt'])*.08; w2 = WM.copy(); parts.append((smooth(Q, S, 2), S, 2, w2, np.ones((NV, 3)))); infl = .02
    else: infl = var.get('baggy', .11)
    Q = planar(smooth(Vb, P, 4), P); Q = Q+normals(Q, P)*(infl*(1+.5*leg)+.045*noise(V, 2.6, 1)*(leg > .1)*(.35+leg))[:, None]
    parts.append((Q, P, 2 if not var.get('skirt') else 6, WM, 1-.10*np.clip(noise(V, 2.6, 1), 0, 1)[:, None]*np.ones(3)))
    # top: shirt or jacket, hem below the waist
    hem = var.get('hem', .55); Sf = [f for f, y, a in zip(T, ct, arm) if a and (var.get('sleeve') != 'short' or np.linalg.norm(y*[1, 1, 1]-[np.sign(y[0])*el[0], el[1], el[2]]) > .0 and abs(y[0]) < abs(el[0])-.1) or (not a and y[1] > hipy-hem)]
    th = var.get('top', .16); Q = planar(smooth(Vb, Sf, var.get('ts', 5)), Sf); wr_ = noise(V, 2.2, 4); body = np.clip((V[:, 1]-hipy)/(neck[1]-hipy), 0, 1); Q = Q+normals(Q, Sf)*(th*(1+.55*(1-body)*(WM[:, 5:11].sum(1) < .5))+.06*wr_*th/.16*(.4+WM[:, 5:11].sum(1)))[:, None]
    parts.append((Q, Sf, 1, WM, 1-.16*np.clip(wr_, 0, 1)[:, None]*np.ones(3)))
    if var.get('hood'):                              # hood lying on the shoulders
        A = np.linspace(-2.45, 2.45, 29); vs, fs = [], []; n0 = neck+np.array([0, .40, -.10]); K_ = 10
        for i, a in enumerate(A):
            e_ = 1-.82*(abs(a)/2.45)**5
            for k in range(K_): b = k/K_*2*np.pi; rr = .90+.30*np.cos(b)*e_; lift = .27*np.sin(b)*e_+.14*np.cos(a); vs.append(n0+np.array([np.sin(a)*rr*.94, lift-.34*(abs(a)/2.45)**3+.02*np.sin(a*7+b), -np.cos(a)*rr*(1.02 if abs(a) < 1.3 else .86)]))
        for i in range(len(A)-1):
            for k in range(K_): fs.append([i*K_+k, (i+1)*K_+k, (i+1)*K_+(k+1) % K_, i*K_+(k+1) % K_])
        w = np.zeros((len(vs), len(BONES))); w[:, 2] = 1; parts.append((np.array(vs), fs, 1, w, np.ones((len(vs), 3))*.92))
    # shoes from the foot skin
    F = [f for f, y in zip(B, c) if y[1] < ank+.32]; sel = V[:, 1] < ank+.4; Q = smooth(V, F, 45, sel, .6); Q = Q+normals(Q, F)*.10; floor = V[used(B)][:, 1].min()-.16; Q[:, 1] = np.where(Q[:, 1] < floor+.42, np.maximum(floor, floor+(Q[:, 1]-floor)*.35), Q[:, 1]); Q[:, 2] += np.where(Q[:, 2] > V[used(F)][:, 2].mean(), .06, -.03)*sel
    tn = np.ones((NV, 3)); tn[Q[:, 1] < floor+.17] = 2.2 if var.get('sole', 1) else .5; parts.append((Q, F, 3, WM, tn))
    # hair
    hs = var.get('hair', 'short'); hat = bool(var.get('hat')); st = dict(short=('m', .20, .08, .016), crop=('m', .06, .045, .006), messy=('fringe', .27, .15, .035), bob=('f', .19, .13, .012), long=('f', .16, .12, .012))[hs]; parts.append(scalp(HD, st[0], .05 if hat else st[1], min(st[2], .05) if hat else st[2], st[3]*(.3 if hat else 1), 5+len(parts)))
    if hs in ('bob', 'long'): tp = next(p for p in parts if p[2] == 1); parts.append(curtain(HD, [HD.bb, tree(tp[0], tp[1])], 2.35 if hs == 'long' else 1.02, .04 if hs == 'long' else .16, 11))
    if var.get('hat'):
        cap = var['hat'] == 'cap'; n, m = 44, 16; az = np.linspace(0, 2*np.pi, n, endpoint=False); vs, fs, tn = [], [], []; k_ = HD.k
        for i, a in enumerate(az):
            d = np.degrees(min(a, 2*np.pi-a)); hy = HD.ey+k_*(np.interp(d, [0, 40, 85, 180], [.52, .50, .40, .10]) if cap else np.interp(d, [0, 50, 90, 180], [.47, .42, .20, -.10])); lo = -1
            for e in np.linspace(1.4, -1, 90):
                r, v = HD.r(a, e)
                if (HD.C+v*r)[1] < hy: lo = e; break
            for j in range(m):
                q = j/(m-1); e = np.pi/2*.985+(lo-np.pi/2*.985)*q; r, v = HD.r(a, e)
                if cap: o = .115+.05*np.sin(q*np.pi)-.03*(q > .97)+.012*(abs((d/60) % 1-.5) > .44)
                else: o = (.165 if q > .74 else .11)+.13*(1-q)**2+.018*np.sin(a*22)*(q <= .74)+.012*np.sin(a*30)*(q > .74)-.05*(q > .985)
                r = min(r, HD.r(a, max(e, .34))[0]*(1.0 if e > .34 else 1.0-.06*(.34-e))); vs.append(HD.C+v*(max(r, .78)+o)); tn.append((.93 if (i % 2) else 1.0) if not cap else 1.0-.10*(abs((d/60) % 1-.5) > .44)); tn[-1] *= .62 if (not cap and .70 < q < .76) else 1
        for i in range(n):
            for j in range(m-1): k = (i+1) % n; fs.append([i*m+j, i*m+j+1, k*m+j+1, k*m+j])
        if cap:
            b0 = len(vs); M_ = 17; R_ = 5
            for lay in (0, 1):
                for g_ in range(R_):
                    for q in np.linspace(-1, 1, M_): a = q*np.radians(58); r, v = HD.r(a, .0); fr_ = g_/(R_-1); base = HD.C+np.array([np.sin(a), 0, np.cos(a)])*(HD.r(a, .30)[0]*np.cos(.30)+.12); vs.append(np.array([base[0]*(1+.05*fr_), HD.ey+k_*(.545-.16*q*q)-.10*fr_-.17*fr_*fr_-.03*lay, base[2]+fr_*.72*(1-.55*q*q)])); tn.append(.9 if lay == 0 else .5)
                o = b0+lay*R_*M_
                for g_ in range(R_-1):
                    for q in range(M_-1): f = [o+g_*M_+q, o+(g_+1)*M_+q, o+(g_+1)*M_+q+1, o+g_*M_+q+1]; fs.append(f if lay == 0 else f[::-1])
        parts.append((np.array(vs), fs, 7, one(len(vs), (4, 1)), np.array(tn)[:, None]*np.ones(3)))
    J = np.array([bh(V, HEAD[b]) for b in BONES]); floor_ = floor
    return parts, J, floor_
def reduce(P, ratio):
    V, F, pid, Wt, T = P; ids = used(F)
    if ratio >= 1 and pid in (4, 5, 7):                 # hair, eyes, brows: keep exactly as modelled
        tr = np.array([[f[0], f[i], f[i+1]] for f in F for i in range(1, len(f)-1)]); re = np.full(len(V), -1); re[ids] = np.arange(len(ids)); return V[ids], normals(V, F)[ids], re[tr], Wt[ids], np.full(len(ids), pid), T[ids]
    re = np.full(len(V), -1); re[ids] = np.arange(len(ids)); me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in V[ids]], [], [[int(re[i]) for i in f] for f in F]); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    if ratio < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_symmetry = False
    if ratio < 1 and pid == 0:                       # spend the triangles on the face
        X_ = V[ids]; hw_ = Wt[ids][:, 4]; fz = X_[hw_ > .6]; f_ = sst(.3, .8, hw_)*sst(np.quantile(fz[:, 2], .35), np.quantile(fz[:, 2], .6), X_[:, 2]); vg = o.vertex_groups.new(name='k')
        for i, q in enumerate(f_): vg.add([i], float(1-.93*q), 'REPLACE')
        m.vertex_group = 'k'; m.vertex_group_factor = 1.0
    t = o.modifiers.new('t', 'TRIANGULATE'); dg = bpy.context.evaluated_depsgraph_get(); e = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); n = len(e.vertices); X = np.zeros(n*3); e.vertices.foreach_get('co', X); X = X.reshape(-1, 3); N = np.zeros(n*3); e.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); I = np.zeros(len(e.polygons)*3, int); e.polygons.foreach_get('vertices', I)
    from scipy.spatial import cKDTree
    _, k = cKDTree(V[ids]).query(X); k = ids[k]; bpy.data.objects.remove(o); return X, N, I.reshape(-1, 3), Wt[k], np.full(n, pid), T[k]
def ao(parts, A):                                    # ambient occlusion from the whole figure, baked into the tint
    oV, oF, o = [], [], 0
    for P in parts:
        if P[2] == 5: continue
        oV += [tuple(v) for v in P[0]]; oF += [[int(i)+o for i in f] for f in P[1]]; o += len(P[0])
    t = BVHTree.FromPolygons(oV, oF); k = np.arange(28)+.5; ph = np.pi*(1+5**.5)*k; c = 1-k/28*.94; D = np.c_[np.cos(ph)*np.sqrt(1-c*c), np.sin(ph)*np.sqrt(1-c*c), c]
    for i, a in enumerate(A):
        X, N, I, W_, K, T = a
        if K[0] == 5: continue
        q = np.ones(len(X))
        for j, (x, n) in enumerate(zip(X, N)):
            l = np.linalg.norm(n); n = n/l if l > 0 else np.array([0, 1., 0]); u = np.cross(n, [0, 0, 1.] if abs(n[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); w = np.cross(n, u); O = Vector(x+n*.025); h = 0
            for d in D[:, :1]*u+D[:, 1:2]*w+D[:, 2:]*n:
                r = t.ray_cast(O, Vector(d), 1.6)
                if r[0] is not None: h += 1-r[3]/1.6
            q[j] = 1-h/len(D)
        A[i] = (X, N, I, W_, K, T*(.30+.70*np.clip(q*1.12, 0, 1)**1.25)[:, None])
def pack(parts, J, fl, tris):
    far = tris < 2000; parts = [p for p in parts if not (far and p[2] == 5 and p[4].max() < .1)] if far else parts; size = [sum(len(f)-2 for f in p[1]) for p in parts]; share = {0: .52, 5: .03, 1: .22, 2: .13, 6: .08, 3: .09, 4: .10, 7: .06}; A = [reduce(p, 1 if not far and p[2] in (4, 5, 7) else min(1, tris*share[p[2]]/s)) for p, s in zip(parts, size)]
    if not far: ao(parts, A)
    off = 0; I = []
    for a in A: I.append(a[2]+off); off += len(a[0])
    X = np.vstack([a[0] for a in A]); X = (X-[0, fl, 0])*.1; Wt = np.vstack([a[3] for a in A]); top = np.argsort(-Wt, 1)[:, :3]; w = np.take_along_axis(Wt, top, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    return dict(P=X, N=np.vstack([a[1] for a in A]), I=np.vstack(I), J=(J-[0, fl, 0])*.1, B=top, W=w, K=np.concatenate([a[4] for a in A]), T=np.vstack([a[5] for a in A]))
Vv = [dict(n='m1', t={'caucasian-male-young': 1, 'u-male-young-averagemuscle-minweight': .3}, top=.24, ts=8, hood=1, hair='short', hem=.9, baggy=.10),
      dict(n='f1', t={'caucasian-female-young': 1, 'u-female-young-averagemuscle-minweight': .3}, top=.13, hair='long', hem=.4, baggy=.045),
      dict(n='m2', t={'african-male-young': 1, 'u-male-young-maxmuscle-averageweight': .35}, top=.18, hair='crop', hem=.75, baggy=.13, iris=(.10, .055, .03)),
      dict(n='f2', t={'asian-female-young': 1}, top=.26, ts=9, hood=1, hair='long', hem=1.9, baggy=.05, iris=(.09, .05, .03)),
      dict(n='m3', t={'caucasian-male-old': 1, 'u-male-old-averagemuscle-maxweight': .55}, top=.20, ts=7, hair='short', hat='cap', hem=.7, baggy=.14, beard=1.6),
      dict(n='f3', t={'african-female-young': 1, 'u-female-young-averagemuscle-maxweight': .35}, top=.15, hair='bob', skirt='long', hem=.3, iris=(.10, .055, .03)),
      dict(n='m4', t={'asian-male-young': 1}, top=.14, sleeve='short', hair='messy', hem=.7, baggy=.12, iris=(.09, .05, .03)),
      dict(n='f4', t={'caucasian-female-old': 1, 'u-female-old-averagemuscle-maxweight': .4}, top=.22, ts=8, hat='beanie', hair='bob', hem=1.2, baggy=.07)]
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); ar = collections.defaultdict(list); meta = dict(bones=BONES, par=PAR, people=[]); nv = ni = 0
    def put(d, full=True):
        global nv, ni
        lo = d['P'].min(0); s = np.maximum(d['P'].max(0)-lo, 1e-5); ar['P'].append(np.round((d['P']-lo)/s*65535).astype(np.uint16)); ar['N'].append(np.round(d['N']*127).astype(np.int8)); ar['K'].append(d['K'].astype(np.uint8)); ar['I'].append(d['I'].ravel().astype(np.uint16)); n = len(d['P'])
        ar['B'].append(d['B'].astype(np.uint8) if full else np.zeros((n, 3), np.uint8)); ar['W'].append(np.round(d['W']*255).astype(np.uint8) if full else np.zeros((n, 3), np.uint8)); ar['T'].append(np.clip(d['T']*110, 0, 255).astype(np.uint8) if full else np.full((n, 3), 110, np.uint8))
        e = dict(v=[nv, n], i=[ni, d['I'].size], lo=lo.round(5).tolist(), s=s.round(5).tolist()); nv += n; ni += d['I'].size; return e
    prev = []
    for v in Vv:
        parts, J, fl = build(v); L = [pack(parts, J, fl, t) for t in (8200, 1100)]; meta['people'].append(dict(n=v['n'], J=L[0]['J'].round(4).tolist(), lod=[put(l) for l in L], h=round(float(L[0]['P'][:, 1].max()), 3))); prev.append(L[0]); print(v['n'], [len(l['I']) for l in L], 'height', round(float(L[0]['P'][:, 1].max()), 2), flush=True)
    head = dict(meta=meta, arrays={}); body = b''
    for k in 'PNKIBWT':
        a = np.concatenate(ar[k]); a = np.ascontiguousarray(a.T if a.ndim > 1 else a); body += b'\0'*((-len(body)) % 8); head['arrays'][k] = [a.dtype.name, len(body), a.size]; body += a.tobytes()
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*((-(len(h)+4)) % 8); z = gzip.compress(struct.pack('<I', len(h))+h+body, 9, mtime=0); open(OUT+'/people.bin', 'wb').write(z); print('people.bin', len(z)//1024, 'KB')
    import pickle; pickle.dump(prev, open(R+'/prev.pkl', 'wb'))
