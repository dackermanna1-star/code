"""Bodies: art torso on a bendy mesh, ribbon arms/legs with IK, planted feet, vector hands, art head on top."""
from rig import *
rot = lambda v, a: (lambda c, s: np.stack([v[..., 0] * c - v[..., 1] * s, v[..., 0] * s + v[..., 1] * c], -1))(math.cos(a), math.sin(a))
# arm targets in units of arm length from the shoulder, for the viewer's-left arm: x<0 is outward. (x, y, elbow side, hand angle rel. forearm)
ARMS = dict(down=(-.17, .97, 1, 0), rest=(-.17, .95, 1, 14), hip=(-.02, .56, 1, 40), out=(-.8, .45, -1, 0), up=(-.55, -.72, -1, 0), chest=(.36, .3, 1, 10), hold=(.18, .42, 1, 0), chin=(.3, -.18, 1, 0), mouth=(.42, -.3, 1, 0), point=(-.86, -.05, -1, 0), wave=(-.5, -.45, -1, 0), pocket=(.02, .8, 1, 10), shrug=(-.46, .3, -1, -14), back=(.1, .8, 1, 0), reach=(-.9, .1, -1, 0), table=(-.05, .62, 1, -40), head=(.12, -.62, 1, 20), cross=(.62, .36, 1, 0), wheel=(-.3, .22, 1, 0), belly=(.4, .52, 1, 20))
class Body:
    def __init__(s, name):
        d = s.d = json.load(open(f'{ART}/rig/{name}.json')); s.J = {k: np.array(v, float) for k, v in d['J'].items()}; s.P = lambda k: f'{ART}/rig/{name}_{k}.png'; s.view = d.get('view', '34'); s.headname = d['head']['name']
        s.head = Head(s.headname) if s.headname else None; s.hs = d['head']['scale']; s.top = d.get('top', 0.); s.ground = s.J['ground']; s.H = s.ground[1] - s.top; s.alen = {k: (np.linalg.norm(s.J['el' + k] - s.J['sh' + k]), np.linalg.norm(s.J['wr' + k] - s.J['el' + k])) for k in 'LR'}; s.llen = {k: (np.linalg.norm(s.J['kn' + k] - s.J['hp' + k]), np.linalg.norm(s.J['an' + k] - s.J['kn' + k])) for k in 'LR'}
    def tmap(s, P, st):
        P = np.asarray(P, float).reshape(-1, 2); hip, nk = s.J['hip'], s.J['neck']; u = np.clip((hip[1] - P[:, 1]) / (hip[1] - nk[1]), -.2, 1.25); v = P - hip; br = st.get('breath', 0.); v = v.copy(); w = np.exp(-((u - .66) / .3) ** 2); v[:, 0] *= 1 + .013 * br * w; v[:, 1] -= br * 4.2 * np.clip(u, 0, 1) * s.d.get('br', 1); sq = st.get('squash', 0.); v[:, 1] *= 1 - sq; v[:, 0] *= 1 + sq * .5
        a = np.radians(st.get('lean', 0.) + st.get('bend', 0.) * np.clip(u, 0, 1.1)); c, q = np.cos(a), np.sin(a); shr = st.get('shrug', 0.) * -26 * np.exp(-((u - 1.) / .16) ** 2) * np.clip(np.abs(P[:, 0] - nk[0]) / 120, 0, 1)
        return hip + np.stack([v[:, 0] * c - v[:, 1] * q, v[:, 0] * q + v[:, 1] * c + shr], 1) + st.get('hipo', (0, 0))
    def legs(s, st, k): J = s.J; hp = s.tmap([J['hp' + k]], dict(hipo=st.get('hipo', (0, 0)), lean=st.get('lean', 0) * .3))[0]; f = st.get('foot' + k, (0, 0, 0)); an = J['an' + k] + np.array(f[:2]) + s.d.get('foff', (0, 0)); kn, an = ik(hp, an, *s.llen[k], bend=s.d.get('knee', {}).get(k, 1) * st.get('kneedir', 1)); return hp, kn, an, f[2]
    def leg(s, c, st, k):
        J = s.J; hp, kn, an, a = s.legs(st, k); ribbon(c, s.P('leg' + k), [J['hp' + k], J['kn' + k], J['an' + k]], [hp, kn, an], s.d['hw']['leg'], s.d.get('legcap', 30), s.d.get('ankcap', 6), 26, 70)
    def shoe(s, c, st, k):
        hp, kn, an, a = s.legs(st, k); q = s.d['shoe'][k]; im = tex(s.P('shoe' + k))[0]; c.save(); c.translate(*map(float, an)); c.rotate(float(a)); c.drawImage(im, float(q[0] - s.J['an' + k][0]), float(q[1] - s.J['an' + k][1]), SMP); c.restore()
    def armpos(s, st, k):
        J = s.J; m = 1 if k == 'L' else -1; sh = s.tmap([J['sh' + k]], st)[0]; T = st.get('arm' + k, ARMS['rest']); L = sum(s.alen[k]); up = 0 if s.view != '34' else min(1., max(0., .35 - T[1]) / .8) * min(1, abs(T[0]) * 2 + .3); sh = sh + np.array([m * .1 * L * up, -.075 * L * up]); tgt = sh + np.array([T[0] * m, T[1]]) * L
        if st.get('armabs' + k) is not None: tgt = np.asarray(st['armabs' + k], float)
        el, wr = ik(sh, tgt, *s.alen[k], bend=T[2] * m * (1 if s.view != 'side' else st.get('elb', -1) * m)); fa = math.degrees(math.atan2(wr[0] - el[0], wr[1] - el[1])); return sh, el, wr, fa + T[3] * m
    def lift(s, A0, A1):                                                         # how far the arm has swung away from the way it was drawn
        d = abs((math.degrees(math.atan2(*(A1[1] - A1[0])) - math.atan2(*(A0[1] - A0[0]))) + 180) % 360 - 180); u = min(max((d - s.d.get('cap0', 48)) / 24, 0), 1); return u * u * (3 - 2 * u)
    def arm(s, c, st, k, dark=0.):
        J = s.J; sh, el, wr, ha = s.armpos(st, k); hd = st.get('hand' + k, 'relax'); side = (1 if k == 'L' else -1) * st.get('hside' + k, 1); pr = st.get('prop' + k); hs = s.d['hand']; sk = s.d['skin']; lw = s.d.get('hlw', s.d.get('lw', 5.))
        if s.view == 'side': side = st.get('hside' + k, 1)
        dirv = np.array([math.sin(math.radians(ha)), math.cos(math.radians(ha))]); at = wr - dirv * 6 * hs
        if pr and pr.get('under'): s.prop(c, pr, wr, ha, hs)
        if hd is not None: hand(c, at, ha, hd, side, hs, sk, lw, bandaid=st.get('bandaid') == k)
        if pr and not pr.get('under'): s.prop(c, pr, wr, ha, hs)
        A0 = [J['sh' + k], J['el' + k], J['wr' + k]]; A1 = [sh, el, wr]; rb = lambda q: ribbon(c, s.P(q + k), A0, A1, s.d['hw']['arm'], s.d.get('armcap', 46), s.d.get('cuff', 4), 26, 62)
        u = s.lift(A0, A1) if s.d.get('ink') else 0
        if u < .995: rb('arm')
        if u > .005: (c.saveLayerAlpha(None, int(255 * u)) if u < .995 else c.save()); rb('hi'); c.restore()
        return wr, ha
    def prop(s, c, pr, wr, ha, hs):
        c.save(); c.translate(*map(float, wr)); c.rotate(float(-ha)); c.translate(0, 62 * hs); c.rotate(float(pr.get('rot', 0))); c.scale(float(hs * pr.get('s', 1)), float(hs * pr.get('s', 1))); c.translate(float(pr.get('dx', 0)), float(pr.get('dy', 0))); pr['draw'](c, pr.get('st', {})); c.restore()
    def neckpos(s, st): return s.tmap([s.J['neck']], st)[0]
    def drawhead(s, c, st):
        if not s.head: return
        p = s.neckpos(st) + np.array(st.get('hoff', (0, 0))); h = s.head; q = st.get('head', {}); hf = s.d['head'].get('flip')
        if hf: q = dict(q, yaw=-q.get('yaw', 0.) - s.d['head'].get('prof', .45), gx=-q.get('gx', 0.))
        a = st.get('tilt', 0.) + (st.get('lean', 0) + st.get('bend', 0)) * .55
        c.save(); c.translate(*map(float, p)); c.rotate(float(a)); c.scale(-s.hs if s.d['head'].get('flip') else s.hs, s.hs); c.translate(-float(h.d['pivot'][0]), -float(h.d['pivot'][1])); h.draw(c, q); c.restore()
    def neck(s, c, st):
        n = s.d.get('neckv');
        if not n: return
        b = s.neckpos(st); w = n['w'] * .5; h = n['h']; a = math.radians(st.get('tilt', 0) * .5 + st.get('lean', 0) + st.get('bend', 0)); u = np.array([math.sin(a), -math.cos(a)]); t = b + u * h * .5 + np.array(st.get('hoff', (0, 0))) * .6; bb = b - u * h * .75; r = np.array([1., 0]); sk = s.d['skin']; p = skia.Path(); p.addPoly(pts([bb - r * w * 1.12, t - r * w, t + r * w, bb + r * w * 1.12]), True); c.drawPath(p, fill([v * .9 for v in sk])); c.drawPath(taper([t - r * w, b - r * w * 1.0, bb - r * w * 1.12], s.d.get('lw', 5.), 1, 1), fill(INKC)); c.drawPath(taper([t + r * w, b + r * w * 1.0, bb + r * w * 1.12], s.d.get('lw', 5.), 1, 1), fill(INKC))
    def draw(s, c, st):
        """canvas in body space (texture px)"""
        if s.d.get('hipup'): h0 = st.get('hipo', (0, 0)); st = dict(st, hipo=(h0[0], h0[1] - s.d['hipup']))
        O = s.d.get('order') or (['legL', 'legR', 'shoeL', 'shoeR', 'neck', 'torso', 'head', 'armR', 'armL'] if s.view == '34' else ['armR', 'legR', 'shoeR', 'legL', 'shoeL', 'neck', 'torso', 'head', 'armL']); O = st.get('order', O); cut = st.get('crop')
        if s.d.get('hips') and 'hips' not in O: O = (['armR', 'hips'] + [o for o in O if o != 'armR']) if s.view == 'side' and O[0] == 'armR' else ['hips'] + list(O)
        if s.d.get('ink'): O = [q for o in O for q in ((['ink' + k for k in 'LR' if (st.get('noarm') or '').find(k) < 0 and 'arm' + k in O] + [o]) if o == 'torso' else [o])]
        for o in O:
            far = s.view == 'side' and o in ('armR', 'legR', 'shoeR')
            if cut and o[:3] in ('leg', 'sho'): continue
            if far: c.saveLayer(None, skia.Paint(ColorFilter=skia.ColorFilters.Matrix([.72, 0, 0, 0, 0, 0, .7, 0, 0, 0, 0, 0, .76, 0, 0, 0, 0, 0, 1, 0])))
            if o[:3] == 'leg': s.leg(c, st, o[3])
            elif o[:4] == 'shoe': s.shoe(c, st, o[4])
            elif o[:3] == 'arm':
                if (st.get('noarm') or '').find(o[3]) < 0: s.arm(c, st, o[3])
                elif s.view == '34': s.arm(c, dict(st, **{'arm' + o[3]: ARMS['down'], 'armabs' + o[3]: None}), o[3])   # close-ups: arm hangs out of frame, shoulder stays
            elif o[:3] == 'ink': sh, el, wr, _ = s.armpos(st, o[3]); J = s.J; s.view != 'back' and s.lift([J['sh' + o[3]], J['el' + o[3]]], [sh, el]) > .5 and ribbon(c, s.P(o), [J['sh' + o[3]], J['el' + o[3]], J['wr' + o[3]]], [sh, el, wr], s.d['hw']['arm'], s.d.get('armcap', 46) + 14, 0, 26, 62)
            elif o in ('torso', 'hips'): im = tex(s.P(o))[0]; x0, y0 = s.d.get('toff', (0, 0)); g, src = gridtex(0, 0, im.width(), im.height(), 12, 16); mesh(c, s.P(o), s.tmap(g + (x0, y0), st), src, 12, 16)
            elif o == 'neck': s.neck(c, st)
            elif o == 'head': s.drawhead(c, st)
            if far: c.restore()
@functools.lru_cache(maxsize=30)
def body(name): return Body(name)
def walkfeet(ph, stride, lift, duty=.58):
    """side view: foot offset (x fwd, y, angle) for phase ph in [0,1); stance slides back linearly = planted on the ground"""
    o = []
    for q in (ph % 1., (ph + .5) % 1.):
        if q < duty: u = q / duty; x = lerp(stride * .5, -stride * .5, u); a = lerp(-16, 0, min(u / .14, 1)) if u < .14 else (0 if u < .72 else lerp(0, 30, (u - .72) / .28)); y = -(max(0, u - .72) / .28) ** 1.5 * lift * .35
        else: u = (q - duty) / (1 - duty); e = u * u * (3 - 2 * u); x = lerp(-stride * .5, stride * .5, e); y = -lift * math.sin(math.pi * min(1, u * 1.08)) ** 1.1 - (1 - u) ** 2 * lift * .3; a = lerp(34, -18, smooth(u))
        o.append((x, y, a))
    return o
