"""Low sprawling tetrapods (crocodylian, turtle, early amniote, temnospondyl): rig, skinning, leg IK with an up/outward knee, lateral-bending gait.
J: hips, spine, chest, neck[], head, head_end, tail[], tail_tip, hind[hip,knee,ankle], hind_tip, fore[shoulder,elbow,wrist], fore_tip, breath, eye, eye_d."""
import numpy as np
from .rig import *
from .mesh import ss

def make_rig(J):
    r = Rig(); r.bone('root', None, (0, 0, 0)); r.bone('hips', 'root', J['hips']); r.bone('spine', 'hips', J['spine']); r.bone('chest', 'spine', J['chest']); r.bone('breath', 'spine', J['breath']); p = 'chest'
    for i, q in enumerate(J['neck']): p = r.bone(f'neck{i+1}', p, q)
    r.bone('head', p, J['head']); p = 'hips'
    for i, q in enumerate(J['tail']): p = r.bone(f'tail{i+1}', p, q)
    for n, par, q in zip(('thigh', 'shank', 'foot'), ('hips', 'thigh', 'shank'), J['hind']): r.pair(n, par, q)
    for n, par, q in zip(('uarm', 'farm', 'hand'), ('chest', 'uarm', 'farm'), J['fore']): r.pair(n, par, q)
    if J.get('lids', True) and 'eye' in J: r.pair('lid', 'head', J['eye'])
    return r

def skinner(J, r, W):
    """W: tail, tail0, hip, spine, neck[], head, legs, hind[2], fore[2], breath (radius); shell=True keeps the trunk rigid."""
    def skin(P, d):
        n = len(P); I = r.ix; far = np.full(n, 9.0); nt = len(J['tail']); g = lambda x, s: np.exp(-np.clip(x, -.3*s, 60*s)/s)
        names = [f'tail{i}' for i in range(nt, 0, -1)]+['hips', 'spine', 'chest']+[f'neck{i+1}' for i in range(len(J['neck']))]+['head']
        b = chain_weights(P, [J['tail_tip']]+J['tail'][::-1]+[J['spine'], J['chest']]+list(J['neck'])+[J['head'], J['head_end']], names, r, [W['tail']]*(nt-1)+[W['tail0'], W['hip'], W['spine']]+W['neck']+[W['head']])
        if 'breath' in W:
            q = np.exp(-(((P-J['breath'])/W['breath'])**2).sum(1))*.8; mv = b[:, [I['hips'], I['spine'], I['chest']]].sum(1)
            for k in ('hips', 'spine', 'chest'): b[:, I[k]] *= 1-q
            b[:, I['breath']] += q*mv
        up = lambda p, q, k: np.asarray(p, float)+(np.asarray(p, float)-np.asarray(q, float))*k; H, F = J['hind'], J['fore']
        hind = chain_weights(P, [up(H[0], H[1], .5)]+list(H)+[J['hind_tip']+np.array([0, 0, .02])], ['hips', 'thighL', 'shankL', 'footL'], r, W['hind']); fore = chain_weights(P, [up(F[0], F[1], .5)]+list(F)+[J['fore_tip']+np.array([0, 0, .02])], ['chest', 'uarmL', 'farmL', 'handL'], r, W['fore'])
        zc = (J['chest'][2]+J['hips'][2])/2; dh = np.where(P[:, 2] < zc, d.get('hind', far), far); df = np.where(P[:, 2] > zc, d.get('fore', far), far); db = np.minimum.reduce([d[k] for k in ('body', 'head', 'shell', 'neck', 'tail') if k in d]); s = W['legs']
        sh = np.zeros_like(b); sh[:, I['spine']] = 1
        if 'shell' in d: k = g(d['shell']-np.minimum.reduce([d[k_] for k_ in d if k_ != 'shell']+[far]), W.get('shell', .01))[:, None]; b = b*(1-np.clip(k, 0, 1))+sh*np.clip(k, 0, 1)
        w = [(hind, g(dh, s)), (fore, g(df, s)), (b, g(np.maximum(db, -.02*s), s))]; T = sum(x[1] for x in w)+1e-12; return sum(a*(c/T)[:, None] for a, c in w)
    return skin

class SLeg:
    """upper bone + lower bone + flat foot; the knee/elbow keeps its bind-pose side (up and out), turned with the girdle."""
    def __init__(s, r, bones, contact): s.r = r; s.names = bones; s.b = [r.ix[b] for b in bones]; s.J = [r.pos[i] for i in s.b]; s.contact = np.array(contact, float); s.par = r.parent[s.b[0]]
    def solve(s, pose, c, pitch=0.0, yaw=0.0, pole=None):
        R, X = s.r.fk(pose); Rp = R[s.par]; J = s.J; H = X[s.par]+Rp@(J[0]-s.r.pos[s.par]); G = Ry(yaw)@Rx(pitch); A = np.array(c, float)-G@(s.contact-J[2]); l1, l2 = np.linalg.norm(J[1]-J[0]), np.linalg.norm(J[2]-J[1])
        d = A-H; L = np.linalg.norm(d); Lm = (l1+l2)*.999; s.err = max(0, L-Lm); A = H+d/L*min(L, Lm); L = min(L, Lm); u = d/np.linalg.norm(d); pb = J[1]-J[0] if pole is None else np.asarray(pole, float); yw = np.degrees(np.arctan2(Rp[0, 2], Rp[2, 2])); pb = Ry(yw)@pb; pb = pb-u*(pb@u); pb /= np.linalg.norm(pb)
        a = (l1*l1-l2*l2+L*L)/(2*L); h = np.sqrt(max(l1*l1-a*a, 0)); K = H+u*a+pb*h; n0 = np.cross(J[1]-J[0], J[2]-J[1]); n = np.cross(K-H, A-K); n0 /= np.linalg.norm(n0); n /= np.linalg.norm(n)
        W = [basis(K-H, n)@basis(J[1]-J[0], n0).T, basis(A-K, n)@basis(J[2]-J[1], n0).T, G]; P = Rp
        for nm, w in zip(s.names, W): pose['rot'][nm] = P.T@w; P = w

class Motion:
    """M: V, T, duty, lift, hip_yaw, chest_yaw, tail_yaw (list of global yaw amplitudes), tail_lag, rest (idle belly drop), look, look_up, T_idle, breaths, breath, tail_idle"""
    def __init__(s, r, J, M):
        s.r, s.J, s.M = r, J, M; s.neck = [f'neck{i+1}' for i in range(len(J['neck']))]; s.tail = [f'tail{i+1}' for i in range(len(J['tail']))]; s.L = {}
        for sd, k in (('L', 1), ('R', -1)):
            m = np.array([k, 1, 1]); s.L['H'+sd] = SLeg(r, ['thigh'+sd, 'shank'+sd, 'foot'+sd], J['hind_tip']*m); s.L['F'+sd] = SLeg(r, ['uarm'+sd, 'farm'+sd, 'hand'+sd], J['fore_tip']*m)
        s.blink = blinker(J['eye_d'], M.get('lid', 14), M.get('lidc', 82)) if J.get('lids', True) and 'eye_d' in J else (lambda p, k: None)
    def axial(s, p, yaws, pitch=None, roll=None):
        """set local rotations from wanted global yaws for hips, spine, chest, necks, head, tails."""
        ch = ['hips', 'spine', 'chest']+s.neck+['head']; pit = pitch or {}; g = 0
        for b in ch: y = yaws.get(b, 0); p['rot'][b] = E(pit.get(b, 0), y-g, (roll or {}).get(b, 0)); g = y
        g = yaws.get('hips', 0)
        for b in s.tail: y = yaws.get(b, 0); p['rot'][b] = E(pit.get(b, 0), y-g, 0); g = y
    def breathe(s, p, t, n): b = .5-.5*np.cos(2*np.pi*n*t); k = s.M.get('breath', .05); p['scale']['breath'] = np.array([1+k*b, 1+.7*k*b, 1.0])
    def walk(s, t):
        M = s.M; C = lambda ph=0: np.cos(2*np.pi*(t-ph)); p = dict(rot={}, pos={}, scale={}); s.blink(p, 0); hy, cy = M['hip_yaw'], M['chest_yaw']; D = M['duty']; st = M['V']*M['T']; lag = M.get('tail_lag', .13)
        y = dict(hips=-hy*C(.02), spine=(cy-hy)*.5*C(.0)*.3, chest=cy*C(-.02), head=cy*M.get('head_yaw', .12)*C(.05))
        for i, b in enumerate(s.neck): f = (i+1)/(len(s.neck)+1); y[b] = cy*(1-f)*C(0)*.7
        for i, b in enumerate(s.tail): y[b] = (M['tail_yaw'][i])*C(.5+lag*(i+1))
        pit = {b: M.get('tail_lift', [0]*9)[i] for i, b in enumerate(s.tail)}; pit.update(M.get('pitch', {})); s.axial(p, y, pit, dict(hips=M.get('roll', 1.5)*np.sin(2*np.pi*t), spine=-M.get('roll', 1.5)*1.6*np.sin(2*np.pi*t))); p['pos']['hips'] = np.array([M.get('sway', .0)*np.sin(2*np.pi*t), M.get('rise', 0)+M.get('bob', .0)*np.cos(4*np.pi*t), 0]); p['pos']['root'] = np.zeros(3)
        ph = M.get('phase', dict(HL=0, FR=.06, HR=.5, FL=.56))
        for k, l in s.L.items():
            f = k[0] == 'F'; sg = 1 if k[1] == 'L' else -1; c, u, stn = gait(t, ph[k], D, st, M['lift'][f], l.contact*[sg, 1, 1], M.get('track', (0, 0))[f], M.get('swingout', .0), M.get('bias', (0, 0))[f]); c[0] *= sg; x = (t+ph[k]) % 1.0
            pt = cyc([(0, -6), (D*.12, 0), (D*.6, 0), (D, 30), (D+(1-D)*.3, 42), (D+(1-D)*.7, 8), (.985, -6)], x)*M.get('foot', (1, 1))[f]; yw = sg*cyc([(0, -4), (D*.5, 0), (D, 14), (D+(1-D)*.6, 4)], x)*M.get('twist', 1); l.solve(p, c, pt, yw)
        s.breathe(p, t, 1); return p
    def idle(s, t):
        M = s.M; p = dict(rot={}, pos={}, scale={}); S = lambda k=1, ph=0: np.sin(2*np.pi*(k*t+ph)); a, u = M.get('look', 12), M.get('look_up', 5); n = len(s.neck)
        ye = cyc(M.get('look_keys', [(0, 0), (.10, .05), (.16, 1), (.40, 1), (.46, .2), (.62, .15), (.68, -.8), (.90, -.8), (.96, -.05)]), t)*a; q = cyc(M.get('up_keys', [(0, 0), (.14, .1), (.20, 1), (.38, .9), (.5, .2), (.72, .7), (.88, .6), (.97, 0)]), t)*u
        y = {b: ye*(i+1)/(n+1)*.8 for i, b in enumerate(s.neck)}; y['head'] = ye; pit = {b: -q/(n+1) for b in s.neck+['head']}; pit.update({b: M.get('tail_rest', [0]*9)[i] for i, b in enumerate(s.tail)})
        for k, v in M.get('pitch_rest', {}).items(): pit[k] = pit.get(k, 0)+v
        for i, b in enumerate(s.tail): y[b] = M.get('tail_curve', [0]*9)[i]+M.get('tail_idle', 2)*(i+.4)*S(1, -.08*i)
        s.axial(p, y, pit); p['pos']['hips'] = np.array([0, -M.get('rest', 0), 0]); s.blink(p, blinks(t, (.16, .47, .68)))
        for k, l in s.L.items(): sg = np.array([1 if k[1] == 'L' else -1, 1, 1]); l.solve(p, l.contact+np.array(M.get('rest_h' if k[0] == 'H' else 'rest_f', (0, 0, 0)))*sg, 0, sg[0]*M.get('rest_yaw', (0, 0))[k[0] == 'F'])
        s.breathe(p, t, M.get('breaths', 4)); return p
    def clips(s): M = s.M; return dict(idle=sample(s.r, s.idle, M.get('T_idle', 10), M.get('k_idle', 60)), walk=sample(s.r, s.walk, M['T'], M.get('k_walk', 24)))
    def rest(s): p = s.idle(0); return p

def foot(b, ankle, tip, yaw, toes, r0, k, tag, splay=14, flat=.72, web=0.0, ends=None, base=.38):
    """flat foot with toes: ankle joint -> sole; toes = [(length, radius)] inner to outer; tip = ball contact point (y = 0). returns toe ends for claws."""
    from .sdf import Loft, Ell
    a = np.asarray(ankle, float); c = np.asarray(tip, float); n = len(toes); Y = np.radians(yaw); f = np.array([np.sin(Y), 0, np.cos(Y)]); s = np.array([np.cos(Y), 0, -np.sin(Y)]); rt = np.mean([t[1] for t in toes]); w = rt*(n-.4)*.95; out = []
    b.add(Loft([[*a, r0, r0, r0], [*(a*.45+c*.55+[0, r0*.55, 0]), (r0+w)/2, r0*.75, r0*.7], [*(c+[0, rt*.95, 0]), w, rt*.95, rt*.95]], up=(0, 1, .3), n=2.3, cap=.5), k, tag)
    for i, (ln, r) in enumerate(toes):
        u = i-(n-1)/2; g = np.radians(yaw+splay*u); d = np.array([np.sin(g), 0, np.cos(g)]); p = c+s*u*rt*1.75-f*rt*.8; e = p+d*ln
        b.add(Loft([[*(p+[0, r*.95, 0]), r, r*.95, r*.95], [*(p*.5+e*.5+[0, r*1.05, 0]), r*.86, r*.95, r*.95], [*(e+[0, r*.66, 0]), r*.62, r*.62, r*.62]], up=(0, 1, 0), cap=.8), r*.5, tag); out.append((e+[0, r*.62, 0], d, r))
    return out
def claws(ends, bone, mat=2, ln=2.2, rk=.5, seg=4):
    from . import parts as pt
    L = []
    for e, d, r in ends: L.append(pt.tube([e-d*r*.5, e+d*r*ln*.55+[0, r*.12, 0], e+d*r*ln+[0, -r*.45, 0]], [r*rk, r*rk*.62, r*.06], mat, bone, seg=seg, dens=.8))
    return L
