"""Tyrannosaurus rex, adult, ~12 m, hip (acetabulum) 2.9 m. Proportions: Hutchinson et al. 2011 (femur 1.28-1.31 m, GAD ~0.21 L,
tail 0.51-0.59 L), Bates et al. 2009 fig. 5 (BHI 3033 section widths), Persons & Currie 2011 (broad tail base)."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.sdf import *
from lib import parts as pt
from lib.mesh import ss, mix, lin
from lib.noise import fbm, vnoise, ridged, Scales
from lib.rig import *

HIP = np.array([0.34, 2.88, -0.35]); KNEE = np.array([0.43, 1.83, 0.40]); ANK = np.array([0.42, 0.84, -0.17]); MTP = np.array([0.43, 0.20, 0.05])
SHO = np.array([0.50, 2.34, 2.14]); ELB = np.array([0.615, 2.06, 1.93]); WRI = np.array([0.575, 1.90, 2.08]); HND = np.array([0.55, 1.79, 2.24])
# head parts are written level, then posed by HX (pitch down a little, raised on the S-curved neck)
HX = Xf(rot(5.0), (0, 3.25, 3.60), (0, .17, -.06))
JAW0 = np.array([0.0, 3.10, 3.80]); GAPE = 15.0; JX = HX@Xf(rot(GAPE), JAW0)     # bind pose has the mouth open; clips close it
JAW = HX(JAW0); EYE0 = np.array([0.275, 3.505, 4.105]); EYE = HX(EYE0); EYE_R = 0.05
o = np.array([.86, .06, .50]); EYE_D = HX.d(o/np.linalg.norm(o))

def tb(z, top, bot, w, nu=2.0, nd=2.0, y=None):
    c = (top+bot)/2 if y is None else y; return [0, c, z, w, top-c, c-bot, nu, nd]

def build():
    b = Body()
    # --- axial body: tail tip to neck -------------------------------------------------------------
    ax = [tb(-7.05, 2.86, 2.83, .015), tb(-6.3, 2.895, 2.775, .052), tb(-5.3, 2.94, 2.69, .105), tb(-4.3, 3.00, 2.535, .165), tb(-3.4, 3.075, 2.38, .235),
          tb(-2.6, 3.165, 2.22, .315), tb(-1.9, 3.28, 2.04, .395), tb(-1.3, 3.41, 1.87, .43, 1.9, 1.9), tb(-0.6, 3.52, 1.76, .44, 2.1, 1.8), tb(0.0, 3.555, 1.62, .51, 2.1, 1.8),
          tb(0.55, 3.54, 1.56, .585, 2.0, 1.8), tb(1.1, 3.50, 1.565, .645, 2.0, 1.9), tb(1.6, 3.46, 1.64, .65, 2.0, 2.0), tb(2.05, 3.42, 1.79, .59, 2.0, 2.0),
          [0, 2.73, 2.42, .495, .68, .68, 2, 2], [0, 2.94, 2.77, .405, .54, .56, 2, 2], [0, 3.17, 3.07, .36, .47, .46, 2.1, 2], [0, 3.36, 3.34, .335, .42, .41, 2.2, 2], [0, 3.44, 3.60, .32, .38, .37, 2.2, 2]]
    b.add(Loft(ax, samples=170, cap=.6), 0, 'body')
    # neural-spine ridge over hips and trunk
    b.add(Loft([[0, 2.90, -4.6, .01, .01, .02], [0, 3.02, -3.4, .03, .015, .06], [0, 3.19, -2.4, .07, .03, .1], [0, 3.40, -1.2, .11, .06, .2], [0, 3.52, -.3, .13, .07, .2], [0, 3.48, .8, .11, .07, .2], [0, 3.38, 1.9, .09, .055, .2], [0, 3.28, 2.5, .07, .03, .1], [0, 3.20, 3.0, .03, .02, .05]], cap=.3), .2)
    # m. caudofemoralis longus bulge on the tail base
    b.add(Loft([[.03, 2.70, -4.3, .01, .02, .02], [.09, 2.64, -3.6, .06, .09, .09], [.19, 2.56, -2.8, .12, .175, .18], [.255, 2.52, -2.1, .185, .24, .27], [.29, 2.50, -1.4, .215, .30, .33], [.35, 2.45, -.75, .17, .28, .28]], cap=.3), .2)
    for i, z in enumerate(np.linspace(.75, 2.0, 8)): b.add(Loft([[.33, 3.22, z+.16, .03, .03, .03], [.58-.05*abs(i-3)/3, 2.75, z, .035, .03, .03], [.55-.05*abs(i-3)/3, 2.25, z-.10, .03, .03, .03]], up=(0, 0, 1), cap=.5), .10)
    # shoulder girdle: scapula and coracoid/pectoral mass
    b.add(Loft([[.52, 2.98, 1.2, .05, .06, .06], [.55, 2.74, 1.62, .075, .13, .13], [.50, 2.46, 2.02, .11, .2, .2], [.34, 2.19, 2.30, .13, .2, .18], [.15, 2.06, 2.40, .11, .16, .13]], cap=.4), .18)
    # --- hind limb --------------------------------------------------------------------------------
    fwd = (0, .35, 1)
    b.add(Loft([[.20, 3.38, -.45, .06, .22, .20], [.28, 3.24, -.42, .17, .46, .44], [.34, 3.08, -.37, .245, .57, .54], [.42, 2.78, -.24, .33, .59, .60], [.455, 2.40, .03, .32, .46, .55], [.46, 2.08, .24, .265, .32, .40], [.445, 1.86, .365, .205, .22, .26], [.435, 1.68, .35, .18, .18, .23]], up=fwd, cap=.7), .16, 'thigh')
    b.add(muscle([.28, 2.66, -.98], [.43, 1.56, .07], .23, .45, 1.05, up=(1, 0, 0), mid=.45), .26, 'thigh')   # flexor mass
    b.add(Ell([.445, 1.85, .47], [.135, .17, .115], rot(-25)), .08, 'thigh')                                       # knee
    b.add(Loft([[.43, 1.90, .36, .165, .17, .19], [.445, 1.66, .27, .215, .175, .29], [.45, 1.42, .14, .215, .16, .30], [.44, 1.16, -.01, .165, .14, .215], [.425, .96, -.12, .145, .13, .15], [.42, .82, -.18, .155, .145, .145]], up=(0, .5, 1)), .07, 'shank')
    b.add(muscle([.43, 1.35, -.10], [.42, .78, -.30], .07, .8, 1.1), .06, 'shank')                              # Achilles tendon ridge
    b.add(Loft([[.42, .88, -.17, .155, .15, .14], [.42, .70, -.12, .135, .125, .125], [.425, .48, -.045, .14, .125, .13], [.43, .30, .02, .175, .14, .15], [.43, .18, .05, .19, .15, .155]], up=(0, .3, 1)), .05, 'meta')
    b.add(Ell([.43, .115, .05], [.19, .115, .18]), .06, 'toes')
    for dx, yaw, ln, r in ((-.11, -19, .46, .096), (0, 2, .56, .105), (.115, 25, .43, .092)):
        a = np.radians(yaw); d = np.array([np.sin(a), 0, np.cos(a)]); p0 = np.array([.43+dx, 0, .10])
        st = []
        for t, y, rr in ((0, .135, 1.1), (.18, .13, 1.0), (.34, .12, 1.06), (.5, .11, .90), (.66, .10, .97), (.8, .092, .83), (.93, .085, .82), (1, .08, .6)):
            q = p0+d*ln*t; st.append([q[0], y, q[2], r*rr, r*rr*.9, y-.004, 2, 2.6])
        b.add(Loft(st), .035, 'toes')
    b.add(Loft([[.32, .40, -.05, .055, .055, .055], [.265, .29, -.08, .055, .055, .055], [.245, .215, -.02, .046, .046, .046], [.243, .18, .04, .034, .034, .034]]), .05, 'meta')  # hallux
    # --- forelimb ---------------------------------------------------------------------------------
    b.add(Loft([[.44, 2.44, 2.10, .11, .17, .17], [*SHO, .12, .155, .15], [.57, 2.20, 2.04, .095, .125, .12], [*ELB, .072, .085, .085]], up=(0, .6, 1)), .10, 'uarm')
    b.add(Loft([[*ELB, .07, .08, .08], [.60, 1.99, 2.00, .07, .078, .08], [*WRI, .045, .055, .055]], up=(0, 1, .6)), .03, 'farm')
    b.add(Loft([[*WRI, .042, .056, .056], [.567, 1.855, 2.14, .042, .068, .066], [*(HND+[0, .015, -.03]), .034, .06, .058]], up=(0, 1, .6)), .03, 'hand')
    b.add(Loft([[.565, 1.875, 2.17, .03, .032, .03], [.555, 1.845, 2.255, .028, .028, .028], [.55, 1.805, 2.32, .022, .022, .022]]), .02, 'hand')
    b.add(Loft([[.565, 1.825, 2.15, .032, .034, .032], [.55, 1.77, 2.25, .03, .03, .03], [.54, 1.705, 2.325, .023, .023, .023]]), .02, 'hand')
    # --- head: mandible first (blends into the throat), then the skull ------------------------------
    lz = lambda P: ((P-HX.o)@HX.R)[:, 2]                          # z in level head space
    vk = lambda mx, mn, z0, z1: VK(mx, lambda P: mn+(mx-mn)*(1-np.clip((lz(P)-z0)/(z1-z0), 0, 1)))
    J = [[0, 3.00, 3.66, .33, .17, .20, 2.2, 2.2], [0, 2.985, 3.86, .35, .155, .19, 2.3, 2.2], [0, 2.975, 4.06, .31, .175, .175, 2.8, 2.2], [0, 2.965, 4.28, .24, .149, .145, 3.2, 2.2], [0, 2.965, 4.52, .19, .122, .13, 3.4, 2.3], [0, 2.975, 4.74, .162, .104, .127, 3.3, 2.4], [0, 2.985, 4.87, .13, .082, .112, 2.6, 2.4]]
    b.add(Loft(J, cap=.6, xf=JX), vk(.16, .02, 3.9, 4.15), 'jaw')
    b.add(Ell([.235, 3.06, 3.99], [.045, .075, .07], xf=HX@Xf(rot(GAPE/2), JAW0)), .03, 'cheek')
    b.add(Loft([[0, 3.04, 3.30, .22, .2, .14], [0, 3.05, 3.62, .22, .2, .11], [0, 3.02, 3.90, .15, .14, .06]], cap=.5), .14, 'throat')
    b.cut(Loft([[0, 3.085, 4.0, .15, .05, .05], [0, 3.08, 4.3, .15, .05, .075], [0, 3.075, 4.55, .125, .05, .075], [0, 3.08, 4.78, .095, .05, .055], [0, 3.08, 4.88, .055, .03, .03]], xf=JX), .015)
    b.add(Loft([[0, 3.00, 4.05, .07, .035, .05], [0, 3.005, 4.35, .068, .03, .05], [0, 3.01, 4.6, .055, .024, .04], [0, 3.02, 4.74, .035, .015, .03]], xf=JX), .015, 'tongue')
    S = [[0, 3.33, 3.40, .22, .25, .22, 2.2, 2], [0, 3.35, 3.54, .31, .315, .27, 2.4, 2], [0, 3.37, 3.72, .395, .335, .29, 2.5, 2], [0, 3.37, 3.90, .42, .325, .285, 2.5, 2.1], [0, 3.37, 4.08, .345, .295, .31, 2.5, 2.6], [0, 3.34, 4.26, .262, .285, .297, 2.5, 3], [0, 3.30, 4.45, .225, .27, .263, 2.4, 3.1],
         [0, 3.26, 4.66, .205, .255, .212, 2.3, 2.8], [0, 3.24, 4.80, .182, .232, .187, 2.3, 2.7], [0, 3.228, 4.895, .158, .205, .17, 2.3, 2.5]]
    b.add(Loft(S, cap=.52, xf=HX), vk(.14, .012, 3.85, 4.05), 'skull')
    b.cut(Loft([[0, 3.02, 3.98, .17, .05, .05], [0, 3.02, 4.3, .165, .08, .05], [0, 3.02, 4.6, .145, .08, .05], [0, 3.05, 4.8, .115, .06, .05], [0, 3.06, 4.91, .06, .03, .03]], xf=HX), .012)     # palate
    b.add(Loft([[.15, 3.565, 4.42, .05, .02, .05], [.205, 3.60, 4.26, .06, .045, .06], [.27, 3.61, 4.11, .065, .05, .06], [.325, 3.575, 3.97, .06, .045, .08], [.35, 3.48, 3.85, .05, .05, .1]], cap=.4, xf=HX), .075, 'skull')     # lacrimal-postorbital brow
    b.add(Loft([[.22, 3.20, 4.30, .03, .05, .05], [.285, 3.21, 4.10, .07, .085, .09], [.335, 3.22, 3.92, .09, .12, .12], [.34, 3.23, 3.74, .08, .12, .12]], cap=.4, xf=HX), .1, 'skull')         # jugal arch
    b.add(Ell([.19, 3.62, 3.80], [.16, .09, .20], xf=HX), .10, 'skull')                                                   # temporal muscle
    b.add(Loft([[0, 3.58, 4.25, .05, .02, .05], [0, 3.55, 4.45, .055, .027, .05], [0, 3.495, 4.68, .05, .022, .05], [0, 3.44, 4.82, .03, .010, .04]], xf=HX), .05, 'skull')                                # nasal rugosity
    b.cut(Ell([.285, 3.39, 4.46], [.05, .10, .14], rot(0, 9, 0), xf=HX), .08)                                              # antorbital hollow
    b.cut(Ell([.15, 3.36, 4.895], [.035, .026, .038], rot(25, 35, 0), xf=HX), .012)                                      # nostril
    b.cut(Ell([.41, 3.36, 3.64], [.05, .045, .022], xf=HX), .02)                                                         # ear
    # eye: soft lids round an almond aperture, looking forwards and outwards
    ye = np.degrees(np.arctan2(EYE_D[0], EYE_D[2]))
    b.add(Ell(EYE-EYE_D*.006, [.070, .066, .062], rot(0, ye, 0)), .03, 'skull')
    b.cut(Ell(EYE+EYE_D*.060, [.040, .027, .034], rot(0, ye, 0)), .006)
    return b

META = dict(name='trex', h=.015, tris=11600, res=1024, ne=.03, e=.006, lim=.05, aod=.55, pscale=1, wsmooth=5, height=3.9, tags=['hellcreek', 'dinosaur', 'large'])
TOEP = [(.43-.11, -19, .46), (.43, 2, .56), (.43+.115, 25, .43)]
CONTACT = np.array([.43, 0.0, .42])

def parts():
    L = []
    ut = np.linspace(4.875, 4.14, 13)                     # upper tooth row (head space)
    for i, z in enumerate(ut):
        x = np.interp(z, [4.1, 4.3, 4.6, 4.8, 4.88, 4.92], [.165, .158, .138, .112, .072, .03]); ln = np.interp(z, [4.14, 4.35, 4.58, 4.76, 4.88], [.035, .065, .088, .07, .05])*(1 if i % 3 else .78); r = ln*.20+.004
        p = [[x, 3.085, z], [x+.004, 3.085-ln*.55, z-.002], [x-.001, 3.085-ln*1.05, z-.018]]; L.append(pt.tube(HX(p), [r, r*.8, 0], 1, 'head', seg=4, up=HX.d((0, 0, 1)), dens=1.6))
    for i, z in enumerate(np.linspace(4.83, 4.2, 10)):
        x = np.interp(z, [4.1, 4.3, 4.55, 4.78, 4.85], [.15, .147, .12, .085, .045]); ln = (.045 if i % 3 else .034)
        p = [[x, 3.035, z], [x+.002, 3.035+ln*.6, z], [x-.002, 3.035+ln*1.1, z-.010]]; L.append(pt.tube(JX(p), [.012, .009, 0], 1, 'jaw', seg=4, up=JX.d((0, 0, 1)), dens=1.6))
    for x0, yaw, ln in TOEP:
        a = np.radians(yaw); d = np.array([np.sin(a), 0, np.cos(a)]); q = np.array([x0, 0, .10])+d*(ln-.035)
        L.append(pt.tube([q+[0, .088, 0], q+d*.055+[0, .086, 0], q+d*.105+[0, .062, 0], q+d*.15+[0, .018, 0]], [.052, .045, .030, 0], 2, 'toesbL', seg=6, flat=.8, dens=1.3))
    L.append(pt.tube([[.243, .185, .05], [.242, .165, .085], [.243, .125, .105]], [.028, .020, 0], 2, 'metaL', seg=5, dens=1.3))
    L.append(pt.tube([[.553, 1.825, 2.30], [.547, 1.80, 2.35], [.54, 1.755, 2.385], [.535, 1.70, 2.385]], [.024, .021, .013, 0], 2, 'handL', seg=5, flat=.6, dens=1.4))
    L.append(pt.tube([[.543, 1.725, 2.305], [.536, 1.69, 2.35], [.53, 1.64, 2.375], [.525, 1.59, 2.365]], [.024, .021, .013, 0], 2, 'handL', seg=5, flat=.6, dens=1.4))
    L.append(pt.cap(EYE, EYE_D, EYE_R, 3, 'head', ang=75, seg=12, rings=3, dens=5)); L.append(pt.lid(EYE, EYE_D, EYE_R*1.07, 4, 'lidL', seg=8, rings=3, dens=2.5))
    return L

META['note'] = 'Adult T. rex, 12 m, ~9 t. Lips cover the teeth (B/C, disputed); scales <=1 mm are not resolved, hide reads as creased leather; colour is conjecture (D).'

dens = [(lambda P: ss(3.2, 3.75, P[:, 2]), (0, 3.4, 3.4), 1.9),                                    # head
        (lambda P: ss(.55, .15, P[:, 1]), lambda P: np.stack([np.full(len(P), .43), np.zeros(len(P)), np.full(len(P), .2)], 1), 1.5),
        (lambda P: ss(.49, .55, P[:, 0])*ss(2.25, 2.1, P[:, 1])*ss(1.7, 1.85, P[:, 2]), (.57, 2.0, 2.0), 1.7)]

def label(C): return np.digitize(C[:, 2], [-4.6, -2.2, .2, 2.3])

TAIL = [(0, 2.66, -1.05), (0, 2.68, -1.95), (0, 2.71, -2.85), (0, 2.75, -3.75), (0, 2.79, -4.65), (0, 2.82, -5.5), (0, 2.835, -6.3)]
def rig():
    r = Rig(); r.bone('root', None, (0, 0, 0)); r.bone('hips', 'root', (0, 2.95, -.35)); r.bone('spine', 'hips', (0, 2.80, .35)); r.bone('chest', 'spine', (0, 2.72, 1.30)); r.bone('breath', 'chest', (0, 2.45, 1.30))
    r.bone('neck1', 'chest', (0, 2.78, 2.42)); r.bone('neck2', 'neck1', (0, 3.02, 2.86)); r.bone('neck3', 'neck2', (0, 3.28, 3.22)); r.bone('head', 'neck3', HX([0, 3.34, 3.58])); r.bone('jaw', 'head', JAW)
    p = 'hips'
    for i, q in enumerate(TAIL): p = r.bone(f'tail{i+1}', p, q)
    r.pair('thigh', 'hips', HIP); r.pair('shank', 'thigh', KNEE); r.pair('meta', 'shank', ANK); r.pair('toes', 'meta', MTP); r.pair('toesb', 'toes', (.43, .10, .42))
    r.pair('uarm', 'chest', SHO); r.pair('farm', 'uarm', ELB); r.pair('hand', 'farm', WRI); r.pair('lid', 'head', EYE)
    def skin(P, d):
        n = len(P); W = np.zeros((n, len(r.names))); I = r.ix
        body = chain_weights(P, [(0, 2.86, -7.05)]+TAIL[::-1]+[(0, 2.80, .35), (0, 2.72, 1.30), (0, 2.78, 2.42), (0, 3.02, 2.86), (0, 3.28, 3.22), HX([0, 3.34, 3.58]), HX([0, 3.3, 4.9])],
                             [f'tail{i}' for i in range(7, 0, -1)]+['hips', 'spine', 'chest', 'neck1', 'neck2', 'neck3', 'head'], r, [.3, .35, .35, .4, .4, .4, .5, .45, .45, .4, .25, .2, .16])
        rib = np.exp(-((P[:, 2]-1.25)/.75)**2)*ss(3.3, 2.5, P[:, 1])*.8; mv = body[:, I['chest']]+body[:, I['spine']]; f = rib*mv; body[:, I['breath']] += f; body[:, I['chest']] *= 1-rib; body[:, I['spine']] *= 1-rib
        leg = chain_weights(P, [(.34, 3.5, -.40), HIP+[0, -.12, .05], KNEE, ANK, MTP, (.43, .10, .42), (.43, .08, .85)], ['hips', 'thighL', 'shankL', 'metaL', 'toesL', 'toesbL'], r, [.42, .20, .13, .09, .05])
        arm = chain_weights(P, [(.38, 2.52, 2.16), SHO, ELB, WRI, HND+[0, -.08, .1]], ['chest', 'uarmL', 'farmL', 'handL'], r, [.14, .06, .045])
        one = lambda b: np.eye(len(r.names))[I[b]][None].repeat(n, 0)
        big = 9.0*np.ones(n); dl = np.minimum.reduce([d[k] for k in ('thigh', 'shank', 'meta', 'toes')]); da = np.minimum.reduce([d[k] for k in ('uarm', 'farm', 'hand')]); da = np.where(P[:, 2] > 1.2, da, big)
        db = np.maximum(np.minimum(d['body'], d['throat']+.05), -.02); ds = d['skull']; dj = np.minimum(d['jaw'], d['tongue']); dc = d['cheek']
        g = lambda x, s: np.exp(-np.clip(x, -.05, 5)/s)
        front = ss(JAW[2]-.15, JAW[2]+.2, P[:, 2]); sj = .05*(1-front)+.008*front
        wl, wa, wb = g(dl, .075), g(da, .03), g(db, .075)*(1-front*.98); ws = g(ds, 1)*0+np.exp(-np.clip(ds-np.minimum(ds, dj), 0, 5)/sj)*np.exp(-np.clip(np.minimum(ds, dj), 0, 5)/.06); wj = np.exp(-np.clip(dj-np.minimum(ds, dj), 0, 5)/sj)*np.exp(-np.clip(np.minimum(ds, dj), 0, 5)/.06)*ss(JAW[2]-.3, JAW[2]+.1, P[:, 2]); wc = np.exp(-np.clip(dc, 0, 5)/.012)*.8*front
        wj = wj*.98; T = wl+wa+wb+ws+wj+wc+1e-9
        return (leg*wl[:, None]+arm*wa[:, None]+body*wb[:, None]+one('head')*(ws+wc*.5)[:, None]+one('jaw')*(wj+wc*.5)[:, None])/T[:, None]
    return r, skin

# ------------------------------------------------------------------------------------------------ surface
def prepare(c):
    c.inv = np.linalg.inv(np.c_[np.r_[HX.R, [[0, 0, 0]]], [*HX.o, 1]])[:3]
    V, F = c.Vh, c.Fh
    c.cr = Scales(V, F, lambda p: np.where(p[:, 2] > 3.5, .017, np.where(p[:, 1] < .5, .024, .030)), 1)                       # crease network
    st = np.array([.55, .55, 2.6]); c.st = st; c.fo = Scales(V*st, F, lambda p: .17, 2)                                         # vertical folds (neck, flank, tail)
    sl = np.array([.6, 2.8, .6]); c.sl = sl; c.fl = Scales(V*sl, F, lambda p: .15, 4)                                         # transverse folds on limbs
    c.leg = ss(.05, -.02, np.minimum.reduce([c.tag[k] for k in ('thigh', 'shank', 'meta', 'toes')]))

def folds(c, p):
    """broken fold lines: Voronoi borders in stretched space, interrupted by noise so they never close into cells."""
    w = p+.05*np.stack([vnoise(p, 3.1, 51), vnoise(p, 3.1, 52), vnoise(p, 3.1, 53)], 1)
    f, _, _ = c.fo(w*c.st); g, _, _ = c.fl(w*c.sl); return f, g, ss(-.25, .45, vnoise(p, 2.6, 54)), ss(-.3, .4, vnoise(p, 4.2, 55))

def height(P, N, c):
    h = np.zeros(len(P)); b = c.mat == 0; p = P[b]; q = p@c.inv[:, :3].T+c.inv[:, 3]; leg = c.leg[b]; head = ss(3.55, 3.85, q[:, 2])
    e, _, r = c.cr(p); g = np.exp(-(e/.005)**2); hh = -.0017*g*(1-.2*head)*(.55+.45*vnoise(p, 2.3, 50))+.0009*(r-.5)
    f, l, mf, ml = folds(c, p); neck = ss(1.9, 2.6, p[:, 2])*(1-head)+.35*ss(.5, -.6, p[:, 2])+.2; hh -= .010*np.exp(-(f/.026)**2)*mf*neck*(1-leg)*(1-head)
    joint = .3+1.0*np.exp(-((p[:, 1]-.86)/.16)**2)+.9*np.exp(-((p[:, 1]-.24)/.12)**2)+.6*np.exp(-((p[:, 1]-1.8)/.25)**2); hh -= .007*np.exp(-(l/.018)**2)*ml*leg*joint
    hh += .005*fbm(p, 7, 3, 1)+.0011*vnoise(p, 75, 5)*(1-.3*head)
    # rugose, cornified skin on the nasals and brow (Carr et al. 2017 on Daspletosaurus; grade C for T. rex)
    rug = head*np.clip(ss(3.44, 3.58, q[:, 1]+.35*ss(4.3, 4.95, q[:, 2])*.35)*ss(.34, .1, q[:, 0])+np.exp(-((q[:, 0]-.27)/.09)**2-((q[:, 1]-3.62)/.07)**2-((q[:, 2]-4.14)/.2)**2), 0, 1); hh += rug*.006*ridged(p, 24, 3, 7)
    # arched scutes on the front of metatarsus and toes
    fr = ss(.3, .8, N[b][:, 2]+.5*N[b][:, 1])*ss(.85, .7, p[:, 1]); s = np.where(p[:, 1] > .2, p[:, 1]*1.0, p[:, 2]); k = np.abs(np.mod(s/.062, 1)-.5)*2; hh += fr*(.006*(1-np.exp(-((1-k)/.18)**2))-.004)
    h[b] = hh; t = c.mat == 2; h[t] = .0012*ridged(P[t]*[1, .3, .3], 60, 2, 4); return h

def paint(c):
    P, N = c.P, c.N; n = len(P); col = np.zeros((n, 3)); ro = np.full(n, .82); b = c.mat == 0; p = P[b]; q = p@c.inv[:, :3].T+c.inv[:, 3]; nn = N[b]; leg = c.leg[b]
    back, side, belly, band = lin('#4b4033'), lin('#7c6a52'), lin('#b3a07f'), lin('#352c24')
    top = np.interp(p[:, 2], [-7, -5, -3, -1, 0, 2, 3.2, 4, 5], [2.87, 2.95, 3.1, 3.45, 3.55, 3.45, 3.6, 3.9, 3.6]); bot = np.interp(p[:, 2], [-7, -5, -3, -1, 0, 1, 2, 2.8, 3.4, 5], [2.83, 2.68, 2.3, 1.82, 1.6, 1.56, 1.78, 2.4, 2.95, 2.95])
    v = np.clip((p[:, 1]-bot)/(top-bot), -.3, 1.2); v = v+.10*fbm(p, 1.3, 4, 2)+.05*nn[:, 1]; w = mix(belly, side, ss(.02, .40, v)); w = mix(w, back, ss(.42, .92, v))
    sz = p[:, 2]+.18*fbm(p, [1.2, 1.2, 1.2], 3, 9)+.10*(p[:, 1]-3); bd = ss(.1, .75, np.sin(sz*2*np.pi/.62)+.55*fbm(p, 2.1, 3, 5)); env = (.55+.35*ss(.5, -2, p[:, 2]))*ss(.30, .62, v)*(1-ss(2.6, 3.4, p[:, 2])); w = mix(w, band, bd*env*.55)
    lc = mix(side, back, .35+.45*ss(1.9, .5, p[:, 1])); lc = mix(lc, lin('#a08d6e'), .35*ss(.1, -.5, nn[:, 2])*ss(1.0, 2.0, p[:, 1])); w = mix(w, lc, leg*ss(3.3, 2.5, p[:, 1]))
    head = ss(3.6, 3.95, q[:, 2]); hc = mix(lin('#8a7558'), lin('#493b2e'), ss(3.22, 3.52, q[:, 1]+.05*fbm(p, 5, 3, 3)+.16*ss(4.3, 4.95, q[:, 2]))); hc = mix(hc, belly*.95, ss(3.04, 2.92, q[:, 1])*.8); w = mix(w, hc, head)
    brow = np.exp(-((q[:, 0]-.27)/.07)**2-((q[:, 1]-3.625)/.05)**2-((q[:, 2]-4.16)/.17)**2); w = mix(w, lin('#553527'), np.clip(brow*.6, 0, 1)*head)
    eye = np.linalg.norm(p-EYE, axis=1); w = mix(w, lin('#2a211b'), ss(.105, .062, eye)*.75)
    w = w*(1+.20*fbm(p, 3.5, 4, 11)+.10*vnoise(p, 40, 12))[:, None]
    e, _, r = c.cr(p); w = w*(1-.16*np.exp(-(e/.006)**2)+.12*(r-.5))[:, None]; f, l, mf, ml = folds(c, p); w = w*(1-.16*np.exp(-(f/.03)**2)*mf*(1-head)*(1-leg)-.2*np.exp(-(l/.022)**2)*ml*leg)[:, None]
    mud = ss(.55, .05, p[:, 1]+.18*fbm(p, 5, 3, 21)); w = mix(w, lin('#5d5040'), mud*.55); rg = np.full(len(p), .84)-.10*head+.05*mud
    # mouth lining: everything inside the lips
    up = (q[:, 1] > 2.9) & (q[:, 2] > 3.9); jq = (p-JX.o)@JX.R; xw = np.interp(q[:, 2], [4, 4.3, 4.6, 4.8, 4.93], [.19, .176, .154, .12, .0]); xj = np.interp(jq[:, 2], [4, 4.3, 4.55, 4.78, 4.9], [.18, .168, .14, .105, .0])
    mu = ss(0, .012, xw-q[:, 0])*ss(-.25, -.6, nn@HX.d((0, 1, 0)))*ss(3.03, 3.045, q[:, 1])*(q[:, 2] > 3.93); ml = ss(0, .012, xj-jq[:, 0])*ss(.1, .5, nn@JX.d((0, 1, 0)))*(jq[:, 2] > 3.9)*ss(2.985, 2.99, jq[:, 1])*ss(3.14, 3.10, jq[:, 1]); tg = ss(.006, -.002, c.tag['tongue'][b]); m = np.clip(mu+ml, 0, 1)*ss(3.9, 4.0, q[:, 2])
    w = mix(w, mix(lin('#8f5a50'), lin('#a3645c'), tg)*(.9+.25*fbm(p, 14, 3, 31))[:, None], m); rg = rg+(.42-rg)*m
    w = mix(w, lin('#1b1512'), ss(.035, .012, np.linalg.norm((q-[.155, 3.362, 4.905])/[1, .8, 1.1], axis=1))*.9)
    col[b] = w; ro[b] = rg
    t = c.mat == 1; y = P[t]; col[t] = mix(lin('#a08a60'), lin('#d9cba6'), ss(0, 1, .5+.5*vnoise(y, 40, 2))); ro[t] = .35
    t = c.mat == 2; col[t] = mix(lin('#2b2622'), lin('#57493a'), ss(-.4, .6, fbm(P[t], 22, 3, 6)))*(.9+.2*ridged(P[t]*[1, .25, .25], 60, 2, 4))[:, None]; ro[t] = .5
    t = c.mat == 3; paint_eye(c, t, col, ro, EYE, EYE_D, EYE_R, lin('#94662a'), lin('#3a220f'), pupil=.34)
    t = c.mat == 4; col[t] = lin('#3a2e25')*(1+.3*vnoise(P[t], 90, 3))[:, None]; ro[t] = .6
    return np.clip(col, .004, 1), np.clip(ro, .2, 1)

def paint_eye(c, t, col, ro, C, D, R, iris, rim, pupil=.3, slit=1.0, white=None):
    d = (c.P[t]-C)/np.linalg.norm(c.P[t]-C, axis=1)[:, None]; a = np.cross([0, 1, 0], D); a /= np.linalg.norm(a); b_ = np.cross(D, a); u, v = d@a, d@b_; r = np.hypot(u, v); rp = np.hypot(u/slit, v)
    w = mix(iris, rim, ss(.30, .62, r+.1*vnoise(c.P[t], 260, 1))); w = mix(w, lin('#1a120c') if white is None else white, ss(.60, .68, r)); w = mix(w, lin('#050505'), ss(pupil+.03, pupil-.01, rp))
    hi = np.exp(-((u+.20)**2+(v-.28)**2)/.006); col[t] = mix(w, np.ones(3)*.9, .8*hi); ro[t] = .22

# ------------------------------------------------------------------------------------------------ motion
blink = blinker(EYE_D, 16, 80)
CLOSE = -(GAPE+2.6)

def base(jaw=0.0):
    p = dict(rot={'jaw': Rx(CLOSE+jaw)}, pos={}, scale={}); blink(p, 0); return p
def legs(rig):
    return {s: Leg(rig, ['thigh'+s, 'shank'+s, 'meta'+s, 'toes'+s], CONTACT*[k, 1, 1], 1, k) for s, k in (('L', 1), ('R', -1))}
def plant(rig, L, pose, off=None):
    for s, l in L.items(): l.solve(pose, l.contact+(off or {}).get(s, 0), [0, 0], splay=0)
def rest(rig):
    p = base(); return p

V_, T_, DUTY = 1.5, 2.67, .62            # ~4 m stride and 1.5-2.0 m/s from a trackway (Falkingham et al. 2026); van Bijlert et al. 2021 give 1.28 m/s from tail resonance
META['walkSpeed'] = V_
def clips(rig):
    L = legs(rig); S = lambda t, k=1, ph=0: np.sin(2*np.pi*(k*t+ph)); tail = [f'tail{i}' for i in range(1, 8)]
    def breathe(p, t, n, a=1.0): b = .5-.5*np.cos(2*np.pi*n*t); p['scale']['breath'] = np.array([1+.030*a*b, 1+.018*a*b, 1.0])
    def walk(t):
        p = base(.3+.3*S(t, 2)); p['pos']['hips'] = np.array([.085*np.cos(2*np.pi*(t-.315)), -.075+.045*np.cos(4*np.pi*(t-.315)), .02*S(t, 2)]); yaw = -4.5*np.cos(2*np.pi*t); roll = -1.8*np.cos(2*np.pi*(t-.30))
        p['rot']['hips'] = E(.8*S(t, 2, .1), yaw, roll); p['rot']['spine'] = E(0, -yaw*.45, -roll*.5); p['rot']['chest'] = E(-.5*S(t, 2, .1), -yaw*.5, -roll*.5)
        for i, b in enumerate(('neck1', 'neck2', 'neck3')): p['rot'][b] = E(1.1*S(t, 2, .02-.03*i), 1.6*np.cos(2*np.pi*(t-.06-.05*i)), 0)
        p['rot']['head'] = E(-2.4*S(t, 2, -.02)+1, -3.4*np.cos(2*np.pi*(t-.12)), 0)
        for i, b in enumerate(tail): p['rot'][b] = E((.30+.07*i)*S(t, 2, .18-.07*i), (1.5+.42*i)*np.cos(2*np.pi*(t-.10-.075*i)), 0)
        for s, l in L.items():
            k = 1 if s == 'L' else -1; c, u, st = gait(t, 0 if s == 'L' else .5, DUTY, V_*T_, .34, CONTACT, .17, .07, -.12); x = (t+(0 if s == 'L' else .5)) % 1; c[0] *= k
            d = DUTY; pm = cyc([(0, -14), (.10, -6), (d*.5, 2), (d*.8, 22), (d, 52), (d+.10, 66), (d+.22, 30), (.96, -18)], x); pt_ = cyc([(0, 0), (.02, 0), (d*.68, 0), (d*.86, 14), (d, 42), (d+.10, 62), (d+.22, 36), (.95, -12)], x); pd = cyc([(0, 0), (d*.97, 0), (d+.05, 30), (d+.14, 62), (d+.26, 34), (.96, -8)], x)
            if not st: c[1] += .0
            l.solve(p, c, [pm, pt_], yaw=-2*k, splay=0); p['rot']['toesb'+s] = Rx(pd-pt_)
            p['rot']['uarm'+s] = E(5*np.cos(2*np.pi*(t-(0 if s == 'L' else .5))), 0, 0); p['rot']['farm'+s] = E(-4+2*S(t, 2), 0, 0)
        breathe(p, t, 1, .6); return p
    def idle(t):
        p = base(.9*(.5-.5*np.cos(4*np.pi*t))**2); p['pos']['hips'] = np.array([.04*S(t), -.02+.008*S(t, 2), .015*S(t, 1, .2)]); p['rot']['hips'] = E(.4*S(t, 2, .1), .7*S(t), .8*S(t)); p['rot']['chest'] = E(-.7*S(t, 2), 0, -.5*S(t))
        y = cyc([(0, 0), (.12, 2), (.25, 13), (.42, 13), (.55, -4), (.70, -14), (.86, -12)], t); u = cyc([(0, 0), (.25, -3), (.42, -2), (.62, 3), (.86, 0)], t)
        for b, k in (('neck1', .25), ('neck2', .3), ('neck3', .35), ('head', .5)): p['rot'][b] = E(u*k+(.5*S(t, 2, -.05)), y*k, -y*.06)
        for i, b in enumerate(tail): p['rot'][b] = E(.3*S(t, 2, .1-.05*i), (.9+.35*i)*S(t, 1, -.06*i), 0)
        for s in 'LR': p['rot']['uarm'+s] = E(2*S(t, 2), 0, 0); p['rot']['farm'+s] = E(3*S(t, 2, .1), 0, 0)
        blink(p, sum(np.exp(-((t-x)/.012)**2) for x in (.22, .56, .8))); breathe(p, t, 2); plant(rig, L, p); return p
    def sniff(t):
        p = base(1.5+1.5*max(0, S(t, 10))*ss(.1, .2, t)*ss(.6, .5, t)); dn = cyc([(0, 0), (.16, 1), (.52, 1), (.68, -.35), (.88, -.3)], t); y = cyc([(0, 0), (.15, 10), (.30, -14), (.46, 12), (.60, 4), (.70, 24), (.84, 20)], t); br = .5-.5*np.cos(2*np.pi*10*t); sn = ss(.1, .2, t)*ss(.6, .5, t)
        p['rot']['hips'] = E(8*dn, .4*y*.1, 0); p['pos']['hips'] = np.array([0, -.02-.10*max(dn, 0), -.06*dn])
        for b, a, k in (('spine', 2, .05), ('chest', 4, .05), ('neck1', 15, .22), ('neck2', 15, .25), ('neck3', 8, .28), ('head', -6, .4)): p['rot'][b] = E(a*dn, y*k, -y*.05)
        p['rot']['head'] = p['rot']['head']@Rx(-1.2*br*sn)
        for i, b in enumerate(tail): p['rot'][b] = E(-.9*dn+.2*S(t, 2, -.05*i), (.8+.3*i)*S(t, 1, .2-.06*i), 0)
        blink(p, sum(np.exp(-((t-x)/.012)**2) for x in (.13, .63, .9))); breathe(p, t, 3, .8); p['scale']['breath'] = p['scale']['breath']*(1+.006*br*sn); plant(rig, L, p); return p
    def bow(p, dn, k, tp=0.0, lap=0.0):
        p['rot']['hips'] = E(14*dn, 0, 0); p['pos']['hips'] = np.array([0, -.42*dn, -.30*dn])
        for b, a in (('spine', 2), ('chest', 4), ('neck1', 17*k), ('neck2', 15*k), ('neck3', 6*k-8*tp/max(dn, .3))): p['rot'][b] = E(a*dn, 0, 0)
        p['rot']['head'] = E(-10*dn*k-24*tp+.8*lap, 0, 0); return p
    K = solve_reach(rig, lambda k: bow(base(), 1, k), 'head', HX([0, 3.06, 4.93]), .10)
    def drink(t):
        dn = cyc([(0, 0), (.20, 1), (.58, 1), (.74, .30), (.84, .32), (.97, 0)], t); tp = ss(.66, .74, t)*ss(.90, .84, t); lap = (.5-.5*np.cos(2*np.pi*12*t))*ss(.2, .24, t)*ss(.60, .55, t)
        p = bow(base(.6+5*lap+5*tp), dn, K, tp, lap)
        for i, b in enumerate(tail): p['rot'][b] = E(-1.5*dn, (.6+.3*i)*S(t, 1, -.06*i), 0)
        blink(p, blinks(t, (.17, .66, .93))); breathe(p, t, 2, .8); plant(rig, L, p); return p
    return dict(idle=sample(rig, idle, 10, 48), walk=sample(rig, walk, T_, 32), sniff=sample(rig, sniff, 10, 60), drink=sample(rig, drink, 14, 72))

if __name__ == '__main__':
    import time; from lib import mesh, quick
    if sys.argv[1] == 'make':
        from lib import actor; print(actor.make(sys.modules[__name__], *sys.argv[2:3])); sys.exit()
    t = time.time(); b = build(); h = float(os.environ.get('H', .022)); b.grid(h); V, F = mesh.clip_mid(*mesh.high(b)); N = mesh.smooth_normals(V, F)
    fl = mesh.Field(b); N = fl.grad(V)
    v = np.abs((np.cross(V[F[:, 0]], V[F[:, 1]])*V[F[:, 2]]).sum()/6)*2
    V2, F2, N2 = quick.mirror(V, F, N); print('tris', len(F2), 'volume m3', round(v, 2), 'bounds', V2.min(0).round(2), V2.max(0).round(2), round(time.time()-t, 1), 's')
    out = sys.argv[1]
    quick.sheet(V2, F2, N2, out+'_a.png', 100, [(0, 0, (1300, 420), (0, 1.95, -1), 1), (0, 89.9, (1300, 260), (0, 2, -1), 1), (90, 0, (430, 420), (0, 1.95, 0), 1), (-90, 0, (430, 420), (0, 1.95, 0), 1), (45, 8, (1000, 420), (0, 1.95, 0), 1)], cols=1)
    c = (0, 3.35, 4.2); quick.sheet(V2, F2, N2, out+'_h.png', 300, [(0, 0, (620, 440), c, 1), (50, 8, (620, 440), c, 1), (90, 0, (620, 440), c, 1), (0, 89.9, (620, 440), c, 1)])
