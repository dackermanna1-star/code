"""Griffinfly of Namurotypus type: span 0.32 m, body 0.19 m with claspers. Separate small eyes, antennae longer than twice the head, narrow unequal wings, no node, no pterostigma."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.tiles import *
from lib.noise import fbm, vnoise, unit
from lib.mesh import ss, mix, lin
from lib.rig import *
META = dict(name='griffinfly', height=.045, walkSpeed=3.0, tags=['carboniferous', 'insect', 'flying', 'small'], note='Griffinfly, Namurotypus type, 32 cm span (B as an analogue; not found at Joggins: C). Clip walk = flight (beats and glides), idle = perched with wings flat. Origin under the feet. Two primitives: opaque body, blended wings.')
Y0 = .030
r = Rig(); r.bone('root', None, (0, 0, 0)); r.bone('body', 'root', (0, Y0, 0)); r.bone('head', 'body', (0, Y0+.001, .018))
for i, z in enumerate((-.016, -.055, -.095)): r.bone(f'abd{i+1}', 'body' if i == 0 else f'abd{i}', (0, Y0, z))
r.pair('fw', 'body', (.006, Y0+.0095, .004)); r.pair('fwt', 'fw', (.085, Y0+.0095, .004)); r.pair('hw', 'body', (.006, Y0+.0088, -.0085)); r.pair('hwt', 'hw', (.080, Y0+.0088, -.0085))
LG = [((.0045, Y0-.0085, .0125), (.017, Y0-.004, .0225), (.028, .009, .0325), (.031, .0006, .0400)), ((.0055, Y0-.0100, .0040), (.022, Y0-.003, .0060), (.037, .009, .0085), (.043, .0006, .0120)), ((.0050, Y0-.0100, -.0050), (.021, Y0-.0025, -.0170), (.034, .009, -.0270), (.040, .0006, -.0345))]
for i, L in enumerate(LG): r.pair(f'leg{i+1}', 'body', np.array(L[0])+[-.0008, .0012, 0]); r.pair(f'shin{i+1}', f'leg{i+1}', L[1])
A = Atlas(1024)
# ------------------------------------------------- wings: u along the span, v across the chord
LF, LH = .151, .146
chF = lambda s: .0245*np.interp(s, [0, .05, .15, .35, .6, .8, .92, .97, 1], [.36, .46, .70, .96, 1.0, .88, .60, .38, .05]); chH = lambda s: .0300*np.interp(s, [0, .05, .15, .35, .6, .8, .92, .97, 1], [.50, .68, .93, 1.0, .88, .70, .46, .29, .04])
VEI = [[(0, .0), (1, .0)], [(0, .07), (.5, .065), (.80, .03), (.86, 0)], [(0, .13), (.5, .12), (.85, .09), (1, .05)], [(0, .17), (.10, .19), (.4, .24), (.8, .26), (1, .30)], [(.22, .215), (.45, .32), (.8, .42), (1, .58)], [(.16, .225), (.35, .40), (.7, .62), (.97, 1)], [(0, .24), (.12, .30), (.35, .52), (.7, .84), (.84, 1)], [(0, .32), (.12, .40), (.35, .68), (.62, 1)], [(0, .44), (.12, .55), (.28, .78), (.43, 1)], [(0, .58), (.1, .72), (.25, 1)], [(0, .76), (.06, .86), (.12, 1)]]
def wing(Ln, ch, sd, hind):
    from scipy.interpolate import PchipInterpolator as PI
    cv = [PI(*np.array(v).T, extrapolate=False) for v in VEI]
    def fn(U, V):
        s = np.clip(U/Ln, 0, 1); c = V/CH; w = ch(s); inside = c <= 1.0; lines = np.stack([np.nan_to_num(f(s), nan=-9.0) for f in cv], 1); lines = np.where(lines < -1, np.where(s[:, None] > .5, 2.0, lines), lines); 
        # intercalary veins halve wide strips in the outer part
        allc = np.sort(np.concatenate([lines, (lines[:, 3:6]+lines[:, 4:7])/2*np.where((s[:, None] > .5) & (np.abs(lines[:, 4:7]-lines[:, 3:6]) < .6), 1, 99)], 1), 1); d = np.abs(c[:, None]-allc)*w[:, None]; dl = d.min(1); k = (allc < c[:, None]).sum(1); kk = np.clip(k, 1, allc.shape[1]-1); i = np.arange(len(c)); lo, hi = allc[i, kk-1], np.minimum(allc[i, kk], 1.3); gap = np.clip((hi-lo)*w, .0004, .01); f = (c-lo)/np.maximum(hi-lo, 1e-3); sp = np.clip(gap*.85, .0011, .0028)
        q = s*Ln/sp.round(4)+kk*.37+.5*vnoise(np.stack([s*60, kk*3.1, s*0+sd], 1), 1, 2); dc = np.abs(q-np.round(q))*sp; edge = np.minimum(np.abs(c-1)*w, c*w*1.0); thick = .00042*(1-.45*s)+.00012*(c < .14); a_l = ss(thick*.5+.00012, thick*.5-.00006, dl); a_c = ss(.00018, .00006, dc)*.85; a_e = ss(.0004, .00015, edge); v = np.maximum(np.maximum(a_l, a_c), a_e); lead = ss(.16, .10, c)
        col = mix(lin('#B9A97A'), lin('#33281b'), v); P = np.stack([U, V, U*0+sd], 1); al = np.where(inside, .11+.05*fbm(P, 90, 3, 3)+.10*lead+v*.8, 0); h = -.0003*v+.00025*np.sin(c*40)*(1-v); return col, .32+.3*v, h, 1+0*U, np.clip(al, 0, 1)
    CH = 1.0
    return fn
def wtile(y, h, Ln, ch, sd, hind): f = wing(Ln, ch, sd, hind); g = lambda U, V: f(U, V); return A.tile(0, y, 1024, h, Ln, 1.0, g, pad=2, alpha=True)
WF = wtile(0, 200, LF, chF, 1, False); WH = wtile(200, 230, LH, chH, 2, True)
for y in (0, 200): A.N[y:y+230] = (.5, .5, 1)
def body(U, V):
    P = np.stack([U, V, V*0], 1); sg = np.abs(((V/.0118)+.5) % 1-.5)*.0118; c = mix(lin('#43392A'), lin('#5d4f38'), ss(-.2, .6, fbm(P*[1, .4, 1], 260, 3, 1))); c = mix(c, lin('#2a2219'), .7*ss(.0016, .0004, sg)); c = mix(c, lin('#8a7750'), .45*np.exp(-((U-.0055)/.0011)**2)*ss(.0015, .003, sg)); return c*(1+.2*fbm(P, 700, 2, 4))[:, None], .42+.1*fbm(P, 200, 2, 2), -.0005*np.exp(-(sg/.0006)**2)+.0001*fbm(P, 800, 2, 5), 1-.35*ss(.0015, 0, sg)
AB = A.tile(0, 432, 160, 592, .0118, .130, body)
def tho(U, V): P = np.stack([U, V, V*0+4], 1); n = fbm(P*[1, .6, 1], 110, 3, 2); s = np.abs(n-.05); c = mix(lin('#4a3f2d'), lin('#6c5c40'), ss(-.3, .5, n)); c = mix(c, lin('#2b2319'), .35*ss(.05, .008, s)); hair = fbm(P*[3, .5, 1], 1200, 2, 7); return c*(1+.25*hair)[:, None], .6, -.00025*np.exp(-(s/.03)**2)+.00025*hair, 1-.4*ss(.03, 0, s)
TH = A.tile(164, 432, 300, 300, .034, .034, tho)
HD = A.tile(164, 736, 200, 200, .02, .02, lambda U, V: tho(U+.1, V*1.3))
def eye(U, V): P = np.stack([U, V, V*0], 1); q = np.hypot((U/.0009+.5*(np.floor(V/.0008) % 2)) % 1-.5, (V/.0008) % 1-.5); return mix(mix(lin('#2a1d12'), lin('#5d3f22'), ss(.3, .7, V/.008)), lin('#120c07'), .5*ss(.35, .5, q)), .22, .00012*ss(.5, .2, q), 1+0*U
ET = A.tile(468, 432, 128, 128, .01, .008, eye)
def leg(U, V): P = np.stack([U, V, V*0+8], 1); sp = ss(.55, .75, fbm(P*[1, .8, 1], 900, 2, 3)+.35); j = np.minimum(np.abs(V-.0195), np.abs(V-.041)); return mix(mix(lin('#3b3022'), lin('#5b4a33'), ss(-.3, .5, fbm(P, 200, 2, 1))), lin('#1d1711'), np.maximum(.6*sp, ss(.0012, .0003, j))), .45, .0002*sp, 1+0*U
LT = A.tile(600, 432, 48, 300, .004, .050, leg)
# ------------------------------------------------- mesh
H = Half(r); oB = one(r, 'body'); cnt = lambda: sum(len(f) for f in H.F)
def half(C, rad, seg, T, W, v=(0, 1)):
    G = ring(C, rad, seg, a0=np.pi/2, a1=-np.pi/2); G[:, :, 0] = np.abs(G[:, :, 0]); n, m = G.shape[:2]; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.asarray(C, float), axis=0), axis=1))]; d = v[0]+(v[1]-v[0])*d/d[-1]; H.grid(G, T(np.broadcast_to(np.linspace(.02, .98, m), (n, m)), np.broadcast_to(d[:, None], (n, m))), W)
def tube(C, rad, seg, T, W, v=(0, 1)):
    G = ring(C, rad, seg); n, m = G.shape[:2]; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.asarray(C, float), axis=0), axis=1))]; d = v[0]+(v[1]-v[0])*d/d[-1]; H.grid(G, T(np.broadcast_to(np.linspace(0, 1, m), (n, m)), np.broadcast_to(d[:, None], (n, m))), W, close=True)
half([[0, Y0+.001, .0185], [0, Y0+.0005, .0150], [0, Y0+.0005, .010], [0, Y0, .002], [0, Y0-.0005, -.007], [0, Y0-.0005, -.0135], [0, Y0, -.0185]], [[.0022, .0024], [.0048, .0062], [.0072, .0100], [.0086, .0112], [.0078, .0100], [.0056, .0070], [.0036, .0038]], 7, TH, oB)
az = np.r_[-.0155, np.linspace(-.022, -.139, 11)]; C = np.stack([0*az, Y0-.0000+0*az, az], 1); ar = np.interp(-az, [.0155, .022, .035, .06, .11, .139], [.0036, .0040, .0036, .0031, .0032, .0026]); ab = ['body', 'abd1', 'abd2', 'abd3']
Wa = chain_weights(C, [(0, Y0, 0), (0, Y0, -.016), (0, Y0, -.055), (0, Y0, -.095), (0, Y0, -.16)], ab, r, [.004, .01, .01]); half(C, np.stack([ar*.95, ar*1.08], 1), 5, AB, np.repeat(Wa[:, None], 6, 1).reshape(-1, len(r.names)))
half([[0, Y0, -.138], [0, Y0, -.1405]], [[.0026, .0028], [.0003, .0003]], 5, AB, one(r, 'abd3'), (.9, 1))
tube([[.0014, Y0+.0008, -.137], [.0034, Y0+.001, -.143], [.0050, Y0+.0002, -.150], [.0040, Y0-.0008, -.157], [.0014, Y0-.001, -.1625]], [.0009, .0009, .0008, .0006, .0002], 4, LT, one(r, 'abd3'))                  # long S-curved claspers
hw = one(r, 'head'); half([[0, Y0+.001, .0178], [0, Y0+.0008, .0205], [0, Y0+.0002, .0240], [0, Y0-.0012, .0272], [0, Y0-.0030, .0292]], [[.0022, .0024], [.0058, .0048], [.0062, .0054], [.0048, .0044], [.0012, .0012]], 6, HD, hw)
E0 = np.array([.0052, Y0+.0016, .0232]); D = np.array([.86, .30, .41]); D /= np.linalg.norm(D); tube([E0-D*.0005, E0+D*.0014, E0+D*.0029, E0+D*.0036], [.0036, .0034, .0019, .0001], 7, ET, hw)
tube([[.0016, Y0+.0038, .0265], [.0060, Y0+.0080, .0370], [.0125, Y0+.0100, .0480], [.0190, Y0+.0098, .0570]], [.00045, .00035, .00028, .0001], 3, LT, hw)
half([[0, Y0-.0036, .0238], [0, Y0-.0062, .0262], [0, Y0-.0068, .0288]], [[.0036, .0020], [.0032, .0018], [.0004, .0004]], 5, HD, hw)                                      # mandibles
for i, L in enumerate(LG): P = np.array(L); P[0] += [-.0008, .0014, 0]; wl = np.outer([1, 1, .5, 0, 0, 0], one(r, f'leg{i+1}L'))+np.outer([0, 0, .5, 1, 1, 1], one(r, f'shin{i+1}L')); tube([P[0], P[0]*.5+P[1]*.5+[0, .001, 0], P[1], P[1]*.5+P[2]*.5, P[2], P[3]], [.0016, .0015, .0011, .0009, .0006, .0003], 4, LT, np.repeat(wl[:, None], 5, 1).reshape(-1, len(r.names)))
nb = cnt()
for (Ln, ch, T, b, z, y, sweep) in ((LF, chF, WF, 'fw', .004, Y0+.0095, .0), (LH, chH, WH, 'hw', -.0085, Y0+.0088, -.0)):
    s = np.array([0, .05, .12, .22, .35, .5, .65, .8, .9, .96, 1.0]); c = np.linspace(0, 1, 5); G = np.zeros((11, 5, 3)); U = np.zeros((11, 5, 2)); x0 = .0055
    for i, a in enumerate(s): w = ch(a); lead = z+.0035*np.sin(a*np.pi*.8)-.006*a**2; lead = lead-(.0035*max(0, (a-.85)/.15)**2); G[i] = np.stack([np.full(5, x0+a*Ln), y+.0010*np.cos(c*np.pi*3)*(1-a)*np.minimum(1, 8*c*(1-c)+.3)-.0015*a**2, lead+.0025-c*w], 1); U[i] = T(np.full(5, a), c)
    t = ss(.25, .80, s)[:, None]; W = (1-t)*one(r, b+'L')+t*one(r, b+'tL'); H.grid(G, U, np.repeat(W[:, None], 5, 1).reshape(-1, len(r.names)))
def prims(V, U, F): w = U[F][:, :, 1].max(1) < 430.5/1024; return [(F[~w], {}), (F[w], dict(alphaMode='BLEND', doubleSided=True))]
# ------------------------------------------------- motion
def wings(p, f, h, tf=0.0, th=0.0, sw=(0, 0), pf=0, ph=0):
    for b, a, t, q, s in (('fw', f, tf, pf, sw[0]), ('hw', h, th, ph, sw[1])):
        for sd in 'LR': m = (lambda x: x) if sd == 'L' else mir; p['rot'][b+sd] = m(Ry(s)@Rz(a)@Rx(q)); p['rot'][b+'t'+sd] = m(Rz(t))
def align(a, b):
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float)); v = np.cross(a, b); c = a@b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3)+K+K@K/(1+c)
FT = [((.35, -.20, .90), (-.25, -.25, -.90)), ((.55, -.35, .70), (-.35, -.25, -.85)), ((.50, -.35, -.55), (-.30, -.10, -.95))]
def fold(p, k):
    if not k: return
    for i, (a, b) in enumerate(FT):
        P = np.array(LG[i]); R1 = align(P[1]-P[0], a); R2 = R1.T@align(P[3]-P[1], b)
        for sd in 'LR': p['rot'][f'leg{i+1}{sd}'] = R1 if sd == 'L' else mir(R1); p['rot'][f'shin{i+1}{sd}'] = R2 if sd == 'L' else mir(R2)
def flight(t):
    T_ = 6.0; x = t*T_; p = dict(rot={}, pos={}, scale={}); q = lambda k=1, a=0: np.sin(2*np.pi*(k*t+a)); amp = ss(0, .25, x)*ss(2.6, 2.2, x)+ss(3.9, 4.1, x)*ss(5.6, 5.2, x); w = 2*np.pi*12*x; f, h = np.sin(w), np.sin(w+1.9)
    wings(p, 4+amp*29*f+2*(1-amp)*q(3), 2+amp*29*h+1.5*(1-amp)*q(3, .2), amp*-7*np.cos(w), amp*-7*np.cos(w+1.9), (0, 0), amp*16*np.cos(w), amp*16*np.cos(w+1.9)); p['pos']['body'] = np.array([.012*q(1, .2), .018*q(1)+.008*q(3, .1)-amp*.0012*f, .01*q(2)]); p['rot']['body'] = E(-3+2.5*q(2), 3*q(1, .1), 5*q(1, .3)+2*q(2)); p['rot']['head'] = E(2*q(2, .5), 6*q(1, .4), -4*q(1, .3))
    for i in range(3): p['rot'][f'abd{i+1}'] = E(-1+1.2*q(2, -.06*i), 1.5*q(1, .1-.05*i), 0)
    fold(p, 1); return p
def perch(t):
    p = dict(rot={}, pos={}, scale={}); q = lambda k=1, a=0: np.sin(2*np.pi*(k*t+a)); z = blinks(t, (.35, .8), .03); wings(p, -5-3*z+.5*q(5), -4-3*z+.5*q(5, .1), -1, -1, (-5-4*z, 4)); p['rot']['head'] = E(3*q(2), 14*np.tanh(3*q(1, .1)), 8*np.tanh(4*q(1, .6))); p['rot']['body'] = E(-4+.3*q(4), 0, 0)
    for i in range(3): p['rot'][f'abd{i+1}'] = E(-1.5+.9*q(6, -.04*i), 0, 0)
    fold(p, 0); return p
if __name__ == '__main__':
    cl = dict(idle=sample(r, perch, 8, 72), walk=sample(r, flight, 6, 576)); publish(META, H, r, cl, dict(rot={}), A.encode(alpha=True), sys.argv[1] if len(sys.argv) > 1 else None, prims=prims)
