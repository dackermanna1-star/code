"""Dendrerpeton (terrestrial temnospondyl), 45 cm: flat broad head, sideways eyes, large tympanum in the notch behind the eye, stout limbs, 4 fingers / 5 toes, no tail fin, damp skin."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.sdf import *
from lib import parts as pt, sprawl
from lib.mesh import ss, mix, lin
from lib.noise import fbm, vnoise, ridged, Scales
from lib.rig import *
HX = Xf(rot(2), (0, 0, 0), (0, .043, .108))                      # skull 0.090 long, 0.080 wide
EYE = HX([.0290, .0072, .0400]); d_ = np.array([.88, .32, .34]); EYE_D = HX.d(d_/np.linalg.norm(d_)); EYE_R = .0066
HIP, KNE, ANK, HT = np.array([.018, .030, -.078]), np.array([.056, .034, -.060]), np.array([.062, .0095, -.078]), np.array([.067, 0, -.066])
SHO, ELB, WRI, FT = np.array([.022, .029, .070]), np.array([.054, .027, .054]), np.array([.060, .0075, .072]), np.array([.0635, 0, .081])
J = dict(hips=(0, .035, -.078), spine=(0, .035, -.028), chest=(0, .035, .026), breath=(0, .030, -.002), neck=[(0, .038, .086)], head=HX([0, 0, .002]), head_end=HX([0, 0, .095]), tail=[(0, .032, -.102), (0, .026, -.140), (0, .019, -.180), (0, .012, -.220)], tail_tip=(0, .005, -.274),
         hind=[HIP, KNE, ANK], hind_tip=HT, fore=[SHO, ELB, WRI], fore_tip=FT, eye=EYE, eye_d=EYE_D)
META = dict(name='dendrerpeton', h=.0015, tris=3000, res=512, ne=.002, e=.0007, lim=.005, aod=.03, wsmooth=2, height=.062, tags=['carboniferous', 'small', 'amphibian'],
            note='Dendrerpeton, 45 cm, terrestrial temnospondyl (proportions A/B after Holmes et al. 1998 via the dossier; skin and colour D).')
def build():
    b = Body(reach=.03)
    b.add(Loft([[0, .005, -.274, .0008, .0012, .0012], [0, .012, -.220, .0040, .0060, .0062], [0, .019, -.180, .0066, .0092, .0095], [0, .026, -.140, .0100, .0125, .0130], [0, .032, -.102, .0160, .0155, .0165], [0, .0345, -.078, .0215, .0175, .0190], [0, .0335, -.045, .0300, .0195, .0250], [0, .0325, -.005, .0340, .0205, .0270], [0, .0335, .035, .0335, .0205, .0265], [0, .0355, .070, .0300, .0190, .0225], [0, .0390, .095, .0270, .0165, .0180], [0, .0420, .115, .025, .0150, .0150]], n=2.15, cap=.5, samples=110), 0)
    for A, B_, C, D, r, tg in ((HIP, KNE, ANK, HT, (.0155, .0098, .0062), 'hind'), (SHO, ELB, WRI, FT, (.0140, .0088, .0056), 'fore')): b.add(Loft([[*(A+[-.006, 0, 0]), r[0]*1.1, r[0], r[0]], [*(A*.5+B_*.5), r[0]*.80, r[0]*.82, r[0]*.82], [*B_, r[1], r[1], r[1]]], up=(0, 1, 0), cap=.5), .009, tg); b.add(Loft([[*B_, r[1], r[1], r[1]], [*(B_*.6+C*.4), r[1]*.98, r[1]*.98, r[1]*.98], [*C, r[2], r[2], r[2]]], up=(0, .2, 1), cap=.5), .003, tg)
    global TH, TF
    TH = sprawl.foot(b, ANK, HT, 38, [(.010, .0027), (.0145, .0029), (.018, .0029), (.0185, .0028), (.012, .0026)], .0062, .003, 'hind', splay=15); TF = sprawl.foot(b, WRI, FT, 24, [(.0095, .0026), (.0135, .0028), (.0135, .0027), (.0095, .0025)], .0055, .003, 'fore', splay=18)
    b.add(Loft([[0, .0, -.006, .0270, .0140, .0135], [0, .0005, .008, .0375, .0130, .0135], [0, .0005, .022, .0400, .0125, .0125], [0, .0, .040, .0365, .0115, .0112], [0, -.0012, .058, .0290, .0095, .0092], [0, -.0025, .074, .0205, .0074, .0072], [0, -.0035, .085, .0125, .0054, .0052], [0, -.0040, .0905, .006, .0036, .0036]], n=2.35, cap=.55, xf=HX), .009, 'head')
    b.cut(Ell([.0375, .0060, .0105], [.0035, .0068, .0085], rot(0, -12, 0), xf=HX), .004); b.add(Ell([.0345, .0055, .0105], [.0022, .0062, .0078], rot(0, -12, 0), xf=HX), .0015, 'head')        # otic notch and eardrum
    b.cut(Ell([.0125, .0035, .0800], [.0016, .0014, .0018], xf=HX), .001)
    ye = np.degrees(np.arctan2(EYE_D[0], EYE_D[2])); b.add(Ell(EYE-EYE_D*.0025, [.0086, .0080, .0084], rot(0, ye, 0)), .005, 'head'); b.cut(Ell(EYE+EYE_D*.0076, [.0057, .0045, .0050], rot(0, ye, 0)), .0014)
    b.cut(Half([0, .0005, 0], [0, 1, 0], [-.03, -.03, -.3], [.16, .006, .2]), .001); return b
def parts():
    L = [pt.cap(EYE, EYE_D, EYE_R, 3, 'head', ang=72, seg=10, rings=3, dens=3.5), pt.lid(EYE, EYE_D, EYE_R*1.07, 4, 'lidL', seg=8, rings=2, dens=2)]; return L
dens = [(lambda P: ss(.10, .125, P[:, 2]), (0, .043, .13), 1.5)]
def label(C): return np.digitize(C[:, 2], [-.12, .098])
W = dict(tail=.016, tail0=.018, hip=.022, spine=.024, neck=[.014], head=.008, breath=(.040, .028, .05), legs=.003, hind=[.014, .009, .006], fore=[.013, .008, .005])
def rig(): r = sprawl.make_rig(J); return r, sprawl.skinner(J, r, W)
def prepare(c): c.sc = Scales(c.Vh, c.Fh, lambda p: .0030, 1); c.q = lambda p: (p-HX.o)@HX.R; c.hd = ss(.0, .012, c.q(c.P)[:, 2])*(c.mat == 0); c.leg = ss(.002, -.0005, np.minimum(c.tag['hind'], c.tag['fore']))*(c.mat == 0); R = rot(0, -12, 0); w = (c.q(c.P)-[.0345, .0055, .0105])@R; c.ty = ss(1.08, .92, np.hypot(w[:, 1]/.0062, w[:, 2]/.0078))*(np.abs(w[:, 0]) < .006)*(c.mat == 0)
GAP = lambda q: np.abs(q[:, 1]-np.interp(q[:, 2], [.006, .03, .06, .09], [-.0068, -.0058, -.0056, -.0060]))
def height(P, N, c):
    h = np.zeros(len(P)); b = c.mat == 0; p = P[b]; hd, leg, ty = c.hd[b], c.leg[b], c.ty[b]; e, d, r = c.sc(p); f = ridged(p*[.35, 1, 1.6]+.004*vnoise(p, 60, 3)[:, None], 95, 2, 4); mid = np.exp(-((np.abs(p[:, 2]-.0)-.0)/.09)**2)
    h[b] = (1-ty)*(1.0*.00028*fbm(p, 260, 3, 2)+.00022*np.exp(-(d/.0008)**2)*(r > .55)*(1-.5*hd)-.0006*ss(.62, .9, f)*(1-hd)*(1-leg)*mid*ss(.5, -.1, N[b][:, 1])-.0003*ss(.7, .95, ridged(p, 210, 2, 9))*hd); return h
def paint(c):
    P, N = c.P, c.N; n = len(P); col = np.zeros((n, 3)); ro = np.full(n, .4); b = c.mat == 0; p = P[b]; nn = N[b]; hd, leg, ty = c.hd[b], c.leg[b], c.ty[b]; q = c.q(p); v = nn[:, 1]+.25*fbm(p, 50, 3, 2)
    w = mix(lin('#9c9470'), lin('#6A5F45'), ss(-.65, -.1, v)); m = .7*fbm(p, 85, 5, 5)+.6*fbm(p, 230, 3, 8); w = mix(w, lin('#454130'), .62*ss(-.18, .28, m)*ss(-.45, .2, v)); w = mix(w, lin('#35322a'), .5*ss(.22, .42, fbm(p, 300, 2, 12))*ss(-.2, .3, v)); w = mix(w, lin('#2e2c22'), .35*ss(.2, .9, nn[:, 1])); w = w*(1+.16*vnoise(p, 400, 6))[:, None]; w = mix(w, lin('#5a4d38'), ty*.85); w = w*(1-.3*ty*np.exp(-((np.hypot(q[:, 1]-.0055, q[:, 2]-.0105)-.0015)/.0012)**2))[:, None]
    w = w*(1-.65*ss(.0011, .0003, GAP(q))*ss(.006, .012, q[:, 2])*(1-ty))[:, None]; w = mix(w, lin('#25231a'), .45*ss(.0125, .0075, np.linalg.norm(p-EYE, axis=1))); col[b] = w; ro[b] = .52+.14*fbm(p, 90, 3, 4); t = c.mat == 4; col[t] = lin('#4A4632'); ro[t] = .4
    from trex import paint_eye
    paint_eye(c, c.mat == 3, col, ro, EYE, EYE_D, EYE_R, lin('#8a6a2e'), lin('#2a1f10'), pupil=.42); return np.clip(col, .004, 1), np.clip(ro, .2, 1)
MO = dict(V=.10, T=1.1, duty=.66, lift=(.012, .011), hip_yaw=13, chest_yaw=11, head_yaw=.15, tail_yaw=[9, 15, 20, 24], tail_lag=.10, rise=.0035, roll=2, bob=.001, foot=(1, .9), bias=(.012, .0), T_idle=12, breaths=5, breath=.045, rest=.0045, rest_h=(.002, 0, 0), rest_f=(.002, 0, 0), look=11, look_up=7, tail_curve=[8, 18, 28, 34], tail_idle=.4, tail_rest=[-1, .5, .5, 0], k_idle=54)
META['walkSpeed'] = MO['V']
def clips(r): return sprawl.Motion(r, J, MO).clips()
def rest(r): return sprawl.Motion(r, J, MO).rest()
if __name__ == '__main__':
    from lib import species; species.main(sys.modules[__name__], 2400, (0, .03, -.04), HX([0, 0, .04]), 5000)
