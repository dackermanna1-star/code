"""Edmontosaurus annectens, adult, ~9.4 m. Proportions: Bates et al. 2009 fig. 9 (BHI 126950); fleshy midline crest over neck and trunk, one row of
spikes over hips and tail, wedge hooves and heel pad (Sereno et al. 2025); quadrupedal walking posture."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.sdf import *
from lib import parts as pt, quad
from lib.mesh import ss, mix, lin
from lib.noise import fbm, vnoise, ridged, Scales
from lib.rig import *

HX = Xf(rot(13), (0, 0, 0), (0, 2.27, 2.00))
EYE0 = np.array([.158, .045, .265]); EYE = HX(EYE0); d_ = np.array([.97, .03, .22]); EYE_D = HX.d(d_/np.linalg.norm(d_)); EYE_R = .038
def tb(z, top, bot, w, nu=2.0, nd=2.0): c = (top+bot)/2; return [0, c, z, w, top-c, c-bot, nu, nd]
HIP, KNE, ANK, MTP = np.array([.33, 2.14, -1.35]), np.array([.41, 1.13, -.74]), np.array([.40, .485, -1.20]), np.array([.41, .135, -1.03])
SCA, SHO, ELB, WRI, MCP = np.array([.30, 2.0, .35]), np.array([.37, 1.38, .88]), np.array([.425, .92, .57]), np.array([.40, .36, .78]), np.array([.39, .125, .86])
TOPZ = [-6.35, -5.5, -4.5, -3.6, -2.8, -2.2, -1.7, -1.2, -.6, 0, .5, .9]; TOPY = [2.02, 2.11, 2.24, 2.38, 2.53, 2.65, 2.74, 2.79, 2.78, 2.69, 2.54, 2.36]
J = dict(hips=(0, 2.25, -1.25), spine=(0, 2.0, -.6), chest=(0, 1.85, .30), breath=(0, 1.65, -.15), neck=[(0, 1.76, 1.02), (0, 1.94, 1.38), (0, 2.12, 1.70)], head=HX([0, -.02, 0]), jaw=HX([0, -.22, .10]), head_end=HX([0, -.2, 1.1]),
         tail=[(0, 2.05, -2.1), (0, 1.98, -2.85), (0, 1.95, -3.6), (0, 1.95, -4.4), (0, 1.97, -5.2)], tail_tip=(0, 2.0, -6.35), hind=[HIP, KNE, ANK, MTP], hind_tip=np.array([.42, 0, -.74]), fore=[SCA, SHO, ELB, WRI, MCP], fore_tip=np.array([.385, 0, .955]), eye=EYE, eye_d=EYE_D)
META = dict(name='edmontosaurus', h=.012, tris=11000, res=1024, ne=.025, e=.005, lim=.045, aod=.5, wsmooth=5, height=2.9, tags=['hellcreek', 'dinosaur', 'large'],
            note='Edmontosaurus annectens, 9.4 m, adult. Midline crest, spike row and hooves after the 2025 mummies (A/B); crest height in adults and colour are conjecture (C/D); no bony or fleshy head crest shown.')

def build():
    b = Body()
    ax = [tb(-6.35, 2.02, 1.985, .012), tb(-5.5, 2.11, 1.82, .042, 1.9, 1.9), tb(-4.5, 2.24, 1.63, .082, 1.8, 1.8), tb(-3.6, 2.38, 1.46, .135, 1.8, 1.8), tb(-2.8, 2.53, 1.27, .21, 1.8, 1.8), tb(-2.2, 2.65, 1.14, .29, 1.8, 1.8), tb(-1.7, 2.74, 1.05, .355, 1.9, 1.8), tb(-1.2, 2.79, .98, .41, 2, 1.8),
          tb(-.6, 2.78, .92, .505, 1.9, 1.9), tb(0, 2.69, .90, .56, 1.9, 2), tb(.45, 2.54, .93, .535, 1.9, 2), tb(.80, 2.37, 1.03, .445, 2, 2), tb(1.08, 2.18, 1.18, .32)]
    b.add(Loft(ax, samples=150, cap=.5), 0)
    b.add(Loft([[0, 1.62, .60, .36, .52, .50], [0, 1.78, 1.00, .315, .46, .46], [0, 1.96, 1.36, .245, .38, .38], [0, 2.12, 1.68, .195, .31, .29], [0, 2.21, 1.94, .165, .245, .235], [0, 2.235, 2.10, .15, .19, .22]], cap=.5), .14)
    # fleshy midline crest: nape to hips, fading into the spike row
    b.add(Loft([[0, 2.36, 1.98, .015, .03, .1], [0, 2.39, 1.70, .04, .10, .16], [0, 2.33, 1.35, .055, .135, .18], [0, 2.345, .95, .06, .135, .18], [0, 2.52, .45, .06, .125, .15], [0, 2.67, 0, .058, .12, .15], [0, 2.76, -.6, .055, .10, .15], [0, 2.775, -1.2, .045, .06, .15], [0, 2.71, -1.8, .035, .02, .1]], cap=.5), .11, 'crest')
    b.add(Loft([[.03, 2.08, -4.4, .01, .02, .02], [.08, 2.02, -3.4, .07, .15, .16], [.15, 1.98, -2.6, .13, .24, .27], [.22, 1.95, -1.9, .17, .30, .35], [.28, 1.95, -1.4, .15, .28, .3]], cap=.3), .18)      # caudofemoralis
    b.add(Loft([[.26, 2.35, -.1, .05, .08, .08], [.36, 2.05, .25, .07, .14, .14], [.39, 1.72, .60, .10, .18, .18], [.34, 1.42, .92, .12, .19, .18], [.15, 1.24, 1.05, .11, .14, .12]], cap=.4), .16)                  # scapula / breast
    f = (0, .25, 1)
    b.add(Loft([[.10, 2.50, -1.40, .04, .16, .16], [.20, 2.40, -1.38, .13, .38, .37], [.31, 2.18, -1.30, .215, .51, .50], [.39, 1.86, -1.14, .265, .47, .50], [.42, 1.54, -.95, .235, .34, .40], [.42, 1.27, -.80, .175, .215, .27], [.41, 1.08, -.755, .145, .155, .2]], up=f, cap=.6), .22, 'hind')
    b.add(muscle([.20, 1.95, -2.05], [.41, .98, -.98], .16, .45, 1.05, mid=.42), .2, 'hind')
    b.add(Loft([[.41, 1.17, -.76, .145, .15, .17], [.41, .96, -.86, .155, .135, .215], [.41, .76, -1.00, .14, .115, .195], [.40, .60, -1.13, .105, .095, .12], [.40, .485, -1.20, .105, .10, .10]], up=(0, .5, 1)), .06, 'hind')
    b.add(Loft([[.40, .52, -1.20, .105, .10, .095], [.403, .36, -1.13, .100, .09, .085], [.41, .20, -1.06, .135, .115, .105], [.412, .09, -1.00, .155, .14, .14]], up=(0, .3, 1), cap=.5), .05, 'hind')
    b.add(Ell([.412, .075, -1.03], [.135, .085, .145]), .06, 'hind')
    for dx, yaw, ln, r in ((-.085, -20, .235, .068), (0, 1, .30, .078), (.088, 22, .235, .068)):
        a = np.radians(yaw); d = np.array([np.sin(a), 0, np.cos(a)]); p0 = np.array([.413+dx, .085, -.97]); b.add(Loft([[*(p0+d*ln*t), r*k, r*.85*k, .08-.0*t] for t, k in ((0, 1.1), (.4, .97), (.7, 1.03), (1, .9))], n=2.3), .035, 'hind')
    b.add(Loft([[.33, 1.56, .84, .09, .18, .18], [.385, 1.34, .84, .135, .185, .20], [.415, 1.12, .71, .13, .145, .17], [.425, .93, .58, .102, .105, .13]], up=(0, .6, 1), cap=.5), .10, 'fore')
    b.add(Ell([.425, .955, .505], [.055, .08, .05], rot(20)), .06, 'fore')
    b.add(Loft([[.425, .93, .58, .10, .098, .115], [.42, .74, .645, .105, .096, .11], [.408, .52, .725, .082, .074, .08], [.40, .36, .78, .083, .077, .077]], up=(0, .4, 1)), .04, 'fore')
    b.add(Loft([[.40, .38, .775, .083, .077, .077], [.395, .24, .825, .082, .072, .07], [.39, .12, .865, .094, .085, .078], [.387, .035, .90, .098, .09, .08]], up=(0, .3, 1), cap=.4), .04, 'fore')
    b.add(Loft([[.455, .24, .80, .022, .022, .022], [.48, .13, .825, .022, .022, .022], [.478, .07, .86, .018, .018, .018]]), .02, 'fore')                                                                                   # free outer finger
    lz = lambda P: ((P-HX.o)@HX.R)[:, 2]
    b.add(Loft([[0, -.20, -.02, .11, .11, .17], [0, -.26, .14, .135, .11, .165], [0, -.285, .35, .125, .10, .145], [0, -.30, .58, .095, .075, .125], [0, -.335, .80, .092, .045, .11], [0, -.365, .96, .120, .03, .085], [0, -.385, 1.06, .105, .022, .060]], n=2.3, cap=.4, xf=HX), VK(.10, lambda P: .012+.09*(1-np.clip((lz(P)-.1)/.3, 0, 1))), 'jaw')
    b.add(Loft([[0, .0, -.06, .13, .13, .22], [0, .005, .10, .172, .165, .27], [0, .0, .27, .170, .17, .28], [0, -.04, .45, .138, .15, .25], [0, -.095, .63, .110, .135, .20], [0, -.16, .80, .116, .12, .165], [0, -.225, .95, .155, .11, .14], [0, -.275, 1.05, .168, .10, .135], [0, -.305, 1.11, .150, .085, .125]], n=2.35, cap=.45, xf=HX), VK(.10, lambda P: .012+.09*(1-np.clip((lz(P)-.35)/.3, 0, 1))), 'head')
    b.add(Loft([[.115, -.17, .18, .06, .12, .14], [.105, -.235, .42, .055, .09, .10], [.075, -.27, .62, .035, .06, .06]], cap=.6, xf=HX), .06, 'cheek')
    b.add(Loft([[.10, .115, .17, .035, .02, .03], [.135, .115, .27, .035, .025, .03], [.125, .075, .39, .03, .018, .03]], xf=HX), .04, 'head')                                                                     # brow
    b.cut(Loft([[.115, -.085, .62, .03, .04, .04], [.125, -.145, .80, .035, .045, .04], [.14, -.20, .93, .02, .03, .03]], cap=.8, xf=HX), .035)                                                                     # narial hollow
    b.cut(Loft([[0, -.255, .66, .25, .005, .005], [0, -.310, .80, .25, .007, .007], [0, -.352, .94, .25, .008, .008], [0, -.392, 1.05, .25, .009, .009], [0, -.47, 1.14, .25, .01, .01]], n=6, xf=HX), .008)          # gape
    b.cut(Ell([.16, .01, .03], [.02, .026, .012], xf=HX), .012)
    ye = np.degrees(np.arctan2(EYE_D[0], EYE_D[2])); b.add(Ell(EYE-EYE_D*.012, [.055, .052, .048], rot(0, ye, 0)), .035, 'head'); b.cut(Ell(EYE+EYE_D*.046, [.032, .023, .029], rot(0, ye, 0)), .005)
    b.cut(Half([0, .004, 0], [0, 1, 0], [-.2, -.5, -9], [2, .03, 9]), .015)
    return b

def parts():
    L = []
    for i, z in enumerate(np.arange(-1.62, -6.1, -.118)):                       # one midline spike per vertebra over hips and tail
        k = np.interp(z, [-6.1, -5, -3, -1.6], [.30, .62, 1, .9]); y = np.interp(z, TOPZ, TOPY)-.012; h = .085*k
        V = np.array([[.020*k, y-.02, z+.040*k], [0, y-.01, z+.058*k], [0, y+h, z-.045*k], [0, y-.01, z-.058*k], [.020*k, y-.02, z-.040*k]]); F = np.array([[0, 2, 1], [0, 4, 2], [4, 3, 2]]); N = np.array([[.95, .2, .2], [.6, .3, .7], [.5, .8, 0], [.6, .3, -.7], [.95, .2, -.2]])
        if np.cross(V[2]-V[0], V[1]-V[0])[0] < 0: F = F[:, ::-1]
        L.append(pt.Part(V, F, 5, next((f'tail{j}' for j in range(5, 0, -1) if z < J['tail'][j-1][2]), 'hips'), N/np.linalg.norm(N, axis=1)[:, None], 1.6))
    for dx, yaw, ln, w in ((-.085, -20, .235, .066), (0, 1, .30, .078), (.088, 22, .235, .066)):
        a = np.radians(yaw); p = np.array([.413+dx, 0, -.97])+np.array([np.sin(a), 0, np.cos(a)])*(ln-.005); L.append(pt.hoof(p, yaw, w, .10, .082, 2, 'toesL', seg=6, slope=.34))
    L.append(pt.hoof([.383, 0, .945], 2, .062, .052, .062, 2, 'fingL', seg=6))
    L.append(pt.cap(EYE, EYE_D, EYE_R, 3, 'head', ang=75, seg=12, rings=3, dens=5)); L.append(pt.lid(EYE, EYE_D, EYE_R*1.07, 4, 'lidL', dens=2.5)); return L

dens = [(lambda P: ss(1.5, 2.1, P[:, 2]), (0, 2.2, 1.9), 1.9), (lambda P: ss(.35, .1, P[:, 1]), lambda P: np.stack([np.full(len(P), .4), np.zeros(len(P)), np.where(P[:, 2] > 0, .87, -.9)], 1), 1.35)]
def label(C): return np.digitize(C[:, 2], [-3.9, -2.0, -.3, 1.1])
def rig():
    r = quad.make_rig(J); W = dict(tail=.34, tail0=.35, hip=.3, spine=.4, neck=[.25, .16, .14], head=.10, breath=.7, legs=.06, hind=[.34, .14, .09, .05], fore=[.15, .09, .06, .04], jz=(2.10, 2.35), jaw=(.05, .010), sig_head=.05)
    sk = quad.skinner(J, r, W)
    def skin(P, d): d = dict(d); d['body'] = np.minimum(d['body'], d['crest']); d['head'] = np.minimum(d['head'], d['cheek']+.01); return sk(P, d)
    return r, skin

def prepare(c):
    V, F = c.Vh, c.Fh; c.q = lambda p: (p-HX.o)@HX.R; hd = lambda p: ss(1.9, 2.2, p[:, 2])
    c.sc = Scales(V, F, lambda p: .026-.014*hd(p)-.006*ss(1, .4, p[:, 1]), 1); c.cl = Scales(V, F, lambda p: .085, 7)
    st = np.array([.5, .5, 2.6]); c.st = st; c.fo = Scales(V*st, F, lambda p: .15, 2); sl = np.array([.6, 2.6, .6]); c.sl = sl; c.fl = Scales(V*sl, F, lambda p: .12, 4)
    c.leg = ss(.05, -.02, np.minimum(c.tag['hind'], c.tag['fore'])); q = c.q(c.P); c.bill = np.clip(ss(.86, .93, q[:, 2]+.5*np.clip(-.20-q[:, 1], -.1, .12)*.5), 0, 1)*(c.mat == 0); c.crest = ss(.03, .0, c.tag['crest'])*ss(1.95, 1.8, c.P[:, 2])

def folds(c, p):
    w = p+.05*np.stack([vnoise(p, 3.1, 51), vnoise(p, 3.1, 52), vnoise(p, 3.1, 53)], 1); f, _, _ = c.fo(w*c.st); g, _, _ = c.fl(w*c.sl); return f, g, ss(-.25, .45, vnoise(p, 2.6, 54)), ss(-.3, .4, vnoise(p, 4.2, 55))

def height(P, N, c):
    h = np.zeros(len(P)); b = c.mat == 0; p = P[b]; q = c.q(p); leg = c.leg[b]; bk = c.bill[b]; head = ss(1.95, 2.2, p[:, 2]); cr = c.crest[b]
    e, d, r = c.sc(p); hh = (-.0014*np.exp(-(e/.004)**2)+.0009*(r-.5))*(1-bk)*(1-.55*head); e, d, r = c.cl(p); hh += .0022*np.exp(-(d/.022)**2)*(r > .35)*(1-head)*(1-bk)          # clusters of larger scales
    f, l, mf, ml = folds(c, p); nk = ss(.2, 1.0, p[:, 2])*(1-head)+.45*ss(-.6, -1.6, p[:, 2])+.25; hh -= .010*np.exp(-(f/.022)**2)*mf*nk*(1-leg)*(1-head)*(1-.6*cr)
    jt = .3+np.exp(-((p[:, 1]-.48)/.13)**2)+.7*np.exp(-((p[:, 1]-.18)/.1)**2)+.6*np.exp(-((p[:, 1]-.95)/.15)**2); hh -= .006*np.exp(-(l/.016)**2)*ml*leg*jt
    hh += .004*fbm(p, 8, 3, 1)*(1-bk)+cr*.004*vnoise(p*[1, .3, 1], 16, 6)+bk*(.0018*ridged(q*[1, .2, 1], 30, 2, 5)*ss(.9, 1.02, q[:, 2])); h[b] = hh; return h

def paint(c):
    P, N = c.P, c.N; n = len(P); col = np.zeros((n, 3)); ro = np.full(n, .84); b = c.mat == 0; p = P[b]; q = c.q(p); nn = N[b]; leg = c.leg[b]; bk = c.bill[b]; head = ss(1.95, 2.2, p[:, 2]); cr = c.crest[b]
    back, side, belly, dark = lin('#544f38'), lin('#7f7657'), lin('#b0a684'), lin('#3c3828')
    top = np.interp(p[:, 2], TOPZ+[1.5, 2.0], TOPY+[2.35, 2.44]); bot = np.interp(p[:, 2], [-6.35, -5.5, -4.5, -3.6, -2.8, -2.2, -1.2, 0, .9, 1.5, 2], [1.98, 1.82, 1.63, 1.46, 1.27, 1.14, .98, .9, 1.04, 1.65, 2.0])
    v = np.clip((p[:, 1]-bot)/(top-bot), -.5, 1.3)+.09*fbm(p, 1.6, 4, 2); w = mix(belly, side, ss(.02, .38, v)); w = mix(w, back, ss(.45, .95, v))
    sz = p[:, 2]+.16*fbm(p, 1.3, 3, 9)+.12*(p[:, 1]-2); bd = ss(.15, .8, np.sin(sz*2*np.pi/.52)+.6*fbm(p, 2.3, 3, 5)); w = mix(w, dark, bd*.40*ss(.38, .7, v)*(1-leg)*(1-head)); w = mix(w, lin('#4a4230'), cr*.65)
    lc = mix(side, back, .25+.5*ss(1.3, .3, p[:, 1])); w = mix(w, lc, leg*ss(2.3, 1.7, p[:, 1])); hc = mix(lin('#8f8566'), lin('#565039'), ss(-.15, .12, q[:, 1]+.25*ss(.4, 1, q[:, 2])+.06*fbm(p, 6, 3, 3))); w = mix(w, hc, head)
    w = mix(w, lin('#2c271c'), ss(.085, .045, np.linalg.norm(p-EYE, axis=1))*.65); w = w*(1+.20*fbm(p, 3.5, 4, 11)+.10*vnoise(p, 40, 12))[:, None]
    e, d, r = c.sc(p); w = w*(1-.13*np.exp(-(e/.004)**2)*(1-.5*head)+.12*(r-.5)*(1-bk))[:, None]; e, d, r = c.cl(p); w = w*(1-.16*np.exp(-(d/.024)**2)*(r > .35)*(1-head)*(1-bk))[:, None]
    f, l, mf, ml = folds(c, p); w = w*(1-.16*np.exp(-(f/.026)**2)*mf*(1-head)*(1-leg)-.2*np.exp(-(l/.02)**2)*ml*leg)[:, None]
    k = mix(lin('#4a4334'), lin('#7c7056'), ss(-.5, .6, fbm(q*[1, .3, 1], 14, 3, 6)+.5*ss(.95, 1.12, q[:, 2]))); w = mix(w, k, bk); w = mix(w, lin('#5b4f3c'), ss(.45, .03, p[:, 1]+.14*fbm(p, 5, 3, 21))*.65)
    gap = ss(.014, .0, np.abs(q[:, 1]-np.interp(q[:, 2], [.66, .80, .94, 1.05, 1.14], [-.255, -.310, -.352, -.392, -.47])))*ss(.60, .68, q[:, 2]); w = w*(1-.75*gap)[:, None]
    nar = np.exp(-((q[:, 2]-.80)/.10)**2-((q[:, 1]+.135+.35*(q[:, 2]-.8))/.022)**2); w = w*(1-.45*nar)[:, None]; col[b] = w; ro[b] = .86-.30*bk
    t = c.mat == 2; col[t] = mix(lin('#3a342a'), lin('#6a5e49'), ss(-.4, .6, fbm(P[t]*[1, .3, 1], 22, 3, 6))); ro[t] = .55; t = c.mat == 5; col[t] = lin('#4b4431')*(1+.3*fbm(P[t], 12, 2, 8))[:, None]
    from trex import paint_eye
    paint_eye(c, c.mat == 3, col, ro, EYE, EYE_D, EYE_R, lin('#7a5a2c'), lin('#2c1d10'), pupil=.36); t = c.mat == 4; col[t] = lin('#3f392a')*(1+.3*vnoise(P[t], 90, 3))[:, None]; ro[t] = .65
    return np.clip(col, .004, 1), np.clip(ro, .2, 1)

MO = dict(V=1.2, T=1.95, duty=.66, lift=(.20, .20), track=(.16, .14), bob=.022, sway=.04, hip_yaw=3.5, hip_roll=1.8, nod=2.5, hind_c=([(1, 0, -6), (1, .2, 0), (1, .6, 8), (1, 1, 40), (0, .3, 56), (0, .65, 22), (0, .92, -10)], [(1, 0, 0), (1, .74, 0), (1, .9, 10), (1, 1, 34), (0, .3, 62), (0, .65, 26), (0, .92, -8)]),
          fore_c=quad.GRAVI_FORE, leg_gain=(.6, .6), tail_sway=1.5, drop=.03, bias=(.20, .02), close=-1.2, shift=.025, look=16, look_up=6, idle_breaths=2, T_idle=9, breath=.024,
          graze=dict(neck=[17, 15, 10], head=10, headk=True, hips=2.5, spine=1.5, chest=5, drop=.05, y=.07, y_drink=.02, muzzle=HX([0, -.39, 1.13]), chew=5, swing=9), chews=9, T_graze=9, T_drink=13)
META['walkSpeed'] = MO['V']
def clips(r): return quad.Motion(r, J, MO).clips()
if __name__ == '__main__':
    from lib import species; species.main(sys.modules[__name__], 115, (0, 1.4, -1.6), HX([0, -.12, .45]), 400)
