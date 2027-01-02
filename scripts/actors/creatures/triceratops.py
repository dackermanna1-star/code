"""Triceratops prorsus, adult, ~7.9 m. Limb/girdle/skull proportions measured on the Smithsonian CC0 scan of USNM 4842 ("Hatcher"), horn shape
of T. prorsus (long narrow nose horn, short forward-curving brow horns), forelimb semi-erect with the hand turned outward (Fujiwara 2009),
hide of large polygonal scales with a low central cone (Bell, Hendrickx et al. 2022)."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.sdf import *
from lib import parts as pt, quad
from lib.mesh import ss, mix, lin
from lib.noise import fbm, vnoise, ridged, Scales
from lib.rig import *

HX = Xf(rot(21), (0, 0, 0), (0, 1.66, 1.86))
EYE0 = np.array([.298, .075, .47]); EYE = HX(EYE0); d_ = np.array([.94, .05, .34]); EYE_D = HX.d(d_/np.linalg.norm(d_)); EYE_R = .047
BEND = .72
def sheet(q): q = (q-HX.o)@HX.R; q[:, 1] += BEND*q[:, 0]**2; return q
FR = [[0, .20, .18, .28, .07, .09, 3, 3], [0, .33, -.10, .47, .066, .075, 3.4, 3.4], [0, .47, -.38, .665, .060, .065, 4, 4], [0, .585, -.62, .715, .058, .058, 4, 4], [0, .665, -.80, .64, .055, .055, 4, 4], [0, .705, -.91, .46, .048, .048, 3.6, 3.6], [0, .72, -.96, .26, .045, .045, 3, 3]]
def tb(z, top, bot, w, nu=2.0, nd=2.0): c = (top+bot)/2; return [0, c, z, w, top-c, c-bot, nu, nd]

HIP, KNE, ANK, MTP = np.array([.42, 1.80, -1.14]), np.array([.51, .76, -.94]), np.array([.51, .235, -1.13]), np.array([.515, .11, -1.02])
SCA, SHO, ELB, WRI, MCP = np.array([.46, 2.0, .48]), np.array([.53, 1.36, 1.03]), np.array([.625, .83, .74]), np.array([.605, .33, .92]), np.array([.615, .14, .98])
J = dict(hips=(0, 1.95, -1.05), spine=(0, 1.85, -.35), chest=(0, 1.80, .55), breath=(0, 1.65, -.05), neck=[(0, 1.72, 1.15), (0, 1.69, 1.50)], head=HX([0, 0, -.02]), jaw=HX([0, -.38, .20]), head_end=HX([0, -.3, 1.3]),
         tail=[(0, 1.80, -1.95), (0, 1.62, -2.6), (0, 1.43, -3.25), (0, 1.23, -3.95)], tail_tip=(0, .96, -4.85), hind=[HIP, KNE, ANK, MTP], hind_tip=np.array([.52, 0, -.80]), fore=[SCA, SHO, ELB, WRI, MCP], fore_tip=np.array([.66, 0, 1.15]), eye=EYE, eye_d=EYE_D)
META = dict(name='triceratops', h=.012, tris=11800, res=1024, ne=.03, e=.005, lim=.05, aod=.5, wsmooth=5, height=2.75, tags=['hellcreek', 'dinosaur', 'large'],
            note='Triceratops prorsus, 7.9 m, adult. Large polygonal scales (A), cheeks and keratin sheath lengths inferred (B/C), colour conjecture (D). No quills.')

def build():
    b = Body()
    ax = [tb(-4.85, .985, .945, .018), tb(-4.3, 1.17, 1.04, .05), tb(-3.6, 1.45, 1.20, .105), tb(-2.95, 1.76, 1.33, .175), tb(-2.35, 2.06, 1.40, .28), tb(-1.8, 2.33, 1.33, .42), tb(-1.25, 2.50, 1.20, .57, 2.1, 2), tb(-.65, 2.56, 1.05, .69, 2.0, 2.1), tb(-.05, 2.53, .97, .755, 1.9, 2.2),
          tb(.45, 2.44, .98, .74, 1.9, 2.2), tb(.9, 2.32, 1.06, .63, 2, 2.1), tb(1.3, 2.17, 1.17, .49), tb(1.62, 2.05, 1.27, .38), tb(1.9, 1.97, 1.33, .31)]
    b.add(Loft(ax, samples=140, cap=.5), 0)
    b.add(Loft([[0, 1.36, -3.5, .01, .01, .02], [0, 1.72, -2.85, .04, .03, .06], [0, 2.15, -2.1, .07, .05, .1], [0, 2.47, -1.2, .11, .06, .1], [0, 2.50, -.3, .11, .06, .1], [0, 2.36, .6, .10, .05, .1], [0, 2.1, 1.4, .05, .03, .05]], cap=.3), .16)   # neural spines
    b.add(Loft([[.10, 2.16, -2.15, .02, .02, .03], [.32, 2.24, -1.80, .11, .08, .14], [.46, 2.22, -1.3, .14, .10, .2], [.47, 2.20, -.8, .13, .09, .2], [.38, 2.22, -.3, .09, .05, .1], [.25, 2.24, .05, .03, .02, .03]], cap=.4), .24)          # broad ilium under muscle
    for i, z in enumerate(np.linspace(-.30, .60, 7)): b.add(Loft([[.50, 2.10, z+.05, .01, .01, .01], [.700-.025*abs(i-2.5), 1.78, z-.02, .018, .024, .024], [.60-.025*abs(i-2.5), 1.42, z-.10, .01, .02, .02], [.45, 1.25, z-.15, .01, .01, .01]], up=(0, 0, 1), cap=.5), .12)
    b.add(Loft([[.40, 2.18, .18, .05, .09, .09], [.52, 1.98, .46, .08, .15, .15], [.57, 1.68, .80, .12, .2, .2], [.48, 1.40, 1.10, .15, .22, .2], [.24, 1.30, 1.22, .13, .15, .10]], cap=.4), .2)                 # scapula, coracoid, pectoral
    f = (0, .12, 1)
    b.add(Loft([[.30, 2.28, -1.15, .10, .30, .30], [.42, 2.02, -1.15, .22, .46, .50], [.505, 1.66, -1.08, .285, .43, .50], [.535, 1.28, -.99, .255, .32, .385], [.525, .97, -.93, .205, .235, .275], [.515, .76, -.94, .175, .185, .21]], up=f, cap=.6), .14, 'hind')
    b.add(muscle([.28, 1.85, -1.72], [.50, .72, -1.10], .17, .45, 1.1, mid=.42), .2, 'hind')
    b.add(Loft([[.515, .80, -.93, .175, .17, .2], [.51, .58, -1.02, .165, .14, .195], [.51, .37, -1.10, .14, .125, .15], [.51, .235, -1.13, .15, .135, .135]], up=f), .06, 'hind')
    b.add(Loft([[.51, .36, -1.11, .140, .125, .135], [.513, .24, -1.08, .155, .15, .145], [.518, .12, -1.03, .185, .20, .17], [.52, .03, -1.0, .20, .225, .185]], up=(0, 0, 1), cap=.3), .05, 'hind')
    b.add(Loft([[.46, 1.56, .98, .12, .24, .24], [.55, 1.32, .96, .185, .25, .25], [.605, 1.05, .85, .185, .20, .235], [.625, .82, .74, .155, .155, .19]], up=(0, .3, 1), cap=.5), .12, 'fore')
    b.add(Ell([.625, .88, .60], [.09, .13, .085], rot(20)), .09, 'fore')
    b.add(Loft([[.625, .83, .74, .155, .15, .17], [.62, .60, .82, .15, .135, .15], [.605, .42, .89, .125, .115, .12], [.605, .33, .92, .13, .12, .12]], up=(0, .4, 1)), .05, 'fore')
    b.add(Loft([[.605, .35, .92, .13, .12, .115], [.615, .20, .965, .165, .155, .14], [.628, .11, .985, .185, .175, .16], [.632, .03, 1.0, .20, .195, .175]], up=(0, 0, 1), cap=.3), .05, 'fore')
    # head (level space, posed by HX)
    lz = lambda P: ((P-HX.o)@HX.R)[:, 2]
    b.add(Loft([[0, -.46, .10, .22, .12, .16], [0, -.47, .30, .255, .13, .165], [0, -.475, .52, .225, .125, .165], [0, -.47, .76, .16, .115, .16], [0, -.455, .97, .115, .095, .145], [0, -.43, 1.13, .078, .07, .115], [0, -.405, 1.235, .045, .045, .07]], cap=.7, n=2.3, xf=HX), VK(.14, lambda P: .02+.12*(1-np.clip((lz(P)-.15)/.3, 0, 1))), 'jaw')
    sk = [[0, .00, -.22, .27, .24, .32], [0, .0, .10, .315, .28, .40], [0, -.01, .40, .30, .285, .395], [0, -.05, .66, .215, .265, .355], [0, -.09, .90, .165, .235, .315], [0, -.145, 1.10, .13, .21, .265], [0, -.215, 1.24, .090, .165, .195], [0, -.30, 1.325, .060, .125, .135], [0, -.40, 1.375, .034, .07, .08], [0, -.475, 1.385, .016, .03, .035]]
    b.add(Loft(sk, cap=.75, n=2.25, xf=HX), VK(.10, lambda P: .018+.08*(1-np.clip((lz(P)-.6)/.35, 0, 1))), 'head')
    b.add(Loft([[.20, -.26, .18, .13, .20, .24], [.195, -.33, .45, .125, .18, .20], [.145, -.37, .72, .085, .14, .15], [.095, -.38, .95, .045, .07, .08]], cap=.5, xf=HX), .09, 'cheek')
    b.add(Loft([[.24, -.02, .33, .07, .16, .16], [.335, -.23, .29, .055, .12, .13], [.405, -.385, .26, .034, .055, .06]], up=(0, 0, 1), cap=.9, xf=HX), .13, 'head')                                                                      # jugal flare
    b.add(Loft([[.17, .12, .36, .16, .17, .17], [.195, .26, .40, .115, .12, .12], [.208, .34, .445, .085, .085, .085]], up=(0, 0, 1), cap=.6, xf=HX), .09, 'head')                                                                     # brow-horn boss
    b.add(Loft([[0, .02, .93, .11, .14, .14], [0, .12, .965, .078, .085, .09], [0, .17, .99, .052, .055, .056]], up=(0, 0, 1), cap=.5, xf=HX), .08, 'head')                                                                               # nose-horn boss
    lo, hi = HX.o+[-.9, -.9, -1.5], HX.o+[.9, 1.35, .6]
    b.add(Bent(Loft(FR, samples=60, cap=1.2), sheet, lo, hi, .78), .09, 'head')
    b.add(Bent(Loft([[0, .30, .05, .10, .08, .1], [0, .52, -.40, .07, .06, .08], [0, .69, -.84, .05, .035, .06]]), sheet, lo, hi, .8), .10, 'head')                                                                                     # parietal midline ridge
    A = np.array(FR)
    def sc(c, r): w = HX([c[0], c[1]-BEND*c[0]**2, c[2]]); return Bent(Ell(c, r), sheet, w-.16, w+.16, .8)
    for t in np.r_[np.linspace(-.06, -.80, 7)]:                                                                                                                                                                                       # worn epoccipitals on the frill edge
        w = np.interp(-t, -A[:, 2], A[:, 3]); y = np.interp(-t, -A[:, 2], A[:, 1]); b.add(sc([w-.018, y, t], [.045, .038, .082]), .03, 'head')
    for x, z in ((.50, -.905), (.29, -.965), (0.0, -.985)): b.add(sc([x, np.interp(-z, -A[:, 2], A[:, 1]), z], [.095, .038, .040]), .03, 'head')
    b.cut(Loft([[0, -.352, .93, .20, .008, .008], [0, -.362, 1.08, .2, .010, .010], [0, -.40, 1.20, .15, .012, .012], [0, -.47, 1.285, .15, .012, .012], [0, -.60, 1.33, .15, .014, .014]], n=6, xf=HX), .010)                                                      # beak gape
    b.cut(Ell([.125, -.17, 1.075], [.035, .035, .060], rot(25, 12, 0), xf=HX), .025)
    b.cut(Ell([.30, .09, -.03], [.03, .035, .018], xf=HX), .02)
    ye = np.degrees(np.arctan2(EYE_D[0], EYE_D[2]))
    b.add(Ell(EYE-EYE_D*.018, [.068, .066, .060], rot(0, ye, 0)), .05, 'head'); b.cut(Ell(EYE+EYE_D*.056, [.038, .026, .034], rot(0, ye, 0)), .006)
    b.cut(Half([0, .004, 0], [0, 1, 0], [-.2, -.5, -9], [2, .03, 9]), .02)
    return b

def horn(p0, d0, d1, L, r0, n=7):
    """curved horn axis starting along d0 and bending towards d1."""
    d0, d1 = np.array(d0, float), np.array(d1, float); d0 /= np.linalg.norm(d0); d1 /= np.linalg.norm(d1); P = [np.array(p0, float)]
    for i in range(n): t = (i+.5)/n; d = d0*(1-t)+d1*t; P.append(P[-1]+d/np.linalg.norm(d)*L/n)
    t = np.linspace(0, 1, n+1); return np.array(P), r0*(1-t)**.62*(1-.15*t)

def parts():
    L = []
    P, r = horn([.200, .285, .415], [.17, .80, .58], [.20, .48, .86], .84, .112, 8); L.append(pt.tube(HX(P), np.r_[r[:-1], 0], 2, 'head', seg=9, up=HX.d((0, 0, 1)), dens=1.3))
    P, r = horn([0, .125, .965], [0, .84, .54], [0, .95, .32], .47, .074, 6); L.append(pt.tube(HX(P), np.r_[r[:-1], 0], 2, 'head', seg=6, up=HX.d((0, 0, 1)), dens=1.4, mid=True))
    for yaw, x, z, w, l, h in ((-22, .395, -.90, .060, .105, .085), (2, .49, -.845, .070, .115, .095), (20, .60, -.865, .066, .11, .09), (42, .69, -.935, .052, .09, .075)): L.append(pt.hoof([x, 0, z], yaw, w, l, h, 2, 'toesL', seg=6))
    for yaw, x, z, w, l, h in ((2, .545, 1.10, .056, .09, .078), (22, .655, 1.10, .060, .095, .082), (46, .745, 1.04, .050, .085, .07)): L.append(pt.hoof([x, 0, z], yaw, w, l, h, 2, 'fingL', seg=6))
    L.append(pt.cap(EYE, EYE_D, EYE_R, 3, 'head', ang=75, seg=12, rings=3, dens=5)); L.append(pt.lid(EYE, EYE_D, EYE_R*1.07, 4, 'lidL', dens=2.5)); return L

dens = [(lambda P: ss(1.0, 1.7, P[:, 2])*ss(1.1, 1.3, P[:, 2]+.35*(P[:, 1]-1.2)), (0, 1.66, 1.5), 1.45),
        (lambda P: ss(.16, .09, Bent(Loft(FR, samples=40, cap=1.2), sheet, HX.o-2, HX.o+2, .78).dist(P))*ss(1.9, 1.5, P[:, 2]), HX([0, .5, -.4]), 1.5)]
def label(C): return np.digitize(C[:, 2], [-2.6, -.6, 1.0])

def rig():
    r = quad.make_rig(J); W = dict(tail=.3, tail0=.35, hip=.35, spine=.4, neck=[.25, .2], head=.16, breath=.75, legs=.065, hind=[.30, .13, .08, .05], fore=[.18, .11, .07, .05], jz=(1.55, 1.9), jaw=(.05, .012), sig_head=.05)
    sk = quad.skinner(J, r, W)
    def skin(P, d):
        d = dict(d); raw = d['head']; d['head'] = np.minimum(d['head'], d['cheek']+.015); w = sk(P, d); q = (P-HX.o)@HX.R
        k = ss(.05, .015, raw)*ss(.0, -.14, q[:, 2])*ss(.12, .22, q[:, 1]+BEND*q[:, 0]**2); w = w*(1-k)[:, None]; w[:, r.ix['head']] += k; return w     # the frill is bone: rigid with the head
    return r, skin

def prepare(c):
    V, F = c.Vh, c.Fh; c.q = lambda p: (p-HX.o)@HX.R
    def rad(p):
        q = c.q(p); big = np.where(vnoise(p, 9, 3) > -.1, 1.0, .58); head = ss(1.5, 1.8, p[:, 2]); low = ss(.9, .5, p[:, 1]); tail = ss(-2.2, -3.6, p[:, 2]); return np.clip(.098*big*(1-.45*low)*(1-.45*tail)*(1-head)+.040*head, .032, .12)
    c.sc = Scales(V, F, rad, 1); st = np.array([.6, .6, 2.4]); c.st = st; c.fo = Scales(V*st, F, lambda p: .18, 2); sl = np.array([.6, 2.6, .6]); c.sl = sl; c.fl = Scales(V*sl, F, lambda p: .15, 4)
    fr = ss(.0, -.14, c.q(c.P)[:, 2])*ss(.1, .2, c.q(c.P)[:, 1]+BEND*c.q(c.P)[:, 0]**2)*ss(-.2, .2, c.N@HX.d((0, 1, .5))); c.ao = np.maximum(c.ao, .85*fr)
    c.leg = ss(.05, -.02, np.minimum(c.tag['hind'], c.tag['fore'])); c.hd = c.tag['head']; q = c.q(c.P); c.beak = ss(.93, 1.03, q[:, 2]-.25*np.clip(q[:, 1]+.25, 0, 1)+.01*vnoise(c.P, 20, 2))*(c.mat == 0)

def folds(c, p):
    w = p+.05*np.stack([vnoise(p, 3.1, 51), vnoise(p, 3.1, 52), vnoise(p, 3.1, 53)], 1); f, _, _ = c.fo(w*c.st); g, _, _ = c.fl(w*c.sl); return f, g, ss(-.25, .45, vnoise(p, 2.6, 54)), ss(-.3, .4, vnoise(p, 4.2, 55))

def height(P, N, c):
    h = np.zeros(len(P)); b = c.mat == 0; p = P[b]; q = c.q(p); leg = c.leg[b]; bk = c.beak[b]; head = ss(1.5, 1.85, p[:, 2])
    e, d, r = c.sc(p); dome = np.clip(e/.03, 0, 1)**.6; hh = (.0075*(1-.55*head)*dome+.005*np.exp(-(d/.011)**2)*(1-head)*(r > .25)+.002*(r-.5))*(1-bk)
    f, l, mf, ml = folds(c, p); nk = ss(.7, 1.2, p[:, 2])*(1-head)+.35*ss(-.6, -1.6, p[:, 2])+.2; hh -= .012*np.exp(-(f/.026)**2)*mf*nk*(1-leg)*(1-head)
    jt = .35+np.exp(-((p[:, 1]-.28)/.12)**2)+.7*np.exp(-((p[:, 1]-.80)/.16)**2); hh -= .009*np.exp(-(l/.018)**2)*ml*leg*jt
    hh += .004*fbm(p, 9, 3, 1)*(1-bk)+bk*(.0022*ridged(q*[1, .6, .25], 30, 3, 5)); h[b] = hh; t = c.mat == 2
    if t.any(): h[t] = .0016*ridged(P[t]*[1, .5, .5], 34, 3, 4)
    return h

def paint(c):
    P, N = c.P, c.N; n = len(P); col = np.zeros((n, 3)); ro = np.full(n, .84); b = c.mat == 0; p = P[b]; q = c.q(p); nn = N[b]; leg = c.leg[b]; bk = c.beak[b]; head = ss(1.55, 1.9, p[:, 2]+.2*ss(1.9, 2.3, p[:, 1]))
    back, side, belly, dark = lin('#57493a'), lin('#7f6e58'), lin('#a8977c'), lin('#3d332a')
    top = np.interp(p[:, 2], [-4.8, -3.6, -2.3, -1.2, 0, .9, 1.6], [.98, 1.45, 2.06, 2.5, 2.53, 2.32, 2.05]); bot = np.interp(p[:, 2], [-4.8, -3.6, -2.3, -1.2, 0, .9, 1.6], [.94, 1.2, 1.38, 1.15, .97, 1.06, 1.27])
    v = np.clip((p[:, 1]-bot)/(top-bot), -.5, 1.3)+.10*fbm(p, 1.6, 4, 2); w = mix(belly, side, ss(.0, .35, v)); w = mix(w, back, ss(.45, .95, v)); bl = ss(.05, .5, fbm(p, 1.7, 4, 8)); w = mix(w, dark, bl*.42*ss(.25, .6, v))
    lc = mix(side, back, .3+.5*ss(1.1, .2, p[:, 1])); w = mix(w, lc, leg*ss(1.9, 1.4, p[:, 1])); hc = mix(lin('#8b795f'), lin('#54463a'), ss(-.25, .25, q[:, 1]+.1*fbm(p, 4, 3, 3))); w = mix(w, hc, head)
    fr = head*ss(.08, -.12, q[:, 2])*ss(-.05, .1, q[:, 1]+.5*q[:, 0]**2); y2 = q[:, 1]+BEND*q[:, 0]**2; ed = np.clip(1-np.abs(q[:, 0])/np.interp(-q[:, 2], -np.array(FR)[:, 2], np.array(FR)[:, 3]), 0, 1)
    w = mix(w, lin('#8c6f52'), fr*.45*ss(.15, .55, fbm(p, 2.3, 3, 19)+.5)); w = mix(w, lin('#463a30'), fr*.5*ss(.22, .04, ed+.05*fbm(p, 6, 3, 4)))
    eye = np.linalg.norm(p-EYE, axis=1); w = mix(w, lin('#2c231c'), ss(.12, .06, eye)*.7); w = w*(1+.20*fbm(p, 3.5, 4, 11)+.08*vnoise(p, 40, 12))[:, None]
    e, d, r = c.sc(p); g = np.exp(-(e/.0065)**2)*(1-bk); w = w*(1-.28*g*(1-.3*head)+.20*(r-.5)*(1-bk))[:, None]; f, l, mf, ml = folds(c, p); w = w*(1-.18*np.exp(-(f/.03)**2)*mf*(1-head)*(1-leg)-.2*np.exp(-(l/.022)**2)*ml*leg)[:, None]
    k = mix(lin('#3c342b'), lin('#6b5d47'), ss(-.5, .6, fbm(q*[1, .6, .25], 16, 3, 6))); k = mix(k, lin('#8a7b60'), ss(1.22, 1.36, q[:, 2])*.5); w = mix(w, k, bk); mud = ss(.42, .03, p[:, 1]+.14*fbm(p, 5, 3, 21)); w = mix(w, lin('#5f523f'), mud*.6)
    gap = ss(.016, .0, np.abs(q[:, 1]-np.interp(q[:, 2], [.93, 1.08, 1.2, 1.285, 1.33], [-.352, -.362, -.40, -.47, -.60])))*ss(.90, .96, q[:, 2]); w = w*(1-.75*gap)[:, None]; w = mix(w, lin('#1c1613'), ss(.055, .02, np.linalg.norm((q-[.128, -.17, 1.075])/[1, .7, 1.1], axis=1))*.9)
    col[b] = w; ro[b] = .86-.34*bk
    t = c.mat == 2; y = P[t]; pr = np.zeros(t.sum())
    for i, q_ in enumerate(c.parts):
        m = c.part[t] == i
        if m.any() and q_.mat == 2: pr[m] = np.clip((y[m]-q_.c)@q_.d/(q_.d@q_.d)+.5, 0, 1) if q_.bone == 'head' else .35
    col[t] = mix(mix(lin('#3a322a'), lin('#5d5140'), ss(.0, .6, pr+.25*fbm(y, 9, 3, 6))), lin('#9a8a6c'), ss(.55, 1, pr)*.75)*(.88+.22*ridged(y*[1, .5, .5], 34, 3, 4))[:, None]; ro[t] = .5
    from trex import paint_eye
    paint_eye(c, c.mat == 3, col, ro, EYE, EYE_D, EYE_R, lin('#6d4a26'), lin('#2c1b10'), pupil=.34); t = c.mat == 4; col[t] = lin('#41362c')*(1+.3*vnoise(P[t], 90, 3))[:, None]; ro[t] = .65
    return np.clip(col, .004, 1), np.clip(ro, .2, 1)

MO = dict(V=1.0, T=2.25, duty=.70, lift=(.17, .20), track=(.16, .12), bob=.022, sway=.045, hip_yaw=3.0, hip_roll=1.6, nod=2.2, hind_c=quad.GRAVI_HIND, fore_c=quad.GRAVI_FORE, leg_gain=(.55, .7), tail_sway=1.9, drop=.03, bias=(.10, .02), close=-1.5,
          shift=.03, look=9, look_up=3, idle_breaths=2, T_idle=9, breath=.022, graze=dict(neck=[9, 9], head=9, headk=True, hips=1.0, spine=.5, chest=2.0, drop=.03, y=.10, y_drink=.02, muzzle=HX([0, -.44, 1.36]), chew=6, swing=8), chews=8, T_graze=9)
META['walkSpeed'] = MO['V']
def clips(r): return quad.Motion(r, J, MO).clips()

if __name__ == '__main__':
    from lib import species; species.main(sys.modules[__name__], 130, (0, 1.3, -.95), HX([0, .15, .35]), 330)
