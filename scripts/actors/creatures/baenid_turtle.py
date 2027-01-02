"""Baenid turtle, shell 0.30 m: low oval smooth carapace, broad wedge head that is not fully withdrawn, long tail."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.sdf import *
from lib import parts as pt, sprawl
from lib.mesh import ss, mix, lin
from lib.noise import fbm, vnoise, ridged, Scales
from lib.rig import *
HX = Xf(rot(-4), (0, 0, 0), (0, .068, .200))
EYE = HX([.0185, .008, .036]); d_ = np.array([.82, .30, .48]); EYE_D = HX.d(d_/np.linalg.norm(d_)); EYE_R = .0042
HIP, KNE, ANK, HT = np.array([.055, .045, -.085]), np.array([.105, .046, -.085]), np.array([.118, .016, -.118]), np.array([.128, 0, -.103])
SHO, ELB, WRI, FT = np.array([.055, .045, .095]), np.array([.100, .044, .112]), np.array([.112, .014, .140]), np.array([.118, 0, .153])
J = dict(hips=(0, .05, -.07), spine=(0, .055, 0), chest=(0, .05, .07), breath=(0, .05, .11), neck=[(0, .050, .115), (0, .058, .158)], head=HX([0, .0, .004]), head_end=HX([0, 0, .07]), tail=[(0, .038, -.125), (0, .030, -.165), (0, .022, -.205)], tail_tip=(0, .014, -.255),
         hind=[HIP, KNE, ANK], hind_tip=HT, fore=[SHO, ELB, WRI], fore_tip=FT, eye=EYE, eye_d=EYE_D)
META = dict(name='baenid_turtle', h=.0019, tris=3000, res=512, ne=.0025, e=.0009, lim=.005, aod=.035, wsmooth=2, height=.11, tags=['hellcreek', 'turtle', 'small'],
            note='Baenid turtle, shell 30 cm. Idle = basking on the plastron. Smooth shell and long tail (B); colour and algae film conjecture (D).')
CA, CB = .150, .123
def build():
    b = Body(reach=.05)
    b.add(Loft([[0, .050, .085, .030, .026, .022], [0, .053, .118, .0265, .0235, .023], [0, .060, .155, .0225, .020, .020], [0, .067, .195, .0215, .0185, .0185]], cap=.5), 0)
    b.add(Loft([[0, .042, -.10, .024, .020, .020], [0, .037, -.135, .0135, .0125, .0125], [0, .029, -.17, .0085, .008, .008], [0, .021, -.21, .0055, .005, .005], [0, .014, -.255, .0015, .0015, .0015]], cap=.5), .01)
    for A, B_, C, D, r, tg in ((HIP, KNE, ANK, HT, (.030, .019, .0125), 'hind'), (SHO, ELB, WRI, FT, (.030, .0185, .0115), 'fore')): b.add(Loft([[*A, r[0], r[0]*.9, r[0]*.9], [*B_, r[1], r[1], r[1]]], up=(0, 1, 0), cap=.5), .01, tg); b.add(Loft([[*B_, r[1], r[1], r[1]], [*C, r[2], r[2], r[2]]], up=(0, .2, 1), cap=.5), .006, tg)
    global TH, TF
    TH = sprawl.foot(b, ANK, HT, 42, [(.016, .0036), (.021, .0038), (.021, .0036), (.017, .0032)], .0115, .005, 'hind', splay=15); TF = sprawl.foot(b, WRI, FT, 30, [(.009, .0032), (.012, .0034), (.013, .0034), (.012, .0032), (.009, .0028)], .0105, .005, 'fore', splay=17)
    b.add(Loft([[0, .002, -.004, .019, .016, .016], [0, .003, .012, .0235, .0165, .0165], [0, .002, .028, .0225, .0155, .0145], [0, .0005, .042, .0165, .0125, .0115], [0, -.002, .054, .0105, .009, .0085], [0, -.004, .060, .005, .0055, .005]], n=2.3, cap=.5, xf=HX), .008, 'head')
    b.cut(Ell([.0028, .0005, .0605], [.0013, .0013, .0025], xf=HX), .0008); b.cut(Ell([.0232, .003, .014], [.0016, .0042, .0036], xf=HX), .002)
    ye = np.degrees(np.arctan2(EYE_D[0], EYE_D[2])); b.add(Ell(EYE-EYE_D*.0018, [.0058, .0054, .005], rot(0, ye, 0)), .003, 'head'); b.cut(Ell(EYE+EYE_D*.0048, [.0036, .0026, .003], rot(0, ye, 0)), .0008)
    # shell: plastron + bridge, then carapace with flared rim
    b.add(Loft([[0, .030, -.118, .030, .010, .0075], [0, .034, -.07, .062, .016, .012], [0, .036, -.03, .088, .022, .0145], [0, .036, .03, .088, .022, .0145], [0, .034, .075, .060, .016, .012], [0, .032, .115, .032, .010, .0075]], n=2.6, cap=.5), .003, 'shell')
    zs = np.linspace(-.995, .985, 23); st = []
    for s in zs: w = CB*(1-abs(s)**2.35)**.5*(1+.05*(-s)); hgt = .060*(1-abs(s*.995)**2.6)**.62; st.append([0, .0475+.0065*s**2-.003*max(0, -s)**2*0, s*CA, max(w, .006), max(hgt, .003), .0062, 1.75, 1.5])
    b.add(Loft(st, samples=90, cap=.3), .0025, 'shell'); b.cut(Half([0, .0005, 0], [0, 1, 0], [-.1, -.1, -.3], [.3, .006, .3]), .001); return b
def parts():
    L = sprawl.claws(TH, 'footL', ln=3.2, rk=.55)+sprawl.claws(TF, 'handL', ln=3.2, rk=.55); L.append(pt.cap(EYE, EYE_D, EYE_R, 3, 'head', ang=70, seg=8, rings=2, dens=3.5)); L.append(pt.lid(EYE, EYE_D, EYE_R*1.08, 4, 'lidL', seg=6, rings=2, dens=2)); return L
dens = [(lambda P: ss(.19, .215, P[:, 2]), (0, .068, .22), 1.5)]
def label(C): return np.where(np.abs(C[:, 2]) > .17, 1+(C[:, 2] > 0), 0)+4*((C[:, 1] < .046) & (np.abs(C[:, 2]) < .14))
W = dict(tail=.018, tail0=.02, hip=.02, spine=.02, neck=[.02, .02], head=.01, legs=.004, hind=[.016, .014, .008], fore=[.016, .014, .008], shell=.0016)
def rig(): r = sprawl.make_rig(J); return r, sprawl.skinner(J, r, W)
def sulci(p):
    """distance to the nearest scute border on the carapace."""
    x, z = np.abs(p[:, 0]), p[:, 2]; r = np.sqrt((x/CB)**2+(z/CA)**2); d = np.full(len(p), 9.0); inr = r < .845; wv = .0022*vnoise(p, 60, 2); vz = np.array([-.088, -.036, .024, .084]); vw = .024+.006*np.cos((z+.006)*2*np.pi/.058)
    d = np.where(inr, np.minimum(d, np.abs(x-vw+wv)), d); dv = np.min(np.abs(z[:, None]-vz+wv[:, None]), 1); d = np.where(inr & (x < vw), np.minimum(d, dv), d); pz = np.array([-.062, -.006, .054]); dp = np.min(np.abs(z[:, None]-pz*(1+x[:, None]*2.2)+wv[:, None]), 1); d = np.where(inr & (x >= vw), np.minimum(d, dp), d); d = np.minimum(d, np.abs(r-.845)*.125+np.abs(wv)*.3)
    th = np.arctan2(x/CB, z/CA)/np.pi*12; dm = np.abs(th-np.round(th))*.032; return np.where(~inr, np.minimum(d, dm), d)
def prepare(c): c.sc = Scales(c.Vh, c.Fh, lambda p: .0042-.0012*ss(.19, .21, p[:, 2]), 1); c.q = lambda p: (p-HX.o)@HX.R; c.sh = ss(.0012, .0, c.tag['shell']-np.minimum.reduce([c.tag[k] for k in c.tag if k != 'shell'])*0)*(c.mat == 0); c.hd = ss(.0015, .0, c.tag['head'])*(c.mat == 0)
def height(P, N, c):
    h = np.zeros(len(P)); b = c.mat == 0; p = P[b]; sh, hd = c.sh[b], c.hd[b]; up = N[b][:, 1] > -.1; d = np.where(up, sulci(p), 9); e, _, r = c.sc(p); h[b] = sh*(-.00055*np.exp(-(d/.0010)**2)+.0004*fbm(p, 45, 3, 3))+(1-sh)*((1-hd*.85)*.0004*ss(0, .0014, e)+.0004*fbm(p, 120, 2, 5)); return h
def paint(c):
    P, N = c.P, c.N; n = len(P); col = np.zeros((n, 3)); ro = np.full(n, .5); b = c.mat == 0; p = P[b]; nn = N[b]; sh, hd = c.sh[b], c.hd[b]; q = c.q(p); up = ss(-.25, .2, nn[:, 1]); d = np.where(nn[:, 1] > -.1, sulci(p), 9)
    w = mix(lin('#8d8158'), mix(lin('#3c3a29'), lin('#585338'), ss(-.3, .6, fbm(p, 22, 4, 2))), up); w = mix(w, lin('#48532c'), .55*up*ss(.0, .5, fbm(p, 30, 4, 6)+.15)); w = w*(1-.35*np.exp(-(d/.0012)**2))[:, None]; s = mix(lin('#7d7858'), lin('#4d4a37'), ss(-.5, .4, nn[:, 1])); s = mix(s, lin('#8f8657'), .45*ss(.5, .8, ridged(p*[1, 1, .3], 60, 2, 8))); w = mix(s, w, sh)
    g = ss(.0016, .0004, np.abs(q[:, 1]+.0035+.0010*np.sin((q[:, 2]-.02)*90)))*ss(.014, .02, q[:, 2])*hd; w = mix(w, lin('#746b49'), hd*ss(.046, .054, q[:, 2])*.7); w = w*(1-.6*g)[:, None]; e, _, _ = c.sc(p); w = w*(1+.2*fbm(p, 60, 3, 9)-(1-sh)*(1-hd)*.25*np.exp(-(e/.0006)**2))[:, None]; col[b] = w; ro[b] = .52+.16*(1-sh)+.1*fbm(p, 20, 2, 4)
    t = c.mat == 2; col[t] = lin('#3a3323'); ro[t] = .45; t = c.mat == 4; col[t] = lin('#4d4a37')
    from trex import paint_eye
    paint_eye(c, c.mat == 3, col, ro, EYE, EYE_D, EYE_R, lin('#8a8436'), lin('#2c2a14'), pupil=.34); return np.clip(col, .004, 1), np.clip(ro, .2, 1)
MO = dict(V=.10, T=1.5, duty=.74, lift=(.016, .016), hip_yaw=3, chest_yaw=-3, head_yaw=.3, tail_yaw=[5, 10, 14], tail_lag=.08, rise=.003, roll=1.5, bob=.0008, foot=(.9, .7), T_idle=14, breaths=3, breath=.02, rest=.0195, rest_h=(.006, 0, -.004), rest_f=(.006, 0, .004), look=22, look_up=16, pitch_rest=dict(neck1=-6, head=2), tail_curve=[8, 18, 28], tail_idle=.6, tail_rest=[-2, 1, 3], k_idle=54)
META['walkSpeed'] = MO['V']
def clips(r): return sprawl.Motion(r, J, MO).clips()
def rest(r): return sprawl.Motion(r, J, MO).rest()
if __name__ == '__main__':
    from lib import species; species.main(sys.modules[__name__], 1900, (0, .05, -.02), HX([0, 0, .03]), 5500)
