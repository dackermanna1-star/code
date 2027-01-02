"""Images for js/sites/strange/*.   python3 tools/assets/site_strange.py [ray gary tomasz pete kessler bench nightjar door lunar potato]
Everything is drawn here or graded from CC0 photos; safe to run again at any time."""
import sys
from multiprocessing import Pool
from lib import *
R = random.Random
A = lambda im: np.asarray(im.convert('RGB')).astype(np.float32)
I = lambda a: Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

# ═══ THE DAILY BENCH ═════════════════════════════════════════════════════════
# One camera position, a real little perspective scene, and everything the coast of Maine does to it.
BW, BH, SS = 400, 300, 2
_tex = {}
def tex(seed, scale=128, oct=6):
    k = (seed, scale, oct)
    if k not in _tex: _tex[k] = fbm(512, 512, scale, oct, seed)
    return _tex[k]
def samp(t, u, v):
    u = np.mod(u, 1) * 512; v = np.mod(v, 1) * 512; x = u.astype(int) % 512; y = v.astype(int) % 512; fx = u - np.floor(u); fy = v - np.floor(v)
    a = t[y, x]; b = t[y, (x + 1) % 512]; c = t[(y + 1) % 512, x]; d = t[(y + 1) % 512, (x + 1) % 512]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
def mix(a, b, k): return a * (1 - k) + b * k
C = lambda c: np.array(rgb(c), np.float32)
SKY = {  # top, mid, horizon, cloud light, cloud dark, cloud amount, sun dir (x,y,z), sun strength, ambient
    'clear': ('#3f74b8', '#7fa9d6', '#cfdfe8', '#ffffff', '#c9d2dc', .25, (-.5, .7, -.5), .75, .55),
    'puffy': ('#4a80c0', '#8ab2da', '#d5e2ea', '#ffffff', '#b4bfcc', .55, (-.55, .65, -.5), .7, .55),
    'haze': ('#9db4c6', '#bccbd4', '#dfe2dd', '#f0f0ea', '#cfd5d6', .35, (-.4, .8, -.4), .45, .62),
    'over': ('#a9b1b8', '#bcc3c8', '#d4d7d6', '#dfe2e4', '#8d969f', .95, (0, 1, -.2), .12, .78),
    'dark': ('#5f6a74', '#7e8890', '#a9b0b1', '#9aa3aa', '#48525c', 1.0, (0, 1, -.2), .08, .55),
    'dawn': ('#54709f', '#c9a2a0', '#ffc98a', '#ffd9b0', '#8f7f96', .45, (.35, .16, .9), .8, .42),
    'dusk': ('#4d6190', '#a99ab4', '#efb9a6', '#f7c6b2', '#7c789a', .5, (-.7, .22, -.6), .7, .42),
    'blue': ('#1c2a4c', '#3b4f78', '#7f8fac', '#5a6a8e', '#25324f', .4, (0, 1, 0), .05, .32),
    'fog': ('#c6cccd', '#cdd2d2', '#d3d6d5', '#d6d9d8', '#c2c8c9', .4, (0, 1, 0), .05, .8),
}
GR = {  # grass light, grass dark, dirt
    'win': ('#b3a071', '#7c6b48', '#837868'), 'spr': ('#9da566', '#626f42', '#7d6d58'), 'sum': ('#8d9c58', '#4c6138', '#94836a'), 'hot': ('#b3a969', '#727843', '#a8967a'),
    'fal': ('#bd9f5c', '#7d6a3a', '#85745c'), 'lat': ('#ad9468', '#6f5f42', '#7b6e5e'),
}
WOOD = {'a': '#9a958a', 'y': '#f2c320', 'b': '#3f6a4c'}
def bench_scene(name, sky='clear', g='sum', era='a', tide=.5, wind=.3, snow=0, fall=0, fog=0, rain=0, seed=1, obj=(), bench='on', birds=0, warm=0, sun=None, wet=0, frost=0, flowers=0, stamp=None, tracks=0):
    rr = R(seed * 7 + 3); S = SS; W, H = BW * S, BH * S; f = 400 * S; hz = 97 * S; ch = 1.28; cx = W * .5
    T, M, Hz, CL, CD, cam, L, ss, amb = SKY[sky]; L = np.array(sun or L, float); L /= np.linalg.norm(L)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); im = np.zeros((H, W, 3), np.float32); depth = np.full((H, W), 9999., np.float32)
    # sky
    t = np.clip(yy / hz, 0, 1); im[:] = np.where((t < .6)[..., None], mix(C(T), C(M), (t / .6)[..., None]), mix(C(M), C(Hz), ((t - .6) / .4)[..., None]))
    up = np.maximum(hz - yy, 1) / S; v = 150 / (up + 46); u = (xx - cx) / S / (up * .55 + 62); n = samp(tex(seed % 9 + 20, 150), u * .13 + seed * .37, v * .34 + seed * .11); n2 = samp(tex(seed % 7 + 40, 60), u * .2 + seed * .2, v * .5)
    cv = np.clip((n * .75 + n2 * .25 - (.62 - cam * .34)) * (5 if cam < .9 else 3.2), 0, 1) * np.clip(up / 7, .25, 1); shade = np.clip((n2 - .35) * 2.4, 0, 1)
    im = mix(im, mix(C(CD), C(CL), shade[..., None]), (cv * (.9 if cam < .9 else .8))[..., None])
    if sky == 'dawn' and L[2] > .5:
        sx, sy = cx + f * L[0] / L[2], hz - 15 * S; d = np.hypot(xx - sx, (yy - sy) * 1.15) / S; im += (255 * np.exp(-(d / 9) ** 2) + 120 * np.exp(-d / 42))[..., None] * C('#ffdca0') / 255
    sea_edge = hz + f * ch / 9.5
    # sea
    sz = np.maximum(yy - hz, .4); Zs = f * 14 / sz; m = yy >= hz; X = (xx - cx) / f * Zs
    base = mix(im[int(hz) - 3].mean(0), C(T) * .55 + C('#1d3b42') * .45, .62 if sky not in ('fog',) else .2); near = base * .72 + C('#21443f') * .18; k = np.clip((yy - hz) / (54 * S), 0, 1)
    sea = mix(base * 1.08, near, (k ** .6)[..., None]); w1 = samp(tex(61, 90), X / 150 + seed * .3, Zs / 26 + seed * .17); w2 = samp(tex(62, 40), X / 40, Zs / 9 + seed * .4); wv = (w1 - .5) * .8 + (w2 - .5) * .9
    sea = sea * (1 + wv * (.25 + wind * .6))[..., None]; cap = np.clip((samp(tex(63, 46), X / 60 + seed, Zs / 7) - (.77 - wind * .17)) * 9, 0, 1) * wind; sea = mix(sea, C('#eef2f2') * (amb + .25 + ss * .3), np.clip(cap * .95, 0, 1)[..., None])
    if sky == 'dawn' and L[2] > .5: gl = np.exp(-((xx - sx) / S / (9 + np.maximum(0, yy - hz) / S * .9)) ** 2) * np.clip(.35 + (w2 - .45) * 3, 0, 1); sea += gl[..., None] * C('#ffcf90') * .85
    im = np.where(m[..., None], sea, im); depth = np.where(m, np.minimum(Zs * 3, 5000), depth)
    # far land: spruce point to the right, small island with its light to the left
    def land(x0, x1, ht, jag, col, dist, sd):
        nonlocal im, depth
        xs = np.arange(W); q = R(sd); prof = np.zeros(W); tt = np.clip((xs / S - x0) / (x1 - x0), 0, 1); on = (xs / S >= x0) & (xs / S <= x1); body = ht * (np.sin(np.pi * tt) ** .55 if x1 < 400 else np.clip(tt * 3.2, 0, 1) ** .7)
        x = 0
        while x < W: wd = q.randint(3, 7) * S / 2; pk = q.uniform(.3, 1) * jag; a, b = int(x), int(min(W, x + wd)); mid = (a + b) / 2; prof[a:b] = pk * (1 - np.abs(np.arange(a, b) - mid) / (wd / 2 + .1)); x += wd * .8
        top = hz + 1 * S - (body + prof * np.clip(body / max(1, ht) * 1.6, 0, 1)) * S; mk = on[None, :] & (yy > top[None, :]) & (yy < hz + 1.4 * S); c = mix(C(col), C(Hz), dist); tx = 1 + (samp(tex(64, 20), xx / W * 3, yy / H * 3) - .5) * .5
        im = np.where(mk[..., None], c * (amb + ss * .35) * tx[..., None], im); depth = np.where(mk, 260 if dist < .5 else 900, depth)
        bb = on[None, :] & (yy >= hz + .6 * S) & (yy < hz + 2.4 * S); im = np.where(bb[..., None], mix(C('#8d8577'), C(Hz), dist) * (amb + ss * .4), im); depth = np.where(bb, 260 if dist < .5 else 900, depth)
    land(262, 420, 13, 6, '#2c4034' if not snow else '#3a4a44', .28, 5); land(36, 74, 3.5, 2.4, '#3a4b46', .62, 9)
    pil = I(im); d = ImageDraw.Draw(pil); dp = Image.fromarray(depth); dd = ImageDraw.Draw(dp)
    lt = tuple(int(x) for x in np.clip(mix(C('#f4f2ec'), C(Hz), .35) * (amb + ss * .5), 0, 255)); d.rectangle([54 * S, hz - 12 * S, 56.2 * S, hz - 3 * S], fill=lt); d.rectangle([54 * S, hz - 13.5 * S, 56.2 * S, hz - 12 * S], fill=(70, 60, 58)); dd.rectangle([54 * S, hz - 14 * S, 56.2 * S, hz - 3 * S], fill=900)
    if sky in ('blue', 'dusk', 'dark'): d.ellipse([54.1 * S, hz - 13.6 * S, 56.3 * S, hz - 11.6 * S], fill=(255, 244, 190))
    # ledges, more of them as the tide goes out
    q = R(77); ext = (1 - tide) * 24 + 2
    for i in range(46):
        x = q.uniform(-20, 420) * S; y = sea_edge - q.random() ** 1.5 * ext * S; w = q.uniform(14, 52) * S * (.55 + .45 * (y - hz) / (sea_edge - hz)); h = w * q.uniform(.12, .24); pts = []
        for j in range(11): a = math.pi * j / 10; pts.append((x - w * math.cos(a) * q.uniform(.85, 1.05), y - h * math.sin(a) ** .6 * q.uniform(.7, 1.15)))
        c = C(q.choice(['#7d766a', '#6a655c', '#8b8377', '#57534b'])); lit = amb + ss * .55
        if y < sea_edge - 8 * S: c = mix(c, C('#4b4427'), .6)
        if snow > .5 and y > sea_edge - 7 * S: c = mix(c, C('#e4e8ec'), .75)
        d.polygon(pts + [(x + w, y + 9 * S), (x - w, y + 9 * S)], fill=tuple(int(v) for v in np.clip(c * lit, 0, 255))); dd.polygon(pts + [(x + w, y + 9 * S), (x - w, y + 9 * S)], fill=60)
        d.line(pts[2:8], fill=tuple(int(v) for v in np.clip(c * lit * 1.25, 0, 255)), width=S)
        if q.random() < .5 + wind: d.line([(x - w * 1.05, y + 1), (x + w * .6, y + 2)], fill=tuple(int(v) for v in C('#e8eeee') * (amb + ss * .3)), width=S)
    im = A(pil); depth = np.asarray(dp).copy()
    # the bluff
    edge = sea_edge + (samp(tex(65, 60), xx[0] / W * 1.3, np.zeros(W)) - .5) * 16 * S; gm = yy > edge[None, :]; Zg = f * ch / np.maximum(yy - hz, 1); Xg = (xx - cx) / f * Zg
    gl, gd, dirt = map(C, GR[g]); nn = samp(tex(66, 30), Xg / 3, Zg / 3); nf = samp(tex(67, 12, 4), Xg / .9, Zg / .9); grass = mix(gd, gl, np.clip(nn * .8 + nf * .7 - .2, 0, 1)[..., None])
    path = 1 / (1 + np.exp(np.minimum(60, (Zg - 2.62 - (samp(tex(68, 90), Xg / 9, Zg * 0) - .5) * .6) * 9))); worn = np.exp(-((Xg / .95) ** 2 + ((Zg - 3.15) / .42) ** 2)) * .95; dm = np.clip(np.maximum(path, worn) + (nf - .5) * .35, 0, 1); gv = samp(tex(69, 5, 3), Xg / .7, Zg / .7)
    ground = mix(grass, dirt * (.72 + gv * .6)[..., None], dm[..., None])
    if wet or rain: ground *= (1 - .32 * np.clip(dm + .3, 0, 1))[..., None]; pd = np.clip((samp(tex(70, 120), Xg / 3.3 + .4, Zg / 1.6) - .56) * 14, 0, 1) * np.clip(path * 1.4 - .3, 0, 1); ground = mix(ground, mix(C(M), C(Hz), .5) * .86, (pd * .85)[..., None])
    if frost: ground = mix(ground, C('#dfe6ea'), (frost * (.35 + .5 * nf) * (1 - dm * .6))[..., None])
    if snow: sn = np.clip((snow * 1.55 - .55 + (nn - .5) * 2.2 * (1.15 - snow)) * 3 - dm * (1.3 - snow) * 1.2, 0, 1) if snow < .9 else np.ones_like(nn); sc = mix(C('#c3cfdf'), C('#fbfbfb'), np.clip(.55 + (nn - .5) * 1.1 + (nf - .5) * .25, 0, 1)[..., None]); ground = mix(ground, sc, sn[..., None])
    lit = (amb + ss * max(0, L[1]) * .75) * (1 if L[2] < .5 else 1.15); gi = ground * lit * (C('#ffffff') if sky not in ('dawn', 'dusk', 'blue') else {'dawn': C('#ffdcc0'), 'dusk': C('#f3d2d6'), 'blue': C('#a9bce6')}[sky]) / 255
    im = np.where(gm[..., None], gi, im); depth = np.where(gm, Zg, depth)
    # projection of the bench
    th = math.radians(-13); BX, BZ = -.06, 3.72
    def w3(p): u, v, w = p; return np.array([BX + u * math.cos(th) - w * math.sin(th), v, BZ + u * math.sin(th) + w * math.cos(th)])
    def pr(p): return (cx + f * p[0] / p[2], hz + f * (ch - p[1]) / p[2])
    boxes = []
    def box(u, v, w, du, dv, dw, mat, tilt=0): boxes.append((u, v, w, du, dv, dw, mat, tilt))
    if bench == 'on':
        for s in (-1, 1):
            e = s * .70; box(e, .215, -.21, .05, .43, .05, 'iron'); box(e, .215, .20, .05, .43, .05, 'iron'); box(e, .645, .255, .05, .47, .035, 'iron', .17); box(e, .395, 0, .045, .035, .46, 'iron'); box(e, .64, -.03, .06, .03, .46, 'wood'); box(e, .52, -.22, .035, .22, .035, 'iron')
        for i, w in enumerate((-.225, -.12, -.015, .09)): box(0, .435, w, 1.62, .035, .088, 'wood')
        for i, v in enumerate((.55, .675, .80)): box(0, v, .215 + (v - .5) * .17, 1.62, .096, .028, 'wood', .17)
        if snow > .55:
            q = R(seed); th2 = .035 + snow * .07; box(0, .455 + th2 / 2, -.07, 1.58, th2, .40, 'snow'); box(0, .85 + th2 * .3, .275, 1.60, th2 * .6, .05, 'snow')
            for s in (-1, 1): box(s * .70, .66 + th2 * .3, -.03, .07, th2 * .6, .42, 'snow')
    elif bench == 'tipped':
        pass
    def faces(b):
        u, v, w, du, dv, dw, mat, tl = b; c = []
        for a in (-.5, .5):
            for bb in (-.5, .5):
                for cc in (-.5, .5): y = bb * dv; z = cc * dw; y2, z2 = y * math.cos(tl) - z * math.sin(tl), z * math.cos(tl) + y * math.sin(tl); c.append(w3((u + a * du, v + y2, w + z2)))
        F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; o = []
        ctr = sum(c) / 8
        for q4 in F:
            p = [c[i] for i in q4]; n = np.cross(p[1] - p[0], p[2] - p[0]); n /= np.linalg.norm(n) + 1e-9
            if np.dot(n, p[0] - ctr) < 0: n = -n
            if np.dot(n, p[0] - np.array([0, ch, 0])) < 0: o.append((p, n))
        return c, o, mat
    fb = [faces(b) for b in boxes]
    # shadow
    sh = Image.new('L', (W, H)); sdr = ImageDraw.Draw(sh)
    def hull(pts):
        pts = sorted(set((round(a, 1), round(b, 1)) for a, b in pts)); lo, hi = [], []
        cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
        for p in pts:
            while len(lo) > 1 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
            lo.append(p)
        for p in reversed(pts):
            while len(hi) > 1 and cr(hi[-2], hi[-1], p) <= 0: hi.pop()
            hi.append(p)
        return lo[:-1] + hi[:-1]
    if ss > .2:
        for c, o, mat in fb:
            P = []
            for p in c: k = p[1] / max(.12, L[1]); g3 = np.array([p[0] - L[0] * k, 0, p[2] - L[2] * k]); g3[2] = max(.9, g3[2]); P.append(pr(g3))
            if len(P) > 2: sdr.polygon(hull(P), fill=255)
        sm = np.asarray(sh.filter(ImageFilter.GaussianBlur(1.6 * S / 2))).astype(np.float32) / 255; im = im * (1 - sm * .5 * min(1, ss + .2) * gm)[..., None] + (sm * 6 * gm)[..., None] * C('#3050a0') / 255
    if bench == 'on': ao = np.exp(-((Xg - BX) / .8) ** 4 - ((Zg - BZ) / .3) ** 2) * .38 * gm; im *= (1 - ao)[..., None]
    pil = I(im); d = ImageDraw.Draw(pil)
    def blades(z0, z1, n, h0, h1, lean, cols, avoid=True):
        q = R(seed * 31 + int(z0 * 10)); L2 = sorted((q.uniform(z0, z1) for _ in range(n)), reverse=True)
        for z in L2:
            x = q.uniform(-.62, .62) * z * 1.05; 
            if avoid and (abs(x) < 1.0 and 2.6 < z < 3.6): continue
            if z < 2.75: continue
            px0, py0 = pr((x, 0, z)); hh = q.uniform(h0, h1) * (1 - .55 * (snow > .5)); ln = lean * hh + q.uniform(-.35, .35) * hh; px1, py1 = pr((x + ln, hh, z)); c = mix(gd, gl, q.random() * 1.1) * (amb + ss * .62) * q.uniform(.8, 1.12)
            if frost: c = mix(c, C('#e4eaee'), .5)
            if sky == 'blue': c = c * C('#a9bce6') / 255
            if snow > .8 and q.random() < .75: continue
            d.line([(px0, py0), ((px0 + px1) / 2 - ln * 20, (py0 + py1) / 2), (px1, py1)], fill=tuple(int(v) for v in np.clip(c, 0, 255)), width=1 if z > 4 else S // 2 + 1)
    blades(5.2, 9.4, 2600, .18, .46, wind * .7, 0); blades(3.6, 5.2, 1300, .04, .13, wind * .4, 0)
    if flowers:
        q = R(5)
        for _ in range(90 * flowers): z = q.uniform(5, 9); x, y = pr((q.uniform(-.6, .6) * z, q.uniform(.15, .5), z)); r = q.uniform(.5, 1.3) * S; c = q.choice({1: ['#d6488c', '#e06aa4', '#f2b6d0'], 2: ['#7a5cc0', '#a68ae0', '#e9e4f4']}[flowers if flowers in (1, 2) else 1]); d.ellipse([x - r, y - r, x + r, y + r], fill=rgb(c))
    # bench
    bm = Image.new('L', (W, H)); bd = ImageDraw.Draw(bm); q = R(3)
    order = sorted(range(len(fb)), key=lambda i: -np.mean([p[2] for p in fb[i][0]]) + (-.02 if fb[i][2] == 'snow' else 0))
    for i in order:
        c8, o, mat = fb[i]; vr = R(i * 13 + 1).uniform(.9, 1.08)
        for p, n in o:
            base = C({'wood': WOOD[era], 'iron': '#3b3c3b' if era != 'y' else '#3b3c3b', 'snow': '#f4f7fa'}[mat]); dif = max(0, float(np.dot(n, L))); upf = .5 + .5 * n[1]; lit = amb * (.55 + .55 * upf) + ss * dif * .95
            if mat == 'wood' and (rain or wet): base = base * .72
            if mat == 'wood' and frost and n[1] > .5: base = mix(base, C('#e6ecef'), .6)
            col = base * lit * vr * (C('#ffffff') if sky not in ('dawn', 'dusk', 'blue') else {'dawn': C('#ffd9bd'), 'dusk': C('#f5cfd2'), 'blue': C('#a9bce6')}[sky]) / 255
            if (rain or wet) and n[1] > .8: col = mix(col, C(Hz) * .9, .35)
            P = [pr(x) for x in p]; d.polygon(P, fill=tuple(int(v) for v in np.clip(col, 0, 255))); bd.polygon(P, fill=255 if mat == 'wood' else 90)
            if mat == 'wood' and abs(n[1]) < .6: d.line([P[0], P[-1]], fill=tuple(int(v) for v in np.clip(col * .7, 0, 255)), width=1)
    if bench == 'on':
        m2 = np.asarray(bm).astype(np.float32) / 255; gr = samp(tex(71, 24), xx / W * 1.2, (yy + xx * .06) / H * 9); a = A(pil); a *= (1 + m2 * (gr - .5) * (.55 if era == 'a' else .24))[..., None]; pil = I(a); d = ImageDraw.Draw(pil)
        for s in (-.70, .70):   # bolts
            for v in (.55, .675, .80): x, y = pr(w3((s, v, .195 + (v - .5) * .17))); d.ellipse([x - S * .7, y - S * .7, x + S * .7, y + S * .7], fill=(70, 68, 64))
        for u, v in ((.0, .675),):   # small brass plate
            a1, b1 = pr(w3((u - .07, v + .022, .2))), pr(w3((u + .07, v - .022, .2))); pc = tuple(int(x) for x in C('#b59a56') * (amb + ss * .4)); d.rectangle([a1, b1], fill=pc)
    elif bench == 'gone':
        for u in (-.7, .7):
            for w in (-.21, .2): x, y = pr(w3((u, 0, w))); r = 4.2 * S; d.ellipse([x - r, y - r * .35, x + r, y + r * .35], fill=tuple(int(v) for v in C('#a7a49c') * (amb + .1))); d.line([(x, y), (x, y - 2.2 * S)], fill=(70, 50, 40), width=S)
    elif bench == 'tipped':
        tp = [(-.85, .1, .5), (.75, .1, .75)]; col = lambda c, k: tuple(int(v) for v in np.clip(C(c) * (amb + ss * .4) * k, 0, 255)); q = R(8)
        o = lambda x, y: (214 * S + x * S, 205 * S + y * S)
        for i in range(4): d.polygon([o(-88 + i * 2, -30 + i * 11), o(64 + i * 2, -46 + i * 11), o(65 + i * 2, -38 + i * 11), o(-87 + i * 2, -22 + i * 11)], fill=col(WOOD[era], .8 + .1 * (i % 2)))
        for i in range(3): d.polygon([o(-84 + i * 3, 16 + i * 9), o(72 + i * 3, 0 + i * 9), o(73 + i * 3, 7 + i * 9), o(-83 + i * 3, 23 + i * 9)], fill=col(WOOD[era], 1.15 - .08 * i))
        for x, y in ((-76, -30), (58, -44)): d.line([o(x, y), o(x + 4, y + 52)], fill=col('#3b3c3b', 1), width=4 * S); d.line([o(x, y), o(x - 9, y - 34)], fill=col('#3b3c3b', 1), width=4 * S); d.line([o(x + 2, y + 26), o(x - 7, y - 9)], fill=col('#3b3c3b', .8), width=3 * S)
        for _ in range(170): x = q.uniform(-96, 90); y = q.gauss(24 - x * .09, 15); l = q.uniform(5, 16); d.line([o(x, y), o(x + q.uniform(-7, 7), y + l * .4), o(x + q.uniform(-9, 9), y + l * .7)], fill=col(q.choice(['#4e4422', '#6b5a26', '#39341c', '#7d6a2e']), 1), width=S)
    # things people leave
    def seat(u, w=-.1): x, y = pr(w3((u, .455, w))); return x, y, f / (BZ + u * math.sin(th)) 
    LI = amb + ss * .55; K = lambda c, k=1: tuple(int(v) for v in np.clip(C(c) * min(1.08, LI + .1) * k, 0, 255)) + (255,)
    lay = Image.new('RGBA', (W, H)); e = ImageDraw.Draw(lay)
    def cup(u, c='#e9e6dd', lid='#4a3a30'): x, y, m = seat(u); w = .042 * m; h = .105 * m; e.polygon([(x - w, y - h), (x + w, y - h), (x + w * .75, y), (x - w * .75, y)], fill=K(c)); e.polygon([(x + w * .2, y - h), (x + w, y - h), (x + w * .75, y), (x + w * .15, y)], fill=K(c, .78)); e.ellipse([x - w * 1.1, y - h - w * .5, x + w * 1.1, y - h + w * .4], fill=K(lid))
    for ob in obj:
        if ob == 'note':
            x, y, m = seat(.12); w, h = .10 * m, .05 * m; e.polygon([(x - w, y - h * .2), (x + w * .5, y - h * .62), (x + w * 1.05, y + h * .35), (x - w * .5, y + h * .8)], fill=(252, 251, 246, 255)); e.polygon([(x - w, y - h * .2), (x - w * .5, y + h * .8), (x + w * .28, y + h * .58), (x - w * .22, y - h * .42)], fill=(226, 226, 220, 255)); e.line([(x - w * .22, y - h * .42), (x + w * .28, y + h * .58)], fill=(190, 190, 184, 255), width=1); r = .034 * m; e.ellipse([x + w * .16, y - h * .8, x + w * .16 + r * 1.9, y - h * .8 + r * 1.35], fill=K('#6c6a68')); e.ellipse([x + w * .24, y - h * .76, x + w * .2 + r, y - h * .5], fill=K('#9a9894'))
        elif ob == 'mitten': x, y = pr(w3((.70, .665, -.16))); m = f / 3.8; e.ellipse([x - .05 * m, y - .03 * m, x + .05 * m, y + .10 * m], fill=K('#c02a24')); e.ellipse([x - .085 * m, y + .0 * m, x - .03 * m, y + .06 * m], fill=K('#a8211d')); e.rectangle([x - .045 * m, y - .05 * m, x + .045 * m, y - .01 * m], fill=K('#eadfcf'))
        elif ob == 'cup1': cup(-.3)
        elif ob == 'cup2': cup(-.16, '#f2efe6', '#e8e4da'); cup(.02, '#f2efe6', '#e8e4da')
        elif ob == 'thermos': x, y, m = seat(.42); w, h = .04 * m, .25 * m; e.rectangle([x - w, y - h, x + w, y], fill=K('#3c5a44')); e.rectangle([x - w, y - h, x - w * .4, y], fill=K('#6c8a74')); e.rectangle([x - w * .9, y - h - .05 * m, x + w * .9, y - h], fill=K('#b9bbb8')); cup(.28, '#b9bbb8', '#5a3c22')
        elif ob == 'umbrella': x, y = pr(w3((-.55, .0, -.36))); x2, y2 = pr(w3((-.46, .80, -.10))); e.line([(x, y), (x2, y2)], fill=K('#8c1f22'), width=int(7 * S)); e.line([(x + 2 * S, y - 5 * S), (x2 + 2 * S, y2 + 5 * S)], fill=K('#c8383a'), width=int(2.5 * S)); e.line([(x2, y2), (x2 + 2 * S, y2 - 9 * S)], fill=K('#3a2a20'), width=2 * S); e.arc([x2 + 1 * S, y2 - 14 * S, x2 + 9 * S, y2 - 5 * S], 180, 360, fill=K('#3a2a20'), width=2 * S)
        elif ob == 'book': x, y, m = seat(.2); e.polygon([(x - .13 * m, y - .02 * m), (x - .01 * m, y - .055 * m), (x + .12 * m, y - .03 * m), (x + .12 * m, y + .0 * m), (x, y + .03 * m), (x - .13 * m, y + .012 * m)], fill=K('#2e4a72')); e.polygon([(x - .12 * m, y - .03 * m), (x - .005 * m, y - .062 * m), (x + .11 * m, y - .042 * m), (x, y + .0 * m)], fill=K('#ece5d2'))
        elif ob == 'pumpkin':
            x, y, m = seat(-.05); 
            for dx, k in ((-.07, .75), (.07, .8), (-.035, .92), (.035, .95), (0, 1.05)): e.ellipse([x + (dx - .065) * m, y - .19 * m, x + (dx + .065) * m, y + .01 * m], fill=K('#d9731c', k))
            e.rectangle([x - .012 * m, y - .23 * m, x + .016 * m, y - .17 * m], fill=K('#5d6a34'))
        elif ob == 'balloon': x, y = pr(w3((-.70, .70, -.1))); e.line([(x, y), (x + 8 * S, y - 46 * S), (x + 22 * S, y - 78 * S)], fill=K('#dddddd'), width=1); e.ellipse([x + 8 * S, y - 112 * S, x + 36 * S, y - 77 * S], fill=K('#d23a46')); e.ellipse([x + 14 * S, y - 106 * S, x + 20 * S, y - 98 * S], fill=K('#f4a0a6'))
        elif ob == 'hat': x, y, m = seat(.3); e.ellipse([x - .19 * m, y - .05 * m, x + .19 * m, y + .04 * m], fill=K('#d9c184')); e.pieslice([x - .10 * m, y - .14 * m, x + .10 * m, y + .09 * m], 180, 360, fill=K('#e5d097')); e.line([(x - .10 * m, y - .025 * m), (x + .10 * m, y - .025 * m)], fill=K('#3b3a52'), width=3 * S)
        elif ob == 'buoy': x, y = pr(w3((.98, .0, -.25))); e.polygon([(x - 7 * S, y - 20 * S), (x + 7 * S, y - 20 * S), (x + 9 * S, y - 2 * S), (x - 9 * S, y - 2 * S)], fill=K('#e9e6dc')); e.rectangle([x - 8 * S, y - 13 * S, x + 8 * S, y - 7 * S], fill=K('#d2501e')); e.line([(x, y - 20 * S), (x + 3 * S, y - 34 * S)], fill=K('#a9946a'), width=3 * S)
        elif ob == 'bucket': x, y, m = seat(-.35); w = .07 * m; h = .13 * m; e.polygon([(x - w, y - h), (x + w, y - h), (x + w * .75, y), (x - w * .75, y)], fill=K('#2f6fc4')); e.arc([x - w, y - h * 1.7, x + w, y - h * .3], 180, 360, fill=K('#f0f0f0'), width=S); e.line([(x + .11 * m, y), (x + .24 * m, y - .03 * m)], fill=K('#e2b21c'), width=4 * S); e.ellipse([x + .2 * m, y - .06 * m, x + .31 * m, y], fill=K('#e2b21c'))
        elif ob == 'bouquet':
            x, y, m = seat(-.12); q = R(4); e.polygon([(x - .2 * m, y - .01 * m), (x - .02 * m, y - .07 * m), (x - .0 * m, y + .03 * m)], fill=K('#f4f1ea'))
            for _ in range(26): a, b = q.uniform(-.02, .15), q.uniform(-.09, .03); r = q.uniform(.012, .026) * m; e.ellipse([x + a * m - r, y + b * m - r, x + a * m + r, y + b * m + r], fill=K(q.choice(['#f6f2ee', '#f0c9d2', '#e9a8b8', '#5e7d48', '#f5e6b0'])))
        elif ob == 'paper': x, y, m = seat(.35); e.polygon([(x - .15 * m, y - .03 * m), (x + .08 * m, y - .07 * m), (x + .15 * m, y + .0 * m), (x - .07 * m, y + .035 * m)], fill=K('#dedbd0')); [e.line([(x - .12 * m + i * 7 * S, y - .025 * m - i * S * .7), (x - .05 * m + i * 7 * S, y + .02 * m - i * S * .7)], fill=K('#8c8a84'), width=1) for i in range(4)]
        elif ob == 'wreath':
            x, y = pr(w3((0, .68, .18))); r = 22 * S; q = R(6)
            for _ in range(420): a = q.uniform(0, 6.28); rr2 = r * q.uniform(.68, 1.1); px0, py0 = x + math.cos(a) * rr2, y + math.sin(a) * rr2; e.line([(px0, py0), (px0 + q.uniform(-5, 5) * S, py0 + q.uniform(-5, 5) * S)], fill=K(q.choice(['#24452c', '#2f5a38', '#1c3622'])), width=S)
            e.polygon([(x - 9 * S, y + r - 7 * S), (x, y + r), (x - 9 * S, y + r + 7 * S)], fill=K('#b81d22')); e.polygon([(x + 9 * S, y + r - 7 * S), (x, y + r), (x + 9 * S, y + r + 7 * S)], fill=K('#b81d22')); e.line([(x, y + r), (x - 5 * S, y + r + 15 * S)], fill=K('#a0181c'), width=3 * S); e.line([(x, y + r), (x + 5 * S, y + r + 15 * S)], fill=K('#a0181c'), width=3 * S)
        elif ob in ('gull', 'gull2'):
            x, y = pr(w3((-.42 if ob == 'gull' else .38, .86 + .03 * (snow > .5), .27))); s = S * 1.25; fl = 1 if ob == 'gull' else -1; z = lambda a, b: (x + a * s * fl, y + b * s); e.polygon([z(-15, -9), z(-4, -15), z(6, -13), z(9, -8), z(4, -3), z(-4, -3)], fill=K('#eef0f0')); e.polygon([z(-19, -7), z(-4, -14), z(3, -10), z(-3, -6)], fill=K('#9aa3ab')); e.polygon([z(-22, -6), z(-12, -10), z(-12, -7)], fill=K('#2e3033')); hx, hy = z(9, -16); e.ellipse([hx - 4.6 * s, hy - 4.2 * s, hx + 4.6 * s, hy + 4.2 * s], fill=K('#f5f6f6')); e.polygon([z(13, -17), z(19, -14.6), z(13, -14)], fill=K('#e0b030')); ex, ey = z(10.5, -17); e.ellipse([ex - s * .8, ey - s * .8, ex + s * .8, ey + s * .8], fill=(20, 20, 20, 255)); e.line([z(0, -3), z(0, 1)], fill=K('#d9a0a0'), width=S); e.line([z(3, -3), z(3, 1)], fill=K('#d9a0a0'), width=S)
        elif ob == 'snowman':
            x, y = pr((1.02, 0, 3.5)); m = f / 3.5
            for r, cy in ((.20, .17), (.15, .46), (.105, .68)): X0, Y0 = x, y - cy * m; e.ellipse([X0 - r * m, Y0 - r * m, X0 + r * m, Y0 + r * m], fill=K('#f6f8fb')); e.pieslice([X0 - r * m, Y0 - r * m, X0 + r * m, Y0 + r * m], -60, 90, fill=K('#dfe6ef'))
            for a, b in ((-.035, .71), (.03, .71)): e.ellipse([x + a * m - S, y - b * m - S, x + a * m + S, y - b * m + S], fill=(25, 25, 28, 255))
            e.polygon([(x - .01 * m, y - .69 * m), (x - .10 * m, y - .665 * m), (x - .01 * m, y - .66 * m)], fill=K('#dd7a22')); e.line([(x - .14 * m, y - .5 * m), (x - .33 * m, y - .64 * m)], fill=K('#4b3a2a'), width=S + 1); e.line([(x + .14 * m, y - .5 * m), (x + .31 * m, y - .58 * m)], fill=K('#4b3a2a'), width=S + 1); e.rectangle([x - .12 * m, y - .60 * m, x + .12 * m, y - .56 * m], fill=K('#2c4f8e'))
        elif ob == 'sign': x, y = pr(w3((.15, .69, .18))); e.polygon([(x - 24 * S, y - 12 * S), (x + 24 * S, y - 14 * S), (x + 24 * S, y + 12 * S), (x - 24 * S, y + 13 * S)], fill=K('#f3ead2')); ft = font('Arial Bold', 10 * S); e.text((x - 15 * S, y - 12 * S), 'WET', font=ft, fill=(30, 30, 30, 255)); e.text((x - 19 * S, y - 1 * S), 'PAINT', font=ft, fill=(30, 30, 30, 255))
        elif ob == 'cat': x, y, m = seat(-.4); s = S * 1.15; z = lambda a, b: (x + a * s, y + b * s); e.ellipse([*z(-13, -17), *z(13, 2)], fill=K('#3d3a38')); e.ellipse([*z(8, -24), *z(22, -11)], fill=K('#464240')); e.polygon([z(9, -20), z(10, -28), z(14, -23)], fill=K('#464240')); e.polygon([z(16, -23), z(20, -28), z(21, -20)], fill=K('#464240')); e.arc([*z(-26, -14), *z(-4, 5)], 60, 220, fill=K('#3d3a38'), width=3 * S)
        elif ob == 'checkers':
            x, y, m = seat(.05); pp = lambda i, j: (x + (-.17 + i * .0425 + j * .012) * m, y + (.055 - j * .0155) * m)
            for i in range(8):
                for j in range(8): e.polygon([pp(i, j), pp(i + 1, j), pp(i + 1, j + 1), pp(i, j + 1)], fill=K('#b23a2c' if (i + j) % 2 else '#e6d8b4'))
            for i, j, c in ((1, 2, '#222222'), (4, 5, '#222222'), (6, 1, '#f4efe2'), (3, 4, '#f4efe2'), (6, 5, '#222222')): a, b = pp(i + .6, j + .5); e.ellipse([a - 3 * S, b - 3 * S, a + 3 * S, b + .6 * S], fill=K(c))
        elif ob == 'blanket':
            a, b = w3((.1, .46, -.27)), w3((.62, .46, -.27)); P = [pr(w3((.1, .87, .27))), pr(w3((.6, .87, .27))), pr(w3((.62, .46, .0))), pr(w3((.64, .46, -.27))), pr(w3((.66, .2, -.28))), pr(w3((.12, .17, -.28))), pr(w3((.1, .46, -.27))), pr(w3((.08, .46, .0)))]; e.polygon(P, fill=K('#7d3436'))
            for k in range(1, 6): t0 = k / 6; e.line([tuple(np.array(P[0]) * (1 - t0) + np.array(P[1]) * t0), tuple(np.array(P[7]) * (1 - t0) + np.array(P[2]) * t0), tuple(np.array(P[6]) * (1 - t0) + np.array(P[3]) * t0), tuple(np.array(P[5]) * (1 - t0) + np.array(P[4]) * t0)], fill=K('#c9a24e' if k % 2 else '#33503c'), width=S)
    pil = Image.alpha_composite(pil.convert('RGBA'), lay).convert('RGB'); im = A(pil); dv = np.asarray(lay)[..., 3] > 100; depth = np.where(dv | (np.asarray(bm) > 50), BZ, depth)
    pil = I(im); d = ImageDraw.Draw(pil); q = R(seed + 5)
    for _ in range(birds): x, y, s = q.uniform(20, 380) * S, q.uniform(12, 84) * S, q.uniform(2, 5) * S; c = tuple(int(v) for v in mix(C('#3a4048'), C(M), .35)); d.line([(x - s, y - s * .35), (x - s * .3, y - s * .55), (x, y), (x + s * .35, y - s * .6), (x + s, y - s * .3)], fill=c, width=max(1, S // 2 + 1))
    if tracks:
        for i in range(tracks): z = 1.9 + i * .2; x, y = pr((.55 + math.sin(i) * .05 + (i % 2) * .13 - i * .02, 0, z)); r = 9 * S / z; d.ellipse([x - r, y - r * .4, x + r, y + r * .5], fill=(168, 180, 198))
    im = A(pil)
    if fog: k = 1 - np.exp(-np.minimum(depth, 4000) * fog); im = mix(im, mix(C(M), C(Hz), .6), np.clip(k, 0, .97)[..., None])
    im = A(I(im).resize((BW, BH), Image.LANCZOS)); q = np.random.default_rng(seed)
    if rain or fall:
        o = Image.new('L', (BW * 2, BH * 2)); od = ImageDraw.Draw(o)
        if rain:
            for _ in range(int(900 * rain)): x, y = q.random() * BW * 2, q.random() * BH * 2; l = q.uniform(10, 34); od.line([(x, y), (x + l * (.12 + wind * .5), y + l)], fill=int(q.uniform(40, 110)))
        for _ in range(int(1500 * fall)): x, y = q.random() * BW * 2, q.random() * BH * 2; r = q.choice([1, 1.3, 1.8, 2.6, 4.2], p=[.38, .3, .2, .1, .02]); od.ellipse([x - r * (1 + wind), y - r, x + r * (1 + wind), y + r], fill=int(q.uniform(130, 245)))
        o = np.asarray(o.resize((BW, BH), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.5))).astype(np.float32) / 255; im = mix(im, C('#f4f6f8') if fall else C(Hz), np.clip(o * (1 if fall else .75), 0, 1)[..., None])
    out_ = digicam(I(im), grain=3.4, soft=.5, sat=1.0, con=1.04, warm=warm, seed=seed, stamp=stamp); jpg(out_, f'assets/sites/bench/{name}.jpg', q=44)
N = dict
BENCH = {
 # the grey bench, January 2002 to June 2003
 'a_win_clear': N(g='win', tide=.3, wind=.35, seed=1), 'a_win_clear2': N(sky='puffy', g='win', tide=.8, wind=.6, seed=2, birds=3), 'a_win_over': N(sky='over', g='win', tide=.5, wind=.3, seed=3), 'a_win_snowing': N(sky='over', g='win', snow=.8, fall=.9, fog=.004, wind=.4, seed=4),
 'a_win_snow': N(g='win', snow=1, tide=.6, seed=5), 'a_win_melt': N(sky='puffy', g='win', snow=.55, wet=1, tide=.2, seed=6), 'a_win_dawn': N(sky='dawn', g='win', frost=.6, tide=.7, seed=7), 'a_win_fog': N(sky='fog', g='win', fog=.03, seed=8), 'a_win_rain': N(sky='dark', g='win', rain=1, wind=.7, tide=.9, seed=9),
 'a_spr_clear': N(g='spr', tide=.2, seed=10, birds=2), 'a_spr_over': N(sky='over', g='spr', tide=.7, seed=11), 'a_spr_rain': N(sky='over', g='spr', rain=.8, seed=12), 'a_spr_fog': N(sky='fog', g='spr', fog=.055, seed=13), 'a_spr_gull': N(sky='puffy', g='spr', tide=.4, seed=14, obj=['gull']),
 'a_sum_clear': N(g='sum', tide=.6, wind=.2, seed=15, flowers=1), 'a_sum_puffy': N(sky='puffy', g='sum', tide=.1, seed=16, flowers=1), 'a_sum_haze': N(sky='haze', g='hot', wind=.05, seed=17), 'a_sum_fog': N(sky='fog', g='sum', fog=.09, seed=18), 'a_sum_dusk': N(sky='dusk', g='hot', wind=.1, seed=19), 'a_sum_rain': N(sky='over', g='sum', rain=.9, seed=20),
 'a_fal_clear': N(g='fal', tide=.5, seed=21), 'a_fal_puffy': N(sky='puffy', g='fal', tide=.9, wind=.6, seed=22, birds=5), 'a_fal_over': N(sky='over', g='lat', tide=.2, seed=23), 'a_fal_rain': N(sky='dark', g='lat', rain=.9, wind=.5, seed=24), 'a_fal_dawn': N(sky='dawn', g='lat', frost=.5, seed=25), 'a_fal_fog': N(sky='fog', g='fal', fog=.022, seed=26),
 # the yellow fortnight
 'y_wet': N(sky='puffy', g='sum', era='y', tide=.5, seed=30, obj=['sign'], flowers=1), 'y_over': N(sky='over', g='sum', era='y', tide=.8, seed=31, flowers=1), 'y_clear': N(g='sum', era='y', tide=.2, seed=32, flowers=1),
 # the green bench, July 2003 onward
 'b_win_clear': N(g='win', era='b', tide=.7, wind=.4, seed=41), 'b_win_over': N(sky='over', g='win', era='b', tide=.2, seed=42), 'b_win_snowing': N(sky='over', g='win', era='b', snow=.9, fall=1, fog=.006, wind=.7, seed=43), 'b_win_snow': N(sky='puffy', g='win', era='b', snow=1, tide=.3, seed=44, tracks=9), 'b_win_dawn': N(sky='dawn', g='win', era='b', snow=.7, tide=.5, seed=45), 'b_win_melt': N(sky='over', g='win', era='b', snow=.5, wet=1, seed=46), 'b_win_blue': N(sky='blue', g='win', era='b', snow=.6, tide=.6, seed=47),
 'b_spr_clear': N(sky='puffy', g='spr', era='b', tide=.9, seed=48), 'b_spr_over': N(sky='over', g='spr', era='b', tide=.3, seed=49), 'b_spr_rain': N(sky='dark', g='spr', era='b', rain=1, seed=50), 'b_spr_fog': N(sky='fog', g='spr', era='b', fog=.035, seed=51), 'b_sum_clear': N(g='sum', era='b', tide=.4, seed=52, flowers=1, birds=2), 'b_sum_puffy': N(sky='puffy', g='hot', era='b', tide=.8, seed=53, flowers=1), 'b_sum_haze': N(sky='haze', g='hot', era='b', wind=.05, tide=.3, seed=54), 'b_sum_fog': N(sky='fog', g='sum', era='b', fog=.12, seed=55), 'b_sum_dawn': N(sky='dawn', g='sum', era='b', wind=.1, tide=.6, seed=56), 'b_sum_rain': N(sky='over', g='sum', era='b', rain=.8, seed=61),
 'b_fal_clear': N(g='fal', era='b', tide=.3, seed=57), 'b_fal_puffy': N(sky='puffy', g='fal', era='b', tide=.7, wind=.5, seed=58), 'b_fal_over': N(sky='over', g='lat', era='b', tide=.9, seed=59), 'b_fal_rain': N(sky='dark', g='lat', era='b', rain=1, wind=.6, seed=60), 'b_fal_dawn': N(sky='dawn', g='lat', era='b', frost=.5, tide=.2, seed=62), 'b_fal_fog': N(sky='fog', g='fal', era='b', fog=.05, seed=63),
 # particular days
 's_first': N(sky='over', g='win', snow=.5, tide=.4, seed=70, tracks=6), 's_note': N(sky='over', g='win', snow=.35, tide=.55, seed=71, obj=['note']), 's_gone': N(sky='dark', g='lat', era='b', bench='gone', snow=.3, wind=1, tide=1, seed=72), 's_tipped': N(sky='over', g='lat', era='b', bench='tipped', snow=.25, wind=.6, tide=.7, seed=73), 's_peg': N(g='spr', tide=.5, seed=74, obj=['cup2', 'blanket']), 's_peg2': N(sky='puffy', g='spr', era='b', tide=.7, seed=75, obj=['cup2', 'blanket']),
 's_mitten': N(sky='puffy', g='win', era='b', snow=.55, seed=76, obj=['mitten']), 's_umbrella': N(sky='haze', g='spr', wet=1, seed=77, obj=['umbrella']), 's_thermos': N(sky='dawn', g='lat', frost=.3, seed=78, obj=['thermos']), 's_book': N(g='sum', seed=79, obj=['book'], flowers=1), 's_pumpkin': N(g='fal', seed=80, obj=['pumpkin']), 's_pumpkin2': N(sky='dusk', g='lat', era='b', seed=81, obj=['pumpkin']), 's_balloon': N(sky='puffy', g='sum', era='b', wind=.3, seed=82, obj=['balloon'], flowers=1), 's_hat': N(sky='haze', g='hot', seed=83, obj=['hat'], flowers=1), 's_buoy': N(sky='over', g='spr', era='b', wind=.5, seed=84, obj=['buoy']), 's_bucket': N(g='hot', era='b', seed=85, obj=['bucket'], flowers=1), 's_bouquet': N(sky='puffy', g='sum', era='b', seed=86, obj=['bouquet'], flowers=1), 's_wreath': N(g='win', snow=1, seed=87, obj=['wreath']), 's_wreath2': N(sky='over', g='win', era='b', snow=.7, fall=.35, seed=88, obj=['wreath']), 's_gulls': N(sky='over', g='fal', era='b', seed=89, obj=['gull', 'gull2'], birds=4), 's_snowman': N(g='win', snow=1, seed=90, obj=['snowman']), 's_cat': N(sky='haze', g='sum', era='b', seed=91, obj=['cat']), 's_checkers': N(sky='puffy', g='fal', era='b', seed=92, obj=['checkers', 'cup1']), 's_paper': N(g='fal', era='b', seed=93, obj=['paper', 'cup1']), 's_eclipse': N(sky='blue', g='fal', era='b', seed=94, tide=.9),
}
def _b(n): bench_scene(n, **BENCH[n])
def bench(*only):
    with Pool(4) as p: p.map(_b, [n for n in BENCH if not only or n in only])
    t = canvas(236, 38, '#ffffff'); put(t, text('The Daily Bench', 'Times New Roman', 34, '#222222', pad=0, ow=0), 0, 4); gif(t, 'assets/sites/bench/title.gif', colors=16, transparent=False)

# ═══ THE LOST GLOVE ARCHIVE ══════════════════════════════════════════════════
# Specimen plates. A glove is a mask built from capsules, lit from the top left and given a fabric.
GW, GH = 220, 264
def glove(no, kind='five', col='#3a5a9a', hand='L', fab='knit', pat=None, col2='#ffffff', cuff='rib', ccol=None, cond=(), ang=0, spread=1., seed=1, size=1., curl=0, extra=None, plate=True, label=None):
    k = 4; W, H = GW * k, GH * k; q = R(seed * 97 + 5); cx, cy = W * .5, H * .47; u = W * .0100 * size * (.80 if kind == 'hockey' else .88); mir = -1 if hand == 'R' else 1
    def P(x, y):  # local units (about 100 tall), thumb to the right for a left hand seen from the back
        x *= mir; a = math.radians(ang); return (cx + (x * math.cos(a) - y * math.sin(a)) * u, cy + (x * math.sin(a) + y * math.cos(a)) * u)
    M = lambda: Image.new('L', (W, H))
    def cap(d, x0, y0, x1, y1, r0, r1, n=14):
        for i in range(n + 1): t = i / n; x, y = P(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); r = (r0 + (r1 - r0) * t) * u; d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    parts = {}; body = M(); d = ImageDraw.Draw(body); fm = M(); fd = ImageDraw.Draw(fm); seams = M(); sd = ImageDraw.Draw(seams); tips = M(); td = ImageDraw.Draw(tips)
    fat = {'ski': 1.28, 'hockey': 1.5, 'weld': 1.3, 'work': 1.12, 'chopper': 1.15}.get(kind, 1)
    F = [(-15.5, 1, -100 - 11 * spread, 27, 5.0), (-5.5, -4, -94 - 3 * spread, 34, 5.5), (5, -4, -88 + 2 * spread, 37, 5.6), (15, 0, -82 + 8 * spread, 31, 5.4)]
    mitt = kind in ('mitten', 'chopper', 'oven', 'infant', 'sock')
    if mitt:
        wv = 19 if kind != 'oven' else 23; top = -34 if kind != 'oven' else -40
        if kind == 'infant': top = -18
        pts = [P(-16, 34), P(-wv, 12), P(-wv, top + 16)] + [P(-wv + wv * (1 - math.cos(a)), top + 16 - 18 * math.sin(a)) for a in np.linspace(0, math.pi, 16)] + [P(wv, 12), P(16, 34)]; d.polygon(pts, fill=255)
        if kind not in ('infant', 'sock'): cap(d, 12, 20, 29, -6 - 3 * spread, 7.5, 6.6)
        if kind == 'sock': cap(d, 2, 22, 26, 34, 14, 12)
    else:
        d.polygon([P(-15, 34), P(-20 * fat ** .3, 8), P(-20.5 * fat ** .3, -4), P(-10, -12), P(8, -12), P(20 * fat ** .3, -4), P(19 * fat ** .3, 12), P(15, 34)], fill=255)
        cap(d, -14, 0, -14, 28, 6, 3); cap(d, 14, 0, 13, 28, 6, 3)
        for i, (x, y, a, l, r) in enumerate(F):
            r *= fat; cut = {'fingerless': .36, 'cycling': .34, 'cutoff': .5}.get(kind, 1); ll = l * cut * (.55 if kind == 'hockey' else 1); aa = math.radians(a + q.uniform(-3, 3)); 
            if 'missing' in cond and i == 0: ll = 5
            x1, y1 = x + math.cos(aa) * ll, y + math.sin(aa) * ll; cx2 = curl * (6 if i % 2 else 9)
            cap(d, x, y + 4, x1, y1 + cx2, r * 1.02, r * (.88 if kind not in ('fingerless', 'cycling', 'cutoff') else 1.0)); cap(td, x + (x1 - x) * .72, y + (y1 + cx2 - y) * .72, x1, y1 + cx2, r, r * .9)
            if i: px_, py_ = P(x - 5.2, y - 8); sd.line([P(x - 5.2, y - 9), P(x - 5.0, y + 3)], fill=255, width=int(1.1 * u))
        tl = .62 if kind in ('fingerless', 'cycling', 'cutoff') else 1; cap(d, 12, 20, 12 + 20 * tl, 20 - (27 + 3 * spread) * tl, 7 * fat, 5.6 * fat ** .5); cap(td, 28, -4, 32, -10, 6.4 * fat, 5.8)
    # cuff
    cm = M(); cd_ = ImageDraw.Draw(cm); cl = {'rib': 16, 'long': 26, 'band': 9, 'gaunt': 28, 'fur': 11, 'none': 3, 'knitlong': 30, 'strap': 12}[cuff]; w0, w1 = {'gaunt': (16, 25), 'fur': (19, 20), 'rib': (14.5, 15.5), 'strap': (16, 18)}.get(cuff, (15.5, 16.5))
    if kind in ('ski', 'hockey', 'weld'): w0 += 3; w1 += 4
    if kind == 'infant': w0, w1 = 12, 13
    if kind == 'sock': w0, w1, cl = 14, 15, 34
    y0 = 31; cd_.polygon([P(-w0, y0), P(w0, y0), P(w1, y0 + cl), P(-w1, y0 + cl)], fill=255)
    if cuff == 'fur':
        for _ in range(1500): x, y = q.uniform(-w0, w0), q.uniform(y0, y0 + cl); a, b = P(x, y), P(x + q.uniform(-4, 4), y + q.uniform(-4, 5)); cd_.line([a, b], fill=255, width=k // 2)
    mask = ImageChops.lighter(body, cm); hole = M(); hd = ImageDraw.Draw(hole)
    if 'hole' in cond or 'hole2' in cond:
        for hx, hy, r in ([(5.5, -34, 3.2)] if not mitt else [(-6, -30, 4.2)]) + ([(-9, 14, 4.6)] if 'hole2' in cond else []):
            pts = [P(hx + math.cos(t) * r * q.uniform(.7, 1.25), hy + math.sin(t) * r * q.uniform(.7, 1.2)) for t in np.linspace(0, 6.28, 15)]; hd.polygon(pts, fill=255)
        mask = ImageChops.subtract(mask, hole)
    mk = np.asarray(mask.filter(ImageFilter.GaussianBlur(.8 * k / 2))).astype(np.float32) / 255; bm = np.asarray(body).astype(np.float32) / 255; cmk = np.asarray(cm).astype(np.float32) / 255; cmk = np.maximum(cmk - bm * (cuff in ('fur',)) * 0, 0)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); a = math.radians(ang); dx, dy = (xx - cx) / u, (yy - cy) / u; lx = (dx * math.cos(a) + dy * math.sin(a)) * mir; ly = -dx * math.sin(a) + dy * math.cos(a)
    base = np.ones((H, W, 3), np.float32) * C(col)
    if pat == 'stripes': z = (ly // 5.5).astype(int) % 2; base = np.where((z == 0)[..., None], base, C(col2))
    elif pat == 'rainbow': cs = np.array([rgb(c) for c in ('#c8322c', '#e0822a', '#e8c93a', '#4a9a48', '#3a6ab8', '#7a4a9c')], np.float32); base = cs[((ly + 60) // 7).astype(int) % 6]
    elif pat == 'band': base = np.where(((ly > 4) & (ly < 13))[..., None], C(col2), base)
    elif pat == 'bands3': z = ((ly > 2) & (ly < 5)) | ((ly > 8) & (ly < 14)) | ((ly > 17) & (ly < 20)); base = np.where(z[..., None], C(col2), base)
    elif pat == 'dots': z = ((lx + 50) % 7 - 3.5) ** 2 + ((ly + 60 + (((lx + 50) // 7) % 2) * 3.5) % 7 - 3.5) ** 2 < 2.6; base = np.where(z[..., None], C(col2), base)
    elif pat == 'grips': z = ((lx + 50) % 3.4 - 1.7) ** 2 + ((ly + 60) % 3.4 - 1.7) ** 2 < .8; base = np.where(z[..., None], C(col2), base)
    elif pat == 'argyle': z = (np.abs((lx + 48) % 16 - 8) * 1.5 + np.abs((ly + 60) % 24 - 12) < 11.5); z2 = (np.abs(((lx - ly * .667) % 16)) < .8) | (np.abs(((lx + ly * .667) % 16)) < .8); base = np.where(z[..., None], C(col2), base); base = np.where(z2[..., None], C('#f2eee2'), base)
    elif pat == 'flake':
        for fx, fy, r in ((-2, 2, 13), (-10, -24, 5), (9, -24, 5), (-11, 24, 4), (10, 27, 4)):
            X, Y = lx - fx, ly - fy; rad = np.hypot(X, Y); th_ = np.arctan2(Y, X); z = (rad < r) & ((np.abs(np.sin(th_ * 3)) * rad < 1.1) | ((np.abs(rad - r * .62) < 1.0) & (np.abs(np.sin(th_ * 3)) < .55))); base = np.where(z[..., None], C(col2), base)
    elif pat == 'fair':
        z = np.zeros((H, W), bool)
        for y0_, h_, per in ((-26, 7, 6), (-12, 9, 9), (4, 7, 6), (17, 5, 4)): t = (ly - y0_); z |= (t > 0) & (t < h_) & (np.abs((lx + 60) % per - per / 2) * 2 < np.abs(t - h_ / 2) * 1.6 + .4)
        base = np.where(z[..., None], C(col2), base); z3 = ((ly > -15) & (ly < -14)) | ((ly > 1) & (ly < 2)) | ((ly > 13.5) & (ly < 14.5)); base = np.where(z3[..., None], C('#a8322e'), base)
    elif pat == 'floral':
        for _ in range(26):
            fx, fy, c = q.uniform(-34, 34), q.uniform(-40, 34), q.choice([col2, '#e6b13c', '#c44a6a']); X, Y = lx - fx, ly - fy; rad = np.hypot(X, Y); z = rad < 2.6 * (1 + .45 * np.cos(np.arctan2(Y, X) * 5)); base = np.where(z[..., None], C(c), base); base = np.where((rad < .8)[..., None], C('#f6e9b0'), base)
    elif pat == 'bones':
        z = np.zeros((H, W), bool)
        for x, y, a_, l, r in F + [(12, 20, -52, 30, 5)]:
            aa = math.radians(a_)
            for t0, t1 in ((-.5, .1), (.2, .55), (.63, .93)): X0, Y0, X1, Y1 = x + math.cos(aa) * l * t0, y + math.sin(aa) * l * t0, x + math.cos(aa) * l * t1, y + math.sin(aa) * l * t1; L_ = (X1 - X0) ** 2 + (Y1 - Y0) ** 2; t = np.clip(((lx - X0) * (X1 - X0) + (ly - Y0) * (Y1 - Y0)) / L_, 0, 1); dd = np.hypot(lx - X0 - t * (X1 - X0), ly - Y0 - t * (Y1 - Y0)); z |= dd < 1.1 + 1.1 * np.abs(t - .5) * 2
        base = np.where(z[..., None], C('#f0efe2'), base)
    elif pat == 'lace': n = samp(tex(81, 7, 2), lx / 26 + .5, ly / 26 + .5); z = (((lx + 50) % 3 - 1.5) ** 2 + ((ly + 60) % 3 - 1.5) ** 2 < .9) | (n > .66); base = np.where(z[..., None], C(col2), base)
    elif pat == 'panel': z = (ly < 4) & (ly > -9); base = np.where(z[..., None], C(col2), base); z = (np.abs(lx) < 4) & (ly > 4) & (ly < 26); base = np.where(z[..., None], C(col2), base)
    elif pat == 'palm': z = (ly > -6) & (np.abs(lx) < 13) & (ly < 26); base = np.where(z[..., None], C(col2), base)
    elif pat == 'logo': z = np.hypot(lx, (ly - 6) * 1.1) < 9; z2 = np.hypot(lx, (ly - 6) * 1.1) < 7; base = np.where(z[..., None], C(col2), base); base = np.where((z2 & ((lx + ly) % 5 < 2.2))[..., None], C(col), base)
    if extra == 'tipsdark': base = np.where((np.asarray(tips) > 99)[..., None], C(col2), base)
    if extra == 'thumb': base = np.where(((lx > 16) & (ly < 20))[..., None], C(col2), base)
    base = np.where((cmk > .5)[..., None] & ((ly > 31.5)[..., None]), C(ccol or col), base)
    # relief
    hgt = np.zeros((H, W), np.float32)
    for r, w in ((9, .5), (4, .3), (1.6, .2)): hgt += np.asarray(mask.filter(ImageFilter.GaussianBlur(r * u * (.55 if kind != 'hockey' else .8)))).astype(np.float32) / 255 * w * r
    n = samp(tex(82, 50), xx / W * 1.1, yy / H * 1.1); n2 = samp(tex(83, 16, 4), xx / W * 1.6, yy / H * 1.6); hgt += (n - .5) * {'leather': 6, 'suede': 4, 'nylon': 7, 'rubber': 4}.get(fab, 3.2) * .5
    gy, gx = np.gradient(hgt); gy *= k * 1.35; gx *= k * 1.35; light = np.clip(.80 - gx * .62 - gy * .72, .34, 1.45)
    tx = np.ones((H, W), np.float32)
    if fab == 'knit': s_ = 2.05; z = (ly / s_ + np.abs(((lx / s_) % 1) - .5) * 1.5) % 1; g = np.abs(((lx / s_) % 1) - .5); tx = .78 + .34 * np.sin(z * math.pi) - .18 * (g < .07) - .15 * (g > .45)
    elif fab == 'fine': tx = .93 + .10 * np.sin(lx * 5.2) + (n2 - .5) * .12
    elif fab == 'fleece': tx = .84 + (samp(tex(84, 4, 2), xx / W * 1.8, yy / H * 1.8)) * .36
    elif fab == 'leather': tx = 1 - np.clip(.055 - np.abs(samp(tex(85, 26, 3), lx / 70 + .5, ly / 46) - .5), 0, .055) * 7 + (n2 - .5) * .22
    elif fab == 'suede': tx = .9 + (n2 - .5) * .5 + (samp(tex(84, 4, 2), xx / W, yy / H) - .5) * .25
    elif fab == 'canvas': tx = .9 + .09 * np.sin(lx * 7) * np.sin(ly * 7) + (n2 - .5) * .2
    elif fab == 'nylon': tx = 1 + (n - .5) * .5
    elif fab == 'chenille': tx = .7 + .5 * np.sin(((ly * .9 + np.sin(lx * .5) * 1.2) % 2.2) / 2.2 * math.pi) * (.7 + n2 * .6)
    if cuff in ('rib', 'knitlong') or kind == 'sock': tx = np.where(cmk > .5, .72 + .36 * np.abs(np.sin(lx * 1.25)), tx)
    im = base * (light * tx)[..., None]
    if fab in ('rubber', 'nylon') or 'shine' in cond: sp = np.clip(-gx * .8 - gy * .9 - .16, 0, 1) ** 1.3 * (230 if fab == 'rubber' else 120); im += sp[..., None]
    sm = np.asarray(seams.filter(ImageFilter.GaussianBlur(k * .6))).astype(np.float32) / 255 * bm; im *= (1 - sm * .45)[..., None]
    if fab in ('leather', 'suede', 'canvas', 'nylon') and not mitt:
        for X0 in (-8, 0, 8): z = (np.abs(lx - X0) < .35) & (ly > -4) & (ly < 14); im *= (1 - .35 * z)[..., None]
    if cuff in ('band', 'strap', 'gaunt'): z = np.abs(ly - 32.5) < .5; im *= (1 - .5 * z * (cmk > .5))[..., None]
    if cuff == 'strap': z = (np.abs(ly - 37) < 3) & (cmk > .5); im = np.where(z[..., None], C(col2) * light[..., None] * .8, im); z = z & (np.abs(lx - 9) < 3); im = np.where(z[..., None], C('#c8c8c4') * light[..., None], im)
    if 'tire' in cond: ta = math.radians(24); tu = lx * math.cos(ta) + ly * math.sin(ta); tv = -lx * math.sin(ta) + ly * math.cos(ta); z = (np.abs(tu) < 15) & (((tv + np.abs(tu) * .8) % 6) < 3.2) & (np.abs(tu) > 1); zz = np.asarray(I(np.repeat((z * 255.)[..., None], 3, 2)).convert('L').filter(ImageFilter.GaussianBlur(k * .5))).astype(np.float32) / 255; im = mix(im, C('#4a443c'), (zz * (.45 + n * .4))[..., None])
    if 'mud' in cond: z = np.clip((n - .50 + n2 * .2 - .08) * 9, 0, 1); im = mix(im, C('#6a5136') * light[..., None], (z * .78)[..., None])
    if 'salt' in cond: z = np.clip((n - .50) * 8, 0, 1) * (.5 + n2 * .6); im = mix(im, C('#e8e6de'), np.clip(z * .55, 0, 1)[..., None])
    if 'faded' in cond: im = mix(im, C('#d8d2c2') * light[..., None], .34)
    if 'wet' in cond: z = np.clip((n - .44) * 12, 0, 1); im *= (1 - z * .30)[..., None]
    if 'frost' in cond: z = samp(tex(84, 4, 2), xx / W * 2, yy / H * 2); im = mix(im, C('#eef3f8'), (np.clip((z - .42) * 4, 0, 1) * .62)[..., None])
    if 'paint' in cond:
        for _ in range(22): fx, fy, r = q.uniform(-26, 26), q.uniform(-40, 26), q.uniform(.6, 2.3); im = np.where((np.hypot(lx - fx, ly - fy) < r)[..., None], C('#e8eef0') * light[..., None], im)
    # plate
    bg = np.ones((H, W, 3), np.float32) * C('#ece5d3'); bg *= (.97 + (samp(tex(86, 90), xx / W, yy / H) - .5) * .09 + (samp(tex(84, 4, 2), xx / W * 2, yy / H * 2) - .5) * .05)[..., None]
    shd = np.asarray(ImageChops.offset(mask, int(2.6 * k), int(3.2 * k)).filter(ImageFilter.GaussianBlur(2.6 * k))).astype(np.float32) / 255; bg *= (1 - shd * .46)[..., None]
    if 'hole' in cond or 'hole2' in cond: hz_ = np.asarray(hole).astype(np.float32) / 255; bg *= (1 - hz_ * .35)[..., None]
    im = mix(bg, im, mk[..., None]); pil = I(im); d = ImageDraw.Draw(pil)
    if extra == 'string': pts = [P(0, 46), P(-14, 56), P(-30, 50), P(-44, 62), P(-60, 54)]; [d.line([(x0 + o_, y0_ + 3), (x1 + o_, y1 + 3)], fill=(150, 140, 120), width=k) for (x0, y0_), (x1, y1) in zip(pts, pts[1:]) for o_ in (0,)]; d.line(pts, fill=rgb(col2), width=int(1.5 * k), joint='curve')
    if extra == 'ticket': x, y = P(-4, 44); d.line([P(0, 36), (x, y)], fill=(160, 160, 160), width=k); d.polygon([(x - 24, y), (x + 30, y + 4), (x + 26, y + 96), (x - 28, y + 92)], fill=(246, 246, 240)); d.rectangle([x - 20, y + 10, x + 22, y + 30], fill=(40, 90, 160)); [d.line([(x - 20 + i * 5, y + 54), (x - 21 + i * 5, y + 82)], fill=(20, 20, 20), width=2 + i % 3) for i in range(8)]
    if extra == 'name': ft = font('Comic Sans MS Bold', 7 * k); t_ = Image.new('RGBA', (30 * k, 12 * k)); ImageDraw.Draw(t_).rectangle([0, 0, 30 * k, 12 * k], fill=(240, 238, 226, 255)); ImageDraw.Draw(t_).text((2 * k, 0), 'JENNY', font=ft, fill=(30, 30, 120, 255)); t_ = t_.rotate(-ang, expand=True); x, y = P(0, 39); pil.paste(t_, (int(x - t_.width / 2), int(y - t_.height / 2)), t_); d = ImageDraw.Draw(pil)
    if extra == 'studs': [(d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(190, 192, 196)), d.ellipse([x - 4, y - 5, x, y - 1], fill=(246, 246, 248))) for x, y in [P(a_, b) for a_ in (-15, -5, 5, 15) for b in (39, 48)] + [P(a_, -2) for a_ in (-15, -5, 5, 15)]]
    if extra == 'button': [d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=(236, 228, 206), outline=(120, 110, 90)) for x, y in [P(10, 40)]]
    if extra == 'pearls': [d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(252, 250, 244), outline=(190, 184, 170)) for x, y in [P(-13, y_) for y_ in (36, 41, 46, 51, 56)]]
    # the quarter, for scale
    qx, qy, r = W - 21 * k, H - 27 * k, 9.4 * k; sh = Image.new('L', (W, H)); ImageDraw.Draw(sh).ellipse([qx - r + 6, qy - r + 8, qx + r + 6, qy + r + 8], fill=120); pil.paste((120, 112, 96), (0, 0), sh.filter(ImageFilter.GaussianBlur(5))); d = ImageDraw.Draw(pil); d.ellipse([qx - r, qy - r, qx + r, qy + r], fill=(150, 152, 156)); d.ellipse([qx - r + 2, qy - r + 2, qx + r - 4, qy + r - 4], fill=(206, 208, 210)); d.ellipse([qx - r + 6, qy - r + 6, qx + r - 6, qy + r - 6], fill=(184, 186, 190)); d.ellipse([qx - 13, qy - 20, qx + 12, qy + 8], fill=(214, 216, 218)); d.polygon([(qx - 10, qy + 2), (qx + 8, qy + 2), (qx + 16, qy + 22), (qx - 14, qy + 24)], fill=(210, 212, 214)); d.line([(qx - 13, qy - 6), (qx - 18, qy + 1), (qx - 12, qy + 3)], fill=(214, 216, 218), width=5); d.arc([qx - 15, qy - 22, qx + 13, qy + 9], 300, 90, fill=(140, 142, 146), width=4)
    # ruler and tag
    y = H - 13 * k; d.rectangle([10 * k, y, W - 10 * k, y + 8 * k], fill=(250, 248, 240), outline=(90, 84, 70))
    for i in range(41): x = 10 * k + (W - 20 * k) * i / 40; h = (5 if i % 10 == 0 else 3.6 if i % 5 == 0 else 2.2) * k; c = (40, 36, 30); d.line([(x, y), (x, y + h)], fill=c, width=max(1, k // 2))
    d.rectangle([7 * k, 7 * k, 68 * k, 19 * k], fill=(252, 250, 244), outline=(120, 110, 90)); d.text((11 * k, 7.2 * k), label or 'No. ' + (lambda z: f'{int(z):,}' if z.isdigit() else '1,' + z[1:])(NUM[no]), font=font('Courier New Bold', 10 * k), fill=(40, 36, 30))
    pil = digicam(pil.resize((GW, GH), Image.LANCZOS), grain=3, soft=.25, sat=1, con=1.02, seed=seed); jpg(pil, f'assets/sites/gary/g{NUM[no]}.jpg', q=52)
GLOVES = {
 '1991.001': N(kind='mitten', col='#35609c', pat='flake', cuff='rib', ccol='#35609c', cond=['salt'], ang=-8, size=.82), '1991.002': N(kind='work', col='#9a6a3c', fab='leather', cuff='gaunt', ang=6, cond=['wet']),
 '1992.001': N(col='#b8322e', hand='R', ang=10, spread=1.3), '1992.004': N(col='#e8cf3a', fab='rubber', cuff='long', ang=-5, spread=.8), '1993.001': N(kind='mitten', col='#3f8a4a', hand='R', pat='band', col2='#f0ead8', extra='string', ang=12, size=.78), '1993.003': N(col='#26242a', hand='R', fab='leather', cuff='band', ang=-10, spread=.6),
 '1994.002': N(kind='ski', col='#6a3f96', hand='R', fab='nylon', pat='panel', col2='#2aa6a0', cuff='strap', ang=5), '1994.005': N(kind='fingerless', col='#7d8084', hand='R', ang=-6), '1995.001': N(col='#eeece4', fab='fine', cuff='band', ang=4, spread=1.2, cond=['mud']), '1995.003': N(kind='work', col='#d9d2b0', fab='canvas', pat='floral', col2='#6a8ac0', cuff='rib', ccol='#5f8a5a', ang=-12), '1995.006': N(kind='oven', col='#b04a3a', pat='dots', col2='#efe6d0', fab='canvas', cuff='none', ang=8, hand='R'),
 '1996.001': N(kind='mitten', col='#4a4038', pat='fair', col2='#e9dcc0', ang=-6), '1996.004': N(kind='hockey', col='#b3262a', hand='R', fab='nylon', pat='panel', col2='#1e1e22', cuff='gaunt', ccol='#1e1e22', ang=3), '1997.001': N(col='#b8925a', fab='fine', cuff='knitlong', ang=-4, spread=.7), '1997.003': N(kind='chopper', col='#cfa25a', hand='R', fab='suede', cuff='band', ang=9, cond=['wet']), '1997.007': N(col='#ee7420', hand='R', fab='fleece', cuff='rib', ang=-14, spread=1.3),
 '1998.001': N(kind='infant', col='#f2f0ea', fab='fine', cuff='band', ccol='#a9c8e6', size=.5, ang=14), '1998.002': N(col='#27304e', hand='R', fab='fine', ang=3, size=.82), '1998.005': N(col='#5a5f58', fab='canvas', cond=['tire', 'mud'], cuff='rib', ang=-18, spread=1.5), '1999.001': N(col='#f6f4ee', fab='fine', pat='lace', col2='#dcd6c8', cuff='long', ang=5, spread=.5, extra='pearls'), '1999.004': N(kind='mitten', col='#c8e23a', fab='nylon', pat='palm', col2='#2a2a2e', cuff='strap', ang=-9), '1999.006': N(col='#dfe6e2', hand='R', fab='rubber', cuff='none', ang=16, spread=1.6),
 '2000.001': N(kind='mitten', col='#b52a2c', hand='R', pat='bands3', col2='#f3efe4', ang=6), '2000.002': N(col='#3d5a48', hand='R', pat='argyle', col2='#8a3a34', fab='fine', ang=-5), '2000.004': N(kind='work', col='#dcd2b4', fab='canvas', cuff='rib', ccol='#3a5aa0', cond=['mud'], ang=11), '2000.008': N(col='#1c1c1f', fab='fine', pat='bones', ang=-3, spread=1.5),
 '2001.001': N(col='#a48cc4', hand='R', fab='suede', cuff='fur', ccol='#ece6de', ang=7), '2001.003': N(kind='mitten', pat='rainbow', ang=-11, size=.8, ccol='#7a4a9c'), '2001.005': N(kind='weld', col='#b06a3a', fab='suede', cuff='gaunt', ang=4, cond=['tire']), '2001.009': N(col='#83878b', hand='R', fab='fleece', cuff='band', ang=-7),
 '2002.001': N(col='#f0efe9', fab='leather', cuff='strap', col2='#2c5a8c', ang=8, spread=.8), '2002.002': N(kind='cycling', col='#26262a', hand='R', fab='nylon', pat='panel', col2='#e6c42a', cuff='strap', ang=-9), '2002.004': N(col='#8a5a38', fab='leather', cuff='long', ccol='#8a5a38', ang=5, size=.74, extra='name'), '2002.006': N(kind='mitten', col='#4a2c7c', hand='R', pat='bands3', col2='#e8b82a', ang=-5), '2002.007': N(kind='work', col='#4f7a48', hand='R', fab='canvas', cond=['mud', 'hole'], cuff='rib', ang=13),
 '2003.001': N(kind='cutoff', col='#222226', ang=-8, cond=['faded']), '2003.002': N(kind='mitten', col='#8b8a86', fab='fleece', col2='#5a7a9c', extra='thumb', ang=7, cuff='band'), '2003.005': N(col='#e8559a', hand='R', fab='fine', ang=10, size=.8), '2003.008': N(kind='sock', col='#8a8f96', hand='R', cuff='rib', ccol='#8a8f96', ang=-3),
 '2004.001': N(kind='mitten', col='#c02a24', hand='R', cuff='rib', ccol='#eadfcf', ang=-7, size=.74, cond=['frost']), '2004.002': N(col='#2f8f92', fab='chenille', ang=6), '2004.003': N(kind='ski', col='#2a2c32', hand='R', fab='nylon', pat='panel', col2='#5c6068', cuff='strap', extra='ticket', ang=-6), '2004.005': N(kind='work', col='#a5713f', hand='R', fab='leather', cuff='gaunt', cond=['tire', 'frost'], ang=15, spread=1.5), '2004.006': N(col='#f1efe8', fab='fine', pat='grips', col2='#3a6ac0', cuff='rib', ang=-10), '2004.009': N(col='#74777a', fab='knit', cuff='rib', ang=3, cond=['hole']),
 '1992.007': N(col='#4c3a5c', fab='fine', pat='band', col2='#d8c8a0', cuff='rib', ang=-7, spread=1.2), '1993.004': N(kind='mitten', col='#b8282c', cuff='rib', ang=9, size=.76), '2003.009': N(kind='mitten', col='#5a9ac8', hand='R', pat='stripes', col2='#f2f0ea', ang=-9, size=.86),
 '2004.0015': N(col='#7a5638', fab='knit', col2='#4a7a86', extra='thumb', cuff='rib', ang=-5, spread=1.1), '2004.004': N(col='#1b1a1c', hand='R', fab='leather', cuff='gaunt', extra='studs', ang=-4, cond=['shine']), '2004.0045': N(kind='mitten', col='#a83a34', cuff='rib', ang=12, size=.7, cond=['faded']),
 '2004.008': N(col='#6a4a34', fab='fleece', cuff='band', ang=-12, spread=1.3, size=1.06, cond=['wet']), '2004.010': N(col='#6e4526', hand='R', fab='leather', cuff='band', ang=5, spread=.9),
}
# the number on the tag: one to one thousand three hundred and seventy-seven
NUM = {'1991.001': '1', '1991.002': '2', '1992.001': '31', '1992.004': '58', '1992.007': '77', '1993.001': '164', '1993.003': '189', '1993.004': '212', '1994.002': '260', '1994.005': '301', '1995.001': '377', '1995.003': '402', '1995.006': '431', '1996.001': '470', '1996.004': '498', '1997.001': '560', '1997.003': '588', '1997.007': '631', '1998.001': '671', '1998.002': '690', '1998.005': '733', '1999.001': '781', '1999.004': '822', '1999.006': '840',
 '2000.001': '870', '2000.002': '889', '2000.004': '921', '2000.008': '957', '2001.001': '970', '2001.003': '991', '2001.005': '1018', '2001.009': '1034', '2002.001': '1066', '2002.002': '1071', '2002.004': '1080', '2002.006': '1092', '2002.007': '1101', '2003.001': '1118', '2003.002': '1126', '2003.005': '1131', '2003.008': '1139', '2003.009': '1152', '2004.001': '1158', '2004.0015': '1170', '2004.002': '1186', '2004.003': '1190', '2004.004': '1204', '2004.0045': '1204A', '2004.006': '1251', '2004.007a': '1290a', '2004.007b': '1290b', '2004.008': '1322', '2004.005': '1349', '2004.009': '1376', '2004.010': '1377'}
def _g(n): glove(n, seed=int(n[2:4]) * 100 + int(n[-3:]), **GLOVES[n])
def gary(*only):
    with Pool(4) as p: p.map(_g, [n for n in GLOVES if not only or n in only])
    if only: return
    # the pair that broke the system: both halves on one plate
    glove('2004.007a', kind='mitten', col='#6a8a3c', pat='band', col2='#e8d8a0', size=.62, ang=-12, seed=7, label='No. 1,290'); glove('2004.007b', kind='mitten', hand='R', col='#6a8a3c', pat='band', col2='#e8d8a0', size=.62, ang=12, seed=7)
    a, b = Image.open(out('assets/sites/gary/g1290a.jpg')), Image.open(out('assets/sites/gary/g1290b.jpg')); pair = Image.new('RGB', (GW, GH)); pair.paste(a, (0, 0)); m = Image.new('L', (GW, GH)); ImageDraw.Draw(m).rectangle([GW // 2, 24, GW, GH - 18], fill=255); pair.paste(ImageChops.offset(b, 50, 0), (0, 0), m); pair.paste(ImageChops.offset(a, -46, 0).crop((0, 24, GW // 2, GH - 18)), (0, 24)); jpg(pair, 'assets/sites/gary/g1290.jpg', q=55)
    for c in 'ab': os.remove(out(f'assets/sites/gary/g1290{c}.jpg'))
    # letterhead: an engraved-looking glove and the name of the institution
    b = canvas(560, 84, '#2e4438'); d = ImageDraw.Draw(b); d.rectangle([3, 3, 556, 80], outline=rgb('#a89a68')); d.rectangle([6, 6, 553, 77], outline=rgb('#5d7062')); put(b, text('The Lost Glove Archive', 'Georgia', 30, '#f2ead2', shadow='#16241c'), 78, 11); put(b, text('EST. 1991   DULUTH, MINNESOTA   SINGLE GLOVES FOUND IN PUBLIC PLACES', 'Verdana', 10, '#c4b888'), 79, 50)
    h = canvas(44 * 4, 60 * 4); e = ImageDraw.Draw(h)
    for x, t, r in ((9, 20, 3), (17, 10, 3.2), (25, 8, 3.2), (33, 14, 3)): e.rounded_rectangle([(x - r) * 4, t * 4, (x + r) * 4, 44 * 4], r * 4, fill=rgb('#e9dfbd') + (255,))
    e.rounded_rectangle([6 * 4, 27 * 4, 36 * 4, 50 * 4], 20, fill=rgb('#e9dfbd') + (255,)); e.line([(34 * 4, 42 * 4), (42 * 4, 27 * 4)], fill=rgb('#e9dfbd') + (255,), width=26); e.ellipse([39 * 4, 23 * 4, 45 * 4, 30 * 4], fill=rgb('#e9dfbd') + (255,)); e.rectangle([8 * 4, 52 * 4, 34 * 4, 58 * 4], fill=rgb('#e9dfbd') + (255,)); put(b, down(h, 4), 20, 12); gif(b, 'assets/sites/gary/masthead.gif', colors=48, transparent=False)
    jpg(digicam(photo(514, 300, 200, .5, .6), stamp="1 18 '04", warm=-.3), 'assets/sites/gary/street.jpg', q=42) if False else None
    jpg(digicam(photo(964, 300, 200, .5, .6), stamp="12 11 '03", sat=.8), 'assets/sites/gary/route9.jpg', q=42); jpg(digicam(photo(694, 300, 200, .5, .5), flash=.2, sat=.8, stamp="2 3 '04"), 'assets/sites/gary/bus.jpg', q=42)
    # a glove on a fence post, the way he leaves them
    im = photo(59, 300, 220, .8, .4, 1.25); g = Image.open(out('assets/sites/gary/g870.jpg')).convert('RGB').crop((52, 30, 168, 240)); a = np.asarray(g).astype(int); m = Image.fromarray((((a[..., 0] - a[..., 2]) > 50) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(1)); g, m = g.resize((58, 105)).rotate(8, expand=True), m.resize((58, 105)).rotate(8, expand=True); im.paste(g, (145, 2), m); jpg(digicam(im, stamp="11 30 '02", sat=.8), 'assets/sites/gary/post.jpg', q=45)
    if os.path.exists(out('assets/sites/ray/award_ray.gif')): open(out('assets/sites/gary/award_ray.gif'), 'wb').write(open(out('assets/sites/ray/award_ray.gif'), 'rb').read())
    stat = {'here': '#3a6a48', 'left': '#a8782a', 'home': '#8a2c2c'}
    for n, c in stat.items(): b = canvas(9, 9); ImageDraw.Draw(b).ellipse([0, 0, 8, 8], fill=rgb(c) + (255,)); gif(b, f'assets/sites/gary/dot_{n}.gif', colors=8)

# ═══ THE DANCING POTATO ══════════════════════════════════════════════════════
PS, PH = 96, 112
def spud(move, f, wear='plain', S=PS):
    """One frame of one potato. Local coordinates: origin at the middle of the potato, y up is negative."""
    im = Image.new('RGBA', (S, PH), (0, 0, 0, 0)); d = ImageDraw.Draw(im); t = f / 8; s2 = math.sin(t * 2 * math.pi); c2 = math.cos(t * 2 * math.pi); s4 = math.sin(t * 4 * math.pi); hop = abs(math.sin(t * 2 * math.pi)); turn = 0
    if move == 'shuffle': dx, dy, sx, sy, tl = s2 * 9, -hop * 4, 1 - hop * .04, 1 + hop * .05, s2 * 12; aL, aR = (200 + s2 * 50, 150 + s2 * 60), (-20 + s2 * 50, 30 + s2 * 60); lL, lR = (-9 + max(0, -s2) * -8, -max(0, -s2) * 8), (9 + max(0, s2) * 8, -max(0, s2) * 8)
    elif move == 'spin': dx, dy, sx, sy, tl = 0, -hop * 2, .78 + .22 * abs(c2), 1, 0; turn = t * 4; aL, aR = (180 + 8 * s4, 170), (0 - 8 * s4, 10); lL, lR = (-9 * c2, -max(0, s4) * 4), (9 * c2, -max(0, -s4) * 4)
    elif move == 'hop':
        h = max(0, math.sin(t * 2 * math.pi)); q = max(0, -math.sin(t * 2 * math.pi)); dx, dy, sx, sy, tl = 0, -h * 19 + q * 5, 1 - h * .08 + q * .13, 1 + h * .10 - q * .15, 0; aL, aR = (200 + h * 55 - q * 30, 215 + h * 45 - q * 60), (-20 - h * 55 + q * 30, -35 - h * 45 + q * 60); lL, lR = (-9 - h * 7, -h * 5), (9 + h * 7, -h * 5)
    else: k = f // 2; dx, dy, sx, sy, tl = (-3, 3, 3, -3)[k], 0, 1, 1, (-6, 6, 6, -6)[k] * (1 if f % 2 else .4); aL, aR = ((180, 270), (180, 90), (90, 180), (180, 270))[k], ((0, 90), (0, -90), (90, 0), (0, 90))[k]; lL, lR = (-9, -5 if k == 1 else 0), (9, -5 if k == 3 else 0)
    gy = 102; cx, cy = S / 2 + dx, 66 + dy + (1 - sy) * 20; a = math.radians(tl)
    def T(x, y): x, y = x * sx, y * sy; return (cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a))
    ink = rgb('#3a2412') + (255,); K = lambda c: rgb(c) + (255,)
    face = turn == 0 or turn < .8 or turn > 3.2; side = 0 if turn == 0 else math.sin(turn / 4 * 2 * math.pi); foot = {'pirate': '#2a2018', 'astro': '#e8ecf0', 'santa': '#1c1c1c'}.get(wear, '#7a3f1c'); hand = {'oneglove': '#f6c8a0', 'astro': '#e8ecf0', 'tophat': '#ffffff', 'santa': '#f0f0f0'}.get(wear, '#f4e2b8')
    def leg(l, sd):
        hx, hy = T(sd * 9, 24); fx, fy = S / 2 + dx * .55 + l[0], gy + l[1]; kx, ky = (hx + fx) / 2 + sd * 2.5, (hy + fy) / 2; d.line([(hx, hy), (kx, ky), (fx, fy - 2)], fill=ink, width=3); d.ellipse([fx - 5 + sd * 2, fy - 4, fx + 5 + sd * 2, fy + 2], fill=K(foot), outline=ink)
    def arm(an, sd):
        x0, y0 = T(sd * 21, 0); a1, a2 = math.radians(an[0]), math.radians(an[1]); x1, y1 = x0 + math.cos(a1) * 10, y0 + math.sin(a1) * 10; x2, y2 = x1 + math.cos(a2) * 10, y1 + math.sin(a2) * 10; d.line([(x0, y0), (x1, y1), (x2, y2)], fill=ink, width=3); g = '#c02a24' if wear == 'oneglove' and sd > 0 else hand; r = 4 if wear != 'oneglove' or sd < 0 else 5; d.ellipse([x2 - r, y2 - r, x2 + r, y2 + r], fill=K(g), outline=ink)
    leg(lL, -1); leg(lR, 1)
    if wear == 'astro': d.rounded_rectangle([cx - 24, cy - 8, cx + 24, cy + 24], 5, fill=K('#aab4be'), outline=ink)
    arm(aL, -1); arm(aR, 1)
    R0 = [1, 1.02, 1.03, .98, .95, .97, 1.02, 1.05, 1.02, .96, .95, .99]; N_ = 48
    def blob(k, ox=0, oy=0):
        pts = []
        for i in range(N_): th = i / N_ * 2 * math.pi; j = i / N_ * 12; b = R0[int(j) % 12] * (1 - j % 1) + R0[(int(j) + 1) % 12] * (j % 1); pts.append(T(math.cos(th) * 23 * b * k + ox, math.sin(th) * 29 * b * k + oy))
        return pts
    skin = ('#c98f4a', '#e0b06a', '#a06c32') if wear != 'foil' else ('#b8bec6', '#e6eaf0', '#868e98')
    d.polygon(blob(1), fill=K(skin[2]), outline=ink); d.line(blob(1) + blob(1)[:1], fill=ink, width=2); d.polygon(blob(.90, -1.6, -1.6), fill=K(skin[0])); d.polygon(blob(.5, -6, -9), fill=K(skin[1]))
    for x, y, r in ((-14, 12, 1.2), (12, -15, 1.3), (15, 7, 1), (-4, 21, 1.2), (-16, -6, 1), (7, 17, 1)): X, Y = T(x - side * 8, y); d.ellipse([X - r, Y - r * .7, X + r, Y + r * .7], fill=K('#7c5224' if wear != 'foil' else '#767e88'))
    if wear == 'foil':
        for x0, y0, x1, y1 in ((-18, 4, -8, 10), (-2, 12, 9, 7), (4, 20, 15, 15), (-15, 18, -6, 23), (10, -2, 19, 2)): d.line([T(x0, y0), T(x1, y1)], fill=K('#ffffff'), width=1); d.line([T(x0, y0 + 2), T(x1, y1 + 2)], fill=K('#7c8690'), width=1)
        d.polygon([T(-17, -18), T(-9, -25), T(0, -21), T(9, -26), T(17, -17), T(10, -12), T(0, -15), T(-10, -11)], fill=K('#f6ecc0'), outline=ink); d.polygon([T(-5, -27), T(5, -27), T(6, -19), T(-4, -19)], fill=K('#ffd83a'), outline=ink)
    if face:
        o = side * 11
        for e in (-7, 7): X, Y = T(e + o, -6); w = 3.4 * (1 - abs(side) * .25); d.ellipse([X - w, Y - 4, X + w, Y + 4], fill=(255, 255, 255, 255), outline=ink); X, Y = X + side * 1.5 + s2 * .8 * (move == 'shuffle'), Y + 1; d.rectangle([round(X) - 1, round(Y) - 1, round(X), round(Y) + 1], fill=ink)
        m0 = [T(-7 + o, 4), T(-3 + o, 8), T(3 + o, 8), T(7 + o, 4)]
        if move == 'hop' and dy < -6: d.polygon([T(-6 + o, 4), T(6 + o, 4), T(3 + o, 11), T(-3 + o, 11)], fill=K('#7a1c1c'), outline=ink)
        elif move == 'starch': d.line([T(-6 + o, 6), T(6 + o, 6)], fill=ink, width=2)
        else: d.line(m0, fill=ink, width=2)
        for e in (-12, 12): X, Y = T(e + o, 3); d.ellipse([X - 2, Y - 1.5, X + 2, Y + 1.5], fill=K('#d98a5a' if wear != 'foil' else '#c8a0a0'))
    def poly(pts, c): d.polygon([T(*p) for p in pts], fill=K(c), outline=ink)
    o = side * 6
    if wear in ('tophat',): poly([(-15, -27), (15, -27), (15, -24), (-15, -24)], '#1e1e24'); poly([(-10, -45), (10, -45), (9, -27), (-9, -27)], '#26262e'); poly([(-9, -32), (9, -32), (9, -28), (-9, -28)], '#b02030'); poly([(-5 + o, 14), (0 + o, 17), (5 + o, 14), (5 + o, 20), (0 + o, 17), (-5 + o, 20)], '#b02030')
    elif wear == 'cowboy': poly([(-24, -27), (-16, -23), (16, -23), (24, -27), (18, -20), (-18, -20)], '#8a5a2c'); poly([(-11, -25), (-10, -37), (-3, -34), (3, -34), (10, -37), (11, -25)], '#9c6a36'); poly([(-9 + o, 13), (9 + o, 13), (0 + o, 22)], '#c23a2e')
    elif wear == 'tutu':
        for i in range(-3, 4): poly([(i * 7 - 5, 12), (i * 7 + 5, 12), (i * 9 + 5, 22 + abs(s2) * 2), (i * 9 - 5, 22 + abs(s2) * 2)], '#f6a8cc' if i % 2 else '#fcc8e0')
        poly([(-10, -28), (-5, -33), (0, -29), (5, -33), (10, -28), (5, -25), (0, -27), (-5, -25)], '#f07ab0')
    elif wear == 'disco':
        if face: poly([(-12 + o, -10), (-1 + o, -10), (-2 + o, -3), (-10 + o, -3)], '#2a2050'); poly([(1 + o, -10), (12 + o, -10), (10 + o, -3), (2 + o, -3)], '#2a2050')
        poly([(-17, 11), (0, 24), (17, 11), (20, 20), (12, 27), (-12, 27), (-20, 20)], '#e83aa0' if f % 2 else '#3ac8e8'); X, Y = T(0 + o, 19); d.ellipse([X - 3, Y - 3, X + 3, Y + 3], fill=K('#ffd83a'), outline=ink)
    elif wear == 'pirate':
        poly([(-21, -22), (-15, -35), (0, -40), (15, -35), (21, -22), (0, -26)], '#1c1c20'); X, Y = T(0, -32); d.ellipse([X - 3, Y - 3, X + 3, Y + 2], fill=(240, 240, 240, 255)); d.line([T(-5, -28), T(5, -28)], fill=(240, 240, 240, 255), width=1)
        if face: poly([(2 + o, -10), (12 + o, -10), (11 + o, -2), (4 + o, -2)], '#1c1c20'); d.line([T(-18, -18), T(5 + o, -9)], fill=ink, width=1)
    elif wear == 'astro':
        X, Y = T(0, -5); d.ellipse([X - 26, Y - 27, X + 26, Y + 21], outline=K('#e8eef4'), width=3); d.ellipse([X - 27, Y - 28, X + 27, Y + 22], outline=ink); d.arc([X - 20, Y - 21, X + 16, Y + 12], 190, 250, fill=(255, 255, 255, 255), width=3); poly([(-15, 16), (15, 16), (13, 27), (-13, 27)], '#e8ecf0'); poly([(-5, 19), (1, 19), (1, 23), (-5, 23)], '#d03030'); poly([(4, 19), (8, 19), (8, 23), (4, 23)], '#3060d0')
    elif wear == 'grad': poly([(-12, -25), (12, -25), (11, -31), (-11, -31)], '#20264a'); poly([(-20, -32), (0, -39), (20, -32), (0, -26)], '#2c3464'); d.line([T(0, -33), T(15, -30), T(15, -21 + s2 * 2)], fill=K('#f2c83a'), width=2)
    elif wear == 'santa': poly([(-16, -21), (16, -21), (8, -36), (17 + s2 * 3, -42), (4, -43), (-9, -34)], '#c8242a'); poly([(-18, -23), (18, -23), (18, -18), (-18, -18)], '#f8f8f8'); X, Y = T(17 + s2 * 3, -41); d.ellipse([X - 4, Y - 4, X + 4, Y + 4], fill=(250, 250, 250, 255), outline=ink)
    return im
WEAR = ['plain', 'tophat', 'cowboy', 'tutu', 'disco', 'pirate', 'astro', 'grad', 'santa', 'foil', 'oneglove']; MOVES = ['shuffle', 'spin', 'hop', 'starch']
def potato():
    P = 'assets/sites/potato/'
    for w in WEAR:
        sh = Image.new('RGBA', (PS * 8, PH * 4), (0, 0, 0, 0))
        for j, m in enumerate(MOVES):
            for f in range(8): sh.paste(spud(m, f, w), (f * PS, j * PH))
        gif(sh, P + f'sheet_{w}.gif', colors=40); gif([spud('shuffle', f, w) for f in range(8)], P + f'p_{w}.gif', ms=110, colors=32)
    gif([spud('hop', f) for f in range(8)], P + 'hop.gif', ms=100, colors=32); gif([spud('spin', f) for f in range(8)], P + 'spin.gif', ms=100, colors=32)
    gif([spud('shuffle', f).resize((48, 56), Image.BOX) for f in range(8)], P + 'potato_small.gif', ms=110, colors=32)
    still = spud('hop', 0); gif(still, P + 'still.gif', colors=32)
    fr = []
    for f in range(8): b = canvas(88, 31, '#5a2d82'); bevel(b, 1, '#a070d0', '#301050'); put(b, spud('shuffle', f).crop((16, 34, 80, 108)).resize((27, 30), Image.BOX), 2, 1); put(b, text('DANCING', 'Arial Black', 9, '#ffe23a', pad=0), 31, 4); put(b, text('POTATO', 'Arial Black', 10, '#ffffff', pad=0), 31, 15); fr.append(b)
    gif(fr, P + 'b88potato.gif', ms=110, colors=48, transparent=False)
    ban = []
    for f in range(8):
        b = canvas(468, 60, '#5a2d82'); d = ImageDraw.Draw(b)
        for i in range(0, 480, 24): d.rectangle([i, 0, i + 11, 60], fill=rgb('#64358f') + (255,))
        for i in range(5): put(b, spud(('shuffle', 'hop', 'spin', 'hop', 'shuffle')[i], (f + i * 2) % 8, WEAR[i * 2]).resize((51, 60), Image.BOX), 8 + i * 48 if i < 2 else 250 + i * 48, 0)
        put(b, text('IT IS A POTATO. IT DANCES.', 'Arial Black', 11, '#ffe23a', outline='#2a0a4a'), 112, 18); ban.append(b)
    gif(ban, P + 'banner.gif', ms=110, colors=64, transparent=False)
    t = canvas(440, 74); put(t, text('The Dancing Potato', 'Comic Sans MS Bold', 40, '#ffe23a', outline='#5a2d82', ow=3, shadow='#2a0a4a', gradient=['#fff6a0', '#ffc81e', '#f08a1e']), 'c', 4); gif(t, P + 'title.gif', colors=48)
    tile = Image.new('RGB', (48, 48), rgb('#8fd0a0')); d = ImageDraw.Draw(tile)
    for x, y in ((0, 0), (24, 24)): d.rectangle([x, y, x + 23, y + 23], fill=rgb('#9fdcae'))
    gif(tile, P + 'bg_check.gif', colors=4, transparent=False)
    fl = canvas(320, 40); d = ImageDraw.Draw(fl)
    for r in range(3):
        for i in range(-2, 22): x0, x1 = 160 + (i * 20 - 200) * (.7 + r * .15), 160 + ((i + 1) * 20 - 200) * (.7 + r * .15); y = r * 13; x2, x3 = 160 + (i * 20 - 200) * (.85 + r * .15), 160 + ((i + 1) * 20 - 200) * (.85 + r * .15); d.polygon([(x0, y), (x1, y), (x3, y + 13), (x2, y + 13)], fill=rgb(('#e04a8a', '#4a8ae0', '#f0c83a', '#5ac070')[(i * 3 + r * 5) % 4]) + (255,))
    gif(fl, P + 'floor.gif', colors=8)
    def spudpic(sd, cols, n=1, holes=3):
        k = 3; im = vgrad(200 * k, 150 * k, *cols); q = R(sd); d = ImageDraw.Draw(im)
        for i in range(n):
            x, y, w, h = (q.uniform(60, 140) if n == 1 else 50 + i * 100 / max(1, n - 1)) * k, q.uniform(70, 88) * k, q.uniform(38, 56) * k / n ** .3, q.uniform(28, 40) * k / n ** .3; pts = [(x + math.cos(a) * w * q.uniform(.93, 1.06), y + math.sin(a) * h * q.uniform(.93, 1.06)) for a in np.linspace(0, 6.28, 22)]; d.ellipse([x - w, y + h * .6, x + w, y + h * 1.25], fill=(40, 30, 20, 255)); d.polygon(pts, fill=rgb('#b58248') + (255,)); d.polygon([(x + (a - x) * .8 - w * .1, y + (b - y) * .75 - h * .12) for a, b in pts], fill=rgb('#c99a5e') + (255,))
            for _ in range(8): a, b = q.uniform(-.6, .6) * w, q.uniform(-.5, .5) * h; d.ellipse([x + a - 5, y + b - 3, x + a + 5, y + b + 3], fill=rgb('#8a5c2c') + (255,))
        return im.resize((200, 150), Image.LANCZOS)
    for i, (c, n, st) in enumerate(((('#6a7a5a', '#8a8068'), 1, "3 2 '04"), (('#3a4a6a', '#7a6a58'), 2, "6 19 '03"), (('#a8a090', '#c8c0a8'), 1, "9 9 '04"), (('#5a3a3a', '#3a2a22'), 3, "11 1 '04"))): jpg(digicam(spudpic(i + 3, c, n).convert('RGB').filter(ImageFilter.GaussianBlur(.8)), stamp=st, flash=.5, grain=7), P + f'reader{i + 1}.jpg', q=42)

# ═══ THE MOON IS HOLLOW ══════════════════════════════════════════════════════
def moon(sz, rot=0, seed=5, k=2):
    n = sz * k; y, x = np.mgrid[0:n, 0:n].astype(np.float32); x = (x - n / 2 + .5) / (n / 2) * 1.02; y = (y - n / 2 + .5) / (n / 2) * 1.02; r = np.hypot(x, y); z = np.sqrt(np.clip(1 - r * r, 0, 1)); lon = np.arctan2(x, z) / (2 * math.pi) + rot; lat = np.arcsin(np.clip(y, -1, 1)) / math.pi
    m = samp(tex(90, 170), lon * 1.0, lat * 1.0 + .3); g = samp(tex(91, 40), lon * 2, lat * 2); v = .60 + np.clip((m - .5) * 2.6, -.26, .22) + (g - .5) * .28; q = R(seed)
    for _ in range(46):
        cl, ct, cr = q.random(), q.uniform(-.42, .42), q.uniform(.008, .04) * q.choice([1, 1, 1, 1.9]); dl = (lon - cl + .5) % 1 - .5; dd = np.hypot(dl * 2 * np.cos(lat * math.pi), lat - ct) / cr; v += np.where(dd < 1, -.10 * (1 - dd ** 4), 0) + np.exp(-((dd - 1.05) / .18) ** 2) * .16
    li = np.clip(x * -.35 + y * -.25 + z * .95, 0, 1); a = np.clip(v * (.18 + li * .98), 0, 1); al = np.clip((1 - r) * n / 2, 0, 1); rgb_ = np.stack([a * 255, a * 250, a * 232, al * 255], -1).astype(np.uint8); return Image.fromarray(rgb_, 'RGBA').resize((sz, sz), Image.LANCZOS)
def hand(d, pts, col, w=3, seed=1, j=1.4):
    q = R(seed); o = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) / 9))
        for i in range(n): t = i / n; o.append((x0 + (x1 - x0) * t + q.uniform(-j, j), y0 + (y1 - y0) * t + q.uniform(-j, j)))
    o.append(pts[-1]); d.line(o, fill=col, width=w, joint='curve')
def circ(x, y, r, n=40, a0=0, a1=2 * math.pi, sq=1): return [(x + math.cos(a0 + (a1 - a0) * i / n) * r, y + math.sin(a0 + (a1 - a0) * i / n) * r * sq) for i in range(n + 1)]
def lunar():
    P = 'assets/sites/lunar/'; gif([moon(90, i / 16) for i in range(16)], P + 'moonspin.gif', ms=130, colors=40)
    fr = []
    for c in (['#ff2020', '#ffff20'], ['#ffff20', '#20ff40'], ['#20ff40', '#20d0ff'], ['#20d0ff', '#ff40ff'], ['#ff40ff', '#ff2020']): b = canvas(620, 74); put(b, text('THE MOON IS HOLLOW', 'Impact', 56, '#fff', outline='#ffffff', ow=1, gradient=c), 'c', 'c'); fr.append(b)
    gif(fr, P + 'title.gif', ms=260, colors=64)
    # the diagram, drawn on ruled paper with a ballpoint and two markers
    k = 2; W, H = 560, 430; im = Image.new('RGB', (W * k, H * k), rgb('#f6f2e0')); d = ImageDraw.Draw(im)
    for y in range(44, H, 19): d.line([(0, y * k), (W * k, y * k)], fill=rgb('#b8cfe4'), width=k)
    d.line([(52 * k, 0), (52 * k, H * k)], fill=rgb('#e0a0a0'), width=k)
    for y in (60, 215, 370): d.ellipse([18 * k, y * k, 32 * k, (y + 14) * k], fill=(120, 116, 104))
    blue, red, grn, blk = rgb('#1c2f8c'), rgb('#c0201c'), rgb('#1c7a3a'), rgb('#26262c'); X, Y = 300 * k, 228 * k; L = lambda *p: [(a * k, b * k) for a, b in p]
    for i in range(3): hand(d, circ(X, Y, 142 * k), blue, 3, i + 1, 2.4)
    hand(d, circ(X, Y, 120 * k), blue, 3, 9, 2.4)
    for i in range(64): a = i / 64 * 6.283; hand(d, [(X + math.cos(a) * 121 * k, Y + math.sin(a) * 121 * k), (X + math.cos(a + .05) * 141 * k, Y + math.sin(a + .05) * 141 * k)], blue, 2, i, .8)
    hand(d, L((232, 300), (232, 262), (262, 262), (262, 300)), red, 4, 3); hand(d, L((228, 262), (247, 244), (266, 262)), red, 4, 4); hand(d, L((242, 300), (242, 282), (252, 282), (252, 300)), red, 3, 5); hand(d, L((190, 300), (415, 300)), grn, 4, 6)
    for i in range(18): x = 192 + i * 12.4; hand(d, L((x, 300), (x + 2, 294)), grn, 2, i, .5)
    hand(d, circ(345 * k, 276 * k, 9 * k), blk, 3, 2); hand(d, L((345, 285), (345, 300)), blk, 3, 2); hand(d, L((322, 292), (345, 289), (368, 282)), blk, 3, 2); hand(d, circ(380 * k, 282 * k, 6 * k), blk, 3, 8); hand(d, L((380, 288), (380, 300)), blk, 3, 8)
    hand(d, L((368, 280), (408, 236)), red, 4, 7); hand(d, L((402, 228), (416, 240)), red, 7, 7)
    for r in (12, 20, 28): hand(d, circ(411 * k, 236 * k, r * k, 10, -1.3, .5), red, 3, r)
    hand(d, circ(215 * k, 150 * k, 17 * k), rgb('#c89a10'), 4, 4)
    for i in range(9): a = i / 9 * 6.28; hand(d, [(215 * k + math.cos(a) * 21 * k, 150 * k + math.sin(a) * 21 * k), (215 * k + math.cos(a) * 30 * k, 150 * k + math.sin(a) * 30 * k)], rgb('#c89a10'), 3, i)
    hand(d, circ(X + 40 * k, Y - 131 * k, 15 * k, 20, 0, 6.28, .55), blk, 4, 3); hand(d, L((325, 78), (322, 60)), blk, 3, 1); hand(d, L((355, 80), (366, 66)), blk, 3, 1)
    def lab(x, y, t, sz, c, r=0): ft = font('Comic Sans MS Bold', sz * k); b = Image.new('RGBA', (int(d.textlength(t, font=ft)) + 12, sz * 2 * k)); ImageDraw.Draw(b).text((4, 2), t, font=ft, fill=c + (255,)); b = b.rotate(r, expand=True, resample=Image.BICUBIC); im.paste(b, (int(x * k), int(y * k)), b)
    lab(70, 14, 'FIG. 1   THE MOON (INSIDE)', 17, blue, 1); lab(400, 26, 'THE HATCH', 12, blk, -3); hand(d, L((398, 42), (362, 92)), blk, 2, 1); hand(d, L((362, 92), (374, 86)), blk, 2, 1); hand(d, L((362, 92), (364, 78)), blk, 2, 1)
    lab(452, 158, 'KNOCKING', 13, red, 4); hand(d, L((450, 176), (432, 218)), red, 2, 1); lab(66, 96, 'SMALL SUN', 12, rgb('#a07a08'), 3); hand(d, L((140, 116), (184, 142)), rgb('#a07a08'), 2, 1); lab(62, 330, 'THEIR HOUSE', 12, red, -2); hand(d, L((140, 334), (226, 288)), red, 2, 1)
    lab(456, 320, 'CRUST', 12, blue, 3); lab(446, 336, '20 MI. (MAX)', 11, blue, 3); hand(d, L((452, 330), (412, 314)), blue, 2, 1); lab(262, 306, 'LAWN', 11, grn, 2); lab(330, 246, 'HIM', 10, blk, 0); lab(372, 256, '?', 13, blk, 0); lab(64, 396, 'NOT TO SCALE   O.T.S.  3/9/97', 12, blue, 0)
    hand(d, circ(480 * k, 396 * k, 44 * k, 30, 0, 6.28, .62), rgb('#a88860'), 2, 4, 1); hand(d, circ(482 * k, 397 * k, 41 * k, 30, 0, 6.28, .6), rgb('#c0a880'), 2, 6, 1)
    im = digicam(im.resize((W, H), Image.LANCZOS).rotate(.7, resample=Image.BICUBIC, fillcolor=(214, 208, 190)), grain=3, soft=.3, sat=.95, warm=.3); jpg(im, P + 'diagram.jpg', q=55)
    # three photographs he took himself
    def sky(sz, px_, py_, st, blur=.8, glow=90): b = Image.new('RGB', (320, 240), (6, 8, 16)); a = A(b); yy, xx = np.mgrid[0:240, 0:320]; dd = np.hypot(xx - px_ - sz / 2, yy - py_ - sz / 2); a += (glow * np.exp(-np.maximum(0, dd - sz / 2) / 26))[..., None] * C('#d8dccc') / 255; b = I(a); m = moon(sz, .12); b.paste(m, (px_, py_), m); return digicam(b.filter(ImageFilter.GaussianBlur(blur)), stamp=st, grain=9, soft=.7)
    b = sky(150, 86, 36, "8 30 '04"); d = ImageDraw.Draw(b); hand(d, circ(196, 82, 17), (255, 30, 30), 2, 3, .8); hand(d, [(262, 46), (216, 74)], (255, 30, 30), 3, 1, .6); hand(d, [(216, 74), (226, 62)], (255, 30, 30), 3, 1, .3); hand(d, [(216, 74), (231, 74)], (255, 30, 30), 3, 1, .3); d.text((250, 26), 'DOOR', font=font('Arial Black', 15), fill=(255, 30, 30)); jpg(b, P + 'ev_door.jpg', q=46)
    b = sky(30, 180, 50, None, 1.4, 120); a = A(b); yy, xx = np.mgrid[0:240, 0:320]; a += np.clip((yy - 90) / 150, 0, 1)[..., None] ** 1.5 * np.array([88, 62, 40]); ro = (yy > 176 + np.abs(xx - 90) * .32) & (xx < 190); a[ro] = a[ro] * .1 + np.array([12, 11, 14]); po = (np.abs(xx - 258) < 2) | ((np.abs(yy - 120 - (xx - 258) * .02) < 1.5) & (np.abs(xx - 258) < 30)); a[po] = a[po] * .1; jpg(stampit(I(a), "10 27 '04"), P + 'ev_yard.jpg', q=46)
    b = sky(210, 200, 60, "1 8 '04", 2.4); d = ImageDraw.Draw(b); [hand(d, circ(232 + i * 7, 150 - i * 9, 6), (255, 240, 40), 2, i, .5) for i in range(4)]; d.text((20, 190), 'FOUR ROUND THINGS IN A ROW', font=font('Arial Black', 12), fill=(255, 240, 40)); jpg(b, P + 'ev_row.jpg', q=46)
    # the knocking, as recorded by a pen and a coffee can
    b = Image.new('RGB', (560, 150), rgb('#eef4e6')); d = ImageDraw.Draw(b); [d.line([(x, 0), (x, 150)], fill=rgb('#c4dcc0')) for x in range(0, 560, 14)]; [d.line([(0, y), (560, y)], fill=rgb('#c4dcc0')) for y in range(3, 150, 14)]; q = R(4); pts = []; hits = [96, 122, 148, 262, 288, 314, 428, 454, 480]
    for x in range(0, 1120): X = x / 2; am = 1.3 + sum(46 * math.exp(-(X - h) / 5.5) for h in hits if X >= h); pts.append((X, 78 + q.uniform(-1, 1) * am))
    d.line(pts, fill=rgb('#182a7c'), width=1); f_ = font('Comic Sans MS Bold', 12); [d.text((x - 14, 4 + hits.index(x) % 3 * 11), 'KNOCK', font=font('Comic Sans MS Bold', 9), fill=(190, 20, 20)) for x in hits]; d.text((8, 130), 'COFFEE CAN NO. 2   JAN 7 2004   2:51 AM   (TRUCK? NO TRUCK)', font=f_, fill=rgb('#182a7c')); gif(b, P + 'knock.gif', colors=32, transparent=False)

# ═══ RAY'S WEB WORKSHOP ══════════════════════════════════════════════════════
LEAF = [(0, -50), (7, -34), (17, -39), (13, -17), (25, -29), (29, -21), (44, -24), (38, -9), (46, -3), (22, 15), (25, 24), (3, 21), (2, 46), (-2, 46), (-3, 21), (-25, 24), (-22, 15), (-46, -3), (-38, -9), (-44, -24), (-29, -21), (-25, -29), (-13, -17), (-17, -39), (-7, -34)]
def leaf(sz, c='#d42020', sx=1, ol='#801010'): k = 4; im = canvas(sz, sz, None, k); d = ImageDraw.Draw(im); m = sz * k / 104; d.polygon([(sz * k / 2 + x * m * sx, sz * k / 2 + y * m) for x, y in LEAF], fill=rgb(c) + (255,), outline=rgb(ol) + (255,)); return down(im, k)
def ray():
    P = 'assets/sites/ray/'; G = lambda f, n, ms=150, c=48, t=True: gif(f, P + n, ms=ms, colors=c, transparent=t)
    b = vgrad(620, 92, '#0a1e6e', '#1c48b4', '#0a1e6e'); d = ImageDraw.Draw(b); [d.rectangle([i, i, 619 - i, 91 - i], outline=rgb(c)) for i, c in enumerate(('#6a4a00', '#ffd85a', '#c89a20', '#6a4a00'))]; put(b, text("Ray's Web Workshop", 'Times New Roman Bold', 46, '#ffe27a', shadow='#02082a', gradient=['#fff6c0', '#ffd24a', '#b87c10']), 104, 6); put(b, text('"If I can do it, you can do it!"   Moncton, New Brunswick, Canada   On the web since 1997', 'Arial Bold', 11, '#dbe6ff'), 110, 62)
    k = 4; h = canvas(70, 70, None, k); d = ImageDraw.Draw(h); d.polygon([(8 * k, 56 * k), (14 * k, 62 * k), (48 * k, 28 * k), (42 * k, 22 * k)], fill=rgb('#b87838') + (255,), outline=rgb('#5a3410')); d.polygon([(32 * k, 22 * k), (44 * k, 10 * k), (62 * k, 28 * k), (50 * k, 40 * k)], fill=rgb('#aab4c0') + (255,), outline=rgb('#40484f')); d.polygon([(32 * k, 22 * k), (38 * k, 16 * k), (30 * k, 9 * k), (21 * k, 13 * k)], fill=rgb('#c8d0d8') + (255,), outline=rgb('#40484f')); put(b, down(h, k), 20, 12); put(b, leaf(30, '#e02828', ol='#ffffff'), 576, 12); G(b, 'banner.gif', c=96, t=False)
    for n, l in (('home', 'Front Page'), ('lessons', 'The Lessons'), ('gifs', 'Free GIFs'), ('colours', 'Colour Chart'), ('bgs', 'Backgrounds'), ('ask', 'Ask Ray'), ('site', 'Site of the Month'), ('awards', 'Awards'), ('about', 'Ray & Doreen'), ('camper', 'The Camper'), ('ring', 'The Ring'), ('book', 'Guestbook')):
        b = vgrad(132, 24, '#3a6ad8', '#12329a'); bevel(b, 2, '#8ab0ff', '#061448'); put(b, text(l, 'Arial Bold', 12, '#ffe27a', shadow='#020a30', pad=1), 'c', 'c'); G(b, f'nav_{n}.gif', c=32, t=False)
    bg = Image.new('RGB', (1400, 24), rgb('#fffdf2')); d = ImageDraw.Draw(bg); [d.line([(x, 0), (x, 24)], fill=rgb('#12329a') if (x // 3) % 2 else rgb('#173aa8')) for x in range(160)]; [d.line([(160 + i, 0), (160 + i, 24)], fill=rgb(c)) for i, c in enumerate(('#6a4a00', '#c89a20', '#ffe27a', '#ffd24a', '#c89a20', '#6a4a00'))]; G(bg, 'border.gif', c=16, t=False)
    # signs he made himself
    def horse(on):
        im = canvas(150, 92); d = ImageDraw.Draw(im); [d.polygon([(x, 30), (x + 8, 30), (x + 8 + s * 10, 90), (x + s * 10, 90)], fill=rgb('#e8e8e0') + (255,), outline=rgb('#555555')) for x, s in ((22, -1), (30, 1), (110, -1), (118, 1))]
        for y in (30, 56): d.rectangle([6, y, 144, y + 16], fill=rgb('#f8f8f2') + (255,), outline=(0, 0, 0)); [d.polygon([(x, y + 15), (x + 10, y + 15), (x + 20, y + 1), (x + 10, y + 1)], fill=rgb('#e86a10') + (255,)) for x in range(8, 124, 22)]
        for i, x in enumerate((28, 120)): c = '#ffe030' if on == i else '#8a5a00'; d.ellipse([x - 9, 8, x + 9, 27], fill=rgb(c) + (255,), outline=(40, 20, 0)); (d.ellipse([x - 5, 11, x, 16], fill=(255, 255, 230, 255)) if on == i else None); d.rectangle([x - 4, 26, x + 4, 31], fill=(40, 40, 40, 255))
        return im
    G([horse(0), horse(1)], 'uc_sawhorse.gif', 450)
    def beaver(f):
        im = canvas(120, 92); d = ImageDraw.Draw(im); br, dk, lt = (rgb(c) + (255,) for c in ('#8a5226', '#4a2a10', '#c08a50')); d.ellipse([4, 52, 40, 70], fill=dk); [d.line([(8 + i * 6, 54), (14 + i * 6, 69)], fill=rgb('#6a4420') + (255,)) for i in range(5)]; d.ellipse([28, 34, 76, 86], fill=br, outline=dk); d.ellipse([40, 48, 72, 84], fill=lt); d.ellipse([42, 12, 80, 46], fill=br, outline=dk); d.ellipse([60, 26, 82, 42], fill=lt, outline=dk); d.ellipse([74, 26, 84, 33], fill=(20, 12, 8, 255)); d.rectangle([69, 40, 76, 47], fill=(255, 255, 255, 255), outline=dk); d.ellipse([60, 20, 66, 27], fill=(255, 255, 255, 255)); d.rectangle([63, 23, 65, 25], fill=(0, 0, 0, 255)); d.pieslice([40, 2, 82, 38], 180, 360, fill=rgb('#ffd020') + (255,), outline=(90, 60, 0)); d.rectangle([38, 18, 88, 22], fill=rgb('#f0b810') + (255,), outline=(90, 60, 0)); [d.ellipse([x, 82, x + 20, 90], fill=dk) for x in (30, 54)]
        up = (-58, -26, 8, -10)[f]; a = math.radians(up); x0, y0 = 68, 54; x1, y1 = x0 + math.cos(a) * 20, y0 + math.sin(a) * 20; d.line([(x0, y0), (x1, y1)], fill=br, width=8); d.line([(x1, y1), (x1 + math.cos(a - .9) * 18, y1 + math.sin(a - .9) * 18)], fill=rgb('#c89858') + (255,), width=4); hx, hy = x1 + math.cos(a - .9) * 18, y1 + math.sin(a - .9) * 18; d.polygon([(hx - math.sin(a - .9) * -9 - 4, hy + math.cos(a - .9) * -9), (hx + 5, hy - 8 + f), (hx + 8, hy + 4 + f), (hx - 2, hy + 8)], fill=(110, 116, 126, 255), outline=(30, 30, 40, 255)); d.rectangle([92, 66, 118, 90], fill=rgb('#d8b070') + (255,), outline=dk); d.line([(104, 58 if f != 2 else 63), (104, 67)], fill=(120, 120, 130, 255), width=2); d.line([(100, 58 if f != 2 else 63), (108, 58 if f != 2 else 63)], fill=(120, 120, 130, 255), width=2)
        if f == 2: [d.line([(106 + dx * .4, 58 + dy * .4), (106 + dx, 58 + dy)], fill=(255, 210, 0, 255), width=2) for dx, dy in ((-12, -8), (-2, -14), (10, -10), (13, -1))]
        return im
    G([beaver(f) for f in (0, 1, 2, 3)], 'uc_beaver.gif', 170)
    def dust(f): b = canvas(200, 60, '#ffd020'); d = ImageDraw.Draw(b); [d.polygon([(x, 60), (x + 12, 60), (x + 24, 48), (x + 12, 48)], fill=(0, 0, 0, 255)) for x in range(-12 + f * 8, 210, 24)]; [d.polygon([(x, 11), (x + 12, 11), (x + 24, 0), (x + 12, 0)], fill=(0, 0, 0, 255)) for x in range(-12 - f * 8, 210, 24)]; put(b, text('PARDON MY DUST', 'Arial Black', 17, '#000000', pad=1), 'c', 14); put(b, text('Ray is working on this page', 'Arial Bold', 10, '#502800', pad=1), 'c', 35); bevel(b, 1, '#fff0a0', '#604000'); return b
    G([dust(f) for f in range(3)], 'uc_dust.gif', 200, t=False)
    def kettle(f): b = canvas(130, 90); d = ImageDraw.Draw(b); [d.arc([74 + i * 9 + (f + i) % 3, 4 + i * 2 - f, 88 + i * 9 + (f + i) % 3, 26 + i * 2 - f], 90 + 180 * (i % 2), 270 + 180 * (i % 2), fill=(170, 190, 210, 255), width=2) for i in range(3)]; d.polygon([(70, 40), (92, 28), (96, 33), (76, 54)], fill=rgb('#c03030') + (255,), outline=(70, 10, 10)); d.ellipse([22, 30, 82, 76], fill=rgb('#d84040') + (255,), outline=(70, 10, 10)); d.ellipse([32, 36, 50, 52], fill=rgb('#f09090') + (255,)); d.arc([24, 6, 78, 52], 190, 350, fill=(40, 40, 40, 255), width=5); d.ellipse([46, 24, 58, 34], fill=(40, 40, 40, 255)); put(b, text('BACK AFTER TEA', 'Arial Black', 11, '#12329a', outline='#ffffff', pad=1), 'c', 74); return b
    G([kettle(f) for f in range(3)], 'uc_tea.gif', 220)
    def digger(f): b = canvas(110, 90); d = ImageDraw.Draw(b); d.polygon([(66, 88), (88, 60 - f % 2), (109, 88)], fill=rgb('#8a5a2a') + (255,), outline=(60, 30, 10)); d.ellipse([28, 6, 46, 24], fill=rgb('#f2c49a') + (255,), outline=(60, 30, 10)); d.pieslice([26, 1, 48, 22], 180, 360, fill=(255, 208, 32, 255), outline=(90, 60, 0)); d.line([(24, 12), (51, 12)], fill=(200, 150, 0, 255), width=3); d.line([(37, 24), (34, 54)], fill=rgb('#2050b0') + (255,), width=14); d.line([(33, 56), (26, 88)], fill=rgb('#303a50') + (255,), width=8); d.line([(36, 56), (46, 88)], fill=rgb('#303a50') + (255,), width=8); o = (0, 7, 14, 7)[f]; d.line([(38, 32), (54 + o * .3, 42 + o * .4)], fill=rgb('#2050b0') + (255,), width=6); d.line([(40, 30 + o * .6), (78, 62 + o * .5 - (8 if f == 3 else 0))], fill=rgb('#b8803a') + (255,), width=4); d.polygon([(74, 56 + o * .5), (90, 62 + o * .5), (84, 74 + o * .5), (72, 66 + o * .5)], fill=(150, 156, 166, 255), outline=(50, 50, 60, 255)); return b
    G([digger(f) for f in range(4)], 'uc_digger.gif', 190)
    # Ray originals for the GIF library
    G([leaf(40, sx=s) for s in (1, .8, .45, .1, .45, .8)], 'ray_leaf.gif', 130)
    def truck(f): b = canvas(96, 44); d = ImageDraw.Draw(b); y = f % 2; d.rectangle([4, 6 + y, 62, 34 + y], fill=(240, 242, 246, 255), outline=(40, 40, 50)); d.rectangle([4, 20 + y, 62, 25 + y], fill=rgb('#d42020') + (255,)); d.polygon([(62, 12 + y), (78, 12 + y), (88, 24 + y), (88, 34 + y), (62, 34 + y)], fill=rgb('#1c48b4') + (255,), outline=(20, 20, 50)); d.polygon([(67, 15 + y), (77, 15 + y), (83, 24 + y), (67, 24 + y)], fill=(190, 225, 250, 255)); put(b, text('MAIL', 'Arial Black', 9, '#12329a', pad=0), 18, 7 + y); [(d.ellipse([x - 7, 29, x + 7, 43], fill=(30, 30, 34, 255)), d.ellipse([x - 3, 33, x + 3, 39], fill=(180, 184, 190, 255)), d.line([(x - 3 * math.cos(f * .8), 36 - 3 * math.sin(f * .8)), (x + 3 * math.cos(f * .8), 36 + 3 * math.sin(f * .8))], fill=(40, 40, 40, 255))) for x in (18, 74)]; d.line([(0 if f % 2 else 2, 41), (3, 41)], fill=(150, 150, 150, 255)); return b
    G([truck(f) for f in range(4)], 'ray_mailtruck.gif', 110)
    def curl(f): b = canvas(160, 34); x = (-20 + f * 15); d = ImageDraw.Draw(b); d.ellipse([x, 14, x + 34, 30], fill=(128, 132, 140, 255), outline=(50, 50, 60)); d.ellipse([x + 4, 12, x + 30, 22], fill=(160, 164, 172, 255)); d.rectangle([x + 14, 6, x + 20, 14], fill=rgb('#d42020') + (255,)); d.rectangle([x + 8, 4, x + 20, 8], fill=rgb('#d42020') + (255,)); [d.line([(x - 6 - i * 7, 20 + i * 3), (x - 1 - i * 5, 20 + i * 3)], fill=(150, 190, 230, 255)) for i in range(3)]; return b
    G([curl(f) for f in range(13)], 'ray_curling.gif', 90)
    def boler(f): b = canvas(110, 62); d = ImageDraw.Draw(b); y = (0, 1, 0, -1)[f]; d.rounded_rectangle([8, 8 + y, 92, 50 + y], 20, fill=(250, 250, 246, 255), outline=(70, 70, 80)); d.rectangle([9, 30 + y, 91, 35 + y], fill=rgb('#1c48b4') + (255,)); d.rounded_rectangle([18, 15 + y, 42, 27 + y], 3, fill=(170, 210, 240, 255), outline=(60, 60, 70)); d.rounded_rectangle([54, 13 + y, 72, 48 + y], 3, fill=(240, 232, 200, 255), outline=(60, 60, 70)); d.rectangle([57, 17 + y, 69, 26 + y], fill=(170, 210, 240, 255)); d.ellipse([26, 40, 46, 60], fill=(34, 34, 38, 255)); d.ellipse([32, 46, 40, 54], fill=(190, 194, 200, 255)); d.line([(92, 48 + y), (108, 48 + y)], fill=(60, 60, 60, 255), width=3); put(b, leaf(12), 77, 14 + y); return b
    G([boler(f) for f in range(4)], 'ray_camper.gif', 120)
    def tart(f): b = canvas(64, 54); d = ImageDraw.Draw(b); [d.arc([14 + i * 14, 0 - f % 3 + i % 2 * 2, 24 + i * 14, 16 - f % 3 + i % 2 * 2], 90 + 180 * ((i + f) % 2), 270 + 180 * ((i + f) % 2), fill=(200, 200, 205, 255), width=2) for i in range(3)]; d.polygon([(6, 26), (58, 26), (49, 52), (15, 52)], fill=rgb('#d8a050') + (255,), outline=rgb('#7a4a10')); [d.line([(x, 28), (x * .82 + 6, 51)], fill=rgb('#a87028') + (255,)) for x in range(12, 56, 7)]; d.ellipse([3, 17, 61, 34], fill=rgb('#e8b868') + (255,), outline=rgb('#7a4a10')); d.ellipse([10, 20, 54, 32], fill=rgb('#9a5a18') + (255,)); [d.ellipse([x, y, x + 4, y + 3], fill=rgb('#3a1c08') + (255,)) for x, y in ((18, 23), (28, 27), (38, 22), (44, 27), (23, 28))]; return b
    G([tart(f) for f in range(4)], 'ray_buttertart.gif', 200)
    def open_(f): b = canvas(96, 40, '#101018'); bevel(b, 2, '#505060', '#000000'); put(b, text('COME IN', 'Arial Black', 15, '#ff5040' if f else '#5a1a14', glow='#ff2010' if f else None, pad=5), 'c', 1); put(b, text("WE'RE HTML", 'Arial Bold', 9, '#60d0ff' if f else '#60d0ff', pad=1), 'c', 26); return b
    G([open_(1), open_(1), open_(0)], 'ray_neon.gif', 400, t=False)
    # awards
    def medal(t1, t2, t3, c1, c2, rib, n, by): b = canvas(150, 150, c1); d = ImageDraw.Draw(b); [d.rectangle([i, i, 149 - i, 149 - i], outline=rgb(c2)) for i in (0, 1, 4)]; d.polygon([(48, 62), (66, 62), (58, 108), (50, 98), (38, 104)], fill=rgb(rib) + (255,)); d.polygon([(84, 62), (102, 62), (112, 104), (100, 98), (92, 108)], fill=rgb(rib) + (255,)); pts = [(75 + math.cos(i * math.pi / 20) * (32 if i % 2 else 28), 50 + math.sin(i * math.pi / 20) * (32 if i % 2 else 28)) for i in range(40)]; d.polygon(pts, fill=rgb('#ffd24a') + (255,), outline=rgb('#8a5a00')); d.ellipse([53, 28, 97, 72], fill=rgb('#fff0a8') + (255,), outline=rgb('#8a5a00')); put(b, text(t3, 'Times New Roman Bold', 22, '#8a5a00', pad=0), 'c', 40); put(b, text(t1, 'Arial Black', 12, '#ffffff', shadow='#000000', pad=1), 'c', 106); put(b, text(t2, 'Arial Bold', 10, '#ffffff', pad=1), 'c', 122); put(b, text(by, 'Arial', 9, '#e0e0e0', pad=0), 'c', 136); G(b, n, c=40, t=False)
    medal('WELL BUILT PAGE', 'This page closes its tags!', 'OK', '#12329a', '#ffd24a', '#d42020', 'award_ray.gif', 'rayswebworkshop.com'); medal('HEARTLAND STAR', 'GeoPlots Community 1999', '1st', '#2c6a3a', '#c8f0c0', '#f0f0f0', 'award_heart.gif', 'Block Captain Jeanette'); medal('ANGEL APPROVED', 'for a page with heart', '+', '#8a5ab0', '#f0d8ff', '#ffb0e0', 'award_angel.gif', 'Angel Crystal'); medal('GOOD HAM SITE', 'loads on a 14.4 modem', '73', '#5a4a2a', '#e8d8a0', '#2050b0', 'award_dx.gif', "Walt's DX Shack"); medal('COOL DAD', 'of the Web, May 2002', '#1', '#a04a10', '#ffe0a0', '#205020', 'award_bob.gif', 'The Hendersons Online!')
    # the camper trip, July 2004
    for n, i, kw, st in (('trip1', 767, {}, "7 4 '04"), ('trip2', 603, dict(cx=.4), "7 5 '04"), ('trip3', 466, {}, "7 7 '04"), ('trip4', 485, {}, "7 8 '04"), ('trip5', 637, {}, "7 9 '04"), ('trip6', 588, {}, "7 11 '04"), ('trip7', 236, dict(cy=.6), "7 13 '04")): 
        try: im = photo(i, 300, 225, **kw)
        except Exception: im = photo(58, 300, 225)
        jpg(digicam(im, stamp=st, flash=.12, warm=.25, grain=6), P + n + '.jpg', q=42)
    jpg(digicam(photo(284, 260, 195, .5, .5), stamp="2 21 '03", flash=.35, warm=.4), P + 'shop.jpg', q=42); jpg(digicam(photo(755, 220, 165, .5, .5), stamp="10 11 '04", flash=.3, warm=.3), P + 'mug.jpg', q=42)

# ═══ TOMASZ WIECZOREK ════════════════════════════════════════════════════════
TW, TH_ = 540, 360
def film(im, sat=.55, con=1.15, lo='#0a1014', hi='#f2ead8', amt=.5, vig=.55, grain=9, dark=.9, seed=1, soft=.5):
    im = ImageEnhance.Contrast(ImageEnhance.Color(im.filter(ImageFilter.GaussianBlur(soft))).enhance(sat)).enhance(con); a = A(im) * dark; l = a.mean(2, keepdims=True) / 255; tone = C(lo) * (1 - l) + C(hi) * l; a = a * (1 - amt) + (a * .45 + tone * .55) * amt; a = np.maximum(a, C(lo) * .8)
    h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; a *= (1 - vig * (((x / w - .5) ** 2 + (y / h - .5) ** 2) * 1.5))[..., None]; im = noise(I(a), grain * .55, seed); g = A(noise(Image.new('RGB', (w // 2, h // 2), (128, 128, 128)), grain, seed + 9).resize((w, h), Image.BICUBIC)) - 128; return I(A(im) + g * .6)
TN = [(351, {}), (242, {}), (594, dict(cy=.6)), (494, {}), (220, dict(cy=.6)), (1078, dict(zoom=1.2)), (536, {}), (975, {}), (232, dict(cx=.3, cy=.3)), (556, {}), (826, {})]
TK = [(61, {}), (290, {}), (322, dict(cy=.7)), (70, {}), (539, {}), (276, dict(cy=.8)), (409, {}), (254, {}), (782, {}), (878, {})]
TB = [(171, {}), (178, {}), (56, dict(zoom=1.1)), (694, {}), (680, dict(cy=.4)), (223, {}), (115, {}), (579, {}), (181, {})]
def tomasz():
    P = 'assets/sites/tomasz/'
    def save(im, n): jpg(im, P + n + '.jpg', q=58); jpg(crop(im, 72, 48), P + n + 't.jpg', q=60)
    for i, (k, kw) in enumerate(TN): save(film(photo(k, TW, TH_, **kw), sat=.62, con=1.1, lo='#081014', hi='#f0dcb4', amt=.55, dark=.86, seed=i), f'n{i + 1}')
    for i, (k, kw) in enumerate(TK): save(film(photo(k, TW, TH_, **kw), sat=0, con=1.12, lo='#12100e', hi='#efe8da', amt=.9, vig=.4, grain=11, dark=.95, seed=i + 20), f'k{i + 1}')
    for i, (k, kw) in enumerate(TB): save(film(photo(k, TW, TH_, **kw), sat=.5, con=1.0, lo='#0c1012', hi='#e8e2d0', amt=.5, vig=.6, dark=.82, seed=i + 40, soft=1), f'b{i + 1}')
    # laboratory rejects: each one is a different accident
    yy, xx = np.mgrid[0:TH_, 0:TW].astype(np.float32); u, v = xx / TW, yy / TH_; base = lambda k, **kw: A(photo(k, TW, TH_, **kw)); n1, n2 = samp(tex(95, 180), u, v), samp(tex(96, 90), u * 1.3, v)
    def r(n, a, sat=.9, con=1.0, **kw): save(film(I(a), sat=sat, con=con, lo='#100a08', hi='#fff0d8', amt=.25, vig=.3, grain=8, dark=1, seed=n + 60, **kw), f'r{n}')
    a = base(103) * .55 + 30; k = np.clip(1.25 - u * 1.9 + (n1 - .5) * 1.3, 0, 1)[..., None]; r(1, a + k * C('#ff7a1e') * 1.25 + k ** 3 * 150)                                   # light leak
    r(2, 255 - (255 - base(434) * .72) * (255 - base(820) * .78) / 255, sat=.7)                                                                                             # two exposures
    a = base(613); k = np.clip((u - .56 + (n2 - .5) * .10) * 11, 0, 1)[..., None]; r(3, a * (1 - k) + k * np.array([250, 246, 236]) + np.exp(-((u - .57) / .045) ** 2)[..., None] * C('#ff5a10') * .9, sat=.8)   # end of roll
    a = base(606); d2 = np.hypot((u - 1.02) * 1.3, v - .98); k = np.clip((.56 - d2 + (n1 - .5) * .1) * 7, 0, 1)[..., None]; r(4, a * (1 - k) + k * (C('#c8745a') * (.55 + d2[..., None] * .8)), soft=.8)                  # the thumb
    a = base(399, cy=.2, zoom=1.6) * .0 + base(206); a = np.stack([a[..., 0] * .35 + 10, a[..., 1] * .9 + 46, a[..., 2] * .55 + 34], -1); r(5, a, sat=1, con=.85)                                                                # expired film
    a = base(146); s_ = np.roll(a, 46, 1) * .5 + np.roll(a, -30, 1) * .5; r(6, s_ * .6 + a * .25 + 26, sat=.6, soft=3)                                                                                        # camera moved
    a = base(317); a = np.where((v > .47)[..., None], np.roll(a, 180, 0), np.roll(a, -190, 0)); b_ = np.abs(v - .47) < .018; r(7, np.where(b_[..., None], np.array([14, 10, 8]), a), sat=.7)                                          # between two frames
    a = base(199) * .8 + 30; k = np.zeros_like(u)
    for q_ in range(5): cx_, cy_, rr_ = R(q_ + 3).uniform(.1, .9), R(q_ + 13).uniform(.1, .9), R(q_ + 23).uniform(.05, .17); d_ = np.hypot((u - cx_) * 1.5, v - cy_) + (n2 - .5) * .07; k += np.exp(-((d_ - rr_) / .012) ** 2) * .8 + (d_ < rr_) * .32
    r(8, a * (1 - np.clip(k, 0, 1)[..., None] * .8) + np.clip(k, 0, 1)[..., None] * C('#b070c0') * .8, sat=.9)                                                                                               # fixer stains
    a = np.ones((TH_, TW, 3), np.float32) * C('#1a120e') + (np.exp(-((u - .5) / .5) ** 2) * 16)[..., None]; k = np.exp(-((v - .04) / .05) ** 2)[..., None]; a += k * C('#ff8a3a') * .7; r(9, a + base(145) * .05, sat=.8)        # lens cap
    for i, t_ in enumerate((('tomasz wieczorek', '#9a968c'), ('photographs', '#5c5a54'))): gif(text(t_[0], 'Verdana', 11, t_[1], pad=1), P + ('name.gif', 'sub.gif')[i], colors=8, transparent=False) if False else None
    b = Image.new('RGB', (230, 20), rgb('#0e0e0e')); d = ImageDraw.Draw(b); x = 0
    for ch in 'TOMASZ WIECZOREK': f_ = font('Georgia', 13); d.text((x, 1), ch, font=f_, fill=rgb('#b4ae9e')); x += d.textlength(ch, font=f_) + 3.4
    gif(b, P + 'name.gif', colors=16, transparent=False)
    im = film(photo(435, 220, 147, .5, .5), sat=.2, dark=.8, seed=3); jpg(im, P + 'camera.jpg', q=58); im = film(photo(91, 200, 200, .5, .78, 1.7), sat=0, dark=.8, seed=4); jpg(im, P + 'hands.jpg', q=58)

# ═══ FRAGPETE.NET ════════════════════════════════════════════════════════════
def steel(w, h, c0='#4a4c50', c1='#1e1f22', seed=1): a = A(vgrad(w, h, c0, c1)); g = np.random.default_rng(seed).normal(0, 1, (h, max(1, w // 14) + 2)).repeat(14, 1)[:, :w]; return I(a + g[..., None] * 3.4 + np.random.default_rng(seed + 1).normal(0, 1.8, (h, w, 1))).convert('RGBA')
def owl(sz, lasers=True, k=4):
    im = canvas(sz * 2, sz, None, k); d = ImageDraw.Draw(im); m = sz * k / 100; cx = sz * k; E = lambda x, y, rx, ry, c, o=None: d.ellipse([cx + (x - rx) * m, (y - ry) * m, cx + (x + rx) * m, (y + ry) * m], fill=rgb(c) + (255,), outline=rgb(o) + (255,) if o else None); Q = lambda pts, c: d.polygon([(cx + x * m, y * m) for x, y in pts], fill=rgb(c) + (255,))
    Q([(-34, 30), (-40, 2), (-18, 16), (18, 16), (40, 2), (34, 30)], '#3a3c42'); E(0, 62, 36, 36, '#4a4d54'); E(0, 36, 36, 28, '#3a3c42'); E(0, 70, 22, 26, '#8a8d94')
    for r in range(4):
        for i in range(-2, 3): Q([(i * 9 - 4 + r % 2 * 4, 54 + r * 9), (i * 9 + 4 + r % 2 * 4, 54 + r * 9), (i * 9 + r % 2 * 4, 61 + r * 9)], '#5a5d64')
    if lasers:
        for w, c in ((9, '#6a0000'), (5, '#ff1a1a'), (2, '#ffd0d0')): d.line([(cx - 15 * m, 36 * m), (0, 66 * m)], fill=rgb(c) + (255,), width=int(w * m)); d.line([(cx + 15 * m, 36 * m), (2 * cx, 66 * m)], fill=rgb(c) + (255,), width=int(w * m))
    for s_ in (-1, 1): E(15 * s_, 36, 14, 14, '#c8cad0', '#1a1a1e'); E(15 * s_, 36, 9, 9, '#ff2020'); E(15 * s_, 36, 4, 4, '#ffe0e0')
    Q([(-5, 42), (5, 42), (0, 54)], '#e8a020'); [Q([(x, 94), (x + 8, 94), (x + 4, 100)], '#e8a020') for x in (-18, -8, 2, 12)]; return down(im, k)
def fps(path, px_, py_, pa, weapon='laser', hud=(87, 24), seed=3):
    """A true screenshot of dm_compuhut, ray-cast at 320x240 the way such things were."""
    M = ["################", "#......#.......#", "#.aa.a.#.cc.cc.#", "#.aa.a.#.cc.cc.#", "#......#.......#", "#.bb.b...dd.dd.#", "#.bb.b...dd.dd.#", "#......#.......#", "#.aa.a.#.cc.cc.#", "#......#.......#", "###.######..####", "#......#.......#", "#..e...#...f...#", "#......d.......#", "#......#.......#", "################"]
    W, H = 320, 240; im = np.zeros((H, W, 3), np.float32); hz = H / 2 - 4; q = np.random.default_rng(seed); tx = {}
    def wall(c, n): t = np.ones((64, 64, 3), np.float32) * C(c); t += q.normal(0, 7, (64, 64, 1)); return t
    for ch in '#abcdef':
        t = wall({'#': '#8a8c94', 'a': '#3c4a6a', 'b': '#6a3a3a', 'c': '#3a5a48', 'd': '#6a5a34', 'e': '#a03030', 'f': '#3060a0'}[ch], ch)
        if ch == '#': t[::32] *= .5; t[:, ::32] *= .6; t[40:46] = C('#c02020')
        else:
            for s_ in range(4):
                y = s_ * 16; t[y:y + 2] = C('#c8c8cc'); x = 2
                while x < 60: w = int(q.integers(5, 12)); hh = int(q.integers(7, 13)); t[y + 15 - hh:y + 15, x:min(62, x + w)] = np.array(C(['#e8e0c8', '#d8a030', '#5080c8', '#c84040', '#f0f0f0', '#50a060'][int(q.integers(6))])) * q.uniform(.6, 1); x += w + 1
        tx[ch] = t
    for x in range(W):
        a = pa + math.atan((x - W / 2) / 190); ca, sa = math.cos(a), math.sin(a); d_ = .01
        while d_ < 22:
            X, Y = px_ + ca * d_, py_ + sa * d_; ch = M[int(Y) % 16][int(X) % 16]
            if ch != '.': break
            d_ += .012
        dd = d_ * math.cos(a - pa); hh = 190 / dd * (1 if ch == '#' else .74); fx, fy = X - math.floor(X), Y - math.floor(Y); ue = fy if min(fx, 1 - fx) < min(fy, 1 - fy) else fx; sh = (1 if min(fx, 1 - fx) < min(fy, 1 - fy) else .72) * min(1, 1.25 / (1 + dd * .16)); bot = hz + 190 / dd * .5; top = bot - hh; ys = np.arange(H); m = (ys >= top) & (ys < bot); v = ((ys[m] - top) / hh * 63).astype(int); im[m, x] = tx[ch][np.clip(v, 0, 63), int(ue * 63)] * sh
        fl = ys >= bot; dy = 190 * .5 / np.maximum(.5, ys[fl] - hz); wx, wy = px_ + ca * dy / math.cos(a - pa), py_ + sa * dy / math.cos(a - pa); ck = ((np.floor(wx * 2) + np.floor(wy * 2)) % 2); im[fl, x] = (C('#b8b4a8') * (1 - ck[:, None] * .22)) * np.minimum(1, 1.2 / (1 + dy * .2))[:, None]
        ce = ys < top; dy = 190 * .62 / np.maximum(.5, hz - ys[ce]); wx, wy = px_ + ca * dy / math.cos(a - pa), py_ + sa * dy / math.cos(a - pa); lg = (np.abs(wx % 2 - 1) < .22) & (wy % 1 < .8); im[ce, x] = np.where(lg[:, None], np.array([245, 250, 240]), C('#5a5c60') * np.minimum(1, 1.1 / (1 + dy * .2))[:, None])
    p = I(im).convert('RGBA'); d = ImageDraw.Draw(p)
    d.polygon([(190, 240), (208, 190), (222, 178), (246, 182), (272, 240)], fill=(48, 50, 56, 255)); d.polygon([(206, 192), (214, 168), (226, 168), (234, 190)], fill=(70, 72, 80, 255)); d.rectangle([213, 160, 225, 172], fill=(30, 30, 34, 255)); d.polygon([(226, 196), (238, 196), (252, 240), (232, 240)], fill=(190, 30, 30, 255)); d.line([(212, 190), (200, 238)], fill=(110, 114, 124, 255), width=2)
    if weapon == 'laser': b = canvas(W, H); bd = ImageDraw.Draw(b); bd.line([(219, 160), (163, 122)], fill=(255, 20, 20, 130), width=7); bd.line([(219, 160), (163, 122)], fill=(255, 210, 200, 255), width=2); bd.ellipse([152, 111, 174, 133], fill=(255, 120, 60, 170)); bd.ellipse([158, 117, 168, 127], fill=(255, 240, 200, 255)); p = Image.alpha_composite(p, b); d = ImageDraw.Draw(p)
    for dx, dy in ((-7, 0), (4, 0), (0, -7), (0, 4)): d.line([(160 + dx, 117 + dy), (160 + dx + (3 if dy == 0 else 0), 117 + dy + (3 if dx == 0 else 0))], fill=(90, 255, 90, 255))
    f_ = font('Impact', 24); d.text((10, 208), str(hud[0]), font=f_, fill=(255, 190, 40, 255)); d.text((268, 208), str(hud[1]), font=f_, fill=(255, 190, 40, 255)); s_ = font('Tahoma Bold', 9); d.text((50, 222), 'HEALTH', font=s_, fill=(255, 190, 40, 255)); d.text((228, 222), 'CELLS', font=s_, fill=(255, 190, 40, 255)); s2 = font('Tahoma', 10); d.text((6, 4), ('[OWL]FragMaster_Pete lasered SirLagsalot', '[OWL]Hoot_Gibson lasered n00b_slayer_x', 'n00b_slayer_x fell in the dumpster')[seed % 3], font=s2, fill=(255, 220, 120, 255)); d.text((6, 16), 'n00b_slayer_x: NOT FARE', font=s2, fill=(230, 230, 230, 255)); jpg(p.convert('RGB'), path, q=52)
def pete():
    P = 'assets/sites/pete/'; b = steel(760, 112, '#55585e', '#16171a'); d = ImageDraw.Draw(b)
    d.polygon([(0, 84), (250, 84), (270, 104), (760, 104), (760, 112), (0, 112)], fill=rgb('#0c0c0e') + (255,)); d.line([(0, 84), (250, 84), (270, 104), (760, 104)], fill=rgb('#d01818') + (255,), width=2); d.polygon([(540, 0), (760, 0), (760, 84), (590, 84)], fill=rgb('#101114') + (255,)); d.line([(540, 0), (590, 84), (760, 84)], fill=rgb('#d01818') + (255,), width=2)
    for x, y in ((8, 8), (8, 72), (528, 8), (572, 76), (240, 72)): d.ellipse([x, y, x + 7, y + 7], fill=(110, 114, 120, 255), outline=(20, 20, 22)); d.line([(x + 2, y + 5), (x + 5, y + 2)], fill=(30, 30, 34, 255))
    put(b, text('FRAGPETE', 'Impact', 62, '#fff', glow='#a00000', outline='#000000', ow=2, pad=8, gradient=['#ff9a80', '#ff2a1a', '#8a0000']), 18, -4); put(b, text('.NET', 'Impact', 30, '#c8ccd2', outline='#000000', ow=1, gradient=['#ffffff', '#8a8e96']), 262, 28); put(b, text('>> home of clan [OWL]  >> est. 2001  >> no refunds', 'Tahoma Bold', 11, '#ff6a50', pad=1), 282, 87); put(b, owl(78), 594, 3)
    for r in (20, 27): d.ellipse([440 - r, 42 - r, 440 + r, 42 + r], outline=(255, 50, 40, 255), width=2)
    d.line([(405, 42), (428, 42)], fill=(255, 50, 40, 255), width=2); d.line([(452, 42), (475, 42)], fill=(255, 50, 40, 255), width=2); d.line([(440, 8), (440, 30)], fill=(255, 50, 40, 255), width=2); d.line([(440, 54), (440, 76)], fill=(255, 50, 40, 255), width=2); d.rectangle([439, 41, 441, 43], fill=(255, 255, 255, 255)); gif(b, P + 'header.gif', colors=128, transparent=False, dither=False)
    for n in ('news', 'reviews', 'rig', 'clan', 'matches', 'quotes', 'files', 'help', 'links'):
        for st in (0, 1): b = steel(84, 26, '#62666e' if not st else '#b01c14', '#24262a' if not st else '#4a0806', seed=3); bevel(b, 1, '#9a9ea6' if not st else '#ff8070', '#0a0a0c'); d = ImageDraw.Draw(b); d.rectangle([4, 9, 9, 16], fill=rgb('#ff2a1a' if not st else '#ffe0d0') + (255,)); put(b, text({'help': 'NEWBIES', 'rig': 'THE RIG', 'files': 'FILES'}.get(n, n.upper()), 'Tahoma Bold', 10, '#ffffff', shadow='#000000', pad=1), 13, 5); gif(b, P + f'n_{n}{"_h" if st else ""}.gif', colors=48, transparent=False)
    for n, w in (('news', 424), ('tagboard', 158), ('server', 158), ('poll', 158), ('buttons', 158), ('hits', 158), ('gamer', 158), ('wide', 592)): b = steel(w, 20, '#7a1410', '#2a0504', seed=5); bevel(b, 1, '#d04a3a', '#000000'); d = ImageDraw.Draw(b); [d.line([(w - 30 + i * 6, 17), (w - 20 + i * 6, 3)], fill=(20, 2, 2, 255), width=2) for i in range(4)]; n != 'wide' and put(b, text({'news': 'LATEST FRAGS', 'tagboard': 'TRASH TALK', 'server': 'SERVER STATUS', 'poll': 'POLL', 'buttons': 'FRIENDLIES', 'hits': 'BODY COUNT', 'gamer': 'INSERT COIN'}[n], 'Tahoma Bold', 10, '#ffffff', shadow='#000000', pad=1), 5, 2); gif(b, P + f't_{n}.gif', colors=48, transparent=False)
    t = steel(128, 128, '#1c1d20', '#1c1d20', 8); d = ImageDraw.Draw(t); [d.polygon([(x + 8, y + 2), (x + 14, y + 8), (x + 8, y + 14), (x + 2, y + 8)], outline=(38, 40, 44, 255)) for x in range(0, 128, 16) for y in range(0, 128, 16)]; jpg(t, P + 'bg_plate.jpg', q=50); gif(owl(100), P + 'owl.gif', colors=32)
    fps(P + 'ss1.jpg', 4.5, 7.7, -1.5, seed=0); fps(P + 'ss2.jpg', 8.5, 4.5, .1, 'none', (100, 50), seed=1); fps(P + 'ss3.jpg', 1.5, 9.5, -.55, seed=2, hud=(12, 3))
    # the rig, photographed in the dark like you are supposed to
    k = 2; im = Image.new('RGB', (360 * k, 270 * k), rgb('#0c0b0e')); d = ImageDraw.Draw(im); d.rectangle([0, 226 * k, 720, 540], fill=rgb('#2a1c12')); Z = lambda *p: [(x * k, y * k) for x, y in p]
    d.polygon(Z((96, 34), (226, 22), (226, 236), (96, 222)), fill=rgb('#17181c')); d.polygon(Z((226, 22), (282, 40), (282, 218), (226, 236)), fill=rgb('#202228')); d.polygon(Z((110, 60), (212, 53), (212, 205), (110, 196)), fill=rgb('#0a2410')); d.polygon(Z((116, 74), (176, 70), (176, 170), (116, 164)), fill=rgb('#145a2a')); d.rectangle([126 * k, 92 * k, 156 * k, 122 * k], fill=rgb('#8a8f94')); d.ellipse([128 * k, 94 * k, 154 * k, 120 * k], fill=rgb('#20402a')); [d.line([(141 * k, 107 * k), (141 * k + math.cos(a) * 24, 107 * k + math.sin(a) * 24)], fill=rgb('#6af08a'), width=4) for a in np.linspace(0, 6.28, 8)]; [d.rectangle([x * k, 84 * k, (x + 3) * k, 128 * k], fill=rgb('#2ac060')) for x in (161, 167)]; d.polygon(Z((118, 138), (206, 134), (206, 146), (118, 150)), fill=rgb('#b02018')); d.polygon(Z((112, 178), (210, 184), (210, 203), (112, 194)), fill=rgb('#30343a'))
    for i, c in enumerate(('#c83020', '#e0c020', '#e0e0e0', '#3050c0')): pts = [(150 + i * 4 + math.sin(t_ * 3 + i) * 12 + t_ * 20, 186 - t_ * 55) for t_ in np.linspace(0, 1, 12)]; d.line(Z(*pts), fill=rgb(c), width=3)
    d.line(Z((113, 64), (209, 57)), fill=rgb('#b0ffc0'), width=7); d.line(Z((209, 58), (209, 200)), fill=rgb('#70ff90'), width=4)
    for y in (48, 62, 76): d.polygon(Z((232, y), (276, y + 10), (276, y + 20), (232, y + 11)), fill=rgb('#2c2f36'), outline=rgb('#0a0a0c'))
    d.ellipse([246 * k, 150 * k, 262 * k, 170 * k], fill=rgb('#3a6aff')); a = A(im); gl = A(im.point(lambda v: max(0, v - 70)).filter(ImageFilter.GaussianBlur(26))) * 2.2 + A(im.point(lambda v: max(0, v - 90)).filter(ImageFilter.GaussianBlur(8))) * 1.3; im = I(a + gl).resize((360, 270), Image.LANCZOS); jpg(digicam(im, stamp="9 2 '04", grain=11, soft=.9), P + 'rig.jpg', q=48)
    im = digicam(photo(366, 300, 200, .35, .5), sat=0, dark=.55, grain=9); a = A(im) * C('#ff8a78') / 255; jpg(stampit(I(a), "9 2 '04"), P + 'desk.jpg', q=45)

# ═══ KESSLER, NIGHTJAR ═══════════════════════════════════════════════════════
def kessler():
    k = 1; im = Image.new('L', (420, 150), 255); d = ImageDraw.Draw(im); q = R(9); f_ = font('Courier New', 11)
    for i, t in enumerate(('CS 340  OPERATING SYSTEMS        Midterm Examination', '', '1. (20 points) Define deadlock. Give one example that is', '   not about forks.', '', '2. (20 points) The printer on the fourth floor')): d.text((14, 10 + i * 14), t, font=f_, fill=0)
    d.text((14, 94), '3. (20 poi', font=f_, fill=0); a = np.asarray(im).astype(np.float32)
    for y in range(92, 150): a[y] = np.minimum(a[y], 255 * (np.random.default_rng(y).random(420) > .16 + (y - 92) / 130)); a[y] = np.roll(a[y], int(math.sin(y / 6) * 9 + (y - 92) * .5))
    for x in (96, 97, 250): a[:, x] = 0
    a[118:123] = 0; Image.fromarray(a.astype(np.uint8)).convert('1').save(out('assets/sites/kessler/printer.gif'))
def nightjar():
    P = 'assets/sites/nightjar/'
    for n, sd, ev in (('baro1', 3, [(.62, -26, .09)]), ('baro2', 8, [(.3, 9, .2), (.8, -9, .1)]), ('baro3', 12, [(.5, 6, .5)])):
        b = Image.new('RGB', (470, 96), rgb('#dfe4d6')); d = ImageDraw.Draw(b); [d.arc([x - 260, -60, x, 170], -28, 24, fill=rgb('#a8b8a0')) for x in range(0, 760, 14)]; [d.line([(0, y), (470, y)], fill=rgb('#a8b8a0' if i % 4 else '#7c9478')) for i, y in enumerate(range(8, 96, 7))]; q = R(sd); v = 44; pts = []
        for x in range(470): t = x / 470; v += q.uniform(-.35, .35) + (44 - v) * .01; pts.append((x, v - sum(h * math.exp(-((t - c) / w) ** 2) for c, h, w in ev)))
        d.line(pts, fill=rgb('#4a2a8a'), width=2); f_ = font('Tahoma', 9); [d.text((8 + i * 67, 1), t, font=f_, fill=rgb('#50604c')) for i, t in enumerate(('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'))]; gif(I(A(b) * np.array([.62, .68, .80])), P + n + '.gif', colors=24, transparent=False)
    def dark(i, n, w=300, h=200, lo='#04081a', m=.55, **kw): a = A(ImageEnhance.Color(photo(i, w, h, **kw)).enhance(.25)) * m; l = a.mean(2, keepdims=True) / 255; jpg(noise(I(a * .5 + (C(lo) * (1 - l) + C('#b8c8f0') * l) * .5), 7), P + n + '.jpg', q=48)
    dark(922, 'station', m=.8); dark(681, 'sky', 620, 120, cy=.75, m=.9); dark(311, 'window', 220, 165, m=.7); dark(68, 'mast', 220, 165, cx=.8, cy=.3, m=.5)
    im = canvas(64, 64, '#000428', 4); im = canvas(70, 36, None, 4); d = ImageDraw.Draw(im); d.polygon([(4 * 4, 22 * 4), (20 * 4, 14 * 4), (36 * 4, 15 * 4), (52 * 4, 11 * 4), (60 * 4, 13 * 4), (64 * 4, 17 * 4), (58 * 4, 19 * 4), (50 * 4, 24 * 4), (34 * 4, 27 * 4), (18 * 4, 25 * 4), (2 * 4, 27 * 4)], fill=rgb('#5a6ea8') + (255,)); d.ellipse([57 * 4, 13 * 4, 60 * 4, 16 * 4], fill=rgb('#e8e0b0') + (255,)); d.line([(0, 29 * 4), (70 * 4, 27 * 4)], fill=rgb('#2c3a68') + (255,), width=8); gif(down(im, 4), P + 'bird.gif', colors=12)

# ═══ THE DOOR ════════════════════════════════════════════════════════════════
def door():
    P = 'assets/sites/door/'; k = 4
    def dr(n, w, h, face, frame, pan='2', knob='r', open_=0, glow=None, extra=None, bg=None):
        im = canvas(w, h, bg, k); d = ImageDraw.Draw(im); W, H = w * k, h * k; f_ = 5 * k; d.rectangle([0, 0, W, H], fill=rgb(frame) + (255,)); x0, x1 = f_, W - f_; y0 = f_; d.rectangle([x0, y0, x1, H], fill=rgb(glow or face) + (255,))
        if open_: xe = x0 + (x1 - x0) * (1 - open_); sl = 5 * k * open_ * 2; d.polygon([(x0, y0), (xe, y0 + sl), (xe, H - sl * .2), (x0, H)], fill=rgb(face) + (255,)); xr = xe
        else: xr = x1
        lo = tuple(int(v * .62) for v in rgb(face)) + (255,); hi = tuple(min(255, int(v * 1.3 + 12)) for v in rgb(face)) + (255,); pw = xr - x0
        def panel(a, b, c, e): X0, X1, Y0, Y1 = x0 + pw * a, x0 + pw * c, y0 + (H - y0) * b, y0 + (H - y0) * e; d.line([(X0, Y1), (X0, Y0), (X1, Y0)], fill=lo, width=k); d.line([(X1, Y0), (X1, Y1), (X0, Y1)], fill=hi, width=k)
        for r in {'0': [], '2': [(.16, .07, .84, .45), (.16, .54, .84, .93)], '4': [(.13, .07, .45, .44), (.55, .07, .87, .44), (.13, .53, .45, .93), (.55, .53, .87, .93)], '6': [(.13, .05, .45, .27), (.55, .05, .87, .27), (.13, .33, .45, .6), (.55, .33, .87, .6), (.13, .66, .45, .95), (.55, .66, .87, .95)], 's': [(x / 5, 0, x / 5 + .2, 1) for x in range(5)]}[pan]: panel(*r)
        if extra == 'glass': d.rectangle([x0 + pw * .2, y0 + H * .07, x0 + pw * .8, y0 + H * .42], fill=rgb('#e8dca0') + (255,), outline=lo, width=k); d.line([(x0 + pw * .5, y0 + H * .07), (x0 + pw * .5, y0 + H * .42)], fill=lo, width=k); d.line([(x0 + pw * .2, y0 + H * .245), (x0 + pw * .8, y0 + H * .245)], fill=lo, width=k)
        if extra == 'slot': d.rectangle([x0 + pw * .3, H * .6, x0 + pw * .7, H * .6 + 5 * k], fill=rgb('#c8a850') + (255,), outline=(40, 30, 0, 255)); d.line([(x0 + pw * .34, H * .6 + 2.5 * k), (x0 + pw * .66, H * .6 + 2.5 * k)], fill=(20, 16, 0, 255), width=k)
        if extra == 'porthole': d.ellipse([x0 + pw * .28, H * .16, x0 + pw * .72, H * .16 + pw * .44], fill=rgb('#a8d0e0') + (255,), outline=rgb('#c8c8c8') + (255,), width=3 * k)
        if extra == 'cat': d.rounded_rectangle([x0 + pw * .32, H * .84, x0 + pw * .68, H * .97], 3 * k, fill=lo)
        if extra == 'light': d.rectangle([x0, H - 2 * k, x1, H], fill=rgb('#ffe9a0') + (255,))
        kx = xr - 6 * k if knob == 'r' else x0 + 6 * k; knob and d.ellipse([kx - 2.6 * k, H * .53 - 2.6 * k, kx + 2.6 * k, H * .53 + 2.6 * k], fill=rgb('#d8b860') + (255,), outline=(60, 46, 10, 255)); return gif(down(im, k), P + n + '.gif', colors=32, transparent=False)
    dr('front', 150, 300, '#8c2f22', '#e9e4d6', '6', extra='light'); [dr(f'front{i}', 150, 300, '#8c2f22', '#e9e4d6', '6', open_=o, glow='#fff3c4') for i, o in ((1, .25), (2, .55), (3, .82))]
    for i, (c, f_, p, e) in enumerate((('#1e1e1e', '#3a3a3a', '2', 'light'), ('#3a6a8a', '#d8d0c0', '4', None), ('#26344a', '#8a8478', '2', 'glass'), ('#a88a5a', '#6a5030', 's', 'cat'), ('#c8b898', '#7a6a50', '2', 'slot'), ('#4a7a68', '#c8c8b8', '0', 'porthole'), ('#d8d8d8', '#a0a0a0', '0', None), ('#6a2c48', '#d0b8a0', '6', None), ('#e8e4da', '#b8b4aa', '4', None), ('#c89020', '#504030', '2', 'glass'), ('#2c2c34', '#50505a', 's', 'light'), ('#7a9a4a', '#e0dcc8', '2', None))): dr(f'd{i + 1}', 62, 126, c, f_, p, extra=e)
    dr('grey', 130, 262, '#8d8f90', '#767879', '0'); dr('grey_open', 130, 262, '#8d8f90', '#767879', '0', open_=.45, glow='#ffedb8'); dr('small', 31, 63, '#8c2f22', '#555555', '2'); dr('smallg', 31, 63, '#8d8f90', '#767879', '0'); dr('tiny', 16, 32, '#b04a3a', '#222222', '0')
    # the building across the street: twelve windows, lit and not
    W, H = 92, 104; rooms = []
    def win(i, lit):
        im = canvas(W, H, '#2a2622', k); d = ImageDraw.Draw(im); q = R(i * 7 + 2); X0, Y0, X1, Y1 = 13 * k, 10 * k, 79 * k, 88 * k; Z = lambda a, b: (X0 + a * (X1 - X0), Y0 + b * (Y1 - Y0)); hue = ['#ffd47a', '#ffe6a8', '#9ab8ff', '#ffc060', '#f6efd8', '#ffb0a0', '#ffe090', '#c8ffd0', '#ffcf80', '#fff2c8', '#ffd890', '#e8d0ff'][i]; g = A(vgrad(W * k, H * k, '#ffffff', '#d8c8a0')) * C(hue) / 255
        im.paste(I(g if lit else A(vgrad(W * k, H * k, '#141824', '#0a0c12'))), (0, 0)); d = ImageDraw.Draw(im); R_ = lambda a, b, c, e, col: d.rectangle([*Z(a, b), *Z(c, e)], fill=rgb(col) + (255,)); E = lambda a, b, c, e, col: d.ellipse([*Z(a, b), *Z(c, e)], fill=rgb(col) + (255,)); s_ = '#3a2c1c'
        if lit:
            if i == 0: E(.30, .62, .58, .92, '#241a12'); d.polygon([Z(.33, .66), Z(.35, .52), Z(.43, .63)], fill=rgb('#241a12')); d.polygon([Z(.47, .63), Z(.55, .52), Z(.56, .67)], fill=rgb('#241a12')); d.arc([*Z(.5, .7), *Z(.85, .98)], 0, 180, fill=rgb('#241a12'), width=3 * k); R_(0, .92, 1, 1, s_)
            elif i == 1: d.line([Z(.5, 0), Z(.5, .3)], fill=rgb(s_), width=k); d.polygon([Z(.34, .42), Z(.44, .28), Z(.56, .28), Z(.66, .42)], fill=rgb('#b0522a')); R_(.1, .82, .9, .86, s_); R_(.3, .74, .36, .82, '#e8e8e0'); R_(.6, .68, .72, .82, '#6a7a8a')
            elif i == 2: R_(.2, .55, .8, .9, '#182038'); R_(.25, .58, .75, .84, '#dfeaff'); R_(.0, .9, 1, 1, '#101830')
            elif i == 3: [R_(.1, y, .9, y + .03, s_) for y in (.2, .45, .7, .95)]; [R_(.12 + j * .052, y - q.uniform(.12, .2), .12 + j * .052 + .042, y, q.choice(['#7a2c22', '#2c4a5a', '#4a5a2c', '#8a7040', '#3a2a4a'])) for y in (.2, .45, .7, .95) for j in range(15) if q.random() < .9]
            elif i == 4: E(.36, .3, .6, .52, '#5a4a38'); d.polygon([Z(.2, 1), Z(.28, .6), Z(.42, .5), Z(.56, .5), Z(.7, .6), Z(.78, 1)], fill=rgb('#5a4a38'))
            elif i == 5: d.polygon([Z(0, 0), Z(.42, 0), Z(.18, .6), Z(.1, 1), Z(0, 1)], fill=rgb('#a84a3a')); d.polygon([Z(1, 0), Z(.58, 0), Z(.82, .6), Z(.9, 1), Z(1, 1)], fill=rgb('#a84a3a'))
            elif i == 6: R_(.4, .74, .6, .96, '#9a5a30'); [d.line([Z(.5, .76), Z(.5 + math.cos(a) * r, .76 - abs(math.sin(a)) * r * 1.1)], fill=rgb('#2c5a2c'), width=3 * k) for a, r in ((.5, .36), (.9, .46), (1.3, .56), (1.7, .6), (2.1, .5), (2.6, .38))]
            elif i == 7: R_(.15, .3, .85, .85, '#2a4a38'); [E(.2 + q.random() * .55, .34 + q.random() * .42, .27 + q.random() * .01 + .2 * 0 + q.random() * .0 + .0, .0, '#ffffff') for _ in range(0)]; [d.polygon([Z(a, b), Z(a + .1, b - .04), Z(a + .1, b + .04)], fill=rgb(c)) or E(a + .07, b - .035, a + .2, b + .035, c) for a, b, c in ((.25, .45, '#ffa030'), (.5, .6, '#ffd040'), (.3, .72, '#ff7030'))]
            elif i == 8: [R_(.06 + j * .1, .0, .09 + j * .1, 1, '#d8a860') for j in range(10)]
            elif i == 9: R_(.1, .7, .9, .74, s_); d.polygon([Z(.3, .7), Z(.34, .52), Z(.66, .52), Z(.7, .7)], fill=rgb('#40444a')); R_(.45, .36, .55, .52, '#ffffff'); R_(.4, .3, .6, .5, '#f8f8f0')
            elif i == 10: d.line([Z(.0, .26), Z(1, .3)], fill=rgb(s_), width=k); [d.polygon([Z(a, .27), Z(a + .16, .28), Z(a + .15, .28 + h_), Z(a + .01, .28 + h_)], fill=rgb(c)) for a, h_, c in ((.08, .3, '#f0f0f0'), (.3, .42, '#4a6a9a'), (.55, .2, '#c05040'), (.75, .36, '#e8d8a0'))]
            elif i == 11: E(.38, .2, .62, .42, '#f8f0ff'); R_(.47, .42, .53, .9, '#4a3a5a'); R_(.3, .9, .7, .95, '#4a3a5a')
        else: d.polygon([Z(.1, 0), Z(.5, 0), Z(.1, .6)], fill=(36, 42, 58, 255))
        d.rectangle([X0, Y0, X1, Y1], outline=rgb('#8a8274' if i % 3 else '#6a7068'), width=3 * k); i % 4 != 2 and d.line([(X0, (Y0 + Y1) / 2), (X1, (Y0 + Y1) / 2)], fill=rgb('#8a8274' if i % 3 else '#6a7068'), width=2 * k); i % 2 == 0 and d.line([((X0 + X1) / 2, Y0), ((X0 + X1) / 2, Y1)], fill=rgb('#8a8274' if i % 3 else '#6a7068'), width=2 * k); d.rectangle([X0 - 4 * k, Y1, X1 + 4 * k, Y1 + 5 * k], fill=rgb('#5c564c'))
        o = A(im); wallm = np.ones(o.shape[:2], bool); wallm[int(Y0 - k):int(Y1 + 5 * k), int(X0 - 4 * k):int(X1 + 4 * k)] = False; yy, xx = np.mgrid[0:H * k, 0:W * k]; br = ((yy // (6 * k)) + 0); ln = (yy % (6 * k) < k) | (((xx + (br % 2) * 7 * k) % (14 * k)) < k); wl = np.where(ln[..., None], C('#1c1816'), C('#38271f')); o = np.where(wallm[..., None], wl, o); im = I(o)
        if lit: a = A(im); gl = A(im.point(lambda v: max(0, v - 120)).filter(ImageFilter.GaussianBlur(9 * k))) * .7; im = I(a + gl)
        return im.resize((W, H), Image.LANCZOS)
    sh = Image.new('RGB', (W * 12, H * 2)); [sh.paste(win(i, j), (i * W, j * H)) for i in range(12) for j in (0, 1)]; jpg(sh, P + 'windows.jpg', q=62)
    a = A(photo(351, 560, 340, .5, .6)); jpg(film(I(a), sat=.9, lo='#081018', hi='#ffe0a8', amt=.3, dark=1.05), P + 'street.jpg', q=50)
    # telephone, drawn with few pixels on purpose
    ph = canvas(150, 120, None, 2); d = ImageDraw.Draw(ph); c, lo, hi = (26, 26, 28, 255), (0, 0, 0, 255), (86, 86, 92, 255); d.polygon([(40, 110), (260, 110), (290, 226), (10, 226)], fill=c, outline=lo); d.line([(42, 112), (258, 112)], fill=hi, width=3); [d.rounded_rectangle([96 + i * 40, 124 + j * 24, 124 + i * 40, 140 + j * 24], 4, fill=(226, 222, 208, 255)) for i in range(3) for j in range(4)]; gif(down(ph, 2), P + 'phone.gif', colors=16)
    hs = canvas(170, 44, None, 2); d = ImageDraw.Draw(hs); d.rounded_rectangle([6, 20, 334, 48], 12, fill=c); d.rounded_rectangle([2, 24, 76, 84], 14, fill=c); d.rounded_rectangle([264, 24, 338, 84], 14, fill=c); d.line([(30, 24), (310, 24)], fill=hi, width=3); gif(down(hs, 2), P + 'handset.gif', colors=12)
    mo = []
    for w in (1, .55, .2, .55):
        m = canvas(26, 22, None, k); d = ImageDraw.Draw(m); 
        for s_ in (-1, 1): d.polygon([(13 * k, 9 * k), (13 * k + s_ * 12 * k * w, 2 * k), (13 * k + s_ * 11 * k * w, 13 * k), (13 * k + s_ * 5 * k * w, 18 * k), (13 * k, 14 * k)], fill=rgb('#b8aa8c') + (255,), outline=rgb('#6a5e48') + (255,))
        d.ellipse([11.6 * k, 5 * k, 14.4 * k, 18 * k], fill=rgb('#5a4e3a') + (255,)); d.line([(12.5 * k, 6 * k), (9 * k, 1 * k)], fill=rgb('#8a7c60') + (255,), width=k // 2); d.line([(13.5 * k, 6 * k), (17 * k, 1 * k)], fill=rgb('#8a7c60') + (255,), width=k // 2); mo.append(down(m, k))
    gif(mo, P + 'moth.gif', ms=70, colors=12)
    lm = canvas(120, 170, None, k); d = ImageDraw.Draw(lm); d.polygon([(38 * k, 10 * k), (82 * k, 10 * k), (108 * k, 70 * k), (12 * k, 70 * k)], fill=rgb('#d8c49a') + (255,)); d.rectangle([57 * k, 70 * k, 63 * k, 150 * k], fill=rgb('#5a4a30') + (255,)); d.ellipse([34 * k, 146 * k, 86 * k, 162 * k], fill=rgb('#4a3c26') + (255,)); d.line([(74 * k, 70 * k), (74 * k, 100 * k)], fill=rgb('#a89a78') + (255,), width=k); d.ellipse([72 * k, 99 * k, 76 * k, 104 * k], fill=rgb('#a89a78') + (255,)); a = A(lm.convert('RGB')); on = lm.copy(); od = ImageDraw.Draw(on); od.polygon([(38 * k, 10 * k), (82 * k, 10 * k), (108 * k, 70 * k), (12 * k, 70 * k)], fill=rgb('#ffe9a8') + (255,)); gif(down(lm, k), P + 'lamp0.gif', colors=12); gif(down(on, k), P + 'lamp1.gif', colors=12)
    wp = Image.new('RGB', (48, 64), rgb('#d9c49a')); d = ImageDraw.Draw(wp)
    for x, y in ((12, 16), (36, 48)): [d.ellipse([x + math.cos(a) * 7 - 4, y + math.sin(a) * 7 - 4, x + math.cos(a) * 7 + 4, y + math.sin(a) * 7 + 4], fill=rgb('#b8644a')) for a in np.linspace(0, 6.28, 7)]; d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=rgb('#e8d070')); d.line([(x, y + 12), (x, y + 24)], fill=rgb('#6a7a4a'), width=2); d.polygon([(x, y + 18), (x + 8, y + 13), (x + 5, y + 19)], fill=rgb('#6a7a4a')); d.polygon([(x, y + 21), (x - 8, y + 16), (x - 5, y + 22)], fill=rgb('#6a7a4a'))
    gif(wp, P + 'wall.gif', colors=12, transparent=False)
    bu = canvas(88, 31, '#f4f1e8'); d = ImageDraw.Draw(bu); d.rectangle([0, 0, 87, 30], outline=(40, 40, 40)); d.rectangle([8, 5, 20, 30], fill=rgb('#8c2f22') + (255,)); d.ellipse([17, 17, 19, 19], fill=(230, 200, 110, 255)); put(bu, text('thedoor.nu', 'Courier New', 9, '#222222', pad=0), 25, 11); gif(bu, P + 'b88door.gif', colors=12, transparent=False)

if __name__ == '__main__':
    a = sys.argv[1:] or ['ray', 'gary', 'tomasz', 'pete', 'kessler', 'bench', 'nightjar', 'door', 'lunar', 'potato']
    for n in a:
        n, *o = n.split(':'); globals()[n](*(o[0].split(',') if o else [])); print('ok', n)
