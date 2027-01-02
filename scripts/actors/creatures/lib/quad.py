"""Shared quadruped rig, skinning and motion. Species pass a dict of joint positions (left side, bind pose)."""
import numpy as np
from .rig import *
from .mesh import ss

def make_rig(J, fixed=()):
    """J keys: hips, spine, chest, breath, neck[list], head, jaw, tail[list], hind[hip,knee,ankle,mtp], fore[scap,shoulder,
    elbow,wrist,mcp], ears (optional), eye (optional). extra: list of (name, parent, pos, paired)."""
    r = Rig(); r.bone('root', None, (0, 0, 0)); r.bone('hips', 'root', J['hips']); r.bone('spine', 'hips', J['spine']); r.bone('chest', 'spine', J['chest']); r.bone('breath', 'spine', J['breath']); p = 'chest'
    for i, q in enumerate(J['neck']): p = r.bone(f'neck{i+1}', p, q)
    r.bone('head', p, J['head']); r.bone('jaw', 'head', J['jaw']); p = 'hips'
    for i, q in enumerate(J['tail']): p = r.bone(f'tail{i+1}', p, q)
    for n, par, q in zip(('thigh', 'shank', 'meta', 'toes'), ('hips', 'thigh', 'shank', 'meta'), J['hind']): r.pair(n, par, q)
    for n, par, q in zip(('scap', 'uarm', 'farm', 'hand', 'fing'), ('chest', 'scap', 'uarm', 'farm', 'hand'), J['fore']): r.pair(n, par, q)
    if 'ear' in J: r.pair('ear', 'head', J['ear'])
    if 'eye' in J: r.pair('lid', 'head', J['eye'])
    for n, par, q, pr in J.get('extra', []): (r.pair if pr else r.bone)(n, par, q)
    return r

def skinner(J, r, W):
    """W: blend widths. keys: tail, hip(front of hips), spine, neck[list], head, legs (softmin sigma), hind [..], fore [..],
    jaw sigma, sig_head. Tags used: body, hind, fore, head, jaw, ear + J['extra'] names."""
    def skin(P, d):
        n = len(P); I = r.ix; far = np.full(n, 9.0); nt = len(J['tail']); g = lambda x, s: np.exp(-np.clip(x, -.3*s, 60*s)/s)
        tl = J['tail'][::-1]; tj = [J['tail_tip']]+tl; names = [f'tail{i}' for i in range(nt, 0, -1)]+['hips', 'spine', 'chest']+[f'neck{i+1}' for i in range(len(J['neck']))]+['head']
        body = chain_weights(P, tj+[J['spine'], J['chest']]+list(J['neck'])+[J['head'], J['head_end']], names, r, [W['tail']]*(nt-1)+[W['tail0'], W['hip'], W['spine']]+W['neck']+[W['head']])
        b = np.exp(-((P[:, 2]-J['breath'][2])/W['breath'])**2)*ss(J['breath'][1]+W['breath']*.8, J['breath'][1]-.1*W['breath'], P[:, 1])*.85; mv = body[:, I['spine']]+body[:, I['chest']]+body[:, I['hips']]; 
        for k in ('spine', 'chest', 'hips'): body[:, I[k]] *= 1-b
        body[:, I['breath']] += b*mv
        H, F = J['hind'], J['fore']; up = lambda p, q, k: np.asarray(p, float)+(np.asarray(p, float)-np.asarray(q, float))*k
        hind = chain_weights(P, [up(H[0], H[1], .6)]+list(H)+[J['hind_tip']], ['hips', 'thighL', 'shankL', 'metaL', 'toesL'], r, W['hind'])
        fore = chain_weights(P, [up(F[1], F[2], .5)+[0, 0, -.0]]+list(F[1:])+[J['fore_tip']], ['scapL', 'uarmL', 'farmL', 'handL', 'fingL'], r, W['fore'])
        dh, df, db = d.get('hind', far), d.get('fore', far), d['body']; hd = d.get('head', far); jw = d.get('jaw', far); s = W['legs'](P) if callable(W['legs']) else W['legs']
        zc = J['chest'][2]*.5+J['hips'][2]*.5; dh = np.where(P[:, 2] < zc, dh, far); df = np.where(P[:, 2] > zc, df, far)
        fz = ss(W['jz'][0], W['jz'][1], P[:, 2]); mn = np.minimum(hd, jw)
        w = [(hind, g(dh, s)), (fore, g(df, s)), (body, g(np.maximum(db, -.02*s), s)*(1-.98*fz))]
        one = lambda b_: np.eye(len(r.names))[I[b_]][None].repeat(n, 0)
        sj = W['jaw'][0]*(1-fz)+W['jaw'][1]*fz; base = g(mn, W['sig_head'])
        w += [(one('head'), np.exp(-np.clip(hd-mn, 0, 60*sj)/sj)*base*fz), (one('jaw'), np.exp(-np.clip(jw-mn, 0, 60*sj)/sj)*base*ss(J['jaw'][2]-W['jaw'][0], J['jaw'][2]+W['jaw'][0]*2, P[:, 2]))]
        for nm, tg, sg in W.get('tags', []):
            if tg in d: w.append((one(nm), g(d[tg], sg)*W.get('tagk', {}).get(tg, 3)))
        T = sum(x[1] for x in w)+1e-12; return sum(a*(c/T)[:, None] for a, c in w)
    return skin

class Motion:
    """parameters in M: V, T (walk speed and stride period), duty, lift, track (inward shift of feet when walking), phases, bob, sway,
    hind_k / fore_k: (distal pitch gains), neck / head stabilisation gains, graze (dict)."""
    def __init__(s, r, J, M):
        s.r, s.J, s.M = r, J, M; s.tail = [f'tail{i+1}' for i in range(len(J['tail']))]; s.neck = [f'neck{i+1}' for i in range(len(J['neck']))]
        s.L = {}
        for sd, k in (('L', 1), ('R', -1)):
            m = np.array([k, 1, 1]); s.L['H'+sd] = Leg(r, ['thigh'+sd, 'shank'+sd, 'meta'+sd, 'toes'+sd], J['hind_tip']*m, 1, k); s.L['F'+sd] = Leg(r, ['uarm'+sd, 'farm'+sd, 'hand'+sd, 'fing'+sd], J['fore_tip']*m, -1, k)
        s.blink = blinker(J['eye_d'], M.get('lid', 14), M.get('lidc', 82)) if 'eye_d' in J else (lambda p, k: None)
    def base(s, jaw=0.0):
        p = dict(rot={'jaw': Rx(s.M.get('close', 0)+jaw)}, pos={}, scale={}); s.blink(p, 0); return p
    def breathe(s, p, t, n, a=1.0): b = .5-.5*np.cos(2*np.pi*n*t); k = s.M.get('breath', .03)*a; p['scale']['breath'] = np.array([1+k*b, 1+.5*k*b, 1.0])
    def plant(s, p, off=None):
        for k, l in s.L.items():
            o = (off or {}).get(k); l.solve(p, l.contact+(0 if o is None else o[0]), [0, 0] if o is None else o[1])
    def sway_tail(s, p, t, a=1.0, n=1, ph=0.0, droop=0.0):
        A = s.M.get('tail_sway', 2.0)*a
        for i, b in enumerate(s.tail): p['rot'][b] = E(droop, A*(1+.35*i)*np.sin(2*np.pi*(n*t+ph-.07*i)), 0)
    def walk(s, t):
        M = s.M; S = lambda k=1, ph=0: np.sin(2*np.pi*(k*t+ph)); C = lambda k=1, ph=0: np.cos(2*np.pi*(k*t+ph)); p = s.base(); V, T, D = M['V'], M['T'], M['duty']; st = V*T; bob, sway = M['bob'], M['sway']
        ph = M.get('phase', dict(HL=0, FL=.75, HR=.5, FR=.25))            # touchdown order LH, LF, RH, RF (phase added to t)
        p['pos']['hips'] = np.array([sway*C(1, -D/2), -M.get('drop', .02)+bob*C(2, -D/2), 0]); hy, hr = M['hip_yaw'], M['hip_roll']
        p['rot']['hips'] = E(M.get('pitch', .6)*S(2, .1), -hy*C(1), -hr*C(1, -D/2)); p['rot']['spine'] = E(-M.get('pitch', .6)*S(2, .1), hy*.9*C(1, -.05), hr*.6*C(1, -D/2)); p['rot']['chest'] = E(0, hy*.5*C(1, .22), hr*.6*C(1, .1))
        nk = M.get('nod', 2.0); nn = len(s.neck)
        for i, b in enumerate(s.neck): p['rot'][b] = E(nk/nn*S(2, .12-.04*i), -hy*.5/nn*C(1, .1), 0)
        p['rot']['head'] = E(-nk*.8*S(2, .05), -hy*.3*C(1, .1), 0); s.sway_tail(p, t, M.get('walk_tail', 1.2), 1, .25)
        for k, l in s.L.items():
            f = k[0] == 'F'; sg = 1 if k[1] == 'L' else -1; bi = l.contact*[sg, 1, 1]; c, u, stn = gait(t, ph[k], D, st, M['lift'][f], bi, M['track'][f], M.get('swingout', .02), M.get('bias', (0, 0))[f]); c[0] *= sg; x = (t+ph[k]) % 1.0
            hgt = s.J['fore'][1][1] if f else s.J['hind'][0][1]; al = np.degrees(np.arctan(st*D/2/hgt)); la = np.interp(x, [0, D], [-al, al]) if stn else al*np.cos(np.pi*u)
            c1, c2 = M['fore_c' if f else 'hind_c']; ga = M.get('leg_gain', (.55, .8))[f]; q1 = la*ga+cyc([(a*D if z else D+a*(1-D), v) for z, a, v in c1], x); q2 = cyc([(a*D if z else D+a*(1-D), v) for z, a, v in c2], x)
            if f: p['rot']['scap'+k[1]] = E(la*M.get('scap', .18)*-1, 0, 0)
            l.solve(p, c, [q1, q2], yaw=0)
        s.breathe(p, t, 1, .6); 
        if 'walk_extra' in M: M['walk_extra'](p, t)
        return p
    def idle(s, t):
        M = s.M; p = s.base(); S = lambda k=1, ph=0: np.sin(2*np.pi*(k*t+ph)); w = M.get('shift', .015)
        p['pos']['hips'] = np.array([w*S(), -.3*w+.15*w*S(2), .4*w*S(1, .2)]); p['rot']['hips'] = E(.3*S(2, .1), .5*S(), .7*S()); p['rot']['chest'] = E(-.4*S(2), 0, -.4*S()); a = M.get('look', 12); u = M.get('look_up', 3)
        y = cyc([(0, 0), (.12, .15), (.24, 1), (.42, 1), (.55, -.2), (.70, -1), (.86, -.9)], t)*a; q = cyc([(0, 0), (.24, -1), (.42, -.7), (.62, 1), (.86, .2)], t)*u; n = len(s.neck)
        for b in s.neck: p['rot'][b] = E(q/n*.6+.5*S(2, -.05), y/(n+1), 0)
        p['rot']['head'] = E(q*.5, y/(n+1)*1.1, -y*.10); s.sway_tail(p, t, 1, M.get('idle_tail_n', 1)); s.blink(p, blinks(t, (.22, .56, .8))); s.breathe(p, t, M.get('idle_breaths', 3))
        if 'ear' in s.J:
            for sd, k in (('L', 1), ('R', -1)): e = 16*blinks(t, (.18, .47) if k > 0 else (.33, .74), .018); p['rot']['ear'+sd] = E(0, k*e, k*e*.5)
        if 'idle_extra' in M: M['idle_extra'](p, t)
        s.plant(p); return p
    def lower(s, k, dn=1.0, **o):
        """head-down posture; k scales the neck, dn blends in."""
        G = s.M['graze']; p = s.base(); p['rot']['hips'] = E(G.get('hips', 0)*dn, 0, 0); p['pos']['hips'] = np.array([0, -G.get('drop', .02)*dn, G.get('back', 0)*dn])
        p['rot']['spine'] = E(G.get('spine', 1)*dn, 0, 0); p['rot']['chest'] = E(G.get('chest', 2)*dn, 0, 0)
        for b, a in zip(s.neck, G['neck']): p['rot'][b] = E(a*k*dn, 0, 0)
        p['rot']['head'] = E(G['head']*dn*(k if G.get('headk') else 1), 0, 0); return p
    def graze(s, t, chew=9, y=None, drink=False, browse=0.0):
        G = s.M['graze']; ky = 'kd' if drink else 'kg'
        if not hasattr(s, ky): setattr(s, ky, solve_reach(s.r, lambda k: s.lower(k), 'head', G['muzzle'], G.get('y_drink', .03) if drink else G.get('y', .06), 0, 2.2))
        k = getattr(s, ky); S = lambda k_=1, ph=0: np.sin(2*np.pi*(k_*t+ph))
        if drink: dn = cyc([(0, 0), (.16, 1), (.70, 1), (.84, .55), (.90, .55), (.99, 0)], t)
        else: dn = 1.0+.06*S(1)*-1-.05*max(0, S(3))
        p = s.lower(k, dn); sw = 0 if drink else G.get('swing', 7)*S(1, .1)+2.0*S(3)
        for b in s.neck: p['rot'][b] = Ry(sw/len(s.neck)*.7)@p['rot'][b]
        p['rot']['head'] = p['rot']['head']@E(1.2*S(chew) if not drink else .5*S(8)*ss(.15, .2, t)*ss(.72, .68, t), sw*.3, 0)
        cj = G.get('chew', 5)*(.5-.5*np.cos(2*np.pi*chew*t)) if not drink else 1.5*(.5-.5*np.cos(2*np.pi*12*t))*ss(.15, .2, t)*ss(.72, .68, t); p['rot']['jaw'] = Rx(s.M.get('close', 0)+cj)
        s.sway_tail(p, t, 1.1, s.M.get('idle_tail_n', 1)); s.blink(p, blinks(t, (.3, .66))); s.breathe(p, t, s.M.get('idle_breaths', 3))
        if 'ear' in s.J:
            for sd, kk in (('L', 1), ('R', -1)): e = 16*blinks(t, (.12, .6) if kk > 0 else (.4, .85), .018); p['rot']['ear'+sd] = E(0, kk*e, kk*e*.5)
        if 'graze_extra' in s.M: s.M['graze_extra'](p, t)
        s.plant(p); return p
    def clips(s, names=('idle', 'walk', 'graze', 'drink')):
        M = s.M; o = {}
        if 'idle' in names: o['idle'] = sample(s.r, s.idle, M.get('T_idle', 9), M.get('k_idle', 48))
        if 'walk' in names: o['walk'] = sample(s.r, s.walk, M['T'], M.get('k_walk', 28))
        if 'graze' in names: o['graze'] = sample(s.r, lambda t: s.graze(t, M.get('chews', 9)), M.get('T_graze', 9), 72)
        if 'drink' in names: o['drink'] = sample(s.r, lambda t: s.graze(t, drink=True), M.get('T_drink', 12), 72)
        return o

# stock distal-limb pitch curves: lists of (in stance?, fraction of stance/swing, degrees heel-up)
MAMMAL_HIND = ([(1, 0, 0), (1, .5, 0), (1, .85, 4), (1, 1, 14), (0, .25, 30), (0, .6, 14), (0, .9, 0)], [(1, 0, -4), (1, .06, 0), (1, .72, 0), (1, .9, 14), (1, 1, 42), (0, .25, 78), (0, .6, 30), (0, .9, -8)])
MAMMAL_FORE = ([(1, 0, 0), (1, .5, 0), (1, .9, 0), (1, 1, 10), (0, .3, 62), (0, .55, 58), (0, .85, 6)], [(1, 0, -4), (1, .06, 0), (1, .72, 0), (1, .9, 14), (1, 1, 40), (0, .3, 104), (0, .6, 70), (0, .9, -6)])
GRAVI_HIND = ([(1, 0, -4), (1, .2, 0), (1, .7, 4), (1, 1, 30), (0, .3, 42), (0, .65, 14), (0, .92, -6)], [(1, 0, 0), (1, .75, 0), (1, .9, 6), (1, 1, 26), (0, .3, 44), (0, .65, 16), (0, .92, -6)])
GRAVI_FORE = ([(1, 0, -3), (1, .2, 0), (1, .75, 2), (1, 1, 22), (0, .3, 48), (0, .6, 34), (0, .92, -4)], [(1, 0, 0), (1, .78, 0), (1, .9, 6), (1, 1, 24), (0, .3, 64), (0, .6, 44), (0, .92, -4)])
WALK_FORE = ([(1, 0, 0), (1, .5, 0), (1, .9, 0), (1, 1, 8), (0, .28, 46), (0, .52, 42), (0, .82, 4)], [(1, 0, -4), (1, .06, 0), (1, .72, 0), (1, .9, 12), (1, 1, 34), (0, .3, 82), (0, .58, 58), (0, .88, -6)])
