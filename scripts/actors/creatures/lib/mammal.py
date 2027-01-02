"""Ungulates and carnivores on one template. All tables are in units of withers height H; a species module fills a dict `S` and calls `setup(globals(), S)`.
Anatomy of the template: horse and donkey body proportions (point of shoulder to buttock = withers height, chest depth 0.45 H, elbow 0.55 H, carpus 0.29 H, hock 0.36 H)."""
import numpy as np
from .sdf import *
from . import parts as pt, quad
from .mesh import ss, mix, lin
from .noise import fbm, vnoise, ridged, fur, unit
from .rig import *

def setup(g, S):
    H = S['H']; A = lambda v: np.array(v, float)*H; j = S['joints']; HL = S['head_len']; HX = Xf(rot(S['head_pitch']), (0, 0, 0), A(S['poll'])); hp = lambda v: HX(np.array(v, float)*HL)
    EYE = hp(S['eye']); ed = unit(np.array(S.get('eye_dir', (.90, .10, .42)), float)); EYE_D = HX.d(ed); ER = S['eye_r']*HL; mz = S['muzzle']
    J = dict(hips=A(j['hips']), spine=A(j['spine']), chest=A(j['chest']), breath=A(j['breath']), neck=[A(v) for v in j['neck']], head=HX(np.array([0, -.10, .0])*HL), jaw=hp(S.get('jaw_hinge', (0, -.20, .12))), head_end=hp((0, -.2, 1.05)), tail=[A(v) for v in j['tail']], tail_tip=A(j['tail_tip']), hind=[A(v) for v in j['hind']], hind_tip=A(j['hind_tip']),
             fore=[A(v) for v in j['fore']], fore_tip=A(j['fore_tip']), eye=EYE, eye_d=EYE_D)
    for k in ('hips', 'spine', 'chest', 'breath'): J[k] = tuple(J[k])
    if 'ears' in S: J['ear'] = hp(S['ears']['base'])
    HI, KN, AN, MT = J['hind']; SC, SH, EL, WR, MC = J['fore']; HT, FT = J['hind_tip'], J['fore_tip']; lt, mm = S.get('leg', 1.0), S.get('muscle', 1.0)
    def L(st, scale=H, **kw): return Loft([[*(np.array(s[:6], float)*scale), *s[6:]] for s in st], **kw)
    def TB(t): z, top, bot, w = t[:4]; return [0, (top+bot)/2, z, w, (top-bot)/2, (top-bot)/2, *(t[4:] or (2.1, 2.1))]
    def build():
        b = Body(reach=.12*H); h = H; b.add(L([TB(t) for t in S['torso']], cap=.55, samples=110), 0); b.add(L(S['neck'], cap=.5, samples=70), S.get('kneck', .09)*h)
        f = (0, .2, 1); q = lambda c, w, a, d: [*(np.asarray(c)), w*mm*h, a*mm*h, d*mm*h]; mixp = lambda a, c, t: a*(1-t)+c*t; o = lambda x, y, z: np.array([x, y, z])*h
        G0 = mixp(KN, AN, .36); T0 = HI+o(-.035, .11, 0); cc = lambda t: mixp(T0, G0, t)+o(.016*np.sin(np.pi*min(t*1.3, 1)), 0, .012*np.sin(np.pi*t))
        b.add(Loft([q(cc(0), .045, .11, .11), q(cc(.24), .070, .140, .140), q(cc(.5), .074, .130, .140), q(cc(.74), .062, .098, .112), q(cc(.9), .050, .066, .078), q(cc(1), .040, .046, .056)], up=(0, .05, 1), cap=.6), .075*h, 'hind'); b.add(Ell(KN+o(-.006, .006, -.012), np.array([.046, .060, .046])*h*mm), .05*h, 'hind')
        b.add(muscle(HI+o(-.01, -.02, -.13), mixp(KN, AN, .35)+o(0, 0, -.03), .050*h*mm, .45, 1.1, mid=.4), .06*h, 'hind')
        w = lambda c, x, a, d: [*(np.asarray(c)), x*lt*h, a*lt*h, d*lt*h]; ax = unit(AN-KN)
        b.add(Loft([w(mixp(KN, AN, .12), .046, .052, .070), w(mixp(KN, AN, .40), .038, .042, .050), w(mixp(KN, AN, .72), .0255, .027, .033), w(AN, .0245, .027, .030)], up=(0, .5, 1)), .025*h, 'hind'); b.add(Loft([w(AN+o(0, .055, -.030), .012, .014, .012), w(AN+o(0, .022, -.027), .018, .018, .016), w(AN+o(0, -.03, -.010), .018, .018, .018)], up=(0, .3, 1), cap=.9), .018*h, 'hind')      # point of hock + tendon
        b.add(Loft([w(mixp(KN, AN, .5)+o(0, 0, -.032), .012, .014, .014), w(mixp(KN, AN, .8)+o(0, .02, -.036), .010, .011, .011), w(AN+o(0, .05, -.030), .012, .012, .012)], up=(0, .5, 1)), .02*h, 'hind')
        b.add(Loft([w(AN, .0235, .027, .027), w(mixp(AN, MT, .25), .0185, .0205, .023), w(mixp(AN, MT, .7), .0165, .0185, .0205), w(MT, .0215, .0225, .0255)], up=(0, .3, 1)), .012*h, 'hind')
        b.add(Loft([q(SC+o(.0, -.02, -.02), .030, .07, .08), q(mixp(SC, SH, .35)+o(.012, 0, -.02), .050, .085, .10), q(mixp(SC, SH, .72)+o(.012, 0, -.02), .060, .080, .11), q(SH+o(-.004, -.015, -.025), .058, .065, .09)], up=(0, .45, 1), cap=.6), S.get('kshoulder', .075)*h, 'body')
        b.add(Loft([q(SH+o(-.02, .03, -.10), .048, .075, .085), q(mixp(SH, EL, .5)+o(.004, .01, -.03), .056, .072, .085), q(EL+o(.002, .012, -.006), .050, .058, .064), q(mixp(EL, WR, .22), .041, .046, .050)], up=(0, .25, 1), cap=.6), .045*h, 'fore')
        b.add(Loft([w(EL+o(0, .01, 0), .044, .050, .058), w(mixp(EL, WR, .28), .038, .043, .047), w(mixp(EL, WR, .7), .0255, .0275, .030), w(WR+o(0, .012, 0), .0265, .0275, .0265)], up=(0, .2, 1)), .022*h, 'fore')
        b.add(Loft([w(WR+o(0, .016, .002), .0265, .0275, .0265), w(WR+o(0, -.018, .0), .0225, .0235, .0245), w(mixp(WR, MC, .38), .0168, .0178, .0205), w(mixp(WR, MC, .75), .0158, .0172, .0200), w(MC, .0208, .0215, .0250)], up=(0, .15, 1)), .010*h, 'fore')
        if not S.get('paws'):
            hh = S['hoof'][2]
            for M_, T_, tg in ((MT, HT, 'hind'), (MC, FT, 'fore')): c = T_+o(0, hh*.95, -S['hoof'][1]*.52); b.add(Loft([w(M_, .0208, .0215, .024), w(mixp(M_, c, .5), .0175, .0175, .019), w(c+o(0, .004, 0), S['hoof'][0]*.80/lt, S['hoof'][1]*.50/lt, S['hoof'][1]*.42/lt), w(c-o(0, hh*.5, 0), S['hoof'][0]*.72/lt, S['hoof'][1]*.45/lt, S['hoof'][1]*.45/lt)], up=(0, .5, 1), cap=.4), .010*h, tg)
            if S.get('dew'): [b.add(Ell(M_+o(.011, -.016, -.024), np.array([.006, .010, .007])*h), .005*h, tg) for M_, tg in ((MT, 'hind'), (MC, 'fore'))]
        else:
            r = S['paws']
            for M_, T_, tg in ((MT, HT, 'hind'), (MC, FT, 'fore')):
                b.add(Loft([w(M_, .0205, .0195, .022), [*(M_*.45+T_*.55+o(0, .028, -.012)), 1.55*r*h, .9*r*h, 1.0*r*h], [*(T_+o(0, .018, -.018)), 1.75*r*h, .85*r*h, .8*r*h]], up=(0, 1, .6), cap=.6), .012*h, tg); b.add(Ell(M_*.3+T_*.7+o(0, .012, -.022), np.array([1.25*r, .012, 1.2*r])*h), .008*h, tg)
                for u, z in ((-1.35, -.008), (-.48, .006), (.48, .006), (1.35, -.008)): b.add(Loft([[*(T_+o(u*r*.80, .020, z-.028)), .62*r*h, .62*r*h, .62*r*h], [*(T_+o(u*r*.92, .022, z-.006)), .60*r*h, .66*r*h, .60*r*h], [*(T_+o(u*r*.96, .011, z+.010)), .44*r*h, .42*r*h, .42*r*h]], cap=.8), .005*h, tg)
        # head
        lz = lambda P: ((P-HX.o)@HX.R)[:, 2]/HL; gz = S.get('gape', .72); k = VK(.10*HL, lambda P: HL*(S.get('lip', .034)+.07*(1-np.clip((lz(P)-gz+.25)/.25, 0, 1)))); tb = lambda t: [0, (t[1]+t[2])/2, t[0], t[3], (t[1]-t[2])/2, (t[1]-t[2])/2, *(t[4:] or (2.25, 2.25))]
        b.add(L([tb(t) for t in S['jaw']], HL, xf=HX, cap=.5), k, 'jaw'); b.add(L([tb(t) for t in S['skull']], HL, xf=HX, cap=.5), k, 'head')
        for e in S.get('head_ell', []): b.add(Ell(np.array(e[0])*HL, np.array(e[1])*HL, rot(*e[2]) if len(e) > 2 else None, xf=HX), (e[3] if len(e) > 3 else .05)*HL, 'head')
        for z0, y0, x0, r_ in S.get('nostril', []): b.cut(Ell(np.array([x0, y0, z0])*HL, np.array(r_)*HL, rot(18, 0, 0), xf=HX), .012*HL)
        if S.get('cut_mouth'): b.cut(L([[0, y, z, .4, .0035, .0035] for z, y in S['mouth']], HL, n=6, xf=HX), .006*HL)
        ye = np.degrees(np.arctan2(EYE_D[0], EYE_D[2])); b.add(Ell(EYE-EYE_D*ER*.45, np.array([1.45, 1.35, 1.5])*ER, rot(0, ye, 0)), ER*.9, 'head'); b.cut(Ell(EYE+EYE_D*ER*1.12, np.array([.84, .60, .78])*ER, rot(0, ye, 0)), ER*.15)
        if 'tail' in S: b.add(L(S['tail'], cap=.5, up=S.get('tail_up', (0, .35, 1))), .02*h, 'body')
        if 'extra' in S: S['extra'](b, H, HX, HL, J)
        b.cut(Half([0, .003*h, 0], [0, 1, 0], np.array([-.1, -.2, -1])*h, np.array([.5, .02, 1])*h), .004*h); return b
    def parts():
        X = []; 
        if not S.get('paws'):
            w, l, hh = np.array(S['hoof'][:3])*H
            for T_, bn in ((HT, 'toesL'), (FT, 'fingL')):
                if S.get('cloven'): X += [pt.hoof(T_+[s*w*.52, 0, -l], s*4, w*.50, l, hh, 2, bn, seg=5, slope=.30, back=.25) for s in (-1, 1)]
                else: X.append(pt.hoof(T_+[0, 0, -l], 0, w, l, hh, 2, bn, seg=8, slope=.26, back=.5))
        else:
            r = S['paws']*H
            for T_, bn in ((HT, 'toesL'), (FT, 'fingL')): X += [pt.tube([T_+[u*r*.96, r*.95, (z+.014)*H], T_+[u*r*1.0, r*.35, (z+.026)*H]], [r*.16, r*.03], 2, bn, seg=3, dens=.8) for u, z in ((-1.35, -.008), (-.48, .006), (.48, .006), (1.35, -.008))]
        if 'ears' in S: e = S['ears']; X.append(pt.leaf(hp(e['base']), HX.d(np.array(e['dir'], float)), HX.d(np.array(e['face'], float)), e['len']*HL, e['w']*HL, 6, 'earL', cup=e.get('cup', .6), thick=.012*HL, curl=e.get('curl', 0), shape=e.get('shape', ((0, .5), (.25, .88), (.5, 1.0), (.75, .72), (1.0, .06))), droop=e.get('droop', 0), rows=e.get('rows', 5)))
        if 'horn' in S: n = S['horn']; X.append(pt.tube([hp(p) for p in n['pts']], np.array(n['r'])*HL, 7, 'head', seg=n.get('seg', 7), flat=n.get('flat', 1), up=HX.d(np.array(n.get('up', (1, 0, 0)), float)), dens=n.get('dens', 1.4)))
        if 'tusk' in S: n = S['tusk']; X.append(pt.tube([hp(p) for p in n['pts']], np.array(n['r'])*HL, 1, 'head', seg=4))
        X.append(pt.cap(EYE, EYE_D, ER, 3, 'head', ang=72, seg=10, rings=2, dens=4)); X.append(pt.lid(EYE, EYE_D, ER*1.07, 4, 'lidL', seg=7, rings=2, dens=2))
        if 'parts' in S: X += S['parts'](H, HX, HL, J)
        return X
    h0 = J['head'][2]; dens = [(lambda P: ss(h0-.10*H, h0+.05*H, P[:, 2])*ss(.1*H, .2*H, P[:, 1]), tuple(hp((0, -.15, .4))), S.get('head_dens', 1.7)), (lambda P: ss(.42*H, .34*H, P[:, 1])*ss(.0, .03*H, P[:, 0]), lambda P: np.stack([np.full(len(P), .1*H), np.full(len(P), .2*H), np.where(P[:, 2] > 0, FT[2], HT[2])], 1), 1.25)]
    def label(C): return np.where(C[:, 1] < .46*H, 5+(C[:, 2] > 0), np.digitize(C[:, 2]/H, [-.30, .12, J['neck'][1][2]/H-.02, h0/H-.01]))
    def rig():
        r = quad.make_rig(J); nn = len(J['neck']); nt = len(J['tail']); W = dict(tail=.035*H, tail0=.05*H, hip=.10*H, spine=.11*H, neck=[.10*H, .08*H, .07*H, .06*H][:nn], head=.045*H, breath=.24*H, legs=lambda P: H*(.016+S.get('flank', .022)*ss(.48*H, .60*H, P[:, 1])), hind=[.10*H, .05*H, .030*H, .020*H], fore=[.075*H, .045*H, .025*H, .018*H], jz=(h0-.02*H, h0+.05*H), jaw=(.03*HL, .006*HL), sig_head=.03*HL); W.update(S.get('W', {})); return r, quad.skinner(J, r, W)
    def prepare(c):
        q = (c.P-HX.o)@HX.R/HL; c.hq = lambda p: (p-HX.o)@HX.R/HL; b = c.mat == 0; y = c.P[:, 1]/H; c.leg = np.maximum(ss(.015*H, -.005*H, np.minimum(c.tag['hind'], c.tag['fore']))*ss(.72, .5, y), ss(.48, .40, y)); near = np.minimum(c.tag['head'], c.tag['jaw']); c.hd = ss(.05*HL, -.0, near)*ss(-.05, .08, q[:, 2])*b
        D = np.tile(np.array([.0, -.45, -1.0]), (len(c.P), 1)); D = D*(1-c.leg[:, None])+np.array([0, -1., -.15])*c.leg[:, None]; nk = ss(.30*H, .5*H, c.P[:, 2])*(1-c.hd)*(1-c.leg); D = D*(1-nk[:, None])+np.array([0, -.75, -.65])*nk[:, None]; back = HX.d(np.array([0, .15, -1.0])); D = D*(1-c.hd[:, None])+back*c.hd[:, None]; D = D-c.N*(D*c.N).sum(1)[:, None]; c.D = unit(D+1e-6)
        if 'prepare' in S: S['prepare'](c, H, HX, HL, J)
    Ff = S.get('fur_f', 150)/1.0; Fh = S.get('fur_h', .0016); st_ = S.get('fur_st', 8)
    def pick(c, P): return c.D if len(P) == len(c.P) else None
    def height(P, N, c):
        h = np.zeros(len(P)); b = (c.mat == 0) | (c.mat == 6); p = P[b]; D = c.D[b]; hd = c.hd[b]; lg = c.leg[b]; k = Fh*(1-.65*hd)*(1-.5*lg); h[b] = k*fur(p, D, Ff, st_, 1)+S.get('clump', .0)*(1-hd)*(1-.6*lg)*fur(p, D, Ff*.28, 4, 7)
        if 'height' in S: h[b] += S['height'](p, c, b)
        t = c.mat == 7
        if t.any() and 'horn' in S: h[t] = hornh(P[t], c, t)
        return h
    def horn_s(p):
        C = np.array([hp(q) for q in S['horn']['pts']]); from scipy.interpolate import PchipInterpolator as PI; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; u = np.linspace(0, d[-1], 160); K = PI(d, C)(u); from scipy.spatial import cKDTree; i = cKDTree(K).query(p)[1]; T = unit(np.gradient(K, axis=0)); return u[i]+((p-K[i])*T[i]).sum(1), d[-1]
    def hornh(p, c, t): s, Ls = horn_s(p); per = S['horn'].get('ring', .02)*HL; f = ss(Ls, Ls*.55, s); return S['horn'].get('ringh', .003)*HL*(np.abs(((s/per+.25*vnoise(p, 30, 2)) % 1)-.5)*2)**.7*f+.0006*fbm(p, 300, 2, 3)
    def paint(c):
        P, N = c.P, c.N; n = len(P); col = np.zeros((n, 3)); ro = np.full(n, S.get('rough', .82)); b = c.mat == 0; p = P[b]; u = p/H; C = S['col']; q = c.hq(p); hd, lg = c.hd[b], c.leg[b]; T = np.array(S['torso']); i = np.argsort(T[:, 0]); top, bot = np.interp(u[:, 2], T[i, 0], T[i, 1]), np.interp(u[:, 2], T[i, 0], T[i, 2]); nz = fbm(u, 5, 4, 2)
        v = (u[:, 1]-bot)/(top-bot)+.10*nz; nk = ss(.34, .46, u[:, 2])*(1-hd); v = v*(1-nk)+nk*(.5+.5*N[b][:, 1]+.1*nz); w = mix(lin(C['belly']), lin(C['side']), ss(.0, S.get('belly_k', .22), v)); w = mix(w, lin(C['back']), ss(.55, 1.0, v)*.9); lc = mix(lin(C['side']), lin(C['leg']), ss(.46, .22, u[:, 1]+.03*nz)); w = mix(w, lc, lg)
        w = mix(w, lin(C['head']), hd); w = mix(w, lin(C['muzzle']), hd*ss(*S.get('muz', (.74, .90)), q[:, 2]+.04*nz)); ew = np.linalg.norm(p-EYE, axis=1)/ER
        if 'eyering' in C: w = mix(w, lin(C['eyering']), .55*ss(2.5, 1.5, ew))
        w = mix(w, lin('#1b1510'), .75*ss(1.55, 1.15, ew))
        f = fur(p, c.D[b], Ff, st_, 1); w = w*(1+S.get('fur_c', .28)*f*(1-.5*hd)+.16*fbm(u, 9, 3, 11))[:, None]
        for z0, y0, x0, r_ in S.get('nostril', []): w = w*(1-.72*np.exp(-(((q-[x0, y0, z0])/(np.array(r_)*1.1))**2).sum(1)**1.5))[:, None]
        mo = np.array(S['mouth']); w = w*(1-.7*ss(.016, .004, np.abs(q[:, 1]-np.interp(q[:, 2], mo[:, 0], mo[:, 1])))*ss(mo[0, 0]-.01, mo[0, 0]+.02, q[:, 2]))[:, None]; col[b] = w; ro[b] = S.get('rough', .82)-.28*hd*ss(.86, .96, q[:, 2])
        if 'paint' in S: S['paint'](c, col, ro, b, p, u, q, H, J)
        t = c.mat == 2; col[t] = lin(C.get('hoof', '#3a332a'))*(1+.35*fbm(P[t]*[1, .25, 1], 60/H, 3, 4))[:, None]; ro[t] = .5; t = c.mat == 1; col[t] = lin('#cdbb95'); ro[t] = .35
        t = c.mat == 6
        if t.any(): e = S['ears']; E0 = hp(e['base']); td = HX.d(unit(np.array(e['dir'], float))); s = ((P[t]-E0)@td)/(e['len']*HL); fc = HX.d(unit(np.array(e['face'], float))); ins = (N[t]@fc) > 0; w = np.where(ins[:, None], lin(C.get('ear_in', C['belly'])), lin(C.get('ear', C['head']))); w = mix(w, lin(C.get('ear_tip', C['head'])), ss(.68, .92, s)); w = w*np.where(ins, .55+.45*ss(0, .8, s), 1)[:, None]; col[t] = w*(1+.3*fur(P[t], c.D[t], Ff, 5, 3))[:, None]
        t = c.mat == 7
        if t.any(): s, Ls = horn_s(P[t]); hc = S['horn']; w = mix(lin(hc['c0']), lin(hc['c1']), ss(.3, 1, s/Ls+.1*fbm(P[t], 20, 3, 2))); g = hornh(P[t], c, t)/max(hc.get('ringh', .003)*HL, 1e-6); col[t] = w*(.72+.36*np.clip(g, 0, 1))[:, None]; ro[t] = .5
        t = c.mat == 4; col[t] = lin(C.get('lid', C['head']))*.6; ro[t] = .7
        from trex import paint_eye
        paint_eye(c, c.mat == 3, col, ro, EYE, EYE_D, ER, lin(C.get('iris', '#2c1a0c')), lin('#120a06'), pupil=S.get('pupil', .46), slit=S.get('slit', 1.0)); return np.clip(col, .004, 1), np.clip(ro, .15, 1)
    m = S['motion']; MO = dict(V=m['V'], T=m['T'], duty=m.get('duty', .63), lift=tuple(np.array(m.get('lift', (.07, .07)))*H), track=tuple(np.array(m.get('track', (.02, .02)))*H), swingout=.012*H, bob=.008*H, sway=.010*H, hip_yaw=m.get('hip_yaw', 2.5), hip_roll=m.get('hip_roll', 2.0), nod=m.get('nod', 4), hind_c=quad.MAMMAL_HIND, fore_c=quad.WALK_FORE, leg_gain=m.get('leg_gain', (.35, .9)), scap=m.get('scap', .22), tail_sway=m.get('tail_sway', 3), drop=m.get('drop', .012)*H, bias=tuple(np.array(m.get('bias', (.03, .0)))*H), close=m.get('close', 0), shift=.008*H, look=m.get('look', 16), look_up=m.get('look_up', 5), idle_breaths=m.get('breaths', 3), T_idle=m.get('T_idle', 10), breath=.035, lid=m.get('lid', 14),
         graze=dict(neck=m['neck'], head=m['headdown'], headk=True, hips=m.get('ghips', .5), spine=m.get('gspine', .8), chest=m.get('gchest', 2.5), drop=.004*H, y=.03*H, y_drink=.006*H, muzzle=hp(mz), chew=m.get('chew', 6), swing=m.get('swing', 10)), chews=m.get('chews', 10), T_graze=m.get('T_graze', 9), T_drink=12, idle_tail_n=m.get('tail_n', 2))
    MO.update(m.get('over', {})); names = m.get('clips', ('idle', 'walk', 'graze', 'drink')); ren = m.get('rename', {})
    def clips(r): c = quad.Motion(r, J, MO).clips(names); return {ren.get(k, k): v for k, v in c.items()}
    M = dict(name=S['name'], h=S.get('h', .0085*H), tris=S.get('tris', 7000), res=S.get('res', 1024), ne=.012*H, e=.003*H, lim=.025*H, aod=.22*H, wsmooth=S.get('wsmooth', 9), height=S.get('top', round(H*1.15, 2)), walkSpeed=m['V'], tags=S['tags'], note=S['note'], pscale=1.0)
    g.update(META=M, J=J, HX=HX, HL=HL, EYE=EYE, EYE_D=EYE_D, build=build, parts=parts, dens=dens, label=label, rig=rig, prepare=prepare, height=height, paint=paint, clips=clips, MO=MO)
def run(mod):
    from . import species
    S = mod.S; H = S['H']; species.main(mod, 560/H/1.6, (0, .6*H, .1*H), mod.HX(np.array([0, -.2, .4])*mod.HL), 420/mod.HL)
