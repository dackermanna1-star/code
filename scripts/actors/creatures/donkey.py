"""Donkey, 1.12 m at the withers, grey-dun with cross and pale points. PACK=1 adds a pack saddle with two sacks (donkey_loaded)."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from lib.mammal import *
PACK = os.environ.get('PACK') == '1'
def extra(b, H, HX, HL, J):
    A = lambda st: [[*(np.array(s[:6])*H), *s[6:]] for s in st]
    b.add(Loft(A([[0, .955, .25, .006, .012, .05], [0, .990, .34, .012, .030, .05], [0, 1.030, .44, .016, .044, .05], [0, 1.085, .55, .016, .046, .05], [0, 1.130, .65, .015, .044, .05], [0, 1.160, .735, .012, .034, .05]]), cap=.5), .012*H, 'mane')
    if PACK:
        b.add(Loft(A([[.06, .955, -.13, .09, .035, .035], [.06, .965, .03, .10, .038, .04], [.06, .985, .17, .09, .035, .035]]), cap=.6), .03*H, 'pack')                                        # pad
        b.add(Loft([[*(np.array([.235, .775, z])*H), w*H, h*H, h*H, 2.5, 2.3] for z, w, h in ((-.27, .060, .095), (-.20, .105, .165), (-.03, .118, .190), (.13, .110, .178), (.22, .065, .11))], up=(.28, 1, 0), cap=.5), .018*H, 'sack')
        b.add(Loft([[*(np.array([.0, 1.03, z])*H), w*H, h*H, h*H*.8] for z, w, h in ((-.20, .09, .030), (-.12, .15, .050), (.08, .16, .055), (.16, .10, .032))], cap=.5), .02*H, 'sack')
def prep(c, H, HX, HL, J):
    b = c.mat == 0; c.mane = ss(.006*H, -.001*H, c.tag['mane'])*ss(.0, .004*H, c.tag['body']+.02*H)*b*(c.P[:, 0] < .03*H); c.pk = np.zeros(len(c.P)); c.sk = np.zeros(len(c.P))
    if PACK: o = np.minimum.reduce([c.tag[k] for k in ('body', 'hind', 'fore')]); c.sk = ss(.004*H, -.004*H, c.tag['sack']-np.minimum(o, c.tag['pack'])+.006*H)*b; c.pk = ss(.004*H, -.004*H, c.tag['pack']-o+.004*H)*b*(1-c.sk)
def weave(p, H): return np.sin(p[:, 2]*2*np.pi*220)*np.sin((p[:, 1]+.3*p[:, 0])*2*np.pi*220)
def ropes(p, H): u = p/H; return np.minimum.reduce([np.abs(u[:, 2]+.11+.02*u[:, 1]), np.abs(u[:, 2]-.08+.02*u[:, 1]), np.abs(u[:, 1]-.80-.05*np.sin(u[:, 2]*9))])
def hgt(p, c, b):
    s, k = c.sk[b], c.pk[b]; H = S['H']; o = -.0*p[:, 0]
    if PACK: d = ropes(p, H); o = o+s*(.0012*weave(p, H)+.010*fbm(p, 7, 3, 5)+.008*np.exp(-(d/.006)**2)-.010*np.exp(-(d/.018)**2))+k*.002*weave(p*.5, H)
    return o
def pnt(c, col, ro, b, p, u, q, H, J):
    w = col[b]; x = u[:, 0]; n = fbm(u, 12, 3, 31); mn = c.mane[b]; dk = lin('#3a3029'); z = u[:, 2]
    st = ss(.018, .011, x+.004*n)*ss(.45, .6, (u[:, 1]-.5)/.5)*(z < .34)*(z > -.6)*(1-c.leg[b]); cr = ss(.018, .009, np.abs(z-.255+.10*(.97-u[:, 1])+.01*n))*ss(.70, .78, u[:, 1])*(z < .4); w = mix(w, dk, .8*np.maximum(st, cr)); w = mix(w, dk, mn*.9); lg = c.leg[b]; w = mix(w, dk, .28*lg*ss(.3, .7, np.sin(u[:, 1]*2*np.pi/.045+2*n))*ss(.16, .26, u[:, 1])*ss(.52, .42, u[:, 1])); tl = ss(-.53, -.56, z)*ss(.50, .42, u[:, 1]); w = mix(w, lin('#2d2621'), tl*.9)
    if PACK:
        s, k = c.sk[b], c.pk[b]; d = ropes(p, H); sc = mix(lin('#a48a63'), lin('#7d6746'), ss(-.5, .5, fbm(p, 9, 4, 3)))*(1+.16*weave(p, H))[:, None]; sc = mix(sc, lin('#6b5334'), .8*ss(.010, .006, d)); w = mix(w, sc, s); w = mix(w, lin('#6e3d2a')*(1+.25*np.sin(p[:, 2]*2*np.pi*16))[:, None], k)
    col[b] = w
S = dict(name='donkey_loaded' if PACK else 'donkey', H=1.12, tris=8400 if PACK else 7200, tags=['livestock', 'donkey', 'athens', 'pompeii', 'amarna'], top=1.45,
    note='Donkey, 1.12 m at the withers'+(', pack pad and three sacks roped on (B)' if PACK else '')+'. Grey-dun with dorsal stripe and shoulder cross (B). Not for Catalhoyuk.',
    joints=dict(hips=(0, .84, -.33), spine=(0, .84, -.12), chest=(0, .82, .14), breath=(0, .68, .02), neck=[(0, .84, .36), (0, .95, .50), (0, 1.03, .63)], tail=[(0, .93, -.50), (0, .84, -.555), (0, .72, -.575), (0, .58, -.578), (0, .46, -.578)], tail_tip=(0, .32, -.575),
        hind=[(.085, .80, -.345), (.098, .585, -.255), (.078, .365, -.455), (.078, .115, -.440)], hind_tip=(.080, 0, -.372), fore=[(.05, .90, .235), (.088, .665, .425), (.084, .545, .300), (.074, .290, .325), (.072, .112, .325)], fore_tip=(.074, 0, .388)),
    torso=[(-.515, .87, .72, .045), (-.47, .925, .655, .092), (-.37, .975, .60, .128), (-.24, .980, .555, .142), (-.08, .955, .515, .155), (.06, .940, .510, .153), (.18, .955, .525, .136), (.29, .965, .545, .112), (.38, .94, .58, .098), (.46, .86, .63, .084), (.505, .79, .68, .05)],
    neck=[(0, .80, .30, .095, .175, .19), (0, .855, .42, .072, .150, .165), (0, .935, .54, .056, .122, .130), (0, 1.015, .65, .049, .100, .105), (0, 1.07, .735, .047, .080, .085)], poll=(0, 1.135, .745), head_len=.50, head_pitch=47,
    skull=[(-.05, -.01, -.24, .110), (.05, .025, -.26, .135), (.18, .035, -.27, .150), (.32, .025, -.275, .158), (.46, -.005, -.26, .132), (.62, -.035, -.235, .102), (.78, -.055, -.215, .094), (.90, -.06, -.215, .102), (.97, -.085, -.215, .092), (1.005, -.12, -.20, .06)],
    jaw=[(-.0, -.15, -.36, .085), (.10, -.16, -.42, .105), (.22, -.17, -.425, .100), (.38, -.18, -.385, .080), (.56, -.19, -.325, .060), (.74, -.20, -.290, .055), (.88, -.205, -.290, .062), (.95, -.215, -.275, .05)], mouth=[(.74, -.212), (.86, -.214), (.94, -.212), (1.03, -.208)], gape=.72,
    head_ell=[((.128, -.02, .31), (.045, .035, .09), (0, -8, 0), .05), ((.085, -.115, .93), (.032, .04, .055), (15, 0, 0), .03)], nostril=[(.935, -.115, .108, (.020, .020, .040))], eye=(.150, -.070, .335), eye_dir=(.92, .06, .38), eye_r=.040, muzzle=(0, -.21, 1.0),
    ears=dict(base=(.070, .010, .0), dir=(.30, .93, -.05), face=(.85, .05, .55), len=.52, w=.165, cup=.75, curl=.03, shape=((0, .55), (.25, .86), (.5, 1), (.75, .78), (1, .08))), hoof=(.036, .062, .052), leg=.96, muscle=.94,
    tail=[(0, .905, -.465, .030, .030, .030), (0, .86, -.530, .021, .021, .021), (0, .74, -.572, .014, .014, .014), (0, .56, -.578, .012, .012, .012), (0, .46, -.578, .024, .024, .024), (0, .37, -.577, .024, .024, .024), (0, .315, -.575, .008, .008, .008)], extra=extra, prepare=prep, height=hgt, paint=pnt,
    fur_f=170, fur_h=.0008, fur_c=.26, belly_k=.30, muz=(.66, .80), col=dict(back='#5f554a', side='#756a5d', belly='#a89c89', leg='#80756a', head='#6d6256', muzzle='#a99e8c', eyering='#9c907e', ear='#70665a', ear_tip='#2e2620', ear_in='#a2937d', hoof='#3b352d'),
    motion=dict(V=1.05, T=1.14, neck=[44, 28, 16], headdown=-58, clips=('idle', 'walk') if PACK else ('idle', 'walk', 'graze', 'drink'), look=14), W=dict(tags=[('spine', 'pack', .012), ('spine', 'sack', .012)]) if PACK else {})
setup(globals(), S)
if __name__ == '__main__': run(sys.modules[__name__])
