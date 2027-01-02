"""Azhdarchid pterosaur of Infernodrakon size (3.4-3.5 m span). Limb ratios from Quetzalcoatlus lawsoni / Zhejiangopterus (Padian et al. 2021,
Witton & Naish 2008): long stiff neck, long toothless bill, small torso, long wing metacarpal, membrane attached to the ankle.
Two files: azhdarchid_flight (glide, flap) and azhdarchid (folded wings, quadrupedal stalk)."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.sdf import *
from lib import parts as pt, quad
from lib.mesh import ss, mix, lin
from lib.noise import fbm, vnoise, ridged, fur, unit, Scales
from lib.rig import *
FLY = os.environ.get('PTERO', 'fly') == 'fly'

def head(b, HX, tagh='head', tagj='jaw'):
    """skull 0.80 m, level, occiput at origin."""
    lz = lambda P: ((P-HX.o)@HX.R)[:, 2]
    b.add(Loft([[0, -.040, -.01, .026, .018, .030], [0, -.052, .06, .032, .020, .032], [0, -.060, .18, .024, .017, .026], [0, -.064, .36, .0165, .013, .020], [0, -.064, .56, .011, .010, .014], [0, -.062, .73, .0055, .006, .007]], xf=HX, n=2.2), VK(.03, lambda P: .002+.025*(1-np.clip((lz(P)-.02)/.06, 0, 1))), tagj)
    b.add(Loft([[0, .0, -.03, .034, .040, .045], [0, .006, .03, .041, .046, .050], [0, .0, .10, .036, .046, .050], [0, -.008, .20, .028, .046, .040], [0, -.018, .33, .0215, .038, .031], [0, -.030, .50, .0145, .026, .021], [0, -.042, .66, .009, .015, .013], [0, -.050, .775, .0035, .006, .006]], xf=HX, n=2.15), VK(.03, lambda P: .002+.025*(1-np.clip((lz(P)-.04)/.08, 0, 1))), tagh)
    b.add(Loft([[0, .040, .22, .006, .010, .02], [0, .050, .10, .008, .018, .02], [0, .050, .0, .008, .020, .03], [0, .040, -.06, .006, .010, .02]], xf=HX), .018, tagh)      # low posterior crest
    b.cut(Ell([.036, .004, .22], [.012, .020, .070], rot(4, 5, 0), xf=HX), .012)                                                                                    # soft hollow over the naso-antorbital opening
    E0 = np.array([.0365, .010, .070]); b.add(Ell(E0-[.006, 0, 0], [.016, .017, .018], xf=HX), .010, tagh); b.cut(Ell(E0+[.0165, 0, .002], [.012, .008, .010], xf=HX), .003)
    return HX(E0-[.002, 0, 0]), HX.d(np.array([.96, .02, .28]))
EY = .0125

if FLY:
    HX = Xf(rot(9), (0, 0, 0), (0, .165, 1.10))
    SH, EL, WR, KN, P1, P2, TIP = [np.array(v) for v in ((.085, .055, .10), (.277, .085, .066), (.554, .085, .151), (.904, .080, .133), (1.331, .072, .026), (1.559, .066, -.076), (1.70, .062, -.165))]
    HP, KE, AN, TO = np.array([.045, .0, -.20]), np.array([.190, .020, -.395]), np.array([.235, .010, -.775]), np.array([.240, -.002, -.94])
    LE = np.array([[.05, .125], [.277, .066], [.554, .151], [.904, .133], [1.331, .026], [1.559, -.076], [1.70, -.165]])
    TE = np.array([[.05, -.22], [.10, -.285], [.15, -.345], [.19, -.44], [.215, -.60], [.235, -.765], [.33, -.665], [.5, -.55], [.7, -.465], [.9, -.41], [1.1, -.37], [1.3, -.325], [1.5, -.26], [1.62, -.21], [1.70, -.170]])
    def build():
        b = Body(reach=.1); b.add(Loft([[0, .02, -.34, .010, .010, .010], [0, .015, -.27, .030, .032, .030], [0, .012, -.18, .062, .060, .052], [0, .015, -.06, .078, .074, .076], [0, .015, .06, .088, .080, .098], [0, .025, .15, .076, .072, .088], [0, .045, .22, .054, .056, .060]], cap=.6, samples=60), 0)
        b.add(Loft([[0, .035, .14, .055, .055, .060], [0, .050, .24, .046, .046, .048], [0, .085, .45, .033, .034, .036], [0, .125, .70, .030, .031, .033], [0, .155, .93, .029, .031, .032], [0, .168, 1.06, .033, .036, .036], [0, .165, 1.12, .030, .030, .03]], cap=.6), .05)
        for p, q, ra, rb, k in ((SH-[.04, 0, 0], EL, .036, .021, .05), (EL, WR, .0235, .0155, .012), (WR, KN, .0165, .0115, .008), (KN, P1, .0125, .0085, .005), (P1, P2, .0085, .0058, .003), (P2, TIP, .0058, .0025, .002)): b.add(Loft([[*p, rb*1.0 if p is not None and False else ra, ra*.9, ra*.9], [*(p*.6+q*.4), (ra*.9+rb*.1), (ra+rb)*.47, (ra+rb)*.47], [*q, rb*1.15, rb, rb]], up=(0, 1, 0)), k, 'wing')
        b.add(muscle([.03, .0, .10], [.20, .072, .075], .046, .5), .05, 'wing')
        b.add(Loft([[*(WR+[-.01, 0, .008]), .007, .006, .006], [.47, .083, .195, .004, .004, .004], [.38, .078, .215, .002, .002, .002]]), .006, 'wing')                     # pteroid
        for i, (dx, dz) in enumerate(((.00, .050), (.022, .046), (.040, .036))): b.add(Loft([[*(KN+[-.01, 0, .006]), .006, .006, .006], [KN[0]+dx*.6, .076, KN[2]+dz*.7, .005, .005, .005], [KN[0]+dx, .068, KN[2]+dz, .003, .003, .004], [KN[0]+dx+.003, .058, KN[2]+dz+.008, .001, .001, .001]]), .004, 'wing')
        for p, q, ra, rb, k in ((HP, KE, .034, .019, .03), (KE, AN, .019, .0085, .01), (AN, TO, .0095, .004, .005)): b.add(Loft([[*p, ra, ra, ra], [*(p*.6+q*.4), ra*.92, ra*.92, ra*.92], [*q, rb, rb, rb]]), k, 'leg')
        for dx in (-.016, 0, .016): b.add(Loft([[*(AN*.4+TO*.6), .005, .004, .004], [TO[0]+dx, TO[1], TO[2]-.055, .0022, .0022, .0022]]), .004, 'leg')
        global EYE, EYE_D; EYE, EYE_D = head(b, HX); return b
    def parts():
        L = []; ns, nc = 23, 7; xs = np.r_[np.linspace(.055, .25, 7), np.linspace(.33, 1.697, ns-7)]; G = np.zeros((ns, nc, 3))
        for i, x in enumerate(xs):
            a = np.interp(x, LE[:, 0], LE[:, 1]); e = np.interp(x, TE[:, 0], TE[:, 1]); y0 = np.interp(x, [.05, .277, .554, .904, 1.331, 1.559, 1.70], [.05, .085, .085, .080, .072, .066, .062]); yl = np.interp(x, [.05, .19, .25, .5, 1.7], [.0, .018, .010, .05, .062])
            for j in range(nc): t = (j/(nc-1))**1.15; G[i, j] = [x, y0+(yl-y0)*t+.075*abs(a-e)*4*t*(1-t)*(1-.35*t), a+(e-a)*t]
        L.append(pt.sheet(G, 6, memb, .0025)); xs = np.linspace(.055, .545, 8); G = np.zeros((8, 3, 3)); zl = np.interp(xs, [.05, .15, .30, .42, .55], [.235, .225, .228, .212, .158])
        for i, x in enumerate(xs):
            a = np.interp(x, LE[:, 0], LE[:, 1]); y = np.interp(x, [.05, .277, .554], [.05, .085, .085])
            for j in range(3): t = j/2; G[i, j] = [x, y-.012*(1-t)+.004*t*(1-t), zl[i]+(a-zl[i])*t]
        L.append(pt.sheet(G, 6, memb, .0025)); L.append(pt.cap(EYE, EYE_D, EY, 3, 'head', ang=75, seg=10, rings=2, dens=5)); return L
    def rig():
        r = Rig(); r.bone('root', None, (0, 0, 0)); r.bone('body', 'root', (0, .015, 0)); p = 'body'
        for i, q in enumerate([(0, .045, .20), (0, .085, .45), (0, .125, .70), (0, .155, .93)]): p = r.bone(f'neck{i+1}', p, q)
        r.bone('head', p, HX([0, 0, -.01])); r.bone('jaw', 'head', HX([0, -.045, .03]))
        for n, par, q in zip(('wing1', 'wing2', 'wing3', 'wing4', 'wing5'), ('body', 'wing1', 'wing2', 'wing3', 'wing4'), (SH, EL, WR, KN, P1)): r.pair(n, par, q)
        for n, par, q in zip(('thigh', 'shank', 'foot'), ('body', 'thigh', 'shank'), (HP, KE, AN)): r.pair(n, par, q)
        ww = lambda P: chain_weights(np.c_[P[:, 0], np.zeros(len(P)), np.zeros(len(P))], [(0, 0, 0), (.085, 0, 0), (.277, 0, 0), (.554, 0, 0), (.904, 0, 0), (1.331, 0, 0), (1.75, 0, 0)], ['body', 'wing1L', 'wing2L', 'wing3L', 'wing4L', 'wing5L'], r, [.05, .05, .06, .06, .10])
        lw = lambda P: chain_weights(P, [(.02, 0, -.12), HP, KE, AN, TO+[0, 0, -.1]], ['body', 'thighL', 'shankL', 'footL'], r, [.03, .03, .02])
        r._ww, r._lw = ww, lw
        def skin(P, d):
            n = len(P); g = lambda k, s: np.exp(-np.clip(d[k], -.3*s, 60*s)/s); bw = chain_weights(P, [(0, .02, -.34), (0, .045, .20), (0, .085, .45), (0, .125, .70), (0, .155, .93), HX([0, 0, -.01]), HX([0, -.02, .75])], ['body', 'neck1', 'neck2', 'neck3', 'neck4', 'head'], r, [.05, .07, .07, .07, .03])
            z = ss(1.06, 1.12, P[:, 2]); one = lambda b_: np.eye(len(r.names))[r.ix[b_]][None].repeat(n, 0); mn = np.minimum(d['head'], d['jaw']); hh = np.exp(-np.clip(d['head']-mn, 0, 1)/.002)*z; jj = np.exp(-np.clip(d['jaw']-mn, 0, 1)/.002)*z; lg = g('leg', .014)*(P[:, 2] < -.1)
            w = [(bw, g('body', .014)*(1-z)), (ww(P), g('wing', .014)), (lw(P), lg), (one('head'), hh), (one('jaw'), jj)]; T = sum(a[1] for a in w)+1e-9; return sum(a*(c/T)[:, None] for a, c in w)
        return r, skin
    def memb(P, r):
        W = r._ww(P); L = r._lw(P); le = np.interp(P[:, 0], LE[:, 0], LE[:, 1]); te = np.interp(P[:, 0], TE[:, 0], TE[:, 1]); t = np.clip((le-P[:, 2])/(le-te), 0, 1); k = (ss(.75, .25, P[:, 0])*t**1.3)[:, None]; return W*(1-k)+L*k
    BND = dict(tail=-.34)
    META = dict(name='azhdarchid_flight', h=.0045, tris=7600, res=1024, ne=.006, e=.0016, lim=.02, aod=.12, wsmooth=2, height=0.5, walkSpeed=12.0, tags=['hellcreek', 'pterosaur', 'flying'],
                note='Azhdarchid, 3.4 m span (Infernodrakon size, B). Origin at the body, not on the ground. walkSpeed = airspeed; clip walk = five beats then a glide. Membrane to the ankle (B), short pycnofibres (B by analogy), colour conjecture (D).')
    dens = [(lambda P: ss(1.0, 1.1, P[:, 2]), (0, .15, 1.1), 1.6), (lambda P: ss(.0, -.3, P[:, 2])*ss(.1, .2, P[:, 0]), (.2, 0, -.3), 1.3)]
    def label(C): return (C[:, 0] > .30).astype(int)+2*(C[:, 2] > .30)+4*(C[:, 0] > .95)

def furdir(c, p):
    D = np.zeros((len(p), 3)); D[:, 2] = -1; D[:, 1] = -.25; lg = ss(.02, .0, c.tag['leg'] if len(p) == len(c.P) else 9)
    return unit(D)
def prepare(c):
    V, F = c.Vh, c.Fh; c.q = lambda p: (p-HX.o)@HX.R; c.sc = Scales(V, F, lambda p: .0045, 1); q = c.q(c.P); z = q[:, 2]
    c.bill = (c.mat == 0)*ss(.085, .13, z+.25*np.abs(q[:, 1]+.03)); nk = np.minimum(c.tag['body'], 9); c.fz = (c.mat == 0)*(1-c.bill)*ss(.030, .004, nk)*1.0; near = np.minimum(c.tag['head'], c.tag['jaw']); c.fz = np.maximum(c.fz, (c.mat == 0)*(1-c.bill)*ss(.01, .0, near))
def height(P, N, c):
    h = np.zeros(len(P)); b = c.mat == 0; p = P[b]; q = c.q(p); bk, fz = c.bill[b], c.fz[b]; D = np.broadcast_to(unit(np.array([0, -.3, -1.0])) if FLY else unit(np.array([0, -.8, -.6])), p.shape)
    hh = fz*(.0042*fur(p, D, 110, 9, 1)+.0035*fbm(p, 22, 2, 4)); e, _, _ = c.sc(p); hh += (1-fz)*(1-bk)*(-.0005*np.exp(-(e/.0009)**2)); hh += bk*.0006*ridged(q*[1, .6, .08], 160, 2, 5); h[b] = hh
    t = c.mat == 6
    if t.any():
        p = P[t]; x = p[:, 0]; z = p[:, 2]; fan = np.arctan2(-(z-.55), np.maximum(x+.55, .05)); u = fan*150; h[t] = .0007*np.sin(u+1.5*vnoise(p, 9, 3))*ss(.25, .6, x)+.0012*fbm(p*[1, 1, .45], 26, 3, 6)
    return h
def paint(c):
    P, N = c.P, c.N; n = len(P); col = np.zeros((n, 3)); ro = np.full(n, .88); b = c.mat == 0; p = P[b]; q = c.q(p); nn = N[b]; bk, fz = c.bill[b], c.fz[b]; D = np.broadcast_to(unit(np.array([0, -.3, -1.0])) if FLY else unit(np.array([0, -.8, -.6])), p.shape)
    up = ss(-.5, .5, nn[:, 1]+.25*fbm(p, 9, 3, 2)); w = mix(lin('#a89c84'), lin('#645a49'), up); w = mix(w, lin('#4a4237'), .5*ss(.1, .6, fbm(p, 6, 3, 7))*up); w = w*(1+.42*fur(p, D, 110, 9, 1)*fz)[:, None]
    bare = (1-fz)*(1-bk); w = mix(w, lin('#544a3d')*(1+.25*fbm(p, 18, 3, 9))[:, None], bare)
    k = mix(lin('#a08c68'), lin('#6e5f49'), ss(-.02, .035, q[:, 1]+.05*q[:, 2])); k = mix(k, lin('#4f4537'), .6*ss(.50, .78, q[:, 2])); k = k*(1+.18*fbm(q*[1, 1, .15], 45, 3, 4))[:, None]; w = mix(w, k, bk)
    gap = ss(.0026, .0006, np.abs(q[:, 1]-np.interp(q[:, 2], [.03, .18, .36, .56, .75], [-.040, -.044, -.0505, -.0535, -.0555])))*ss(.02, .05, q[:, 2]); w = w*(1-.7*gap)[:, None]; w = mix(w, lin('#241e18'), ss(.027, .013, np.linalg.norm(p-EYE, axis=1))*.7); col[b] = w; ro[b] = .92-.35*bk-.12*bare
    t = c.mat == 6
    if t.any():
        p = P[t]; top = N[t][:, 1] > 0; fan = np.arctan2(-(p[:, 2]-.55), np.maximum(p[:, 0]+.55, .05)); w = np.where(top[:, None], lin('#4f4638'), lin('#8a7a61')); w = w*(1+.22*fbm(p, 7, 4, 3)+.10*np.sin(fan*150+1.5*vnoise(p, 9, 3)))[:, None]; v = ss(.55, .9, ridged(p+.02*fbm(p, 14, 2, 1)[:, None], 9, 3, 8)); w = mix(w, w*.6, v*.5); col[t] = w; ro[t] = .7
    from trex import paint_eye
    paint_eye(c, c.mat == 3, col, ro, EYE, EYE_D, EY, lin('#a5762d'), lin('#3a2410'), pupil=.36); return np.clip(col, .004, 1), np.clip(ro, .2, 1)

def clips_fly(r):
    S = lambda t, k=1, ph=0: np.sin(2*np.pi*(k*t+ph)); mirr = lambda p, n, R: (p['rot'].__setitem__(n+'L', R), p['rot'].__setitem__(n+'R', mir(R)))
    def glide(t):
        p = dict(rot={'jaw': Rx(-.5)}, pos={}, scale={}); a = 1.6*S(t, 2)+.8*S(t, 3, .2); p['rot']['root'] = np.eye(3); p['rot']['body'] = E(.8*S(t, 1, .1), 0, 2.2*S(t)); p['pos']['body'] = np.array([0, .012*S(t, 2, .1), 0])
        for n, k in (('wing1', 1.0), ('wing2', .5), ('wing3', .6), ('wing4', .9), ('wing5', 1.2)): mirr(p, n, Rz(5.5*(n == 'wing1')-1.2*(n in ('wing3', 'wing4'))+a*k*(.6 if n == 'wing1' else .8)))
        for i in range(4): p['rot'][f'neck{i+1}'] = E(.5*S(t, 2, -.05*i), 3.2*S(t, 1, .3), 0)
        p['rot']['head'] = E(-1.5*S(t, 2, .1), 4*S(t, 1, .35), -2*S(t)); mirr(p, 'thigh', E(1.5*S(t, 2), 0, 0)); return p
    def flap(t):
        p = dict(rot={'jaw': Rx(-.5)}, pos={}, scale={}); c = np.cos(2*np.pi*t); d = lambda ph: np.cos(2*np.pi*(t-ph)); p['pos']['body'] = np.array([0, -.055*d(.02), 0]); p['rot']['body'] = E(1.6*S(t, 1, .1), 0, 0); up = .5+.5*d(.27)           # up = upstroke phase
        mirr(p, 'wing1', E(0, 0, 4+25*c)@Ry(-5*(ss(.2, .8, .5-.5*np.cos(2*np.pi*(t-.5))))*0)@Rx(-7*S(t, 1, .0))); mirr(p, 'wing2', Ry(-9*ss(.3, 1, .5-.5*np.cos(2*np.pi*(t-.25))))@Rz(-2+5*d(.08))); mirr(p, 'wing3', Ry(7*ss(.3, 1, .5-.5*np.cos(2*np.pi*(t-.25))))@Rz(-2+6*d(.12))); mirr(p, 'wing4', Rz(-3+9*d(.17))); mirr(p, 'wing5', Rz(-1+8*d(.22)))
        for i in range(4): p['rot'][f'neck{i+1}'] = E(-.9*S(t, 1, .08-.03*i), 0, 0)
        p['rot']['head'] = E(1.6*S(t, 1, .02), 0, 0); mirr(p, 'thigh', E(5*c, 0, 0)); return p
    def flight(t):
        """default loop: a short burst of five beats, then a long glide."""
        n = 20; x = t*n; a = ss(0, .8, x)*ss(6, 4.6, x); g = glide(t); 
        if a <= 0: return g
        f = flap(x % 1.0); R = {}
        for k in set(g['rot']) | set(f['rot']):
            m = g['rot'].get(k, np.eye(3))*(1-a)+f['rot'].get(k, np.eye(3))*a; u_, _, v_ = np.linalg.svd(m); R[k] = u_@v_
        return dict(rot=R, pos={'body': g['pos']['body']*(1-a)+f['pos']['body']*a}, scale={})
    return dict(walk=sample(r, flight, 14.4, 240), glide=sample(r, glide, 7, 42), flap=sample(r, flap, .72, 16))

if FLY:
    clips = clips_fly
    if __name__ == '__main__':
        from lib import species; species.main(sys.modules[__name__], 330, (0, .05, .3), HX([0, -.02, .35]), 700)
