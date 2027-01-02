"""Hylonomus lyelli, 20 cm: small slim early (near-)amniote, sprawling, long toes and tail, dry overlapping scales above."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.sdf import *
from lib import parts as pt, sprawl
from lib.mesh import ss, mix, lin
from lib.noise import fbm, vnoise, ridged, Scales
from lib.rig import *
HX = Xf(rot(2), (0, 0, 0), (0, .0165, .0500))
EYE = HX([.0049, .0021, .0108]); d_ = np.array([.93, .22, .28]); EYE_D = HX.d(d_/np.linalg.norm(d_)); EYE_R = .0017
HIP, KNE, ANK, HT = np.array([.0050, .0115, -.0360]), np.array([.0205, .0135, -.0270]), np.array([.0225, .0032, -.0320]), np.array([.0250, 0, -.0265])
SHO, ELB, WRI, FT = np.array([.0062, .0105, .0330]), np.array([.0180, .0095, .0260]), np.array([.0200, .0022, .0330]), np.array([.0215, 0, .0372])
J = dict(hips=(0, .0135, -.036), spine=(0, .013, -.012), chest=(0, .0128, .014), breath=(0, .0115, 0), neck=[(0, .0135, .0385), (0, .015, .0445)], head=HX([0, 0, .0005]), head_end=HX([0, 0, .025]), tail=[(0, .0122, -.046), (0, .0095, -.062), (0, .0066, -.080), (0, .0046, -.098), (0, .0032, -.114)], tail_tip=(0, .0018, -.130),
         hind=[HIP, KNE, ANK], hind_tip=HT, fore=[SHO, ELB, WRI], fore_tip=FT, eye=EYE, eye_d=EYE_D, lids=False)
META = dict(name='hylonomus', h=.00038, tris=2400, res=512, ne=.0007, e=.00022, lim=.0015, aod=.010, wsmooth=2, height=.02, tags=['carboniferous', 'small', 'amniote'],
            note='Hylonomus lyelli, 20 cm, after Dawson (A for bones, 2026 taxonomy of its amniote status disputed). Skin, scales above and colour are D.')
def build():
    b = Body(reach=.01)
    b.add(Loft([[0, .0018, -.130, .0003, .0003, .0003], [0, .0032, -.114, .0009, .0009, .0009], [0, .0046, -.098, .0014, .0015, .0015], [0, .0066, -.080, .0021, .0022, .0023], [0, .0095, -.062, .0029, .0031, .0033], [0, .0122, -.046, .0043, .0043, .0046], [0, .0135, -.036, .0060, .0052, .0058], [0, .0135, -.022, .0079, .0056, .0078], [0, .0130, -.004, .0091, .0060, .0086], [0, .0130, .014, .0090, .0062, .0082], [0, .0132, .029, .0074, .0057, .0065], [0, .0140, .039, .0053, .0048, .0050], [0, .0155, .0465, .0050, .0042, .0044], [0, .0162, .051, .0050, .004, .004]], n=2.1, cap=.5, samples=110), 0)
    for A, B_, C, D, r, tg in ((HIP, KNE, ANK, HT, (.0042, .0024, .0013), 'hind'), (SHO, ELB, WRI, FT, (.0035, .0019, .0011), 'fore')): b.add(Loft([[*(A+[-.002, 0, 0]), r[0]*1.1, r[0]*1.1, r[0]*1.1], [*(A*.5+B_*.5), r[0]*.82, r[0]*.85, r[0]*.85], [*B_, r[1], r[1], r[1]]], up=(0, 1, 0), cap=.5), .0025, tg); b.add(Loft([[*B_, r[1], r[1], r[1]], [*(B_*.6+C*.4), r[1]*.95, r[1]*.95, r[1]*.95], [*C, r[2], r[2], r[2]]], up=(0, .2, 1), cap=.5), .0008, tg)
    global TH, TF
    TH = sprawl.foot(b, ANK, HT, 40, [(.0042, .00080), (.0066, .00082), (.0088, .00082), (.0104, .00082), (.0070, .00078)], .0014, .0006, 'hind', splay=13); TF = sprawl.foot(b, WRI, FT, 30, [(.0034, .00072), (.0048, .00075), (.0060, .00075), (.0064, .00075), (.0042, .00070)], .0012, .0005, 'fore', splay=18)
    b.add(Loft([[0, .0, -.0015, .0046, .0038, .0042], [0, .0002, .003, .0058, .0038, .0044], [0, .0003, .0075, .0061, .0037, .0042], [0, -.0001, .0120, .0050, .0033, .0036], [0, -.0009, .0165, .0036, .0026, .0027], [0, -.0016, .0200, .0025, .0020, .0019], [0, -.0021, .0224, .0013, .0012, .0011]], n=2.35, cap=.5, xf=HX), .0015, 'head')
    b.cut(Ell([.0021, -.0008, .0210], [.0005, .0004, .0006], xf=HX), .0003)
    ye = np.degrees(np.arctan2(EYE_D[0], EYE_D[2])); b.add(Ell(EYE-EYE_D*.0008, [.0023, .0021, .0021], rot(0, ye, 0)), .0012, 'head'); b.cut(Ell(EYE+EYE_D*.0019, [.0015, .00115, .0013], rot(0, ye, 0)), .0004)
    b.cut(Half([0, .00012, 0], [0, 1, 0], [-.01, -.01, -.14], [.06, .0016, .06]), .0003); return b
def parts():
    L = sprawl.claws(TH[1:], 'footL', ln=1.9, seg=3)+sprawl.claws(TF[1:], 'handL', ln=1.9, seg=3); L.append(pt.cap(EYE, EYE_D, EYE_R, 3, 'head', ang=70, seg=8, rings=2, dens=3.5)); return L
dens = [(lambda P: ss(.045, .055, P[:, 2]), (0, .016, .055), 1.5)]
def label(C): return np.digitize(C[:, 2], [-.056, .047])
W = dict(tail=.007, tail0=.007, hip=.009, spine=.010, neck=[.005, .004], head=.003, breath=(.011, .009, .018), legs=.0009, hind=[.004, .003, .0016], fore=[.0035, .0025, .0014])
def rig(): r = sprawl.make_rig(J); return r, sprawl.skinner(J, r, W)
def ovl(p, c):
    """overlapping scale rows on the back, approximated by a brick grid in body coordinates."""
    x = np.abs(p[:, 0]); per = .00150; top = np.interp(p[:, 2], [-.13, -.08, -.046, -.01, .03, .05], [.002, .009, .0165, .019, .019, .020]); s = x+np.maximum(0, top-p[:, 1]-.4*x)*.85; u = p[:, 2]/per; ru = np.floor(u); v = s/(per*.95)+.5*(ru % 2); fu, fv = u-ru, v-np.floor(v)-.5; r = np.hypot((fu-.55)*1.0, fv*1.15); return r, fu, ru*5.1+np.floor(v)*2.7
def prepare(c): c.sc = Scales(c.Vh, c.Fh, lambda p: .0011, 1); c.q = lambda p: (p-HX.o)@HX.R; c.hd = ss(.0015, .006, c.q(c.P)[:, 2])*(c.mat == 0); c.leg = ss(.0006, -.0001, np.minimum(c.tag['hind'], c.tag['fore']))*(c.mat == 0)
GAP = lambda q: np.abs(q[:, 1]-np.interp(q[:, 2], [.003, .009, .016, .0224], [-.0028, -.0022, -.0021, -.0024]))
def height(P, N, c):
    h = np.zeros(len(P)); b = c.mat == 0; p = P[b]; hd, leg = c.hd[b], c.leg[b]; r, fu, _ = ovl(p, c); up = ss(-.55, -.1, N[b][:, 1]); e, _, _ = c.sc(p); h[b] = (1-hd)*((1-leg)*up*(.00022*ss(.62, .35, r)+.00010*(1-fu))+(1-(1-leg)*up)*.00012*ss(0, .00035, e))+hd*(.00010*fbm(p, 700, 3, 3)+.00005*ss(0, .0002, e)); return h
def paint(c):
    P, N = c.P, c.N; n = len(P); col = np.zeros((n, 3)); ro = np.full(n, .68); b = c.mat == 0; p = P[b]; nn = N[b]; hd, leg = c.hd[b], c.leg[b]; q = c.q(p); r, fu, rid = ovl(p, c); up = ss(-.55, -.1, nn[:, 1])
    v = nn[:, 1]+.25*fbm(p, 260, 3, 2); w = mix(lin('#8C7C5F'), lin('#5B4A35'), ss(-.55, .15, v)); w = mix(w, lin('#43372a'), .45*np.exp(-((nn[:, 1]-.15)/.22)**2)*(1-leg)*ss(-.10, -.02, p[:, 2])); w = mix(w, lin('#3d3226'), .35*ss(.1, .5, fbm(p, 330, 3, 7))*ss(0, .4, nn[:, 1])); w = w*(1+.18*np.sin(rid*12.9)*(1-hd)*(1-leg)*up*.6-.28*ss(.42, .62, r)*(1-hd)*(1-leg)*up)[:, None]; e, _, _ = c.sc(p); w = w*(1-.18*np.exp(-(e/.00016)**2)*np.maximum(hd, leg))[:, None]
    w = w*(1-.6*ss(.00035, .0001, GAP(q))*ss(.002, .004, q[:, 2]))[:, None]; w = mix(w, lin('#2a2219'), .5*ss(0.0032, .0018, np.linalg.norm(p-EYE, axis=1))); w = mix(w, lin('#3d3226'), .5*leg*ss(.004, .0, p[:, 1])); col[b] = w; ro[b] = .62+.1*(1-up)
    t = c.mat == 2; col[t] = lin('#3a2f22'); ro[t] = .5; t = c.mat == 4; col[t] = lin('#4a3c2b')
    from trex import paint_eye
    paint_eye(c, c.mat == 3, col, ro, EYE, EYE_D, EYE_R, lin('#4a3720'), lin('#1d150d'), pupil=.5); return np.clip(col, .004, 1), np.clip(ro, .2, 1)
MO = dict(V=.12, T=.40, duty=.55, lift=(.007, .006), hip_yaw=15, chest_yaw=12, head_yaw=.15, tail_yaw=[10, 17, 25, 32, 38], tail_lag=.12, rise=.0012, roll=2, bob=.0004, foot=(1.1, 1), bias=(.006, .001), T_idle=9, breaths=9, breath=.05, rest=.0015, look=20, look_up=14, tail_curve=[6, 14, 20, 16, 4], tail_idle=.5, tail_rest=[-1, 0, 1, 0, 0], k_idle=72, k_walk=16)
META['walkSpeed'] = MO['V']
def clips(r): return sprawl.Motion(r, J, MO).clips()
def rest(r): return sprawl.Motion(r, J, MO).rest()
if __name__ == '__main__':
    from lib import species; species.main(sys.modules[__name__], 5000, (0, .01, -.03), HX([0, 0, .01]), 16000)
