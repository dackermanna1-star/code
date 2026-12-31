"""Stage: actors with tracks and automatic acting, layered sets, light, weather, camera. Everything is a pure function of time, 24 fps on ones."""
from body import *
import random, zlib, cv2
W, H, FPS = 1920, 1080, 24
def ease(k, u):
    u = min(max(u, 0.), 1.)
    if k == 'lin': return u
    if k == 'in': return u ** 2.4
    if k == 'out': return 1 - (1 - u) ** 2.6
    if k == 'back': s = 1.6; v = u - 1; return v * v * ((s + 1) * v + s) + 1
    if k == 'step': return float(u >= 1)
    if k == 'soft': return u * u * u * (u * (u * 6 - 15) + 10)
    return u * u * (3 - 2 * u)
class Tr:
    def __init__(s, v): s.v0 = v; s.k = []
    def to(s, t, v, d=0., e='io'): s.k.append((t, d, v, e)); s.k.sort(key=lambda q: q[0]); return s
    def __call__(s, t):
        v = s.v0
        for a, d, tv, e in s.k:
            if t < a: break
            u = 1. if d <= 0 else ease(e, (t - a) / d); v = tv if u == 1. else mixv(v, tv, u)
        return v
def mixv(a, b, u):
    if isinstance(a, dict): return {k: a.get(k, 0) + (b.get(k, 0) - a.get(k, 0)) * u for k in {*a, *b}}
    if isinstance(a, (tuple, list, np.ndarray)): return tuple(mixv(x, y, u) for x, y in zip(a, b))
    return a + (b - a) * u
def n1(t, seed=0., f=1.):                                                   # smooth value noise -1..1
    x = t * f + seed * 17.31; i = math.floor(x); q = x - i; q = q * q * (3 - 2 * q); h = lambda k: ((math.sin(k * 127.1 + seed * 311.7) * 43758.5453) % 1) * 2 - 1; return h(i) * (1 - q) + h(i + 1) * q
LIP = json.load(open(f'{R}/voices/lip.json')) if os.path.exists(f'{R}/voices/lip.json') else {}
MK = ('open', 'w', 'rnd', 'tu', 'tl', 'tg', 'press', 'jaw')

IDLE = dict(jacket=((.05, .70, 1, 0), None), jeans=((-.03, .86, 1, 0), None), hip=((-.02, .56, 1, 40), 'fist'), lanyard=((.44, .40, 1, 10), 'fist'), strap=((.30, .22, 1, 0), 'fist'), clasp=((.40, .60, 1, 20), 'relax'), clasp2=((.36, .64, 1, 20), None), elbow=((.52, .52, 1, 0), 'relax'))
HABIT = dict(bobbie=['*jacket', '*jacket', 'Rjeans', None], gus=['*jacket', '*jeans', 'Rjacket', None], connie=['Llanyard', 'Rlanyard', None], mom=['Lclasp', None], kyle=['*jacket', 'Lelbow'], thib=[None, '*jeans'], ames=[None], coach=['*hip'])
TALKY = dict(bobbie=.7, gus=.3, connie=.95, mom=.6, kyle=.35, thib=.4, coach=.9, ames=.2)
GEST = [((-.46, .33, -1, -14), 'open'), ((-.38, .24, -1, 6), 'shrug'), ((-.50, .40, -1, -6), 'flat'), ((-.30, .22, -1, 10), 'pinch'), ((-.42, .28, -1, -20), 'open')]

class Actor:
    def __init__(s, char, x=960, y=1500, h=1300, view='34', flip=False, mood='neutral', z=1., act=1., seed=None, par=1., head=None, **st):
        s.char, s.view = char, view; s.b = body(f'{char}_{view}'); s.x, s.y, s.h, s.a = Tr(x), Tr(y), Tr(h), Tr(1.); s.flip = flip; s.flips = []; s.par = par; s.z = z; s.acting = act; s.bl = st.pop('blur', 0)
        s.rng = random.Random(zlib.crc32(f'{char}{seed}'.encode())); s.sd = s.rng.random() * 50; s.moods = Tr(expr(*mood) if isinstance(mood, (list, tuple)) and not isinstance(mood[0], str) else expr(mood)); s.T = {k: Tr(v) for k, v in dict(yaw=0., pitch=0., tilt=0., lean=0., bend=0., gx=0., gy=0., shrug=0., squash=0., hx=0., hy=0., blink=0., wind=0., hipx=0., hipy=0., sq=0.).items()}
        s.arms = {k: Tr(ARMS['rest']) for k in 'LR'}; s.hands = {k: Tr(tuple(HAND['relax'])) for k in 'LR'}; s.feet = {k: Tr((0., 0., 0.)) for k in 'LR'}; s.props = {'L': [], 'R': []}; s.says = []; s.walks = []; s.tremble = []; s.st = st; s.blinks = None; s.noblink = False; s.nods = []; s.auto = True; s.pock = set(); s.chews = []; s.order = None; s.light = None; s.bright = 1.; s.cont_say = []
    # ---- direction
    def mood(s, t, m, d=.2, e='back'): s.moods.to(t, expr(*m) if isinstance(m, (list, tuple)) else expr(m), d, e); return s
    def set(s, t, d=.35, e='io', **k):
        for n, v in k.items(): getattr(s, n).to(t, v, d, e) if n in ('x', 'y', 'h', 'a') else s.T[n].to(t, v, d, e)
        return s
    def look(s, t, gx, gy=0., d=.09, head=.35):
        """eyes jump first, then the head follows"""
        s.T['gx'].to(t, gx, d, 'out'); s.T['gy'].to(t, gy, d, 'out')
        if head: s.T['yaw'].to(t + .07, gx * head * 1.6, .38, 'soft'); s.T['pitch'].to(t + .07, gy * head, .38, 'soft')
        return s
    def arm(s, k, t, tgt, d=.32, hand=None, e='soft'):
        s.arms[k].to(t, ARMS[tgt] if isinstance(tgt, str) else tgt, d, e)
        if hand is not None: s.hand(k, t + d * .25, hand, min(d, .22))
        return s
    def hand(s, k, t, pose, d=.15): s.hands[k].to(t, tuple(HAND[pose]) if isinstance(pose, str) else tuple(pose), d, 'io'); return s
    def hold(me, k, draw, t0=-9, t1=1e9, **kw): me.props[k].append((t0, t1, dict(draw=draw, **kw))); return me
    def nod(s, t, amp=.4, d=.32): s.nods.append((t, amp, d)); return s
    def shake(s, t0, t1, amp=1.): s.tremble.append((t0, t1, amp)); return s
    def chew(s, t0, t1): s.chews.append((t0, t1)); return s
    def blink(s, t, d=.2): s.st.setdefault('_bl', []).append((t, d)); return s
    def close(s, t, d=.2, v=1.): s.T['blink'].to(t, v, d); return s
    def walk(s, t0, t1, x1, rate=None, x0=None):
        s.walks.append((t0, t1, x0, x1, rate)); return s
    def idle(s):
        """Nobody stands with both arms hanging: a habit for whichever arm the scene left alone, and a hand that talks along with the line."""
        if s.view != '34' or s.walks or s.st.get('noauto'): return
        r = random.Random(zlib.crc32(f'{s.char}{getattr(getattr(s, "shot", None), "id", "")}idle'.encode())); free = [k for k in 'LR' if not s.arms[k].k and not s.props[k] and k not in str(s.st.get('noarm', ''))]
        if not free: return
        if len(free) == 2:
            h = r.choice(HABIT.get(s.char, [None])); k = r.choice('LR') if h and h[0] == '*' else (h or 'L')[0]
            if h:
                n = h[1:]; s.arms[k].v0 = IDLE[n][0]; s.hands[k].v0 = tuple(HAND[IDLE[n][1]]) if IDLE[n][1] else s.hands[k].v0; free = [q for q in free if q != k]
                if not IDLE[n][1]: s.pock.add(k)
                if n == 'clasp': o = free[0]; s.arms[o].v0 = IDLE['clasp2'][0]; s.hands[o].v0 = tuple(HAND['relax']); free = []
        big = getattr(s, 'talky', TALKY.get(s.char, .6))
        for st, i in s.says:
            L = LIP.get(i)
            if not free or not L or L['dur'] < 1.1 or r.random() > big: continue
            k = free[-1]; B = [b for b in L['beats'] if b < L['dur'] - .35] or [.15]; g, hd = r.choice(GEST); a = max(st + B[0] - .2, 0); m = .8 + .3 * r.random(); P = lambda dx, dy: (g[0] * m + dx, g[1] + dy, g[2], g[3]); home = (s.arms[k].v0, s.hands[k].v0); s.arms[k].to(a, P(0, 0), .3, 'back'); s.hands[k].to(a + .06, tuple(HAND[hd]), .2, 'io'); last = a + .3
            for j, b in enumerate(B[1:]):
                q = st + b - .1
                if q < last + .16: continue
                s.arms[k].to(q, P(.03 * (-1) ** j, .07 + .03 * r.random()), .12, 'io'); s.arms[k].to(q + .13, P(.05 * (-1) ** j, 0), .26, 'soft'); last = q + .4
            e = st + L['dur'] - .05; s.arms[k].to(max(e, last), home[0], .5, 'soft'); s.hands[k].to(max(e, last), home[1], .35, 'io')
    # ---- evaluation
    def mouthat(s, t):
        o = None; env = 0.; acc = 0.; tl = 0.
        for st, i in s.says:
            L = LIP.get(i)
            if not L or t < st - .12 or t > st + L['dur'] + .5: continue
            q = t - st; k = q * FPS; M = L['m']
            if 0 <= q < L['dur']: a = int(k); b = min(a + 1, len(M) - 1); a = min(a, len(M) - 1); f = k - int(k); o = {n: M[a][j] * (1 - f) + M[b][j] * f for j, n in enumerate(MK)}; o['talk'] = min(1, q / .1, (L['dur'] - q) / .12 + .0) if q < L['dur'] else 0; o['talk'] = max(0, o['talk']); env = L['env'][a]
            for j, bt in enumerate(L['beats']):
                u = q - bt
                if -.12 < u < .42: w = (smooth((u + .12) / .14) if u < .02 else 1 - smooth((u - .02) / .4)); e = L['env'][min(int(bt * FPS), len(L['env']) - 1)]; acc += w * min(e, 1.2) * (1 if j % 3 else 1.5); tl += w * (1 if (j // 2) % 2 else -1) * .8
        return o, env, acc, tl
    def blinkat(s, t):
        if s.blinks is None:
            s.blinks = []; q = s.rng.uniform(.5, 2.8)
            while q < 60: s.blinks.append((q, .2)); q += .34 if s.rng.random() < .12 else s.rng.uniform(1.9, 4.6)
            for a, d, v, e in s.T['gx'].k: s.rng.random() < .6 and s.blinks.append((a - .03, .17))
        v = 0.
        for a, d in ([] if s.noblink else s.blinks) + s.st.get('_bl', []):
            u = (t - a) / d
            if 0 <= u <= 1: v = max(v, smooth(u / .32) if u < .32 else (1. if u < .45 else 1 - smooth((u - .45) / .55)))
        return max(v, s.T['blink'](t))
    def motion(s, t): return s.x(t), s.T['yaw'](t), s.T['tilt'](t) + s.T['lean'](t) * .6, s.y(t)
    def state(s, t):
        if s.auto: s.auto = False; s.idle()
        T = {k: v(t) for k, v in s.T.items()}; m, env, acc, tl = s.mouthat(t); A = s.acting; e = dict(s.moods(t)); br = math.sin(t * 2 * math.pi / 3.6 + s.sd); head = {}
        live = .55 + .45 * min(1, env * 1.5); tilt = T['tilt'] + n1(t, s.sd, .45) * 1.3 * A + tl * .95 * A; yaw = T['yaw'] + n1(t, s.sd + 3, .38) * .07 * A + tl * .035 * A; pitch = T['pitch'] + n1(t, s.sd + 7, .33) * .06 * A + acc * .16 * A
        for a, am, d in s.nods:
            u = (t - a) / d
            if 0 < u < 1: pitch += am * math.sin(u * math.pi) ** 1.3
        sx = sy = 0.
        for a, b, am in s.tremble:
            if a <= t < b: g = am * min(1, (t - a) / .15, (b - t) / .15); sx += n1(t, s.sd, 21) * 2.6 * g; sy += n1(t, s.sd + 5, 23) * 1.8 * g; tilt += n1(t, s.sd + 9, 17) * .7 * g
        for a, b in s.chews:
            if a <= t < b: c = t * 2 * math.pi * 1.55; o = .5 - .5 * math.cos(c); m = dict(open=.02, w=.9 + .05 * math.sin(c), rnd=.1, tu=0, tl=0, tg=0, press=.3 + .5 * (1 - o), jaw=.28 * o, talk=1); yaw += .03 * math.sin(c * .5)
        e['bi'] += acc * .06 * A; e['bo'] += acc * .07 * A
        X = lambda q: np.array(s.motion(q)); v = X(t) - X(t - .11); v2 = X(t - .05) - X(t - .2); sway = float(np.clip(-(v2[0] / 260 + v2[1] * .16 + v2[2] * .012), -.22, .22)); lift = float(np.clip(-v2[3] / 700, -.12, .12))
        head.update(yaw=yaw, pitch=pitch, blink=s.blinkat(t), e=e, m=m or {}, jaw=(m or {}).get('jaw', 0.) + e['open'] * .5 * (1 - (m or {}).get('talk', 0)), gx=T['gx'] + n1(t, s.sd + 11, 1.3) * .02, gy=T['gy'], sway=sway, lift=lift, wind=T['wind'], wt=t)
        st = dict(s.st); st.update(head=head, tilt=tilt, lean=T['lean'] + n1(t, s.sd + 13, .21) * .5 * A, bend=T['bend'] + acc * .35 * A, breath=br * (1 + T['shrug']), shrug=T['shrug'], squash=T['squash'], hoff=(T['hx'] + sx, T['hy'] + sy), hipo=(T['hipx'] + sx * .4, T['hipy']))
        for k in 'LR':
            q = s.arms[k](t); w = n1(t, s.sd + ord(k), .5) * .012 + env * acc * .012 * A; st['arm' + k] = (q[0] + w, q[1] - abs(w) * .8, q[2], q[3] + n1(t, s.sd + ord(k) + 2, .7) * 1.5); st['hand' + k] = None if k in s.pock else s.hands[k](t); st['foot' + k] = s.feet[k](t)
            for a, b, p in s.props[k]:
                if a <= t < b: st['prop' + k] = {**p, 'st': dict(t=t)}
        x = s.x(t)
        for (a, b, x0, x1, rate) in s.walks: x, st = s.walkat(t, a, b, x0, x1, rate, x, st)
        return x, s.y(t), s.h(t), st
    def walkat(s, t, a, b, x0, x1, rate, x, st):
        if x1 is None: x0 = x1 = x; b = min(b, a + 1e7)
        x0 = s.x.v0 if x0 is None else x0
        if t < a: return x0, st
        if t >= b and b < 1e8: return x1, st
        k = s.h(t) / s.b.H; LL = sum(s.b.llen['L']); spd = abs(x1 - x0) / (b - a) / k; r = rate or max(.75, min(1.6, .55 + spd / LL * .42)); stride = spd / r * .58; q = t - a; ph = q * r; am = min(1, q / .25 + .35, (b - t) / .25 + .35)
        x = x0 + (x1 - x0) * (t - a) / (b - a)
        if s.view == 'side':
            f = walkfeet(ph, stride, LL * .13); st['footL'] = f[0]; st['footR'] = f[1]; c = 2 * math.pi * ph; hh = min(stride * .5, LL * .6); st['hipo'] = (0, LL * .008 + (LL - math.sqrt(LL * LL - hh * hh)) * (.55 + .45 * math.cos(c * 2 + .35))); sw = math.cos(c) * .36 * am
            if getattr(s, 'runner', False):                                  # run: airborne, high knees, bent pumping arms
                o = []
                for z in (ph % 1., (ph + .5) % 1.):
                    if z < .36: u = z / .36; o.append((lerp(.34, -.46, u) * LL, -max(0, u - .7) * LL * .3, lerp(-6, 34, u)))
                    else: u = (z - .36) / .64; e = u * u * (3 - 2 * u); o.append((lerp(-.46, .34, e) * LL, -LL * (.12 + .34 * math.sin(math.pi * min(1, u * .95 + .05)) ** .9) * (1 - u ** 6), lerp(62, -14, smooth(u * 1.1))))
                st['footL'], st['footR'] = o; st['hipo'] = (0, LL * (.02 - .06 * abs(math.sin(c + .6)))); st['lean'] = st.get('lean', 0) + 11
            for kk, sg in (('L', -1), ('R', 1)):
                if not s.arms[kk].k: st['arm' + kk] = (sg * sw + .06, .93 - .12 * max(0, sg * sw), 1, 8) if not getattr(s, 'runner', False) else (.34 + sg * .5 * math.cos(c), .34 - .26 * sg * math.cos(c), 1, 10)
            st['lean'] = st.get('lean', 0) + 3.; st['hoff'] = (st['hoff'][0], st['hoff'][1] + 3 * math.cos(c * 2 + 1.2)); st['tilt'] += 1.2 * math.sin(c * 2)
        else:
            c = 2 * math.pi * ph; h = math.sin(c); st['footL'] = (0, -max(0, h) * LL * .1, 0); st['footR'] = (0, -max(0, -h) * LL * .1, 0); st['hipo'] = (h * LL * .022, LL * .02 * math.cos(c * 2)); st['lean'] = st.get('lean', 0) - h * 1.3; st['tilt'] += h * 1.6
            for kk, sg in (('L', 1), ('R', -1)):
                if not s.arms[kk].k: st['arm' + kk] = (-.22 - .04 * h * sg, .93 - .05 * abs(h), 1, 0)
        return x, st
    def paint(s, c, t):
        x, y, h, st = s.state(t); k = h / s.b.H; fl = s.flip
        for a, f in s.flips:
            if t >= a: fl = f
        s.order and st.update(order=s.order); c.save(); c.translate(float(x), float(y)); c.scale(-k if fl else k, k); c.translate(-float(s.b.ground[0]), -float(s.b.ground[1])); s.b.draw(c, st); c.restore()

# ------------------------------------------------------------------ light
def matrix(tint=(1, 1, 1), sat=1., add=0.):
    r, g, b = .3, .59, .11; q = 1 - sat; m = []
    for i, k in enumerate(tint): row = [r * q, g * q, b * q, 0, add]; row[i] += sat; m += [v * k for v in row[:3]] + [0, add]
    return m + [0, 0, 0, 1, 0]
class Light:
    """tint/sat for the ambient; rim=(dx,dy,color,strength); key=(x0,y0,x1,y1,color,strength) soft gradient; dark=(…) shadow side"""
    def __init__(s, tint=(1, 1, 1), sat=1., rim=None, key=None, dark=None): s.tint, s.sat, s.rim, s.key, s.dark = tint, sat, rim, key, dark
_off = {}
def offscreen(n=0):
    if n not in _off: _off[n] = skia.Surface(W, H)
    c = _off[n].getCanvas(); c.restoreToCount(1); c.resetMatrix(); c.clear(0); return _off[n], c
def lit(c, draw, M, L, t):
    """draw(canvas) in world space, relit, composited to c in screen space"""
    s, o = offscreen(0); o.save(); o.concat(M); draw(o); o.restore(); im = s.makeImageSnapshot(); s2, q = offscreen(1); q.drawImage(im, 0, 0, skia.SamplingOptions(), skia.Paint(ColorFilter=skia.ColorFilters.Matrix(matrix(L.tint, L.sat))))
    def grad(g, mode):
        x0, y0, x1, y1, cl, a = g; p = skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(x0, y0), skia.Point(x1, y1)], [col(cl, 255 * a), col(cl, 0)])); q.saveLayer(None, skia.Paint(BlendMode=skia.BlendMode.kSrcATop)); p.setBlendMode(skia.BlendMode.kSrcOver); q.drawPaint(p); q.restore()
    if L.dark: grad(L.dark, None)
    if L.key: grad(L.key, None)
    if L.rim:
        dx, dy, cl, a = L.rim; s3, r = offscreen(2); r.drawImage(im, 0, 0, skia.SamplingOptions(), skia.Paint(ColorFilter=skia.ColorFilters.Blend(col(cl, 255), skia.BlendMode.kSrcIn))); r.drawImage(im, dx, dy, skia.SamplingOptions(), skia.Paint(BlendMode=skia.BlendMode.kDstOut)); q.drawImage(s3.makeImageSnapshot(), 0, 0, skia.SamplingOptions(), skia.Paint(BlendMode=skia.BlendMode.kSrcATop, Alphaf=a))
    c.save(); c.resetMatrix(); c.drawImage(s2.makeImageSnapshot(), 0, 0); c.restore()

# ------------------------------------------------------------------ weather and air
@functools.lru_cache(maxsize=8)
def noise(seed, w=1024, h=512, oct=4, soft=1.):
    r = np.random.RandomState(seed); a = np.zeros((h, w), np.float32)
    for o in range(oct): n = 2 ** (o + 2); g = r.rand(n, n * 2).astype(np.float32); g = np.concatenate([g, g[:, :1]], 1); g = np.concatenate([g, g[:1]], 0); a += cv2.resize(g, (w + 1, h + 1), interpolation=cv2.INTER_CUBIC)[:h, :w] * .5 ** o
    a = (a - a.min()) / (a.max() - a.min()); return a
@functools.lru_cache(maxsize=8)
def fogtex(seed, cl, lo=.38):
    a = np.clip((noise(seed) - lo) / (1 - lo), 0, 1) ** 1.2; b = np.dstack([a * cl[2], a * cl[1], a * cl[0], a * 255]).clip(0, 255).astype(np.uint8).copy(); im = skia.Image.fromarray(b, colorType=skia.kBGRA_8888_ColorType); return im.withDefaultMipmaps()
def fog(c, t, a=.4, cl=(214, 220, 222), seed=1, v=22, y0=0, y1=H, s=3.2, lo=.38):
    im = fogtex(seed, cl, lo)
    for k, (sp, sc, al) in enumerate(((1., 1., 1.), (-.6, 1.6, .7))): m = skia.Matrix(); m.setScale(s * sc, s * sc * .6); m.postTranslate(t * v * sp + k * 500, k * 90 + math.sin(t * .2 + k) * 14); sh = im.makeShader(skia.TileMode.kRepeat, skia.TileMode.kRepeat, SMP, m); sh = skia.Shaders.Blend(skia.BlendMode.kDstIn, sh, skia.GradientShader.MakeLinear([skia.Point(0, y0), skia.Point(0, y0 + 320)], [0x00FFFFFF, 0xFFFFFFFF])) if y0 > 0 else sh; p = skia.Paint(Shader=sh, Alphaf=a * al); c.drawRect(skia.Rect.MakeLTRB(-400, y0, W + 400, y1), p)
def rain(c, t, n=230, a=.3, ang=9, sp=2500, ln=70, seed=3, cl=(214, 226, 236), w=1.8):
    r = np.random.RandomState(seed); X = r.rand(n) * (W + 500) - 250; Y0 = r.rand(n); d = .55 + .9 * r.rand(n); tn = math.tan(math.radians(ang)); y = (Y0 * (H + 300) + t * sp * d) % (H + 300) - 200; x = X - (y - H / 2) * tn
    for g in range(3): p = skia.Path(); [(p.moveTo(float(x[i]), float(y[i])), p.lineTo(float(x[i] - ln * d[i] * tn), float(y[i] + ln * d[i]))) for i in range(g, n, 3)]; c.drawPath(p, line(w * (.7 + .4 * g), cl, 255 * a * (.6 + .25 * g)))
def splashes(c, t, y0, y1, n=40, a=.35, seed=5):
    r = np.random.RandomState(seed)
    for i in range(n): per = .5 + r.rand() * .5; o = r.rand(); u = (t / per + o) % 1; k = int(t / per + o); q = np.random.RandomState(seed * 1000 + i * 77 + k); x = q.rand() * W; v = q.rand(); y = y0 + (y1 - y0) * v; z = 6 + 16 * v; c.drawOval(skia.Rect.MakeLTRB(x - z * u, y - z * u * .3, x + z * u, y + z * u * .3), line(1.6, (220, 230, 238), 255 * a * (1 - u)))
def leaves(c, t, n=9, seed=2, cl=((176, 92, 40), (150, 62, 34), (190, 140, 60)), s=1.):
    r = np.random.RandomState(seed)
    for i in range(n): vx = -90 - 150 * r.rand(); vy = 45 + 80 * r.rand(); x = (r.rand() * (W + 600) + vx * t + 60 * math.sin(t * 1.7 + i)) % (W + 600) - 300; y = (r.rand() * (H + 300) + vy * t) % (H + 300) - 150; z = (7 + 11 * r.rand()) * s; k = cl[i % len(cl)]; c.save(); c.translate(float(x), float(y)); c.rotate(float(math.degrees(t * 2.2 + i) + 40 * math.sin(t * 3 + i))); c.scale(1, float(.35 + .65 * abs(math.sin(t * 2.6 + i * 2)))); p = spline([(-z, 0), (-z * .2, -z * .62), (z, 0), (-z * .2, z * .62)], True); c.drawPath(p, fill(k)); c.drawPath(p, line(1.8)); c.restore()
def snow(c, t, n=120, a=.9, seed=4, s=1.):
    r = np.random.RandomState(seed)
    for i in range(n): z = (1.5 + 4.5 * r.rand() ** 2) * s; x = (r.rand() * (W + 200) - 28 * t * (1 + z * .2) + 24 * math.sin(t * .9 + i)) % (W + 200) - 100; y = (r.rand() * (H + 60) + t * (40 + 26 * z)) % (H + 60) - 30; c.drawCircle(float(x), float(y), float(z), fill((250, 252, 255), 255 * a * min(1, .4 + z / 6)))
def motes(c, t, n=50, a=.5, seed=6, box=(0, 0, W, H), cl=(255, 244, 214)):
    r = np.random.RandomState(seed); x0, y0, x1, y1 = box
    for i in range(n): x = x0 + (r.rand() * (x1 - x0) + 14 * t * (r.rand() - .5) + 20 * math.sin(t * .5 + i)) % (x1 - x0); y = y0 + (r.rand() * (y1 - y0) - 9 * t * r.rand() + 12 * math.sin(t * .4 + i * 2)) % (y1 - y0); c.drawCircle(float(x), float(y), float(1 + 2 * r.rand()), fill(cl, 255 * a * (.35 + .65 * abs(math.sin(t * .8 + i)))))
def cone(c, x, y, ang, L=1500, half=13, cl=(255, 240, 196), a=.42):
    """flashlight beam (screen blend)"""
    p = skia.Path(); u = math.radians(ang); h = math.radians(half); p.moveTo(x, y); p.lineTo(x + L * math.cos(u - h), y + L * math.sin(u - h)); p.lineTo(x + L * math.cos(u + h), y + L * math.sin(u + h)); p.close(); q = skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeRadial(skia.Point(x, y), L, [col(cl, 255 * a), col(cl, 255 * a * .45), col(cl, 0)], [0, .45, 1]), BlendMode=skia.BlendMode.kScreen, MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 14)); c.drawPath(p, q)
def glow(c, x, y, r, cl=(255, 226, 170), a=.5, mode=skia.BlendMode.kScreen): c.drawCircle(x, y, r, skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeRadial(skia.Point(x, y), r, [col(cl, 255 * a), col(cl, 255 * a * .35), col(cl, 0)], [0, .4, 1]), BlendMode=mode))
def darkness(c, holes, a=.86, cl=(8, 10, 18)):
    """the room is black except where light falls: holes = [(x,y,rx,ry,rot,softness)]"""
    c.saveLayer(None, None); c.drawPaint(fill(cl, 255 * a))
    for (x, y, rx, ry, ro, k) in holes: c.save(); c.translate(x, y); c.rotate(ro); c.scale(rx, ry); c.drawCircle(0, 0, 1, skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeRadial(skia.Point(0, 0), 1, [col((0, 0, 0), 255), col((0, 0, 0), 235), col((0, 0, 0), 0)], [0, k, 1]), BlendMode=skia.BlendMode.kDstOut)); c.restore()
    c.restore()
def wash(c, cl, a, mode=skia.BlendMode.kMultiply): c.drawPaint(skia.Paint(Color=col(cl, 255 * a), BlendMode=mode))
def vignette(c, a=.35): c.drawPaint(skia.Paint(Shader=skia.GradientShader.MakeRadial(skia.Point(W / 2, H / 2), 1180, [col((0, 0, 0), 0), col((6, 8, 16), 0), col((6, 8, 16), 255 * a)], [0, .55, 1])))

# ------------------------------------------------------------------ shot
_bgs = {}
class Shot:
    def __init__(s, id, bg=None, dur=None, cam=(960, 540, 1.), tail=.35, grade=None, fade=None, hand=1.):
        s.id, s.dur, s.tail = id, dur, tail; s.cam = Tr(tuple(cam)); s.items = []; s.cues = []; s.end = 0.; s.fadein = s.fadeout = 0.; s.grade = grade; s.handheld = hand; s.shk = []; s.overs = []; s.music = []; s.sub = []
        if bg: s.bg(bg)
    def bg(s, name, z=0., par=1., x=960, y=540, scale=None, flip=False, alpha=1., t0=-9, t1=1e9, blur=0, dx=0., bright=None):
        p = name if name.startswith('/') else f'{ART}/bg/{name}.png'; im = tex(p)[0]; k = scale or max(W / im.width(), H / im.height()) * 1.0
        if par == 1 and not dx and not hasattr(s, 'ext'): s.ext = (x - im.width() * k / 2, y - im.height() * k / 2, x + im.width() * k / 2, y + im.height() * k / 2)
        w, h = im.width(), im.height(); e = 80 / k; key = (p, round(k, 4), alpha, blur, bright); r = 1. if blur < 3 else .5 if blur < 9 else .25
        def d(c, t):                                                         # painted, softened and tinted once; after that it is just a picture
            if not t0 <= t < t1: return
            if key not in _bgs:
                q = skia.Paint(AntiAlias=True); m = skia.Matrix(); m.setTranslate(-w / 2, -h / 2)
                if blur: q.setImageFilter(skia.ImageFilters.Blur(blur / k, blur / k))
                if bright: q.setColorFilter(skia.ColorFilters.Matrix(matrix(bright)))
                R = max(k, 1.) * r if blur else max(1., min(k, 1.35)); sw, sh = math.ceil((w + 2 * e) * R), math.ceil((h + 2 * e) * R); sf = skia.Surface(sw, sh); o = sf.getCanvas(); o.scale(R, R); o.translate(w / 2 + e, h / 2 + e)
                q.setShader(level(p, 0)[0].makeShader(skia.TileMode.kMirror, skia.TileMode.kMirror, LIN, m)); o.drawRect(skia.Rect.MakeLTRB(-w / 2 - e, -h / 2 - e, w / 2 + e, h / 2 + e), q)   # mirrored edge so a camera shake never shows black
                if len(_bgs) > 14: _bgs.pop(next(iter(_bgs)))
                _bgs[key] = (sf.makeImageSnapshot(), R)
            g, R = _bgs[key]; c.save(); c.translate(x + dx * t, y); c.scale((-k if flip else k) / R, k / R); c.drawImage(g, -(w / 2 + e) * R, -(h / 2 + e) * R, LIN, skia.Paint(Alphaf=alpha)); c.restore()
        s.items.append((z, par, d, None)); return s
    def move(s, t, x, y, k, d, e='soft'): s.cam.to(t, (x, y, k), d, e); return s
    def shake(s, t, amp=14, d=.4): s.shk.append((t, amp, d)); return s
    def add(s, a): s.items.append((a.z, a.par, a, a.light)); return a
    def actor(s, char, *q, **k): L = k.pop('light', None); a = Actor(char, *q, **k); a.light = L; a.shot = s; s.items.append([a.z, a.par, a, None]); return a
    def draw(s, z, f, par=1.): s.items.append((z, par, f, None)); return s
    def over(s, f): s.overs.append(f); return s                               # screen space, on top
    def say(s, a, t, id, gain=1., cue=True, bus='V', pan=0.):
        """a = actor or None (off screen); t may be negative to continue a line across the cut"""
        if a is not None: a.says.append((t, id))
        if cue: s.cues.append((t, f'v:{id}', gain, pan, bus))
        d = LIP[id]['dur'] if id in LIP else 1.5; s.end = max(s.end, t + d); return t + d
    def sfx(s, t, name, gain=1., pan=0., bus='S'): s.cues.append((t, name, gain, pan, bus)); return s
    def length(s): return s.dur if s.dur else s.end + s.tail
    def frame(s, t, surf):
        c = surf.getCanvas(); c.restoreToCount(1); c.resetMatrix(); c.clear(0xFF000000); cx, cy, k = s.cam(t); hh = s.handheld; cx += n1(t, 1.3, .23) * 5 * hh; cy += n1(t, 4.1, .27) * 4 * hh; ro = n1(t, 8.8, .19) * .12 * hh
        if hasattr(s, 'ext'):                                                 # keep the frame inside the painting
            x0, y0, x1, y1 = s.ext; k = max(k, 1.012, W / (x1 - x0) * 1.012, H / (y1 - y0) * 1.012); hw, h2 = 960 / k + 3, 540 / k + 3; cx = min(max(cx, x0 + hw), x1 - hw) if x1 - x0 > 2 * hw else (x0 + x1) / 2; cy = min(max(cy, y0 + h2), y1 - h2) if y1 - y0 > 2 * h2 else (y0 + y1) / 2
        for a, am, d in s.shk:
            u = (t - a) / d
            if 0 <= u < 1: g = am * (1 - u) ** 2; cx += n1(t, 2, 19) * g; cy += n1(t, 5, 21) * g
        for z, par, f, _ in sorted(s.items, key=lambda q: q[0]):
            M = skia.Matrix(); kk = 1 + (k - 1) * (par if par < 1 else 1) if par <= 1 else k * (1 + (par - 1) * .35 * (k - 1) / max(k, 1)); M.setTranslate(-960 - (cx - 960) * par, -540 - (cy - 540) * par); M.postScale(kk, kk); M.postRotate(ro); M.postTranslate(960, 540)
            if isinstance(f, Actor):
                a = f.a(t)
                if a <= .003: continue
                if f.light: lit(c, lambda o: f.paint(o, t), M, f.light, t)
                else: c.save(); c.concat(M); a < 1 and c.saveLayerAlpha(None, int(255 * a)); f.paint(c, t); a < 1 and c.restore(); c.restore()
            else: c.save(); c.concat(M); f(c, t); c.restore()
        for f in s.overs: c.save(); f(c, t); c.restore()
        if s.grade: s.grade(c, t)
        D = s.length(); v = 1.
        if s.fadein: v = min(v, t / s.fadein)
        if s.fadeout: v = min(v, (D - t) / s.fadeout)
        if v < 1: c.drawPaint(fill((0, 0, 0), 255 * (1 - max(v, 0) ** .8)))
        return surf
