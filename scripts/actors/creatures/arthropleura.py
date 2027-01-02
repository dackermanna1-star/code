"""Arthropleura sp., 1.4 m x 0.36 m. Plate pattern, two leg pairs per plate, stalked eyes and short antennae after Lheritier et al. 2024 (juveniles, Montceau) as summarised in the dossier.
Legs walk with a metachronal wave: 12 phase bones, one wave per 12 leg pairs."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.tiles import *
from lib.noise import fbm, vnoise, ridged
from lib.mesh import ss, mix, lin
from lib.rig import *
META = dict(name='arthropleura', height=.14, walkSpeed=.20, tags=['carboniferous', 'arthropod', 'large'], note='Arthropleura, 1.4 m x 0.36 m (size C for Joggins, where only tracks and fragments are known). Head with stalked eyes and plates after 2024 juvenile fossils (A/B); adult plate count C; colour D.')
NP = 29; ZH, ZT = .60, -.66; pitch = (ZH-ZT)/NP; HWID = .180; NB = 12; NPH = 12
def width(i): return np.interp(i, [0, 1, 2, 4, 6, 20, 24, 27, 28], [.52, .66, .78, .93, 1, 1, .88, .62, .48])
def scale_y(i): return np.interp(i, [0, 2, 5, 21, 26, 28], [.80, .90, 1, 1, .84, .70])
r = Rig(); r.bone('root', None, (0, 0, 0)); bz = np.linspace(-.02, -1, NB//2)
mid = .02; r.bone('mid', 'root', (0, .09, mid)); fz = [.16, .30, .43, .55]; rz = [-.12, -.25, -.38, -.50, -.60]; p = 'mid'
for i, z in enumerate(fz): p = r.bone(f'front{i+1}', p, (0, .09, z))
r.bone('head', p, (0, .080, .615)); r.pair('ant', 'head', (.030, .080, .665)); r.pair('anttip', 'ant', (.062, .078, .700)); p = 'mid'
for i, z in enumerate(rz): p = r.bone(f'rear{i+1}', p, (0, .09, z))
for k in range(NPH): r.bone(f'leg{k}', 'root', (0, 0, 0))
AX = [(z, n) for z, n in zip([mid]+fz, ['mid']+[f'front{i+1}' for i in range(4)])]+[(z, f'rear{i+1}') for i, z in enumerate(rz)]; AX.sort()
def body_w(z):
    """weights of one body station (each plate is rigid: evaluated at its own z)."""
    zs = np.array([a for a, _ in AX]); w = np.zeros(len(r.names)); ctr = np.r_[(zs[:-1]+zs[1:])/2]; i = np.searchsorted(zs, z); 
    for k, (a, n) in enumerate(AX):
        # bone n acts on plates whose centre lies beyond its joint, blended over one joint spacing
        pass
    # front side: bone k starts at its joint z; rear side likewise going backwards
    if z >= mid: k = np.searchsorted([mid]+fz, z)-1; names = ['mid']+[f'front{i+1}' for i in range(4)]; js = [mid]+fz
    else: k = np.searchsorted([-mid]+[-q for q in rz], -z)-1; names = ['mid']+[f'rear{i+1}' for i in range(5)]; js = [mid]+rz
    k = max(k, 0); nx = js[k+1] if k+1 < len(js) else js[k]+(js[k]-js[k-1]); t = abs(z-js[k])/abs(nx-js[k]); w[r.ix[names[k]]] = .5+.5*min(t*2, 1) if k > 0 else 1
    if k > 0 and t < .5: w[r.ix[names[k-1]]] = .5-t
    if k > 0 and t < .5: w[r.ix[names[k]]] = .5+t
    return w
# ---------------------------------------------------------------- textures
A = Atlas(1024); PW, PL = .190, .058; rng = np.random.default_rng(4)
def plate(sd):
    q = np.random.default_rng(sd); big = [(x+q.uniform(-.004, .004), .0235+q.uniform(-.0015, .0015)+.0045*ss(.095, .18, np.array(x)), q.uniform(.0034, .0046)) for x in np.r_[np.linspace(.012, .082, 5), np.linspace(.104, .168, 4)]]; sm = [(q.uniform(0, .182), q.uniform(.030, .052), q.uniform(.0010, .0021)) for _ in range(44)]
    def fn(U, V):
        P = np.stack([U, V, np.full(len(U), sd*.37)], 1); lob = ss(.088, .096, U); kl = .0115+.002*np.sin(U*55)*0+.0035*lob; h = .0030*np.exp(-((V-kl)/.0030)**2)*(1-.6*np.exp(-((U-.092)/.006)**2)); h += -.0028*np.exp(-((U-.092)/.0042)**2)*ss(.004, .012, V)+.0016*np.exp(-((V-.0535)/.0022)**2)
        for x, y, rr in big: h += rr*.95*np.sqrt(np.clip(1-((U-x)**2+(V-y)**2)/rr**2, 0, 1))+.0005*np.exp(-((U-x)**2+(V-y)**2)/(rr*1.7)**2)
        for x, y, rr in sm: h += rr*.5*np.sqrt(np.clip(1-((U-x)**2+(V-y)**2)/rr**2, 0, 1))
        h += .00035*fbm(P, 420, 3, 2)+.0006*fbm(P, 90, 3, 5)+.0012*np.exp(-((U-.178)/.003)**2)
        hh = np.clip(h/.004, 0, 1); c = mix(lin('#33261b'), lin('#3f2e21'), ss(-.5, .5, fbm(P, 60, 4, 1))); c = mix(c, lin('#57402a'), .55*hh*ss(0, .01, V)); edge = np.maximum(ss(.0425, .056, V)*.75, ss(.145, .182, U)*.85); c = mix(c, lin('#6B4E31'), np.clip(edge+.2*fbm(P, 130, 3, 8), 0, 1)); c = mix(c, lin('#7d6a4c'), .22*ss(.15, .6, fbm(P, 38, 4, 9))); c = c*(1+.16*fbm(P, 500, 2, 7))[:, None]
        ao = np.clip(1-.65*ss(.012, .0, V)-.35*np.exp(-((U-.092)/.005)**2), 0, 1); return c, .50+.14*fbm(P, 200, 2, 3)+.08*(1-hh), h, ao
    return fn
PT = [A.tile(0, 172*k, 1024, 170, PW, PL, plate(k+1)) for k in range(4)]
def leg(U, V): P = np.stack([U, V, V*0], 1); c = mix(lin('#4a3523'), lin('#2c2118'), ss(.3, 1, V/.16)+.3*fbm(P, 90, 3, 1)); j = np.min(np.abs(V[:, None]-np.array([.030, .058, .084, .106, .126, .144])[None]), 1); return mix(c, lin('#70543a'), .6*ss(.004, .001, j)), .48, -.0009*np.exp(-(j/.0016)**2)+.0003*fbm(P, 300, 2, 4), 1-.5*ss(.05, 0, V)
LT = A.tile(0, 692, 80, 332, .03, .16, leg)
def ven(U, V): P = np.stack([U, V, V*0+3], 1); return lin('#2c2118')*(1+.4*fbm(P, 60, 3, 1))[:, None], .7, .001*np.sin(V*2*np.pi/.022), .55+0*U
VT = A.tile(84, 692, 120, 332, .1, .3, ven)
def hed(U, V):
    P = np.stack([U, V, V*0+5], 1); h = .0008*fbm(P, 160, 3, 2)+.0010*np.exp(-((V-.030)/.002)**2)-.0012*np.exp(-((U-.05)/.0016)**2)*ss(.02, .035, V); c = mix(lin('#3A2C20'), lin('#553d28'), ss(-.3, .6, fbm(P, 70, 4, 1))+.3*ss(.03, .07, V)); return c*(1+.2*fbm(P, 400, 2, 3))[:, None], .45+.1*fbm(P, 120, 2, 5), h, 1-.5*ss(.012, 0, V)
HT_ = A.tile(208, 692, 400, 300, .10, .075, hed)
def ant(U, V): P = np.stack([U, V, V*0+9], 1); k = np.abs(((V/.086*7)+.5) % 1-.5); return mix(lin('#4b3624'), lin('#7a5b3a'), ss(.12, .03, k))*(1+.2*fbm(P, 300, 2, 1))[:, None], .5, -.0005*np.exp(-(k/.08)**2), 1+0*U
AT = A.tile(612, 692, 60, 332, .02, .086, ant)
def eye(U, V): P = np.stack([U, V, V*0], 1); q = np.hypot((U/.0016+.5*(np.floor(V/.0014) % 2)) % 1-.5, (V/.0014) % 1-.5); return mix(lin('#16110c'), lin('#2b2018'), ss(.35, .5, q)), .25, .0003*ss(.5, .2, q), 1+0*U
ET = A.tile(676, 692, 128, 128, .02, .02, eye)
# ---------------------------------------------------------------- mesh
H = Half(r)
def tergite(i):
    zc = ZH-pitch*(i+.5); w = width(i); hy = scale_y(i); front = zc+pitch*.5+.007; L = pitch+.0135; s = np.array([0, .24, .44, .505, .56, .74, .90, 1.0]); x = s*HWID*w
    prof = np.interp(s, [0, .24, .44, .505, .56, .74, .90, 1.0], [.1370, .1345, .1275, .1185, .1190, .1135, .1010, .0905]); y0 = .5*(1-hy)*.09+prof*hy; ts = [0, .20, .42, .75, 1.0]; G = np.zeros((5, 8, 3)); U = np.zeros((5, 8, 2))
    lob = ss(.50, .60, s); back = .006*lob+.019*ss(.72, 1.0, s)**1.3; fr = -.004*lob-.017*ss(.80, 1.0, s)**1.5; collum = i == 0
    for k, t in enumerate(ts):
        z = front+fr-(L+back+fr)*t; lift = [-.0055, .0005, .0000, .0012, .0026][k]; G[k] = np.stack([x*(1-.02*(k == 0)), y0+lift*(1-.3*s), z], 1); U[k] = PT[i % 4](x/(HWID*w)*.965, np.full(8, t))
    W = body_w(zc); H.grid(G, U, W, flip=True)
    e = np.r_[G[1:, -1], G[-1, -2::-1]]; ue = np.r_[U[1:, -1], U[-1, -2::-1]]; lo = e+np.r_[np.tile([-.006, -.0052, 0], (4, 1)), np.tile([0, -.0058, .006], (7, 1))]; lo[3] = e[3]+[-.006, -.0055, .006]; H.grid(np.stack([e, lo], 0), np.stack([ue, ue*.985+.0], 0), W)
    return zc, W, w, hy
zs = [tergite(i) for i in range(NP)]
# ventral body (half tube)
C = np.array([[0, .070*scale_y(i)+.012, ZH-pitch*(i+.5)] for i in range(0, NP, 2)]); rad = np.array([[.095*width(i), .030*scale_y(i)] for i in range(0, NP, 2)]); G = ring(C, rad, 4, a0=-np.pi/2, a1=np.pi/2*.55); 
G = G*[1, 1, 1]; G[:, :, 0] = np.abs(G[:, :, 0]); n, m = G.shape[:2]; U = VT(np.broadcast_to(np.linspace(0, 1, m), (n, m)), np.broadcast_to(np.linspace(0, 1, n)[:, None], (n, m))); W = np.repeat(np.array([body_w(c[2]) for c in C])[:, None], m, 1).reshape(-1, len(r.names)); H.grid(G, U, W, both=True)
# telson
zc, Wt, w, hy = zs[-1]; C = np.array([[0, .088, zc-.01], [0, .083, zc-.045], [0, .074, zc-.066]]); G = ring(C, [[.052, .016], [.034, .012], [.006, .003]], 5, a0=np.pi/2, a1=-np.pi/2); G[:, :, 0] = np.abs(G[:, :, 0]); U = PT[0](np.broadcast_to(np.linspace(.02, .4, 6), (3, 6)), np.broadcast_to(np.array([.3, .6, .95])[:, None], (3, 6))); H.grid(G, U, Wt, flip=False, both=False); 
# legs: two pairs per plate behind the second plate
li = 0; LEGS = []
for i in range(NP-1):
    zc, Wb, w, hy = zs[i]
    for o in ((.25, -.25) if i >= 2 else (0,)):
        z = zc+o*pitch; k = li % NPH; li += 1; rch = (.155+.060*w if w > .9 else .10+.11*w); fan = np.interp(z, [-.66, -.45, .45, .62], [-.030, -.006, .006, .030]); J_ = np.array([[.055*w, .066*hy+.004, z], [.105*w+.01, .080*hy, z+fan*.3], [rch*.80, .066*hy, z+fan*.6], [rch*.97, .034, z+fan*.9], [rch*1.03, .012, z+fan], [rch*1.045, .0002, z+fan*1.05]]); R_ = np.array([.0095, .0088, .0068, .0048, .0032, .0008])*(.75+.25*w)
        G = ring(J_, R_, 4, up=(0, .3, 1)); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(J_, axis=0), axis=1))]; d /= d[-1]; U = LT(np.broadcast_to(np.linspace(0, 1, 5), (6, 5)), np.broadcast_to(d[:, None], (6, 5))); t = np.array([0, .18, .62, .90, 1, 1]); W = np.zeros((6, len(r.names))); W += Wb[None]*(1-t[:, None]); W[:, r.ix[f'leg{k}']] += t; H.grid(G, U, np.repeat(W[:, None], 5, 1).reshape(-1, len(r.names)), close=True); LEGS.append((z, k))
# head
hw = one(r, 'head'); C = np.array([[0, .078, .592], [0, .079, .615], [0, .078, .640], [0, .073, .662], [0, .066, .676], [0, .060, .681]]); G = ring(C, [[.050, .026], [.060, .031], [.058, .031], [.044, .025], [.024, .015], [.002, .002]], 8, a0=np.pi/2, a1=-np.pi/2); G[:, :, 0] = np.abs(G[:, :, 0]); U = HT_(np.broadcast_to(np.linspace(.02, .98, 9), (6, 9)), np.broadcast_to(np.linspace(0.02, .98, 6)[:, None], (6, 9))); H.grid(G, U, hw)
S0 = np.array([.040, .090, .645]); D = np.array([.72, .42, .55]); D /= np.linalg.norm(D); C = np.array([S0-D*.004, S0+D*.010, S0+D*.0135, S0+D*.021, S0+D*.0255, S0+D*.0268]); G = ring(C, [.0052, .0046, .0076, .0082, .0045, .0003], 6, up=(0, 0, 1)); U = np.zeros((6, 7, 2)); U[:2] = AT(np.broadcast_to(np.linspace(0, 1, 7), (2, 7)), np.array([[.05]*7, [.12]*7])); U[2:] = ET(np.broadcast_to(np.linspace(0, 1, 7), (4, 7)), np.broadcast_to(np.linspace(.05, .95, 4)[:, None], (4, 7))); H.grid(G, U, hw, close=True)
a = np.array([[.030, .080, .660], [.042, .083, .676], [.052, .082, .690], [.062, .078, .700], [.072, .073, .708], [.082, .067, .714], [.090, .061, .718], [.093, .058, .719]]); R_ = [.0052, .0050, .0048, .0045, .0042, .0038, .0030, .0004]; G = ring(a, R_, 5); U = AT(np.broadcast_to(np.linspace(0, 1, 6), (8, 6)), np.broadcast_to(np.linspace(0, 1, 8)[:, None], (8, 6))); t = np.array([0, 0, .25, .6, 1, 1, 1, 1]); W = np.outer(1-t, one(r, 'antL'))+np.outer(t, one(r, 'anttipL')); H.grid(G, U, np.repeat(W[:, None], 6, 1).reshape(-1, len(r.names)), close=True)
# small mandibles / mouth shield under the head
C = np.array([[.012, .056, .655], [.016, .050, .672], [.010, .047, .684]]); G = ring(C, [[.012, .008], [.010, .007], [.002, .002]], 5); H.grid(G, HT_(np.broadcast_to(np.linspace(.3, .6, 6), (3, 6)), np.broadcast_to(np.array([.5, .7, .95])[:, None], (3, 6))), hw, close=True)
# ---------------------------------------------------------------- motion
V, T, DUTY = META['walkSpeed'], .72, .62
AXN = [f'front{i+1}' for i in range(4)]; RXN = [f'rear{i+1}' for i in range(5)]
def ants(p, t, a=1.0, k=(2, 3)):
    for s, g in (('L', 1), ('R', -1)): q = 2*np.pi*t; p['rot']['ant'+s] = E(7*a*np.sin(k[1]*q+g*.9), g*(5+9*a*np.sin(k[0]*q+g*.6)), 0); p['rot']['anttip'+s] = E(9*a*np.sin(k[1]*q+g*.9-1), g*6*a*np.sin(k[0]*q+g*.6-.8), 0)
def walk(t):
    """one leg period; a wave travels towards the head (legs behind touch down first)."""
    p = dict(rot={}, pos={}, scale={}); st = V*T
    for k in range(NPH): c, u, s = gait(t, -k/NPH, DUTY, st, .017, np.zeros(3)); p['pos'][f'leg{k}'] = np.array([0, c[1], c[2]])
    w = lambda ph: np.sin(2*np.pi*(t-ph)); p['pos']['mid'] = np.array([.0025*w(0), .0012*w(.3), 0]); p['rot']['mid'] = E(0, .5*w(.2), .4*w(.1))
    for i, b in enumerate(AXN): p['rot'][b] = E(.25*w(.2*i), .9*w(.12*i+.1), 0)
    for i, b in enumerate(RXN): p['rot'][b] = E(.25*w(.2*i+.5), -.9*w(-.12*i+.1), 0)
    p['rot']['head'] = E(1.0*w(.3), -1.5*w(.45), 0); ants(p, t, .7, (1, 2)); return p
def idle(t):
    p = dict(rot={}, pos={}, scale={}); q = lambda k=1, ph=0: np.sin(2*np.pi*(k*t+ph))
    for i, b in enumerate(AXN): p['rot'][b] = E(0, (1.3+.4*i)*q(1, .05*i), 0)
    for i, b in enumerate(RXN): p['rot'][b] = E(0, .5*q(1, .5), 0)
    p['rot']['head'] = E(2*q(2, .1), 6*q(1, .3)+2*q(3), 0); p['pos']['mid'] = np.array([0, -.002+.0015*q(3), 0]); ants(p, t, 1.3, (4, 7)); return p
def feed(t):
    p = idle(t); q = lambda k=1, ph=0: np.sin(2*np.pi*(k*t+ph))
    for i, b in enumerate(AXN): p['rot'][b] = E([1.5, 2.5, 3.5, 4][i], (1.6+.6*i)*q(1, .05*i), 0)
    p['rot']['head'] = E(10+3*q(8)+2*q(2), 7*q(1, .2), 0); ants(p, t, .8, (3, 5)); return p
if __name__ == '__main__':
    cl = dict(idle=sample(r, idle, 10, 60), walk=sample(r, walk, T, 24), feed=sample(r, feed, 8, 64)); publish(META, H, r, cl, dict(rot={}), A.encode(), sys.argv[1] if len(sys.argv) > 1 else None)
