"""Borealosuchus sternbergii type crocodylian, 2.4 m. Generalised crocodylian build: moderately narrow smooth snout, rectangular dorsal plates in transverse rows."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.sdf import *
from lib import parts as pt, sprawl
from lib.mesh import ss, mix, lin
from lib.noise import fbm, vnoise, ridged, Scales
from lib.rig import *
HX = Xf(rot(3), (0, 0, 0), (0, .165, .555))                    # skull occiput, 0.31 m long
EYE = HX([.0345, .047, .070]); d_ = np.array([.90, .30, .32]); EYE_D = HX.d(d_/np.linalg.norm(d_)); EYE_R = .0135
HIP, KNE, ANK, HT = np.array([.070, .155, -.33]), np.array([.185, .165, -.235]), np.array([.190, .050, -.315]), np.array([.205, 0, -.235])
SHO, ELB, WRI, FT = np.array([.080, .130, .315]), np.array([.168, .115, .235]), np.array([.178, .030, .305]), np.array([.186, 0, .345])
J = dict(hips=(0, .165, -.33), spine=(0, .165, -.10), chest=(0, .16, .14), breath=(0, .13, .02), neck=[(0, .158, .37), (0, .163, .46)], head=HX([0, .0, .0]), head_end=HX([0, -.01, .32]), tail=[(0, .155, -.47), (0, .140, -.66), (0, .118, -.86), (0, .095, -1.06), (0, .075, -1.26)], tail_tip=(0, .060, -1.52),
         hind=[HIP, KNE, ANK], hind_tip=HT, fore=[SHO, ELB, WRI], fore_tip=FT, eye=EYE, eye_d=EYE_D)
META = dict(name='borealosuchus', h=.0045, tris=6200, res=1024, ne=.006, e=.0016, lim=.012, aod=.10, wsmooth=3, height=.28, tags=['hellcreek', 'crocodylian', 'small'],
            note='Borealosuchus sternbergii type, 2.4 m. Idle = basking on the belly. Build and plates from crocodylians in general and the genus (B); colour conjecture (D).')
TZ = [-1.52, -1.26, -1.06, -.86, -.66, -.47, -.33, -.1, .1, .3, .42, .55]; TY = [.062, .088, .124, .163, .204, .236, .252, .262, .258, .246, .232, .222]
def build():
    b = Body(reach=.12); t = lambda z, top, bot, w, nu=2.0, nd=2.1: [0, (top+bot)/2, z, w, (top-bot)/2, (top-bot)/2, nu, nd]
    b.add(Loft([t(-1.52, .062, .054, .003), t(-1.26, .088, .052, .010), t(-1.06, .124, .052, .019, 2.2), t(-.86, .163, .058, .031, 2.4), t(-.66, .204, .068, .052, 2.5), t(-.47, .236, .076, .080, 2.5), t(-.33, .252, .078, .102, 2.5), t(-.10, .262, .060, .140, 2.5), t(.10, .258, .056, .145, 2.5), t(.30, .246, .066, .115, 2.4), t(.42, .232, .088, .084, 2.3), t(.52, .224, .104, .070, 2.3), t(.58, .212, .116, .06)], cap=.5, samples=110), 0)
    b.add(Ell([.030, .102, .50], [.045, .036, .07]), .03)                                                                      # throat / jaw muscle
    b.add(Loft([[*(HIP+[-.03, .01, 0]), .045, .055, .055], [*(HIP*.6+KNE*.4), .036, .042, .044], [*(HIP*.25+KNE*.75), .030, .032, .034], [*KNE, .024, .025, .025]], up=(0, 1, 0), cap=.5), .035, 'hind'); b.add(Ell(HIP+[.005, -.02, -.05], [.045, .045, .07]), .04, 'hind')
    b.add(Loft([[*KNE, .024, .025, .025], [*(KNE*.65+ANK*.35), .0255, .026, .027], [*(KNE*.3+ANK*.7), .0195, .019, .019], [*ANK, .0165, .016, .016]], up=(0, 0, 1)), .014, 'hind')
    b.add(Loft([[*(SHO+[-.03, .0, 0]), .034, .044, .044], [*(SHO*.5+ELB*.5), .026, .030, .031], [*ELB, .0195, .020, .020]], up=(0, 1, 0), cap=.5), .03, 'fore'); b.add(Loft([[*ELB, .0195, .020, .020], [*(ELB*.65+WRI*.35), .0205, .020, .021], [*WRI, .0135, .013, .013]], up=(0, 0, 1)), .012, 'fore')
    global TH, TF
    TH = sprawl.foot(b, ANK, HT, 24, [(.072, .0085), (.088, .0085), (.088, .0078), (.070, .0068)], .0165, .010, 'hind', splay=12); TF = sprawl.foot(b, WRI, FT, 38, [(.034, .0068), (.044, .0068), (.048, .0068), (.042, .0058), (.032, .0052)], .013, .008, 'fore', splay=19)
    # web between hind toes
    b.add(Loft([[HT[0]-.018, .004, HT[2]+.0, .001, .003, .003], [HT[0]+.014, .0045, HT[2]+.035, .034, .0035, .0035], [HT[0]+.022, .004, HT[2]+.052, .030, .0025, .0025]], n=3), .006, 'hind')
    lz = lambda P: ((P-HX.o)@HX.R)[:, 2]; k = VK(.03, lambda P: .0015+.03*(1-np.clip((lz(P)-.02)/.05, 0, 1)))
    b.add(Loft([[0, -.024, -.03, .060, .024, .032], [0, -.027, .03, .066, .018, .030], [0, -.029, .09, .056, .013, .024], [0, -.029, .15, .039, .010, .016], [0, -.027, .22, .028, .008, .012], [0, -.026, .285, .025, .007, .010], [0, -.026, .306, .017, .006, .008]], n=2.3, xf=HX), k, 'jaw')
    b.add(Loft([[0, .010, -.03, .056, .046, .034], [0, .012, .015, .066, .038, .034], [0, .010, .06, .063, .034, .030], [0, .006, .095, .053, .029, .025], [0, -.001, .13, .0415, .0235, .0185], [0, -.005, .175, .0325, .019, .015], [0, -.008, .225, .0275, .0155, .0125], [0, -.007, .27, .0265, .0155, .0125], [0, -.008, .298, .0235, .0145, .0115], [0, -.010, .312, .013, .009, .008]], n=2.45, xf=HX), k, 'head')
    b.add(Loft([[.022, .047, .02, .014, .006, .010], [.026, .052, .062, .016, .0125, .014], [.027, .045, .098, .013, .006, .010]], xf=HX), .010, 'head')     # raised orbit
    b.add(Ell([.030, .038, .010], [.030, .012, .030], xf=HX), .010, 'head'); b.add(Ell([.009, .0085, .281], [.009, .006, .013], xf=HX), .005, 'head')         # skull table; narial rim
    b.cut(Ell([.0075, .0155, .281], [.0032, .005, .0055], xf=HX), .002); b.cut(Ell([.052, .030, .008], [.008, .0035, .022], xf=HX), .004)                       # nostril, ear slit
    wv = lambda z: -.0205+.0035*np.sin((z-.05)/.27*np.pi*3.1)*(z > .05)-.004*ss(.07, .0, np.array([z]))[0]
    b.cut(Loft([[0, wv(z), z, .09, .0011, .0011] for z in np.linspace(-.0, .33, 22)], n=6, xf=HX), .002)
    ye = np.degrees(np.arctan2(EYE_D[0], EYE_D[2])); b.add(Ell(EYE-EYE_D*.006, [.0165, .0155, .0165], rot(0, ye, 0)), .006, 'head'); b.cut(Ell(EYE+EYE_D*.0155, [.0115, .0080, .010], rot(0, ye, 0)), .002)
    b.cut(Half([0, .0012, 0], [0, 1, 0], [-.1, -.1, -1.0], [.5, .012, .6]), .003); b.J = J; return b

def parts():
    L = []
    for i, z in enumerate(np.linspace(-.40, -1.06, 17)):        # paired tail crest, converging
        k = np.interp(z, [-1.06, -.9, -.6, -.4], [1, 1, .75, .5]); x = np.interp(z, [-1.06, -.85, -.6, -.4], [.004, .012, .030, .046]); y = np.interp(z, TZ, TY)-.006-.15*x; h = .024*k; l = .021
        V = np.array([[x, y, z+l], [x, y+h, z-l*.8], [x, y, z-l*1.05], [x+.006, y-.002, z]]); V = np.r_[V, V[:3]-[.0035, 0, 0]]; F = np.array([[0, 3, 1], [3, 2, 1], [4, 5, 6]]); N = np.array([[.9, .2, .3], [.5, .8, -.1], [.9, .2, -.3], [.95, .3, 0], [-.9, .3, .2], [-.5, .8, 0], [-.9, .3, -.2]])
        fc = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); fl = (fc*N[F].mean(1)).sum(1) < 0; F[fl] = F[fl][:, ::-1]; L.append(pt.Part(V, F, 5, next((f'tail{j}' for j in range(5, 0, -1) if z < J['tail'][j-1][2]), 'hips'), N/np.linalg.norm(N, axis=1)[:, None], 1.3))
    for i, z in enumerate(np.linspace(-1.10, -1.46, 10)):       # single crest
        y = np.interp(z, TZ, TY)-.004; h = .026*np.interp(z, [-1.46, -1.1], [.35, 1]); l = .020; V = np.array([[.0028, y, z+l], [0, y, z+l*1.1], [0, y+h, z-l*.7], [0, y, z-l], [.0028, y, z-l*.9]]); F = np.array([[0, 2, 1], [0, 4, 2], [4, 3, 2]]); N = np.array([[.95, .2, .2], [.6, .3, .7], [.5, .8, 0], [.6, .3, -.7], [.95, .2, -.2]])
        fc = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); fl = fc[:, 0] < 0; F[fl] = F[fl][:, ::-1]; L.append(pt.Part(V, F, 5, 'tail4' if z > J['tail'][4][2] else 'tail5', N/np.linalg.norm(N, axis=1)[:, None], 1.3))
    L += sprawl.claws(TH[:3], 'footL', ln=2.4)+sprawl.claws(TF[:3], 'handL', ln=2.2)
    w = lambda z: np.interp(z, [.09, .13, .175, .225, .27, .298], [.0535, .0415, .0325, .0275, .0262, .0225]); wv = lambda z: -.0205+.0035*np.sin((z-.05)/.27*np.pi*3.1)
    for i, z in enumerate(np.linspace(.115, .300, 15)):         # upper teeth outside the lower jaw; a few lower ones
        r = .0021*(1+.55*np.sin((z-.05)/.27*np.pi*3.1)); x = w(z)-.0015; L.append(pt.tube([HX([x-.001, wv(z)+.003, z]), HX([x+.0005, wv(z)-r*3.4, z-.0005])], [r, r*.12], 1, 'head', seg=4, dens=.6))
    L.append(pt.cap(EYE, EYE_D, EYE_R, 3, 'head', ang=70, seg=10, rings=2, dens=5)); L.append(pt.lid(EYE, EYE_D, EYE_R*1.07, 4, 'lidL', seg=6, rings=2, dens=2.5)); return L
dens = [(lambda P: ss(.50, .62, P[:, 2]), (0, .16, .6), 1.55), (lambda P: ss(.07, .03, P[:, 1])*ss(.10, .15, P[:, 0]), lambda P: np.stack([np.full(len(P), .2), np.zeros(len(P)), np.where(P[:, 2] > 0, .33, -.27)], 1), 1.5)]
def label(C): return np.digitize(C[:, 2], [-.80, -.38, .12, .52])
W = dict(tail=.06, tail0=.06, hip=.07, spine=.08, neck=[.05, .04, .035], head=.02, breath=(.16, .10, .17), legs=.012, hind=[.045, .03, .018], fore=[.035, .025, .014])
def rig(): r = sprawl.make_rig(J); return r, sprawl.skinner(J, r, W)

P_ = .043
def grid(p, c):
    """dorsal plates: transverse rows (period P_) and columns; returns edge distance (0 at seams), keel distance, row id, column id, mask."""
    top = np.interp(p[:, 2], TZ, TY); w = np.interp(p[:, 2], [-1.52, -1.06, -.66, -.33, 0, .2, .42, .55], [.01, .02, .05, .10, .145, .135, .085, .07]); x = np.abs(p[:, 0]); s = x+np.maximum(0, top-p[:, 1]-.25*x)*.8; cw = np.clip(w*.31, .012, .043); u = p[:, 2]/P_+.03*vnoise(p, 30, 3); v = s/cw; ru, rv = np.floor(u), np.floor(v); fu, fv = u-ru, v-rv
    ed = np.minimum(np.minimum(fu, 1-fu)*P_, np.minimum(fv, 1-fv)*cw); m = ss(3.15, 2.9, v)*ss(.47, .44, p[:, 2]); kl = np.abs(fv-.5)*cw; return ed, kl, fu, ru*7.3+rv*3.1, m
def prepare(c):
    V, F = c.Vh, c.Fh; c.q = lambda p: (p-HX.o)@HX.R; c.sc = Scales(V, F, lambda p: .0105-.003*ss(.1, .0, p[:, 1])-.0035*ss(.45, .6, p[:, 2]), 1); q = c.q(c.P); c.leg = ss(.006, -.002, np.minimum(c.tag['hind'], c.tag['fore'])); c.hd = ss(.0, .03, q[:, 2])*(c.mat == 0)
def height(P, N, c):
    h = np.zeros(len(P)); b = c.mat == 0; p = P[b]; leg, hd = c.leg[b], c.hd[b]; ed, kl, fu, rid, m = grid(p, c); m = m*(1-leg)*(1-hd); q = c.q(p)
    hh = m*(.0022*ss(0, .0045, ed)+.0022*np.exp(-(kl/.0035)**2)*ss(.02, .35, fu)*ss(1, .75, fu)+.0005*vnoise(p, 160, 4)); e, d, r = c.sc(p); bel = ss(.1, -.5, N[b][:, 1]); hh += (1-m)*(1-hd)*(.0011*ss(0, .0028, e)*(1-.6*bel)+.0008*(r > .7)*np.exp(-(d/.004)**2))
    hh += hd*(.0010*fbm(p, 60, 3, 7)-.0009*ss(.35, .75, ridged(p, 75, 2, 8))*ss(-.2, .3, N[b][:, 1])-.0005*np.exp(-(e/.0011)**2)); h[b] = hh; t = c.mat == 5; h[t] = .0004*vnoise(P[t], 300, 2); return h
def paint(c):
    P, N = c.P, c.N; n = len(P); col = np.zeros((n, 3)); ro = np.full(n, .62); b = c.mat == 0; p = P[b]; leg, hd = c.leg[b], c.hd[b]; nn = N[b]; ed, kl, fu, rid, m = grid(p, c); m = m*(1-leg)*(1-hd); q = c.q(p)
    top = np.interp(p[:, 2], TZ, TY); bot = np.interp(p[:, 2], [-1.52, -1.06, -.66, -.47, -.33, -.1, .1, .3, .42, .55, .8], [.054, .052, .068, .076, .078, .06, .056, .066, .088, .11, .12]); v = np.clip((p[:, 1]-bot)/(top-bot), 0, 1)+.07*fbm(p, 14, 3, 2)
    w = mix(lin('#a1997a'), lin('#5d5b45'), ss(.10, .42, v)); w = mix(w, lin('#3d3d2f'), ss(.45, .85, v)); bd = ss(.1, .7, np.sin(p[:, 2]*2*np.pi/.155+1.4*vnoise(p, 9, 5))+.5*fbm(p, 18, 3, 6)); w = mix(w, lin('#28281f'), .5*bd*ss(.2, .5, v)*(1-hd)); w = mix(w, mix(lin('#5d5b45'), lin('#41402f'), ss(.0, .5, nn[:, 1])), leg)
    w = mix(w, mix(lin('#9c9474'), lin('#45442f'), ss(-.030, -.010, q[:, 1]+.008*fbm(p, 40, 3, 3))), hd); e, d, r = c.sc(p); w = w*(1+.25*fbm(p, 25, 4, 11)+.10*(r-.5))[:, None]; w = w*(1-m*.42*ss(.0035, .0, ed)+m*.16*np.exp(-(kl/.004)**2)-(1-m)*(1-hd)*.28*np.exp(-(e/.0015)**2)-hd*.10*np.exp(-(e/.0012)**2))[:, None]
    wv = -.0205+.0035*np.sin((q[:, 2]-.05)/.27*np.pi*3.1)*(q[:, 2] > .05)-.004*ss(.07, .0, q[:, 2]); w = w*(1-.75*ss(.0026, .0006, np.abs(q[:, 1]-wv))*ss(.0, .02, q[:, 2]))[:, None]; col[b] = w; ro[b] = .62+.12*m-.05*hd
    t = c.mat == 2; col[t] = lin('#2c281f'); ro[t] = .45; t = c.mat == 1; col[t] = lin('#b9a983'); ro[t] = .35; t = c.mat == 5; col[t] = lin('#35352a')*(1+.3*vnoise(P[t], 60, 2))[:, None]; t = c.mat == 4; col[t] = lin('#3a392b'); ro[t] = .5
    from trex import paint_eye
    paint_eye(c, c.mat == 3, col, ro, EYE, EYE_D, EYE_R, lin('#8c7a3a'), lin('#3b3016'), pupil=.62, slit=.22); return np.clip(col, .004, 1), np.clip(ro, .2, 1)
MO = dict(V=.45, T=1.55, duty=.66, lift=(.045, .035), hip_yaw=9, chest_yaw=7, tail_yaw=[6, 11, 17, 24, 30], tail_lag=.11, tail_lift=[-1.5, -1.5, 0, 1, 1], rise=.012, bob=.004, roll=2, track=(.035, .02), bias=(.03, .0), foot=(1, .9), T_idle=14, breaths=4, breath=.045,
          rest=.060, rest_h=(.02, 0, .01), rest_f=(.015, 0, .0), rest_yaw=(8, 10), look=9, look_up=2, tail_curve=[4, 10, 18, 26, 32], tail_idle=.5, tail_rest=[-1.5, .5, 1.5, 1.5, 1], pitch_rest=dict(head=1.5))
META['walkSpeed'] = MO['V']
def clips(r): return sprawl.Motion(r, J, MO).clips()
def rest(r): return sprawl.Motion(r, J, MO).rest()
if __name__ == '__main__':
    from lib import species; species.main(sys.modules[__name__], 480, (0, .13, -.35), HX([0, 0, .15]), 1500)
