"""Everything that is not mirrored: signs, posters, machines' faces, help points, clocks, litter, decals."""
import numpy as np, math
from geo import *
from station import *
def build(g, I, col, tex):
    rng = np.random.default_rng(7); poi = []; screens = []; g.tf = np.eye(4); g.page = 'U'; g.dens = 14
    X, Y, Z = np.eye(3); neg = lambda v: -np.asarray(v, float)
    def ch(zone, x, z):
        g.page = 'U'; g.chunk = {'S': lambda: f"U:S{'+' if z >= 0 else '-'}{int((x + 90) // 40)}", 'M': lambda: f"U:M{int((x + 45) // 30)}", 'L': lambda: 'U:L', 'F': lambda: f"U:F{int((z + 90) // 45)}"}[zone]()
    def face(name, c, r, h, n=None, **k):
        """sign centred at c; r = unit vector to the reader's right; h = height in metres"""
        q = g.signs[name]; w = h * q['w'] / q['h'] * ((k['crop'][2] - k['crop'][0]) if 'crop' in k else 1); c = np.asarray(c, float); r = np.asarray(r, float); return g.sign(name, c - r * w / 2 + Y * h / 2, r * w, -Y * h, **k), w
    def hang(zone, c, r, a, b=None, h=.40, ceil=3.42, rods=True, emi=0):
        """double-sided sign box; reader of side a sees r to the right"""
        c = np.asarray(c, float); r = np.asarray(r, float); n = np.cross(r, Y); ch(zone, c[0], c[2]); q = g.signs[a]; w = h * q['w'] / q['h']; th = .035
        ex = np.abs(r) * w / 2 + np.abs(n) * th + Y * h / 2; g.box(c - ex, c + ex, 'paint', HEX('#1a1a19'), skip='zZ' if abs(n[2]) > .5 else 'xX', dens=10)
        face(a, c + n * (th + .001), r, h, emi=emi); face(b or a, c - n * (th + .001), -r, h, emi=emi)
        if rods:
            for q_ in (-1, 1): p = c + r * q_ * w * .36; g.tube([p + Y * h / 2, [p[0], ceil, p[2]]], .012, 6, 'galv', dens=6); g.box(p + Y * h / 2 - ex * 0 - np.array([.03, 0, .03]), p + Y * h / 2 + np.array([.03, .02, .03]), 'galv', dens=5)
        return w
    # ---------------------------------------------------------------- column signs
    for i in range(35):
        x = -HALF + (i + .5) * BAY
        for sz in (1, -1):
            for zi, z in enumerate(CR):
                for q in (-1, 1):
                    if (i + zi) % 2 and not (i % 5 == 2): continue
                    ch('S', x, sz); nm = 'cTS' if (i // 2 + zi + (q > 0)) % 2 else 'c42'; f = x + q * .187; g.box((min(f, f + q * .012), 1.72, sz * z - .23), (max(f, f + q * .012), 2.18, sz * z + .23), 'paint', HEX('#151514'), skip='x' if q > 0 else 'X', dens=6); face(nm, (f + q * .0135, 1.95, sz * z), (0, 0, -q), .46)
    for i in range(17):
        z = (i + .5) * BAY
        for sz in (1, -1):
            for sx in (1, -1):
                for q in (-1, 1):
                    if (i + (sx > 0)) % 2: continue
                    ch('F', 0, sz * z); f = sz * z + q * .197; nm = ['cTS', 'c42', 'c7q' if sx < 0 else 'c7hy'][(i // 2 + (q > 0)) % 3]; h = .62 if nm[1] == '7' else .46
                    if nm[1] == '7' and (sx < 0) == (q > 0): nm = 'cTS'; h = .46
                    g.box((sx * FC - .23, YF + 2.12 - h, min(f, f + q * .012)), (sx * FC + .23, YF + 2.12, max(f, f + q * .012)), 'paint', HEX('#151514'), skip='z' if q > 0 else 'Z', dens=6); face(nm, (sx * FC, YF + 2.12 - h / 2, f + q * .0135), (q, 0, 0), h)
    # ---------------------------------------------------------------- hanging signs
    for sz in (1, -1):
        z = 7. * sz; up = sz > 0; l1, l23, r1, r23 = ('up1L', 'up23', 'up1', 'up23R') if up else ('dt1L', 'dt23', 'dt1', 'dt23R')
        for x in (-66.5, -44, -3.2, 26, 45.5, 64): hang('S', (x, 2.62, z), X, 'plat', h=.38, ceil=3.42)
        # reader looking +x has -x normal and r=+z ... on the uptown side the express track is to the left
        for x in (-52, 20.4, 55):
            a, b = (l23, l1) if up else (l1, l23); a2, b2 = (r1, r23) if up else (r23, r1)
            hang('S', (x, 2.62, z - 1.42), Z, a, None); face  # facing a reader looking +x
        d0, d1 = I['DN']; hang('S', (d0 - .25, 2.60, z), Z, 'dnACE7', 'dn7', h=.44); hang('S', (d1 + .22, 2.60, z), neg(Z), 'dnACE7', h=.44)
        hang('S', (I['UP'][0][0] - .2, 2.62, z), Z, 'exit42', h=.44); hang('S', (I['UP'][1][0] - .2, 2.62, z), Z, 'exit41', h=.44); hang('S', (I['UP'][0][0] + 9.2, 2.62, z), neg(Z), 'upMezz', h=.44)
    # name strips on the light bands
    for sz in (1, -1):
        for i in range(12):
            x = -HALF + 6 + i * 13.4 + rng.uniform(-.5, .5)
            for zz, f in ((EDGE0 - .22, 1), (EDGE1 + .22, -1)): ch('S', x, sz); q = f * sz; face('plat', (x, 2.86, sz * zz + q * .023), X * (1 if q > 0 else -1), .30)
    for sx in (1, -1):
        for i in range(-6, 6):
            z = (i + .5) * 13.1; ch('F', 0, z); face('plat', (sx * (FEDGE + .22) - sx * .023, YF + 2.91, z), Z * (1 if sx > 0 else -1) * 1. , .28)
    # ---------------------------------------------------------------- Flushing hanging signs
    for sz in (1, -1):
        zt = sz * (I['e0'] + .25); r = X * sz; w = hang('F', (0, YF + 2.72, zt), r, 'exit41', 'exit41', h=.52, ceil=YF + 3.8)
        for zz in (24.5, 43.5, 63): r = X * sz; hang('F', (0, YF + 2.66, sz * zz), r, 'hy7' if sz > 0 else 'q7R', 'hy7L' if sz > 0 else 'q7', h=.42, ceil=YF + 3.55)
        for zz in (17.6, 55): hang('F', (0, YF + 2.64, sz * zz), Z, 'plat', h=.38, ceil=YF + 3.55)
    # ---------------------------------------------------------------- upper mezzanine signs
    for sz in (1, -1):
        for x0, _ in I['UP']: e = x0 + 25 * .3048; hang('M', (e + .5, YM + 2.34, 7. * sz), neg(Z), 'mzUp' if sz > 0 else 'mzDn', h=.44, ceil=YM + 2.6); ch('M', x0, sz)
        hang('M', (ML_ := I['ML'] - .35, YM + 2.32, 7. * sz), Z, 'exit42', h=.44, ceil=YM + 2.6)
        bb = I['b']; ch('M', bb[0], sz); face('booth', ((bb[0] + bb[1]) / 2, YM + 2.325, sz * (bb[2] + .002)), X * sz, .24); hang('M', (I['FX'] - 5.4, YM + 2.30, 4.6 * sz), Z, 'exitBway' if sz > 0 else 'exit42', h=.42, ceil=YM + 2.6)
        hang('M', (I['FX'] + 1.2, YM + 2.30, 4.6 * sz), neg(Z), 'entry', h=.42, ceil=YM + 2.6); face('emerg', (I['FX'] - .045, YM + 1.32, 7.98 * sz), Z, .2) ; face('emerg', (I['FX'] + .075, YM + 1.32, 7.98 * sz), neg(Z), .2)
        for l in I['OV']: ch('M', l, sz); face('ovm', (l, YM + 1.02, sz * (I['MW'] - .552)), X * -sz, 1.05, emi=.25)
        for t in I['TS']: ch('M', I['FX'], sz); zz = sz * (t + .07); g.sign('tap', (I['FX'] + .5015, YM + 1.165, zz + .042), neg(Z) * .084, neg(Y) * .20, emi=.9)
    face('booth', (I['b'][0] - .002, YM + 2.325, 0), Z, .24); face('booth', (I['b'][1] + .002, YM + 2.325, 0), neg(Z), .24)
    # ---------------------------------------------------------------- framed posters
    def frame(zone, c, r, name, h, thick=.03, emi=0):
        c = np.asarray(c, float); r = np.asarray(r, float); n = np.cross(r, Y); ch(zone, c[0], c[2]); q = g.signs[name]; w = h * q['w'] / q['h']; b = .035
        for a, bb in ((-r * (w / 2 + b) - Y * (h / 2 + b), -r * w / 2 + Y * (h / 2 + b)), (r * w / 2 - Y * (h / 2 + b), r * (w / 2 + b) + Y * (h / 2 + b)), (-r * w / 2 + Y * h / 2, r * w / 2 + Y * (h / 2 + b)), (-r * w / 2 - Y * (h / 2 + b), r * w / 2 - Y * h / 2)): g.box(c + a, c + bb + n * thick, 'rail', dens=8, tint=(.8, .8, .8))
        face(name, c + n * .008, r, h, emi=emi); return w
    ads = [f'ad{i}' for i in range(1, 10)]; k = 0
    for sz in (1, -1):
        for x in (-30.5, -27.6, -19.8, -8.5, -5.6, 2.2, 5.1, 12.6): frame('M', (x, YM + 1.32, sz * (I['MW'] - .003)), X * -sz, ads[(k * 5 + (sz < 0) * 3) % 9], 1.52); k += 1
        frame('M', (17.4, YM + 1.36, sz * (I['MW'] - .003)), X * -sz, 'map', 1.16); frame('M', (18.7, YM + 1.36, sz * (I['MW'] - .003)), X * -sz, 'svc1', .60); frame('M', (18.7, YM + .78, sz * (I['MW'] - .003)), X * -sz, 'rules', .46); poi.append(dict(p=[17.4, YM + 1.36, sz * I['MW']], n=[0, 0, -sz], d=1.0, t='Station map, scratched where thousands of fingers have found Times Sq.'))
        for i in range(22):      # track-wall posters between the I-beams
            x = -HALF + SUB * (3 * i * 1.6 // 1 + 4.5) if False else -HALF + SUB * (int(i * 4.7 + 3) + .5)
            if int(i * 4.7 + 3) % 3 == 1 and False: continue
            if rng.random() < .75: ch('S', x, sz); frame('S', (x, .98, sz * (WALL - .003)), X * -sz, ads[(i * 2 + (sz > 0)) % 9], 1.44, thick=.02)
        # lower mezzanine and passage
        for i, z in enumerate((14.2, 17.4, 20.6, 23.8, 27.0)):
            for q in (-1, 1): frame('L', (q * (I['PX'] - .003), YL + 1.18, sz * z), Z * q * 1., ads[(i * 2 + (q > 0) + 4 * (sz > 0)) % 9], 1.44)
        frame('L', (I['X1'] - .003, YL + 1.3, sz * 9.4), Z, 'map', 1.16); frame('L', (I['X1'] - .003, YL + 1.3, sz * 6.2), Z, ads[2 if sz > 0 else 5], 1.44); frame('L', (I['X0'] + .003, YL + 1.3, sz * 3.2), neg(Z), ads[7 if sz > 0 else 0], 1.44)
        hang('L', (0, YL + 2.12, sz * (I['LW'] - .3)), X * -sz, 'exitBway' if sz > 0 else 'ace', 'dn7', h=.42, ceil=I['LC']); hang('L', (0, YL + 2.12, sz * (I['FL0'] - .1)), X * -sz, 'dn7', 'dn7', h=.42, ceil=I['LC'])
        hang('L', (I['X0'] + .35, YL + 2.2, sz * 7.), neg(Z), 'mzUp' if sz > 0 else 'mzDn', 'dn7', h=.40, ceil=I['LC'])
        # notices on under-stair closets
        for x0, _ in I['UP']:
            for q in (-1, 1): z = 7 + q * 1.472; ch('S', x0, sz); frame('S', (x0 + 6.1, 1.42, sz * z), X * (q * sz), 'svc1', .60, thick=.015); frame('S', (x0 + 5.5, 1.35, sz * z), X * (q * sz), 'rules', .46, thick=.012)
    # ---------------------------------------------------------------- info kiosks (map cases on posts)
    def kiosk(zone, c, r, y0):
        c = np.asarray(c, float); r = np.asarray(r, float); n = np.cross(r, Y); ch(zone, c[0], c[2]); w = 1.32
        for q in (-1, 1): p = c + r * q * w / 2; g.box(p - np.array([.03, 0, .03]), p + np.array([.03, 2.12, .03]), 'rail', dens=9, bev=.004)
        for yy in (.62, 2.06): a = c - r * w / 2 + Y * yy - n * .035; b = c + r * w / 2 + Y * (yy + .05) + n * .035; g.box(a, b, 'rail', dens=9)
        g.box(c - r * w / 2 + Y * .66 - n * .02, c + r * w / 2 + Y * 2.07 + n * .02, 'paint', HEX('#202224'), dens=8)
        for q in (-1, 1): face('map', c + n * q * .024 + Y * 1.37 - r * q * .14, r * q, 1.24); face('svc1' if zone == 'S' else 'svc7', c + n * q * .024 + Y * 1.66 + r * q * .50, r * q, .42); face('rules', c + n * q * .024 + Y * 1.10 + r * q * .50, r * q, .42)
        a, b = c - r * (w / 2) - n * .06, c + r * (w / 2) + n * .06; lo, hi = np.minimum(a, b), np.maximum(a, b); col['block'].append((lo[0], hi[0], y0, y0 + 2, lo[2], hi[2], 'U'))
    for x, z in ((-41.2, 7), (29.6, 7), (57.6, 7), (-25.0 + 3.2, -7), (29.6, -7), (-41.2, -7)): kiosk('S', (x, 0, z), Z, 0)
    kiosk('F', (0, YF, 29.5), X, YF); kiosk('F', (0, YF, -34), X, YF); poi.append(dict(p=[29.6, 1.4, 7], n=[-1, 0, 0], d=1.1, t='Subway map. You are at the red, yellow, purple and gray knot in Midtown.'))
    # ---------------------------------------------------------------- help points
    def help_(zone, c, r, y0):
        c = np.asarray(c, float); r = np.asarray(r, float); n = np.cross(r, Y); ch(zone, c[0], c[2]); a = lambda u, v, w: c + r * u + Y * v + n * w
        g.box(a(-.17, 0, -.09), a(.17, 2.1, .09), 'body', dens=14, bev=.012, skip='y'); g.box(a(-.175, 2.1, -.095), a(.175, 2.14, .095), 'rail', dens=8); g.lathe([(.05, 0), (.075, .02), (.078, .2), (.06, .235), (0, .25)], a(0, 2.14, 0), 16, 'plastic', (.12, .3, 1.), emi=7, dens=6)
        face('help', a(0, 1.66, .0915), r, .5); 
        for yy, cc in ((1.24, (.75, .06, .05)), (1.06, (.07, .5, .16))): p = a(0, yy, .09); g.tube([p, p + n * .022], .036, 16, 'plastic', cc, caps=True, dens=10, emi=.6); g.tube([p, p + n * .01], .05, 16, 'rail', caps=True, dens=8)
        g.quad(a(-.07, 1.42 - .02, .0915), r * .14, neg(Y) * .08, 'galv', (.25, .25, .25), dens=8); lo, hi = c - .19, c + .19; col['block'].append((lo[0], hi[0], y0, y0 + 2.2, lo[2], hi[2], 'U')); poi.append(dict(p=[float(v) for v in a(0, 1.35, .09)], n=[float(v) for v in n], d=.8, t='Help Point. The blue light stays on all night.'))
    help_('S', (-3.9, 0, 9.05), neg(X), 0); help_('S', (-3.9, 0, -9.05), X, 0); help_('S', (50.6, 0, 4.95), X, 0); help_('F', (FC, YF, 21.0), X, YF); help_('F', (-FC, YF, -21.0), neg(X), YF); help_('M', (19.2, YM, 10.7), neg(X), YM)
    # ---------------------------------------------------------------- countdown clocks (screens drawn live)
    def clock(zone, c, r, pl, ceil):
        c = np.asarray(c, float); r = np.asarray(r, float); n = np.cross(r, Y); ch(zone, c[0], c[2]); w, h, d = 1.18, .36, .07; ex = np.abs(r) * w / 2 + Y * h / 2 + np.abs(n) * d; g.box(c - ex, c + ex, 'paint', HEX('#17181a'), dens=10, bev=.01)
        for q in (-1, 1): p = c + r * q * .36; g.box(p + Y * h / 2 - np.array([.02, 0, .02]), np.array([p[0] + .02, ceil, p[2] + .02]), 'paint', HEX('#17181a'), dens=6, skip='yY'); f = c + n * q * (d + .002); screens.append(dict(c=[float(v) for v in f], r=[float(v) for v in r * q], n=[float(v) for v in n * q], w=1.12, h=.30, pl=pl))
    for sz, pl in ((1, 'up'), (-1, 'dn')):
        for x in (-8.6, 36.4, -58.5): clock('S', (x, 2.70, 7. * sz), Z, pl, 3.42)
        clock('M', (18.4, YM + 2.28, 8.6 * sz), Z, pl, YM + 2.6)
    clock('F', (0, YF + 2.72, 14.6), X, '7', YF + 3.6); clock('F', (0, YF + 2.72, -14.6), X, '7', YF + 3.6); poi.append(dict(p=[-8.5, 2.70, 7], n=[1, 0, 0], d=1.5, t='Countdown clock, driven by the trains actually running tonight.'))
    # ---------------------------------------------------------------- platform-end warnings etc.
    for sz in (1, -1):
        for q in (-1, 1):
            ch('S', q * 79, sz); face('danger', (q * (HALF - .055), 1.45, sz * 7), Z * q, .66); face('nosmoke', (q * (HALF - .004), 1.6, sz * 5.4), Z * q, .3); face('exitR', (q * (HALF - .004), 2.35, sz * 7), Z * q, .26)
        for x in (-36, 14, 49): ch('S', x, sz); z = sz * (EDGE1 + .24); hang('S', (x, 2.36, sz * 10.28), X, 'watch', h=.34, ceil=3.1)
        ch('F', 0, sz * 79); face('danger', (0, YF + 1.45, sz * (I['LF'] - .055)), X * -sz, .66)
    for (z, q) in ((1, 1), (-1, -1)): pass
    # ---------------------------------------------------------------- lookup of arch patches for borrowed light
    def pick(L, x, z):
        for pid, (a, b, c, d) in L:
            if a <= x <= b and c <= z <= d: return pid
        return None
    def fpid(zone, x, z):       # world coords, any side -> (pid, primary-side mirror)
        if zone == 'S': return pick(I['fl7'], x, abs(z)), (1, 1, 1 if z >= 0 else -1)
        if zone == 'M': return pick(I['mzf'], x, abs(z)), (1, 1, 1 if z >= 0 else -1)
        if zone == 'L': return pick(I['lwf'], x, abs(z)), (1, 1, 1 if z >= 0 else -1)
        if zone == 'F': return pick(I['ffl'], abs(z), abs(x)), (1 if x >= 0 else -1, 1, 1 if z >= 0 else -1)
        if zone == 'T':
            az = abs(z)
            for l0, l1, e, lo in I['tb7']:
                if l0 <= x < l1:
                    tc, ids = (TX, e) if az < 7 else (TL, lo); o = az - tc; return ids[2] if abs(o) < .42 else ids[0] if o < 0 else ids[1], (1, 1, 1 if z >= 0 else -1)
        if zone == 'TF':
            for l0, l1, e in I['tbF']:
                if l0 <= abs(z) < l1: o = abs(x) - FTR; return e[2] if abs(o) < .42 else e[0] if o < 0 else e[1], (1 if x >= 0 else -1, 1, 1 if z >= 0 else -1)
        return None, None
    # ---------------------------------------------------------------- litter prefabs
    def prefab(fn): t = Geo(g.signs, g.decals); t.rng = rng; fn(t); return t.parts
    def crumple(t, name, w, h, amp, seed, curl=0., n=9, mat='sign', back=(.8, .78, .7)):
        r = np.random.default_rng(seed); u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); hgt = np.zeros((n, n))
        for _ in range(5): a = r.uniform(0, np.pi); s_ = (u - r.uniform(.2, .8)) * math.cos(a) + (v - r.uniform(.2, .8)) * math.sin(a); hgt += r.uniform(.4, 1) * np.abs(s_) * r.choice([1, 1, -1])
        hm = amp * min(w, h) * .75; hgt = (hgt - hgt.min()) / max(np.ptp(hgt), 1e-6) * hm + r.normal(0, hm * .06, (n, n)); hgt += curl * h * (np.maximum(0, u - .75) ** 1.5 + np.maximum(0, .2 - v) ** 1.5) * 3; hgt -= hgt.min(); hgt += .002; x = (u - .5) * w * (1 - amp); z = (v - .5) * h * (1 - amp); P = np.stack([x, hgt, z], -1)
        dx = np.gradient(P, axis=1); dz = np.gradient(P, axis=0); N = np.cross(dz, dx); q = t.signs[name]; a = q['u']; U = ((a[0] + (a[2] - a[0]) * u) * 8, (a[1] + (a[3] - a[1]) * v) * 8); t.patch(P, N, (w, h), 'sign', uv=U, layer=SIGN + q['p']); t.patch(P[:, ::-1] - [0, .0012, 0], -N[:, ::-1], (w, h), 'plastic', back)
    def cup(t, crush=0.):
        q = t.signs['cup']; t.lathe([(.029, 0), (.030, .004), (.0415, .098)], (0, 0, 0), 18, 'sign', uv=[a * 8 for a in q['u']], layer=SIGN + q['p']); t.lathe([(.0425, .096), (.045, .099), (.045, .104), (.040, .108), (.036, .112), (0, .112)], (0, 0, 0), 18, 'plastic', (.9, .9, .88)); t.lathe([(0, .001), (.029, .001)][::-1], (0, 0, 0), 12, 'plastic', (.85, .82, .72))
    def can_(t, name, sq=0.):
        q = t.signs[name]; k = 1 - sq; prof = [(.026, 0), (.033, .008), (.033 * (1 - sq * .35), .06 * k), (.033, .112 * k)]; t.lathe(prof, (0, 0, 0), 18, 'sign', uv=[a * 8 for a in q['u']], layer=SIGN + q['p']); t.lathe([(.033, .112 * k), (.027, .12 * k), (.0265, .118 * k), (0, .117 * k)], (0, 0, 0), 18, 'rail'); t.lathe([(.026, 0), (.02, .006), (0, .008)], (0, 0, 0), 12, 'rail')
    def flat(t, name, w, h): q = t.signs[name]; t.quad((-w / 2, .003, -h / 2), (w, 0, 0), (0, 0, h), 'sign', uv=[a * 8 for a in q['u']], layer=SIGN + q['p'])
    def butt(t): t.tube([(0, .004, 0), (.022, .004, 0)], .004, 6, 'plastic', (.9, .88, .82), caps=True); t.tube([(.022, .004, 0), (.031, .0045, .001)], .0041, 6, 'plastic', (.75, .48, .2), caps=True)
    def bottle(t): t.lathe([(0, 0), (.03, 0), (.032, .008), (.032, .05), (.030, .055), (.032, .06), (.032, .12), (.027, .15), (.013, .185), (.0125, .2)], (0, 0, 0), 14, 'plastic', (.62, .72, .74)); t.lathe([(.0145, .198), (.0145, .212), (0, .213)], (0, 0, 0), 12, 'plastic', (.1, .25, .6)); t.lathe([(.0325, .062), (.0325, .115)], (0, 0, 0), 14, 'plastic', (.15, .35, .65))
    def napkin(t, s_): crumple(t, 'white', .11, .12, .32, s_, n=7, back=(.85, .84, .8))
    PF = dict(cup=[prefab(cup)], can=[prefab(lambda t: can_(t, 'can1')), prefab(lambda t: can_(t, 'can2')), prefab(lambda t: can_(t, 'can1', .55)), prefab(lambda t: can_(t, 'can2', .7))], news=[prefab(lambda t, i=i: crumple(t, f'news{1 + i % 2}', .30, .38, [.05, .12, .22, .3][i], 30 + i, .25)) for i in range(4)], wrap=[prefab(lambda t, i=i: crumple(t, 'wrap', .15, .09, .2 + .08 * i, 50 + i, n=7)) for i in range(3)], chips=[prefab(lambda t, i=i: crumple(t, 'chips', .19, .25, .16 + .07 * i, 60 + i)) for i in range(2)], rcpt=[prefab(lambda t: crumple(t, 'rcpt', .075, .18, .10, 71, .3, n=7))], card=[prefab(lambda t: flat(t, 'mcard', .086, .054))], butt=[prefab(butt)], bottle=[prefab(bottle)], nap=[prefab(lambda t, i=i: napkin(t, 80 + i)) for i in range(3)])
    def put(kind, zone, x, z, y, lie=None, yaw=None):
        pid, m = fpid(zone, x, z)
        if pid is None: return
        pf = PF[kind][rng.integers(len(PF[kind]))]; ch('F' if zone in ('F', 'TF') else 'S' if zone == 'T' else zone, x, z); a = rng.uniform(0, 6.28) if yaw is None else yaw; R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); o = np.array([x, y, z]); rad = {'cup': .036, 'can': .033, 'bottle': .032}.get(kind, 0)
        if kind in ('cup', 'can', 'bottle') and (lie if lie is not None else rng.random() < .75): R = R @ np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]) @ np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1.]]); o[1] += rad + (.008 if kind == 'cup' else 0)
        sc = rng.uniform(.95, 1.06); tint = rng.uniform(.62, 1.)
        M = np.array(m, float)
        for p in pf:
            q = dict(p); q['P'] = p['P'] @ R.T * sc + o; q['N'] = p['N'] @ R.T; q['chunk'] = g.chunk; q['page'] = 'U'; q['col'] = tuple(min(1, c * tint) for c in p['col']); pid2, L = g.borrow(pid, q['P'] * M); q['pid'], q['lm'] = pid2, L; g.parts.append(q)
    # platforms: sparse; more by bins, benches, stairs. Tracks: a lot more.
    kinds = ['butt'] * 9 + ['wrap'] * 4 + ['nap'] * 5 + ['rcpt'] * 3 + ['cup'] * 2 + ['news'] * 2 + ['card'] * 2 + ['can'] * 2 + ['bottle', 'chips']
    for sz in (1, -1):
        for _ in range(78):
            x = rng.uniform(-78, 78); z = sz * (rng.choice([4.5, 9.5, 5.2, 8.8]) + rng.normal(0, .35)); put(kinds[rng.integers(len(kinds))], 'S', x, z, 0.004)
        for bx, bz in ((-11.6, 6.3), (-11.7, 7.9), (40.3, 6.6), (1.4, 7.4), (-61.3, 7.2)):
            for _ in range(4): put(['cup', 'news', 'nap', 'wrap', 'butt', 'bottle'][rng.integers(6)], 'S', bx + rng.normal(.45, .3), sz * (bz + rng.normal(0, .5)), .004)
        put('news', 'S', -11.45, sz * 8.62, .004, yaw=.6); put('cup', 'S', 1.75, sz * 8.2, .004, lie=False)
        tk = ['cup'] * 4 + ['can'] * 4 + ['news'] * 5 + ['wrap'] * 5 + ['chips'] * 3 + ['bottle'] * 4 + ['nap'] * 6 + ['rcpt'] * 2 + ['card']
        for _ in range(300):
            x = rng.uniform(-79, 79); tc = TX if rng.random() < .5 else TL; o = rng.choice([rng.uniform(-.40, .40), rng.uniform(.8, 1.35) * rng.choice([-1, 1]), rng.uniform(-.62, .62)], p=[.55, .33, .12]); y = -1.503 if abs(o) < .42 else -1.255; put(tk[rng.integers(len(tk))], 'T', x, sz * (tc + o), y)
        for sx in (1, -1):
            for _ in range(110): z = rng.uniform(1, 79) * sz; o = rng.choice([rng.uniform(-.40, .40), rng.uniform(.8, 1.35) * rng.choice([-1, 1])], p=[.6, .4]); put(tk[rng.integers(len(tk))], 'TF', sx * (FTR + o), z, YF + (-1.503 if abs(o) < .42 else -1.255))
            for _ in range(24): put(kinds[rng.integers(len(kinds))], 'F', sx * rng.uniform(.3, 3.4), sz * rng.uniform(11, 78), YF + .004)
        for _ in range(34): put(kinds[rng.integers(len(kinds))], 'M', rng.uniform(-35, 35), sz * rng.uniform(.5, 10.6), YM + .004)
        for _ in range(14): put(kinds[rng.integers(len(kinds))], 'L', rng.uniform(I['X0'] + .4, 5), sz * rng.uniform(.5, 11.8), YL + .004)
    # wet floor sign + bucket under the leak on the uptown platform
    ch('S', 23, 1); wx, wz = 23.6, 6.05
    for q in (-1, 1): P0 = np.array([wx + q * .17, 0, wz]); g.patch(np.array([[(wx + q * .015, .62, wz + .15 * -q), (wx + q * .015, .62, wz - .15 * -q)], [(wx + q * .17, .0, wz + .17 * -q), (wx + q * .17, .0, wz - .17 * -q)]])[:, ::-1], A(q, .25, 0), (.32, .62), 'plastic', (.93, .72, .06), dens=20)
    g.lathe([(.12, 0), (.125, .005), (.15, .30), (.156, .305), (.156, .315), (.146, .315), (.13, .03), (0, .03)], (22.7, 0, 6.6), 22, 'plastic', (.86, .85, .80), dens=20); col['block'] += [(wx - .2, wx + .2, 0, .7, wz - .2, wz + .2, 'U'), (22.5, 22.9, 0, .4, 6.4, 6.8, 'U')]
    poi.append(dict(p=[22.7, .3, 6.6], n=[-.5, .75, -.4], d=.9, t='A bucket under a leak that has outlasted several buckets.'))
    # ---------------------------------------------------------------- decals (borrow arch light)
    def dec(name, pid, m, c, r, d, chunkz, tint=(1, 1, 1), lift=.0025, aux=0):
        """c,r,d given on the primary side in world space"""
        if pid is None: return
        q = g.decals[name]; c, r, d = (np.asarray(v, float) for v in (c, r, d)); n = nrm(np.cross(d, r)); o = c - r - d + n * lift; g.tf = np.eye(4); P = np.array([[o, o + 2 * r], [o + 2 * d, o + 2 * r + 2 * d]]); L = g.borrow(pid, P); ch(*chunkz); g.chunk += ':d'; g.tf = np.diag([*m, 1.]); g.quad(o, 2 * r, 2 * d, 'decal', tint, 0, aux, uv=[x * 8 for x in q['u']], lm=L, layer=DECAL + q['p']); g.tf = np.eye(4)
    def fdec(name, zone, x, z, y, s_, ang=None, **k):
        pid, m = fpid(zone, x, z)
        if pid is None: return
        a = rng.uniform(0, 6.28) if ang is None else ang; q = g.decals[name]; w = s_ / 2; hh = w * q['h'] / q['w']; dec(name, pid, m, (x * m[0], y, z * m[2]), (math.cos(a) * w, 0, math.sin(a) * w), (-math.sin(a) * hh, 0, math.cos(a) * hh), ('F' if zone in ('F', 'TF') else 'S' if zone == 'T' else zone, x, z), **k)
    for sz in (1, -1):
        for _ in range(34): fdec('gum', 'S', rng.uniform(-78, 78), sz * rng.uniform(4.7, 9.3), 0, rng.uniform(1.3, 2.2), lift=.0012)
        for _ in range(20): fdec(f'stain{rng.integers(3)}', 'S', rng.uniform(-78, 78), sz * rng.uniform(4.6, 9.4), 0, rng.uniform(.4, 1.5), lift=.0016)
        for _ in range(9): fdec('splat', 'S', rng.uniform(-78, 78), sz * rng.uniform(4.6, 9.4), 0, rng.uniform(.4, .8), lift=.002)
        for _ in range(9): fdec(f'crack{rng.integers(2)}', 'S', rng.uniform(-78, 78), sz * rng.uniform(4.8, 9.2), 0, 1.5, lift=.002)
        for _ in range(12): fdec('scuff', 'S', rng.uniform(-78, 78), sz * rng.uniform(4.8, 9.2), 0, 1.5, lift=.0014)
        for x, z, s_ in ((22.3, 6.5, 1.9), (-47.5, 9.0, 1.3), (3.1, 5.9, 1.0), (60.2, 8.0, 1.5), (-70, 5.6, 1.4)): fdec(f'puddle{rng.integers(3)}', 'S', x + (0 if sz > 0 else 5.1), sz * z, 0, s_, aux=1, lift=.003)
        for _ in range(34): fdec(f'puddle{rng.integers(3)}', 'T', rng.uniform(-78, 78), sz * (rng.choice([TX, TL]) + rng.uniform(-.1, .1)), -1.505, rng.uniform(.7, 1.6), aux=1, lift=.004)
        for _ in range(20): fdec('gum', 'M', rng.uniform(-35, 35), sz * rng.uniform(1, 10), YM, 1.8, lift=.0012); fdec(f'stain{rng.integers(3)}', 'M', rng.uniform(-35, 35), sz * rng.uniform(1, 10), YM, rng.uniform(.5, 1.5), lift=.0016)
        for _ in range(8): fdec('gum', 'L', rng.uniform(-7, 5), sz * rng.uniform(1, 11), YL, 1.8, lift=.0012)
        for sx in (1, -1):
            for _ in range(12): fdec('gum', 'F', sx * rng.uniform(.6, 2.9), sz * rng.uniform(11, 78), YF, 1.7, lift=.0012); fdec(f'stain{rng.integers(3)}', 'F', sx * rng.uniform(.6, 2.9), sz * rng.uniform(11, 78), YF, rng.uniform(.5, 1.3), lift=.0016)
            for _ in range(12): fdec(f'puddle{rng.integers(3)}', 'TF', sx * FTR, sz * rng.uniform(1, 78), YF - 1.505, rng.uniform(.7, 1.5), aux=1, lift=.004)
        # track walls: leaks from the frieze, grime climbing from the bottom, tags
        for i in range(105):
            x = -HALF + (i + .5) * SUB; c = min(6, int((x + HALF) // CH)); W = I['cwalls'][c]; m = (1, 1, sz); cz = ('S', x, sz)
            if rng.random() < .42: h = rng.uniform(.5, 1.15); dec(f'leak{rng.integers(4)}', W['tile'], m, (x, 1.98 - h / 2, WALL), (-.65, 0, 0), (0, -h / 2, 0), cz)
            if rng.random() < .75: h = rng.uniform(.25, .5); dec(f'base{rng.integers(3)}', W['tile'], m, (x, -.18 + h / 2, WALL), (-.65, 0, 0), (0, -h / 2, 0), cz)
            if rng.random() < .13: h = rng.uniform(.5, .9); dec('rust0', W['tile'], m, (x + rng.uniform(-.4, .4), 1.95 - h / 2, WALL), (-.05, 0, 0), (0, -h / 2, 0), cz, lift=.003)
            if rng.random() < .10: dec(f'tag{rng.integers(6)}', W['low'], m, (x, -.86, WALL), (-.6, 0, 0), (0, -.28, 0), cz, lift=.004)
        for i in range(53):
            l = (i + .5) * SUB; c = next(k for k, (a, b) in enumerate([(0, 15), (15, 30), (30, 45), (45, 53)]) if a <= i < b); W = I['fw'][c]
            for sx in (1, -1):
                m = (sx, 1, sz); cz = ('F', 0, sz * l)
                if rng.random() < .42: h = rng.uniform(.5, 1.15); dec(f'leak{rng.integers(4)}', W['tile'], m, (FWALL, YF + 1.98 - h / 2, l), (0, 0, .65), (0, -h / 2, 0), cz)
                if rng.random() < .7: h = rng.uniform(.25, .5); dec(f'base{rng.integers(3)}', W['tile'], m, (FWALL, YF - .18 + h / 2, l), (0, 0, .65), (0, -h / 2, 0), cz)
    # stickers and tags on columns, bins and doors
    def stick(zone, c, r, h, nm):
        c = np.asarray(c, float); r = np.asarray(r, float); n = np.cross(r, Y); ch(zone, c[0], c[2]); g.chunk += ':d'; q = g.decals[nm]; w = h * q['w'] / q['h']; a = rng.normal(0, .12); rr = r * math.cos(a) + Y * math.sin(a); dd = -Y * math.cos(a) + r * math.sin(a); g.quad(c + n * .0025 - rr * w / 2 - dd * h / 2, rr * w, dd * h, 'decal', uv=[x * 8 for x in q['u']], layer=DECAL + q['p'], dens=16)
    for i in range(35):
        x = -HALF + (i + .5) * BAY
        for sz in (1, -1):
            for z in CR:
                if rng.random() < .38: q = rng.choice([-1, 1]); stick('S', (x + q * .181, rng.uniform(1.1, 1.6), sz * z + rng.uniform(-.08, .08)), (0, 0, -q), rng.uniform(.07, .11), f'stk{rng.integers(4)}')
                if rng.random() < .10: q = rng.choice([-1, 1]); stick('S', (x + q * .181, rng.uniform(1.15, 1.55), sz * z), (0, 0, -q), .17, f'tag{rng.integers(6)}')
    for sz in (1, -1):
        for q, x in ((-1, -HALF), (1, HALF)): stick('S', (x - q * .003, 1.35, sz * 9.0), (0, 0, q), .7, 'tag2'); stick('S', (x - q * .003, 1.1, sz * 5.0), (0, 0, q), .5, 'tag0')
        for t in CR: stick('M', (I['ML'] - .01, YM + 1.4, sz * 4), (0, 0, 1), .001, 'stk0') if False else None
    # bin labels
    for c, l, t in ((0, -57.5, 9.05), (1, -36.6, 4.95), (2, -20.6, 9.05), (3, 4.2, 9.05), (4, 20.6, 4.95), (5, 34.2, 9.05), (6, 61.7, 4.95)):
        l = round((l - BAY / 2 + HALF) / BAY) * BAY - HALF + BAY / 2 + .58
        for sz in (1, -1):
            for ang in (math.pi / 2, -math.pi / 2): ch('S', l, sz); q = g.signs['litter']; g.lathe([(.2735, .42), (.2735, .68)], (l, 0, sz * t), 6, 'sign', uv=[a * 8 for a in q['u']], layer=SIGN + q['p'], arc=1.35, a0=ang - .675, dens=10)
    poi += [dict(p=[-11.6, .6, 7.0], n=[.8, .5, .2], d=1.3, t='Wooden platform bench, worn smooth. Dividers keep anyone from lying down.'), dict(p=[-HALF + SUB * 46.5, 2.14, 13.72], n=[0, 0, -1], d=1.4, t='Mosaic "T" plaque. One is set into the frieze every three wall panels.'), dict(p=[I['FX'], YM + 1.0, 2.4], n=[.6, .6, 0], d=1.1, t='Turnstile. The reader wakes as you get close.'), dict(p=[29.1, YM + 1.1, 10.4], n=[0, 0, -1], d=1.2, t='Fare machine, humming to itself.')]
    return dict(poi=poi, screens=screens)
if __name__ == '__main__':
    g, col, I = station_build = build and __import__('station').build(__import__('sys').argv[1]); n0 = sum(len(p['P']) for p in g.parts); r = build(g, I, col, None); print('unique verts', sum(len(p['P']) for p in g.parts) - n0, 'poi', len(r['poi']), 'screens', len(r['screens'])); from station import check; print('reversed', check(g))
    from collections import Counter; c = Counter()
    for p in g.parts: c[p['chunk']] += len(p['P'])
    print({k: v for k, v in c.items() if k[0] == 'U'})
