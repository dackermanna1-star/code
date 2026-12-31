"""NOBODY MISSING rig: art-textured meshes (2.5D head turns, ribbon limbs with real joints) + vector faces and hands in the same ink line."""
import skia, numpy as np, math, json, functools, os
R = '/tmp/claude-0/s/580219458783/scratchpad/derry'; ART = os.environ.get('DERRY_ART', f'{R}/art')
SMP = skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear)
INKC = (30, 20, 20)
_op = skia.Op
def Op(a, b, op):
    """skia's path union very rarely gives up on nearly touching curves: nudge by a few hundredths of a pixel and try again"""
    for e in (0, .03, -.05, .11, -.17):
        try:
            q = b
            if e: q = skia.Path(b); q.offset(e, -.7 * e)
            return _op(a, q, op)
        except RuntimeError: pass
    if op == skia.kUnion_PathOp: q = skia.Path(a); q.addPath(b); return q
    return a
skia.Op = Op

col = lambda c, a=255: skia.Color(int(c[0]), int(c[1]), int(c[2]), int(a))
def fill(c, a=255, **k): return skia.Paint(Color=col(c, a), AntiAlias=True, **k)
def line(w, c=INKC, a=255): return skia.Paint(Color=col(c, a), AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=float(w), StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join)
smooth = lambda u: (lambda v: v * v * (3 - 2 * v))(np.clip(u, 0., 1.))
lerp = lambda a, b, u: a + (b - a) * u

@functools.lru_cache(maxsize=80)
def tex(path):
    im = skia.Image.open(path)
    if im is None: raise FileNotFoundError(path)
    _src[im.uniqueID()] = path
    return im, im.makeShader(skia.TileMode.kClamp, skia.TileMode.kClamp, SMP)
@functools.lru_cache(maxsize=30)
def gridindex(nx, ny):
    I = []
    for j in range(ny):
        for i in range(nx): a = j * (nx + 1) + i; I += [a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1]
    return I
def pts(a): return [skia.Point(x, y) for x, y in np.asarray(a, float).tolist()]
@functools.lru_cache(maxsize=60)
def gridtex(x0, y0, x1, y1, nx, ny):
    u, v = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(y0, y1, ny + 1)); g = np.stack([u.ravel(), v.ravel()], 1); return g, pts(g)
@functools.lru_cache(maxsize=200)
def solid(path):                                                            # integral image of "is anything painted here", at 1/8 size
    im = tex(path)[0]; a = im.toarray(colorType=skia.kRGBA_8888_ColorType)[..., 3] > 0; h, w = a.shape; b = np.zeros((-(-h // 8), -(-w // 8)), bool); a = np.pad(a, ((0, b.shape[0] * 8 - h), (0, b.shape[1] * 8 - w))); b = a.reshape(b.shape[0], 8, b.shape[1], 8).any((1, 3)); return np.pad(b.astype(np.int32), ((1, 0), (1, 0))).cumsum(0).cumsum(1)
_keep = {}; _span = {}
def painted(path, src, nx, ny):
    """triangles whose cell holds any paint: skipping the empty ones is most of the drawing time"""
    k = (path, nx, ny, len(src)) + tuple((round(q.x(), 1), round(q.y(), 1)) for q in (src[0], src[nx], src[len(src) // 2], src[-1]))
    if k not in _keep:
        I = solid(path); g = np.array([(q.x(), q.y()) for q in src]).reshape(ny + 1, nx + 1, 2); C = np.stack([g[:-1, :-1], g[:-1, 1:], g[1:, :-1], g[1:, 1:]]); lo = np.floor((C.min(0) - 12) / 8).astype(int); hi = np.ceil((C.max(0) + 12) / 8).astype(int); H, Wd = I.shape[0] - 1, I.shape[1] - 1
        x0, y0 = lo[..., 0].clip(0, Wd - 1), lo[..., 1].clip(0, H - 1); x1, y1 = hi[..., 0].clip(1, Wd), hi[..., 1].clip(1, H); on = (I[y1, x1] - I[y0, x1] - I[y1, x0] + I[y0, x0]) > 0; F = np.array(gridindex(nx, ny)).reshape(ny * nx, 6); _keep[k] = F[on.ravel()].ravel().tolist()
    return _keep[k]
# Skia's own mip chain is rebuilt on every draw here (its cache is tiny), so half-octave copies are made once and the nearest larger one is used.
LIN = skia.SamplingOptions(skia.FilterMode.kLinear); _lv = {}; _src = {}
def level(path, i):
    k = (path, i)
    if k not in _lv:
        im = skia.Image.open(path); w, h = im.width(), im.height(); a = np.empty((h, w, 4), np.uint8); im.readPixels(skia.ImageInfo.Make(w, h, skia.kBGRA_8888_ColorType, skia.kPremul_AlphaType), a, w * 4, 0, 0)
        if i: import cv2; a = cv2.resize(a, (max(1, round(w * 2 ** (-i / 2))), max(1, round(h * 2 ** (-i / 2)))), interpolation=cv2.INTER_AREA)
        q = skia.Image.fromarray(np.ascontiguousarray(a), colorType=skia.kBGRA_8888_ColorType, alphaType=skia.kPremul_AlphaType, copy=True) if _FA else skia.Image.MakeRasterData(skia.ImageInfo.Make(a.shape[1], a.shape[0], skia.kBGRA_8888_ColorType, skia.kPremul_AlphaType), skia.Data.MakeWithCopy(a.tobytes()), a.shape[1] * 4)
        if len(_lv) > 90: _lv.pop(next(iter(_lv)))
        P = skia.Paint(); P.setShader(q.makeShader(skia.TileMode.kClamp, skia.TileMode.kClamp, LIN, skia.Matrix.Scale(w / a.shape[1], h / a.shape[0]))); _lv[k] = (q, P, w / a.shape[1], h / a.shape[0])   # setShader copies the whole picture, so it happens once
    return _lv[k]
_FA = True; _at = {}
def pick(key, scale):
    """level for a drawing scale; sticky, so a slow push-in never pops between two copies"""
    i = _at.get(key)
    if i is None or not .5 <= scale * 2 ** (i / 2) <= 1.3: i = _at[key] = int(np.clip(np.floor(-2 * np.log2(max(scale, 1e-3)) + 1e-6), 0, 9))
    return i
def mesh(c, path, dst, src, nx, ny):
    ix = painted(path, src, nx, ny)
    if not ix: return
    d = np.asarray(dst, float); e = _span.get(id(src)) if len(src) > 200 else None
    if e is None: g = np.array([(q.x(), q.y()) for q in src]); e = (float(np.abs(np.diff(g[:nx + 1], axis=0)).sum() + np.abs(np.diff(g[::nx + 1], axis=0)).sum())); len(src) > 200 and _span.__setitem__(id(src), e)
    m = c.getTotalMatrix(); k = math.sqrt(abs(m.getScaleX() * m.getScaleY() - m.getSkewX() * m.getSkewY())); f = float(np.linalg.norm(np.diff(d[:nx + 1], axis=0), axis=1).sum() + np.linalg.norm(np.diff(d[::nx + 1], axis=0), axis=1).sum()) / max(e, 1e-6)
    p = level(path, pick(path, k * f))[1]
    ix and c.drawVertices(skia.Vertices(skia.Vertices.kTriangles_VertexMode, pts(dst), src, None, ix), p, skia.BlendMode.kSrcOver)

# ------------------------------------------------------------------ smooth paths
def spline(P, closed=False, k=.5):
    """Catmull-Rom path through points"""
    P = [np.asarray(p, float) for p in P]; n = len(P); q = skia.Path(); q.moveTo(*map(float, P[0]))
    for i in range(n if closed else n - 1):
        a = P[(i - 1) % n] if closed or i > 0 else P[i]; b = P[i]; d = P[(i + 1) % n]; e = P[(i + 2) % n] if closed or i + 2 < n else d
        c1 = b + (d - a) * k / 3 * 1.0; c2 = d - (e - b) * k / 3 * 1.0; q.cubicTo(*map(float, (*c1, *c2, *d)))
    if closed: q.close()
    return q
def taper(P, w, tip=.25, tail=.25, n=26):
    """ink stroke with thick-thin line, returned as filled path"""
    P = np.asarray(P, float); t = np.linspace(0, len(P) - 1, n); Q = []
    for u in t:
        i = min(int(u), len(P) - 2); f = u - i; a = P[max(i - 1, 0)]; b = P[i]; c = P[i + 1]; d = P[min(i + 2, len(P) - 1)]
        Q.append(.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f ** 3))
    Q = np.array(Q); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-6; N = np.stack([-T[:, 1], T[:, 0]], 1)
    s = np.linspace(0, 1, n); W = w * .5 * np.minimum(lerp(tip, 1, smooth(s * 3)), lerp(tail, 1, smooth((1 - s) * 3))); A = Q + N * W[:, None]; B = (Q - N * W[:, None])[::-1]
    p = skia.Path(); p.addPoly(pts(np.vstack([A, B])), True); return p

# ------------------------------------------------------------------ expressions
BASE = dict(bi=0., bo=0., bc=0., lt=.0, lb=.0, pup=1., smile=0., skew=0., mw=1., open=0., rnd=0., tu=0., tl=0., tg=0., gx=0., gy=0., squint=0., eyes=1., sweat=0., blush=0.)
EXPR = dict(
 neutral=dict(lt=.12), smile=dict(smile=.7, bi=.1, bo=.15, lb=.18, lt=.08), grin=dict(smile=1., open=.35, tu=1, bi=.25, bo=.3, lb=.25, mw=1.15), warm=dict(smile=.55, bi=.12, bo=-.05, lb=.22, lt=.18),
 deadpan=dict(lt=.38, bi=-.12, bo=-.08, smile=-.08, mw=.85), skeptic=dict(lt=.3, bi=-.2, bo=.25, skew=.6, smile=-.15, mw=.85), smug=dict(lt=.3, lb=.15, bi=-.1, bo=.25, smile=.55, skew=.7),
 worried=dict(bi=.55, bo=-.3, lt=.05, smile=-.35, mw=.85), scared=dict(bi=.75, bo=.05, lt=-.08, pup=.62, smile=-.5, mw=.9, eyes=1.09), shock=dict(bi=.85, bo=.85, lt=-.12, pup=.5, eyes=1.16, open=.35, rnd=.6, mw=.7),
 angry=dict(bi=-.6, bo=.35, lt=.22, lb=.12, smile=-.45, mw=.95), sad=dict(bi=.6, bo=-.35, lt=.3, smile=-.6, mw=.85), hollow=dict(bi=.25, bo=-.1, lt=.24, pup=.8, smile=-.2, mw=.8), sleepy=dict(lt=.48, bi=.05, bo=.0, smile=.08), think=dict(bi=-.15, bo=.2, lt=.18, smile=-.1, skew=-.5, mw=.75),
 disgust=dict(bi=-.45, bo=.1, lt=.35, lb=.35, smile=-.5, skew=.6), blank=dict(lt=.02, pup=.9, smile=0., mw=.8), tender=dict(bi=.3, bo=-.1, lt=.22, lb=.18, smile=.35))
def expr(*mix):
    """expr(('sad',.6),('neutral',.4)) or expr('sad')"""
    o = dict(BASE)
    for m in mix:
        n, w = (m, 1.) if isinstance(m, str) else m
        for k, v in EXPR[n].items(): o[k] += (v - BASE[k]) * w
    return o

# ------------------------------------------------------------------ head
class Head:
    def __init__(s, name):
        s.d = json.load(open(f'{ART}/rig/{name}.json')); s.path = f'{ART}/rig/{name}.png'; d = s.d; s.w, s.h = tex(s.path)[0].width(), tex(s.path)[0].height()
        s.c = np.array(d['c'], float); s.r = np.array(d['r'], float); s.my = d['mouth']['c'][1] if d.get('mouth') else s.c[1] + s.r[1] * .5; s.chin = d.get('chin', s.c[1] + s.r[1]); s.hy = d.get('hair_y', s.c[1]); s.lw = d.get('lw', 10.)
    def map(s, P, st):
        """2.5D turn, jaw drop, hair follow-through: texture space -> head space"""
        P = np.asarray(P, float).reshape(-1, 2); n = (P - s.c) / s.r; r2 = (n ** 2).sum(1); r = np.sqrt(r2); z = .5 + .5 * np.cos(math.pi * np.minimum(r / 1.15, 1)) - .34 * smooth((r - 1.0) / .95)   # no steep edge, so the drawn face outline keeps its thickness
        yaw, pit = st.get('yaw', 0.), st.get('pitch', 0.); o = P.copy()
        o[:, 0] += yaw * s.r[0] * .43 * z - abs(yaw) * n[:, 0] * s.r[0] * .03; o[:, 1] += pit * s.r[1] * .33 * z - abs(pit) * n[:, 1] * s.r[1] * .02
        jaw = st.get('jaw', 0.) * s.r[1] * .13; u = smooth((P[:, 1] - s.my) / max(s.chin - s.my, 1)); o[:, 1] += jaw * u * np.clip(1.15 - (np.abs(n[:, 0]) / .95) ** 4, 0, 1) * np.clip(1 - (P[:, 1] - s.chin) / (s.r[1] * .5), 0, 1)
        q = np.clip((P[:, 1] - s.hy) / (s.h - s.hy), 0, 1) ** 1.4 * np.clip((np.abs(n[:, 0]) - .55) / .4, 0, 1); q2 = np.clip((s.c[1] - s.r[1] * .75 - P[:, 1]) / (s.r[1] * .6), 0, 1)
        sw = st.get('sway', 0.); lift = st.get('lift', 0.); t = st.get('wt', 0.)
        o[:, 0] += q * (sw + st.get('wind', 0.) * (np.sin(t * 2.1 + P[:, 1] * .012 + n[:, 0] * 1.3) * .6 + .5)) * s.r[0] + q2 * sw * .3 * s.r[0]; o[:, 1] += q * lift * s.r[1]
        return o
    def draw(s, c, st):
        """canvas already in head-texture space"""
        g, src = gridtex(0, 0, s.w, s.h, 26, 26); mesh(c, s.path, s.map(g, st), src, 26, 26)
        if s.d.get('eyes'): s.face(c, st)
    def local(s, p, st, e=20.):
        q = s.map([p, (p[0] - e, p[1]), (p[0] + e, p[1]), (p[0], p[1] - e), (p[0], p[1] + e)], st); return q[0], np.linalg.norm(q[2] - q[1]) / (2 * e), np.linalg.norm(q[4] - q[3]) / (2 * e), math.atan2(q[2][1] - q[1][1], q[2][0] - q[1][0])
    def face(s, c, st):
        e = {**BASE, **st.get('e', {})}; skin = s.d['skin']; lid = s.d.get('lid', [v * .93 for v in skin]); lw = s.lw
        for k, E in enumerate(s.d['eyes']): s.eye(c, st, e, E, k, skin, lid, lw)
        for k, B in enumerate(s.d.get('brows', [])): s.brow(c, st, e, B, k)
        G = s.d.get('glasses')
        if G:
            q = [s.local(p, st) for p in G['c']]
            for (p, sx, sy, a), r in zip(q, G['r']): R_ = skia.Rect.MakeLTRB(p[0] - r * sx, p[1] - r * sy, p[0] + r * sx, p[1] + r * sy); c.drawArc(skia.Rect.MakeLTRB(p[0] - r * sx * .74, p[1] - r * sy * .74, p[0] + r * sx * .74, p[1] + r * sy * .74), 200, 48, False, line(G['lw'] * .5, (255, 255, 255), 150)); c.drawOval(R_, line(G['lw']))
            for P_ in [G['bridge']] + G['arms']: c.drawPath(taper(np.array([s.local(p, st)[0] for p in P_]), G['lw'], 1., 1.), fill(INKC))
        if s.d.get('mouth'): s.mouth(c, st, e, s.d['mouth'], lw)
    def eye(s, c, st, e, E, k, skin, lid, lw):
        (x, y), sx, sy, a = s.local(E['c'], st); sc = e['eyes']; rx, ry = E['r'][0] * sc, E['r'][1] * sc; bl = st.get('blink', 0.); lt = lerp(e['lt'] + e['squint'] * .4, 1., bl); lb = lerp(e['lb'] + e['squint'] * .35, .12, bl)
        rx *= 1 + .05 * bl; o = E.get('o', k * 2 - 1)                        # o: outer side
        c.save(); c.translate(x, y); c.rotate(math.degrees(a) + E.get('tilt', 0)); c.scale(sx, sy)
        oval = skia.Path(); oval.addOval(skia.Rect.MakeLTRB(-rx, -ry, rx, ry)); W = E.get('white', (252, 250, 246))
        c.save(); c.clipPath(oval, skia.ClipOp.kIntersect, True); c.drawPath(oval, fill(W)); c.drawOval(skia.Rect.MakeLTRB(-rx * 1.2, -ry * 1.75, rx * 1.2, -ry * .62), fill((120, 110, 120), 46))
        pr = E['p'] * e['pup']; gx = e['gx'] + st.get('gx', 0.); gy = e['gy'] + st.get('gy', 0.); m = math.hypot(gx, gy); f = 1 / max(1., m); px = gx * f * (rx - pr * .72); py = gy * f * (ry - pr * .72)
        c.drawOval(skia.Rect.MakeLTRB(px - pr * .97, py - pr * 1.04, px + pr * .97, py + pr * 1.04), fill((20, 14, 16))); c.drawCircle(px - pr * .3, py - pr * .38, pr * .24, fill((255, 255, 255), 235))
        top = lerp(-ry * 1.05, ry * .72, max(lt, 0)); ang = (e['bi'] - e['bo']) * .22 * o * -1        # lids: outer corner drops when sad, inner when angry
        q = skia.Path(); lx = rx * 1.3; cv = ry * .5 * (1 - 1.55 * min(max(lt, 0), 1)); yl = top + ang * -lx * .5; yr = top + ang * lx * .5
        q.moveTo(-lx, -ry * 2); q.lineTo(-lx, yl + cv * .7); q.quadTo(0, top - cv, lx, yr + cv * .7); q.lineTo(lx, -ry * 2); q.close(); show = lt > .03
        if show: c.drawPath(q, fill(lid))
        if lb > .02:
            by = lerp(ry * 1.05, -ry * .1, lb); b = skia.Path(); b.moveTo(-lx, ry * 2); b.lineTo(-lx, by + ry * .3); b.quadTo(0, by - ry * .32, lx, by + ry * .3); b.lineTo(lx, ry * 2); b.close(); c.drawPath(b, fill(skin)); r = skia.Path(); r.moveTo(-lx, by + ry * .3); r.quadTo(0, by - ry * .32, lx, by + ry * .3); c.drawPath(r, line(lw * .62))
        if show: r = skia.Path(); r.moveTo(-lx, yl + cv * .7); r.quadTo(0, top - cv, lx, yr + cv * .7); c.drawPath(r, line(lw * 1.25))
        c.restore()
        if bl < .86:                                                         # rim: heavy on top, light at the bottom like the reference
            A = np.linspace(math.pi * 1.0, math.pi * 2.0, 9); c.drawPath(taper(np.stack([np.cos(A) * rx, np.sin(A) * ry], 1), lw * 1.75, .5, .5), fill(INKC)); B = np.linspace(math.pi * .1, math.pi * .9, 7); c.drawPath(taper(np.stack([np.cos(B) * rx, np.sin(B) * ry], 1), lw * .85, .2, .2), fill(INKC))
            for sg in (0, 1): B2 = np.linspace(math.pi * (1 - sg) , math.pi * (.82 if not sg else .18), 4) if not sg else np.linspace(0, math.pi * .18, 4); c.drawPath(taper(np.stack([np.cos(B2) * rx, np.sin(B2) * ry], 1), lw * .7, .9, .3), fill(INKC))
        else: c.drawPath(taper([(-rx, ry * .5), (0, ry * .8), (rx, ry * .5)], lw * 1.5, .4, .4), fill(INKC))
        if E.get('lash'):
            for j, (th, ln) in enumerate(((-.62, .34), (-.36, .4), (-.1, .32))[:E['lash']]):
                yy = lerp(0, ry * .62, bl); r0 = np.array([math.cos(th) * rx * o, math.sin(th) * ry * (1 - bl * .9) + yy]); dr = np.array([math.cos(th * .8 + .12 * (1 - bl)) * o, math.sin(th * .8) * (1 - bl) + .35 * bl]); r1 = r0 + dr * rx * ln; c.drawPath(taper([r0 - dr * 2, (r0 + r1) / 2 + np.array([0, rx * .03]), r1], lw * 1.05, 1., .1, 12), fill(INKC))
        c.restore()
        if E.get('crease', 1) and bl < .5: A = np.linspace(math.pi * 1.22, math.pi * 1.72, 5); q = np.stack([x + np.cos(A) * rx * 1.12 * sx, y + np.sin(A) * ry * 1.3 * sy], 1); c.drawPath(taper(q, lw * .55, .1, .1), fill(INKC, 150))
    def brow(s, c, st, e, B, k):
        (x, y), sx, sy, a = s.local(B['c'], st); o = B.get('o', k * 2 - 1); w = B['w'] * sx; h = B.get('h', w * .3); sk = e['skew'] * (1 if k else -1) * .35
        yi = -h * (e['bi'] + max(sk, 0) * .8) * 1.15; yo = -h * (e['bo'] + sk) * 1.15 + st.get('blink', 0) * h * .12; a0 = B.get('arch', .5) * h * (1 + e['bc']); P = np.array([(-o * w * .5, yi + h * .1), (-o * w * .12, lerp(yi, yo, .4) - a0 * .5), (o * w * .22, lerp(yi, yo, .75) - a0 * .55), (o * w * .52, yo + a0 * .42)])
        ca, sa = math.cos(a), math.sin(a); P = P @ np.array([[ca, sa], [-sa, ca]]) + (x, y); th = B.get('th', w * .2)
        c.drawPath(taper(P, th + s.lw * 1.5, .75, .3), fill(INKC)); c.drawPath(taper(P * .985 + P.mean(0) * .015, th, .8, .12), fill(B['col']))
    def mouth(s, c, st, e, M, lw):
        (x, y), sx, sy, a = s.local(M['c'], st); m = st.get('m', {}); op = max(0., e['open'] * (1 - m.get('talk', 0)) + m.get('open', 0.)); rd = min(1., e['rnd'] * (1 - m.get('talk', 0)) + m.get('rnd', 0.)); tu = max(e['tu'] * (1 - m.get('talk', 0)), m.get('tu', 0.)); tl = m.get('tl', e['tl']); tg = m.get('tg', e['tg']); tuck = m.get('tuck', 0.)
        w = M['w'] * .5 * e['mw'] * (1 + .16 * max(e['smile'], 0)) * m.get('w', 1.) * lerp(1, .5, rd); H = M['w'] * .52 * op; sm = e['smile'] * M['w'] * .13 * (1 - .6 * rd); sk = e['skew'] * M['w'] * .05; base = M.get('smile', 0.) * M['w'] * .1
        c.save(); c.translate(x, y); c.rotate(math.degrees(a) + M.get('tilt', 0)); c.scale(sx, sy)
        L = np.array([-w, -sm - base - sk]); Rr = np.array([w, -sm - base + sk]); up = -H * .28 + sm * .35; lo = H * .82 + sm * .42; up -= tuck * 0
        if H < lw * 1.1:                                                     # closed line, bowed by mood, pressed on m/b/p
            pr = m.get('press', 0.); P = [L, (L[0] * .45, up * .6 + sm * .5 + pr * 1.5), (Rr[0] * .45, up * .6 + sm * .5 + pr * 1.5), Rr]; c.drawPath(taper(P, lw * (1.15 + .5 * pr), .35, .35), fill(INKC))
        else:
            k = lerp(.52, .78, rd); q = skia.Path(); q.moveTo(*L.tolist()); q.cubicTo(-w * k, up * 1.25, w * k, up * 1.25, *Rr.tolist()); q.cubicTo(w * lerp(.86, 1.02, rd), lo * 1.28, -w * lerp(.86, 1.02, rd), lo * 1.28, *L.tolist()); q.close()
            c.save(); c.clipPath(q, skia.ClipOp.kIntersect, True); c.drawPaint(fill(M.get('in', (62, 18, 24))))
            if tg > -1: ty = lerp(lo * 1.0, lo * .25, .35 + .5 * tg); c.drawOval(skia.Rect.MakeLTRB(-w * .62, ty - H * .12, w * .66, ty + H * 1.2), fill((186, 92, 96)))
            if tu > .02: h = min(H * .42, M['w'] * .11) * tu; t = skia.Path(); t.moveTo(L[0], L[1] - lw * 3); t.lineTo(*L.tolist()); t.cubicTo(-w * k, up * 1.25 + h * 1.5, w * k, up * 1.25 + h * 1.5, *Rr.tolist()); t.lineTo(Rr[0], Rr[1] - H - lw * 3); t.lineTo(L[0], L[1] - H - lw * 3); t.close(); c.drawPath(t, fill((250, 246, 238)))
            if tl > .02: h = min(H * .3, M['w'] * .08) * tl; c.drawOval(skia.Rect.MakeLTRB(-w * .7, lo * .98 - h * 1.1, w * .7, lo * 1.3), fill((240, 234, 226)))
            c.restore(); c.drawPath(q, line(lw * 1.0)); c.drawPath(taper([L, (-w * .5, lerp(L[1], up, .85)), (0, up * .96), (w * .5, lerp(Rr[1], up, .85)), Rr], lw * 1.35, .5, .5), fill(INKC))
        if M.get('dimple', 1) and e['smile'] > .3:
            for sg, p in ((-1, L), (1, Rr)): c.drawPath(taper([p + (sg * lw * .3, -lw * 1.4), p + (sg * lw * .9, 0), p + (sg * lw * .2, lw * 1.2)], lw * .8, .1, .3, 10), fill(INKC))
        if M.get('lip', 1): d = (lo if H >= lw * 1.1 else 0) + M['w'] * .2; c.drawPath(taper([(-w * .28, d), (0, d + lw * .5), (w * .28, d)], lw * .6, .1, .1, 10), fill(INKC, 170))
        c.restore()

# ------------------------------------------------------------------ limbs
def ik(a, t, l1, l2, bend=1):
    a = np.asarray(a, float); t = np.asarray(t, float); d = t - a; D = np.linalg.norm(d); D2 = min(max(D, abs(l1 - l2) + 1e-3), (l1 + l2) * .9995); u = d / (D + 1e-9); ca = (l1 * l1 + D2 * D2 - l2 * l2) / (2 * l1 * D2); h = l1 * math.sqrt(max(0, 1 - ca * ca)); e = a + u * l1 * ca + np.array([-u[1], u[0]]) * h * bend; return e, a + u * D2
def curve(A, B, C, n, cap0, cap1, rad):
    """points + normals along a 2-bone chain with a rounded joint"""
    A, B, C = (np.asarray(p, float) for p in (A, B, C)); l1, l2 = np.linalg.norm(B - A), np.linalg.norm(C - B); u1, u2 = (B - A) / l1, (C - B) / l2; L = l1 + l2; s = np.linspace(-cap0, L + cap1, n + 1); r = min(rad, l1 * .8, l2 * .8); P = np.where((s < l1)[:, None], A + u1 * s[:, None], B + u2 * (s - l1)[:, None]); w = (s - (l1 - r)) / (2 * r); k = (w > 0) & (w < 1); q = w[k][:, None]
    P[k] = (1 - q) ** 2 * (B - u1 * r) + 2 * q * (1 - q) * B + q * q * (B + u2 * r); w = np.clip(w, 0, 1)[:, None]; T = u1 * (1 - w) + u2 * w; T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; return P, np.stack([-T[:, 1], T[:, 0]], 1)
def ribbon(c, path, src, dst, hw, cap0=0, cap1=0, n=26, rad=60, scale=1.):
    """bend an art limb: src/dst = (A,B,C); hw = half width in texture px"""
    a, na = curve(*src, n, cap0, cap1, rad); b, nb = curve(*dst, n, cap0 * scale, cap1 * scale, rad * scale); D = np.linspace(-hw, hw, 5); S = (a[:, None] + na[:, None] * D[None, :, None]).reshape(-1, 2); T = (b[:, None] + nb[:, None] * D[None, :, None] * scale).reshape(-1, 2); mesh(c, path, T, pts(S), 4, n)

# ------------------------------------------------------------------ hands: one unioned outline, fingers individually posable
# finger = (spread deg, curl 0..1, length mult); order thumb, index, middle, ring, little
HAND = dict(
 relax=[(-27, .42, .98), (-7, .38, 1), (-2, .46, 1), (3, .54, 1), (8, .6, 1)], open=[(-62, .05, 1), (-17, .03, 1), (-4, 0, 1), (9, .03, 1), (24, .06, 1)], spread=[(-74, 0, 1), (-26, 0, 1), (-6, 0, 1), (15, 0, 1), (36, 0, 1)],
 fist=[(-10, .8, .9), (-8, 1, 1), (-2, 1, 1), (4, 1, 1), (10, 1, 1)], point=[(-14, .75, .9), (-6, 0, 1.05), (0, 1, 1), (5, 1, 1), (10, 1, 1)], hold=[(-34, .3, 1), (-8, .72, 1), (-2, .74, 1), (4, .76, 1), (10, .8, 1)], flat=[(-30, .2, 1), (-4, .05, 1), (0, .03, 1), (4, .05, 1), (9, .1, 1)], pinch=[(-26, .3, 1.05), (-16, .45, 1), (-2, .7, 1), (6, .8, 1), (13, .85, 1)], shrug=[(-70, .1, 1), (-22, .12, 1), (-5, .08, 1), (11, .12, 1), (30, .2, 1)])
def handmix(a, b, u): return [tuple(lerp(p, q, u) for p, q in zip(x, y)) for x, y in zip(HAND[a] if isinstance(a, str) else a, HAND[b] if isinstance(b, str) else b)]
def cap(p, q, w0, w1):
    p, q = np.asarray(p, float), np.asarray(q, float); d = q - p; L = np.linalg.norm(d) + 1e-6; d /= L; n = np.array([-d[1], d[0]]); o = skia.Path(); o.addPoly(pts([p + n * w0, q + n * w1, q - n * w1, p - n * w0]), True); a = skia.Path(); a.addCircle(*p.tolist(), float(w0)); b = skia.Path(); b.addCircle(*q.tolist(), float(w1)); return skia.Op(skia.Op(o, a, skia.kUnion_PathOp), b, skia.kUnion_PathOp)
@functools.lru_cache(maxsize=800)
def handpath(key, side, back):
    F = key; pal = skia.Path(); pal.addRoundRect(skia.Rect.MakeLTRB(-25, 4, 25, 58), 19, 17); body = skia.Op(pal, cap((0, -16), (0, 14), 17, 21), skia.kUnion_PathOp); L = []; base = [(-17, 22), (-17.5, 52), (-6, 57), (6, 56), (17, 50)]; ln = [(23, 17), (25, 21), (28, 23), (26, 21), (20, 16)]; wd = [9.2, 7.6, 7.8, 7.5, 6.8]
    for i, (sp, cu, m) in enumerate(F):
        b = np.array(base[i], float); a1 = math.radians(sp); d1 = np.array([math.sin(a1), math.cos(a1)]); short = 1 - .62 * cu if i else 1 - .25 * cu; k1 = b + d1 * ln[i][0] * m * short; a2 = a1 + (math.radians(38) * cu * 1.6 if i == 0 else math.radians(9 * cu)); d2 = np.array([math.sin(a2), math.cos(a2)]); k2 = k1 + d2 * ln[i][1] * m * (1 - 1.05 * cu if i else 1 - .3 * cu); f = skia.Op(cap(b, k1, wd[i], wd[i] * .97), cap(k1, k2, wd[i] * .97, wd[i] * .86), skia.kUnion_PathOp); body = skia.Op(body, f, skia.kUnion_PathOp); L.append((b, k1, k2, a1, wd[i], cu))
    return body, L
SLEEVE = dict(denim=((82, 128, 182), (196, 196, 170)), navy=((62, 88, 134), None), rain=((240, 214, 52), None), gus=((150, 98, 58), None), mom=((238, 226, 204), None))
def forearm(c, at, ang, scale, kind, lw=6., L=330, k=1.):
    """sleeve for insert shots: from the wrist back out of frame"""
    cl, st = SLEEVE[kind]; cl = [v * k for v in cl]; dk = [v * .78 for v in cl]; c.save(); c.translate(float(at[0]), float(at[1])); c.rotate(float(-ang)); c.scale(scale, scale); lw = lw / scale
    p = spline([(-30, -2), (-33, -40), (-39, -120), (-46, -L), (46, -L), (41, -120), (34, -40), (30, -2)], True, .5); c.drawPath(p, fill(cl)); c.save(); c.clipPath(p, skia.ClipOp.kIntersect, True); c.drawPath(taper([(26, 10), (24, -60), (30, -150), (34, -L)], 26, 1, 1), fill(dk, 150))
    for y, x0, x1 in ((-74, -40, 4), (-104, -6, 36), (-140, -42, -4)): c.drawPath(taper([(x0, y), ((x0 + x1) / 2, y + 9), (x1, y + 4)], lw * .8, .2, .2, 12), fill(INKC))
    c.drawPath(taper([(-36, -30), (0, -25), (36, -30)], lw * .8, .9, .9, 12), fill(INKC))
    if st: [c.drawPath(taper([(-36, y), (0, y + 5), (36, y)], 1.1, .9, .9, 12), fill(st)) for y in (-8, -25.5)]
    c.restore(); c.drawPath(p, line(lw)); c.restore()
def thumb(c, at, ang, side, scale, skin, lw=5.5, a=None):
    """the thumb alone, laid over whatever the hand is holding"""
    c.save(); c.translate(float(at[0]), float(at[1])); c.rotate(float(-ang)); c.scale(scale * side, scale); lw = lw / scale; b, k1, k2 = np.array([-14., 30.]), np.array([-37., 47.]), np.array([-58., 56.]); f = skia.Op(cap(b, k1, 11, 10), cap(k1, k2, 10, 8.6), skia.kUnion_PathOp); c.drawPath(f, fill(skin)); n = np.array([-.4, .92])
    c.drawPath(taper([b + n * 11 + (4, 4), k1 + n * 10.2, k2 + n * 8.6, k2 + (-8.8, -3), k2 - n * 8.8, k1 - n * 10, b - n * 11], lw * 1.1, .6, .6, 30), fill(INKC)); q = spline([k2 + (2, -4.6), k2 + (-4.6, -3), k2 + (-5, 3), k2 + (1, 3.4)], True, .8); c.drawPath(q, fill([min(255, v * 1.05) for v in skin])); c.drawPath(q, line(lw * .5)); c.restore()
def grips(c, paper, hands, skin, kind, lw=5.5, k=1.):
    """hands = [(wrist, angle, side, scale)]: fingers go behind the paper, thumbs in front"""
    for at, a, sd, sc in hands: hand(c, at, a, 'flat', sd, sc, skin, lw, sleeve=kind, sk=k)
    paper()
    for at, a, sd, sc in hands: thumb(c, at, a, sd, sc, skin, lw)
def hand(c, at, ang, pose='relax', side=1, scale=1., skin=(245, 208, 180), lw=4., bandaid=False, nails=False, sleeve=None, sk=1.):
    if sleeve: hand(c, at, ang, pose, side, scale, skin, lw, bandaid, nails); forearm(c, at, ang, scale, sleeve, lw, k=sk); return
    """at = wrist; ang = direction of the fingers in degrees (0 = down); side=1: thumb on the viewer's left"""
    F = tuple(tuple(round(v, 2) for v in f) for f in (HAND[pose] if isinstance(pose, str) else pose)); p, L = handpath(F, 1, False)
    c.save(); c.translate(float(at[0]), float(at[1])); c.rotate(float(-ang)); c.scale(scale * side, scale); lw = lw / scale; sh = [v * .87 for v in skin]
    c.drawPath(p, fill(skin)); c.save(); c.clipPath(p, skia.ClipOp.kIntersect, True); g = skia.GradientShader.MakeLinear([skia.Point(-20, 0), skia.Point(34, 20)], [col(sh, 0), col(sh, 0), col(sh, 210)], [0, .55, 1]); c.drawPaint(skia.Paint(Shader=g)); c.restore(); c.drawPath(p, line(lw))
    for i in range(1, 5):                                                    # creases between fingers
        b, k1, k2, a, w, cu = L[i]
        if i > 1: n = np.array([-math.cos(a), math.sin(a)]) * w; q = b + n * .95; c.drawPath(taper([q - (math.sin(a) * 6, math.cos(a) * 6), q + (math.sin(a) * 6, math.cos(a) * 6), k1 + n * .9], lw * .8, .1, .9, 10), fill(INKC))
        if cu > .6: c.drawPath(taper([k1 + (-w * .8, 1), k1 + (0, w * .75), k1 + (w * .8, 1)], lw * .8, .3, .3, 10), fill(INKC))
    b, k1, k2, a, w, cu = L[0]
    if cu > .5: c.drawPath(cap(b, k1, w, w * .97), fill(skin)); f = skia.Op(cap(b, k1, w * .9, w * .97), cap(k1, k2, w * .97, w * .86), skia.kUnion_PathOp); c.drawPath(f, fill(skin)); c.drawPath(taper([b + (w, 0), k1 + (w * .8, -w * .6), k2 + (w * .8, 0), k2 + (0, w), k1 + (-w * .5, w)], lw, .2, .4, 16), fill(INKC))
    if bandaid:                                                              # the plaster sits in the same light as the skin
        bk = min(1., max(skin) / 235); bf = lambda v: fill([q * bk for q in v]); b, k1, k2, a, w, cu = L[1]; m = lerp(b, k1, .62) if cu > .5 else lerp(b, k2, .52); c.save(); c.translate(*m.tolist()); c.rotate(-math.degrees(a)); r = skia.Rect.MakeLTRB(-w - 2.2, -8.5, w + 2.2, 8.5); c.drawRoundRect(r, 3, 3, bf((224, 164, 116))); c.drawRect(skia.Rect.MakeLTRB(-w * .55, -8.5, w * .55, 8.5), bf((236, 190, 148))); c.drawRoundRect(r, 3, 3, line(lw * .8))
        for u in (-3, 3): c.drawCircle(-w * .9, u, .9, bf((150, 96, 66))); c.drawCircle(w * .9, u, .9, bf((150, 96, 66)))
        c.restore()
    c.restore()

# plain pictures drawn smaller than life go through the same prepared copies
_draw = skia.Canvas.drawImage
def drawImage(c, im, *a, **k):
    if len(a) >= 3 and a[2] is SMP and im.uniqueID() in _src and (len(a) < 4 or a[3] is None or a[3].getImageFilter() is None):
        m = c.getTotalMatrix(); z = math.sqrt(abs(m.getScaleX() * m.getScaleY() - m.getSkewX() * m.getSkewY())); q = pick(('i', im.uniqueID()), z)
        g = level(_src[im.uniqueID()], q)
        c.save(); c.translate(float(a[0]), float(a[1])); c.scale(g[2], g[3]); _draw(c, g[0], 0, 0, LIN, *a[3:]); c.restore(); return
    return _draw(c, im, *a, **k)
skia.Canvas.drawImage = drawImage
