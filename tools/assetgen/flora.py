"""Plant painter: blades, stems, leaves and blossoms drawn with integer strokes and hand-picked ramps."""
import numpy as np

from texlib import N, Tex, fbm, grid, hexrgb, ramp, rng, smooth, tones, white, worley

# Tinted foliage is painted in neutral greys and multiplied by the biome colour in game.
GREY = ['5e5e5e', '7c7c7c', '9b9b9b', 'b9b9b9', 'd6d6d6', 'eeeeee']


class Brush:
    def __init__(self, n=N, seed='x', wrap=False):
        self.t = Tex(n)
        self.t.a[:] = 0
        self.t.sss = 0.7
        self.t.rough[:] = 0.8
        self.t.shade = 0
        self.r = rng(seed)
        self.n = n
        self.wrap = wrap

    def px(self, x, y, c, h=0.5):
        x, y = int(np.floor(x)), int(np.floor(y))
        if self.wrap:
            x %= self.n
            y %= self.n
        if 0 <= x < self.n and 0 <= y < self.n:
            self.t.rgb[y, x] = c
            self.t.a[y, x] = 1
            self.t.h[y, x] = h

    def blade(self, x, base, height, lean, curve, cols, w=1.0, tip=None):
        """A grass blade from (x, base) upwards. Lit on its left edge, darker at the root."""
        steps = int(height * 1.6)
        c = [hexrgb(k) for k in cols]
        for i in range(steps + 1):
            s = i / steps
            px = x + lean * s + curve * s * s
            py = base - height * s
            col = c[min(len(c) - 1, int((0.15 + 0.85 * s) * (len(c) - 1) + 0.35))]
            if tip is not None and s > 0.82:
                col = hexrgb(tip)
            ww = max(1, round(w * (1 - s * 0.75)))
            for k in range(ww):
                self.px(px + k, py, col * (1.0 if k == 0 else 0.84))

    def stem(self, x, base, height, lean=0.0, curve=0.0, col='5f8a3a'):
        c = hexrgb(col)
        top = (x, base)
        for i in range(int(height * 1.5) + 1):
            s = i / (height * 1.5)
            top = (x + lean * s + curve * s * s, base - height * s)
            self.px(*top, c * (0.72 + 0.34 * s))
        return top

    def leaf(self, x, y, ang, length, width, cols, vein=True, shape='oval'):
        """A leaf growing from (x, y) in direction ang (radians, 0 = right, pi/2 = up)."""
        c = [hexrgb(k) for k in cols]
        ca, sa = np.cos(ang), -np.sin(ang)
        for i in range(int(length * 2) + 1):
            s = i / (length * 2)
            if shape == 'oval':
                w = width * np.sin(np.pi * min(1, s * 0.92 + 0.08)) ** 0.8
            elif shape == 'lance':
                w = width * (1 - s) ** 0.7 * min(1, s * 5)
            elif shape == 'heart':
                w = width * np.sqrt(max(0, 1 - ((s - 0.32) / 0.68) ** 2)) if s > 0.05 else width * 0.6
            elif shape == 'toothed':
                w = width * np.sin(np.pi * min(1, s * 0.92 + 0.08)) * (1 if i % 3 else 0.72)
            else:
                w = width
            k = int(np.ceil(w * 2))
            for j in range(-k, k + 1):
                v = j / 2
                if abs(v) > w:
                    continue
                px = x + ca * s * length - sa * v
                py = y + sa * s * length + ca * v
                lit = 0.62 - 0.30 * np.sign(ca * v - sa * 0.01) * (v / (w + 0.01)) + 0.12 * (1 - s)
                if vein and abs(v) < 0.4:
                    lit += 0.24
                self.px(px, py, c[int(np.clip(lit, 0, 0.999) * len(c))])

    def blossom(self, x, y, petals, r, col, eye, size=1.1, squash=1.0, phase=0.0):
        lo, mid, hi = [np.clip(k, 0, 1) for k in tones(col, 0.5, 3)]
        for ry in range(-int(r + 2), int(r + 3)):
            for rx in range(-int(r + 2), int(r + 3)):
                d = np.hypot(rx, ry / squash)
                a = np.arctan2(ry / squash, rx) + phase
                lim = r * (0.62 + 0.38 * np.cos(a * petals)) if petals else r
                if d <= max(lim, size):
                    c = hi if (rx + ry) < 0 and d > 0.5 else mid
                    if d > lim - 0.7:
                        c = lo if (rx + ry) > 0 else mid
                    self.px(x + rx, y + ry, c)
        if eye:
            self.px(x, y, hexrgb(eye))
            if r > 2.4:
                self.px(x + 1, y, hexrgb(eye) * 0.85)
                self.px(x, y + 1, hexrgb(eye) * 0.75)
                self.px(x + 1, y + 1, hexrgb(eye) * 0.7)

    def done(self):
        # Bleed colour into transparent texels so mipmaps do not darken edges.
        t = self.t
        solid = t.a > 0
        if solid.any():
            mean = t.rgb[solid].mean(0)
            rgb = np.where(solid[..., None], t.rgb, mean)
            for _ in range(4):
                acc = np.zeros_like(rgb)
                cnt = np.zeros(solid.shape)
                for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                    s = np.roll(solid, (dy, dx), (0, 1))
                    acc += np.roll(rgb, (dy, dx), (0, 1)) * s[..., None]
                    cnt += s
                grow = (~solid) & (cnt > 0)
                rgb[grow] = (acc / np.maximum(cnt, 1)[..., None])[grow]
                solid = solid | grow
            t.rgb = rgb
        return t


GREEN = ['2f4a1f', '41652a', '568035', '6f9a43', '8cb457']
DEEP = ['1d3a22', '2a5230', '3a6b3d', '4f864c', '6ba163']
OLIVE = ['4a5230', '636d3f', '7f8a52', '9ba56b', 'b8c08a']
DRY = ['6e5730', '8f7440', 'b09453', 'ccb26c', 'e4d08d']
RUSSET = ['4f2a18', '743d20', '99552a', 'bb7237', 'd6964f']


def grass_tuft(seed, blades=27, lo=8, hi=23, cols=GREY, w=1.3, spread=1.0, seedheads=0.0, headcol='b9a56a', base=31):
    b = Brush(seed=seed)
    r = b.r
    xs = np.sort(r.uniform(1.5, 29.5, blades))
    order = r.permutation(blades)
    for i in order:
        x = xs[i]
        c = (x - 15.5) / 15.5
        h = r.uniform(lo, hi) * (1 - 0.32 * abs(c))
        sh = r.integers(0, 2)
        lean = c * 3.5 * spread + r.uniform(-1.5, 1.5)
        cur = r.uniform(-3, 3) + c * 3 * spread
        b.blade(x, base, h, lean, cur, cols[sh:], w=w)
        if r.random() < seedheads:
            tx, ty = x + lean + cur, base - h
            for k in range(5):
                b.px(tx + (k % 2) * 0.8, ty - 2 + k, hexrgb(headcol) * (1.08 - k * 0.06))
    return b.done()


def fern(seed, fronds=7, cols=GREEN, size=14, arch=1.0):
    b = Brush(seed=seed)
    r = b.r
    for f in range(fronds):
        t = (f + 0.5) / fronds * 2 - 1
        L = size * r.uniform(0.8, 1.1)
        a0 = np.pi / 2 - t * 1.05
        x, y = 15.5 + t * 1.5, 31.0
        ang = a0
        steps = int(L * 1.5)
        for i in range(steps):
            s = i / steps
            x += np.cos(ang) * 0.95
            y -= np.sin(ang) * 0.95
            ang += -np.sign(t + 0.001) * 0.055 * arch * (0.4 + s * 1.6)
            b.px(x, y, hexrgb(cols[1]))
            w = 4.2 * np.sin(np.pi * min(1, s + 0.12)) ** 0.7 * (1 - s * 0.35)
            if i % 2 == 0:
                for sd in (-1, 1):
                    n = int(w)
                    for k in range(1, n + 1):
                        px = x - np.sin(ang) * sd * k * 0.9 + np.cos(ang) * k * 0.45
                        py = y - np.cos(ang) * sd * k * 0.9 - np.sin(ang) * k * 0.45
                        lit = 2 + (1 if sd < 0 else 0) + (1 if k == n else 0)
                        b.px(px, py, hexrgb(cols[min(lit, len(cols) - 1)]))
    return b.done()


def flowers(seed, col, eye='e8c33a', stems=5, lo=9, hi=20, petals=5, r0=2.0, leafcols=GREEN, stemcol='5a8238', cluster=0, foliage=6,
            leafshape='lance', squash=1.0, grass=0, bell=False):
    b = Brush(seed=seed)
    r = b.r
    for _ in range(foliage):
        x = r.uniform(5, 26)
        a = r.uniform(0.5, 2.6)
        b.leaf(x, 31, a, r.uniform(5, 10), 1.3, leafcols, vein=False, shape=leafshape)
    if grass:
        for _ in range(grass):
            x = r.uniform(3, 28)
            b.blade(x, 31, r.uniform(6, 12), r.uniform(-3, 3), 0, leafcols, 1)
    heads = []
    for i in range(stems):
        x = 4 + (i + r.uniform(0.2, 0.8)) * 24 / stems
        h = r.uniform(lo, hi)
        tx, ty = b.stem(x, 31, h, r.uniform(-2.5, 2.5), r.uniform(-2, 2), stemcol)
        if h > 11:
            b.leaf(tx * 0.4 + x * 0.6, 31 - h * 0.45, r.choice([0.6, 2.5]), 4, 1, leafcols, vein=False, shape='lance')
        heads.append((tx, ty))
    for tx, ty in heads:
        if cluster:
            for _ in range(cluster):
                a, d = r.uniform(0, 6.28), r.uniform(0, 3.2)
                b.blossom(tx + np.cos(a) * d, ty + np.sin(a) * d * 0.7, 0, r0, col if not isinstance(col, (list, tuple)) else r.choice(col), eye)
        elif bell:
            for k in range(4):
                s = -1 if k % 2 else 1
                b.blossom(tx + s * 2, ty + k * 2.2, 0, r0, col, None, squash=1.3)
        else:
            b.blossom(tx, ty, petals, r0, col if not isinstance(col, (list, tuple)) else r.choice(col), eye, squash=squash, phase=r.uniform(0, 1))
    return b.done()


def spire(seed, col, stems=3, height=27, leafcols=GREEN, start=0.35, width=2.4, tip=None, stemcol='56803a', foliage=7, bells=False):
    b = Brush(seed=seed)
    r = b.r
    for _ in range(foliage):
        b.leaf(r.uniform(9, 22), 31, r.uniform(0.3, 2.8), r.uniform(6, 11), 1.5, leafcols, shape='lance')
    for i in range(stems):
        x = 7 + (i + 0.5) * 18 / stems + r.uniform(-1, 1)
        h = height * r.uniform(0.75, 1.05)
        lean = r.uniform(-1.5, 1.5)
        b.stem(x, 31, h, lean, 0, stemcol)
        n = int(h * (1 - start))
        for k in range(n):
            s = start + (1 - start) * k / n
            px, py = x + lean * s, 31 - h * s
            w = width * (1 - (s - start) / (1 - start)) ** 0.7 + 0.5
            c = tones(col if tip is None or s < 0.8 else tip, 0.5, 5)
            for sd in (-1, 0, 1):
                ox = sd * w * r.uniform(0.6, 1.0)
                b.px(px + ox, py + r.uniform(-0.6, 0.6), c[r.integers(1, 5)] if sd < 1 else c[r.integers(0, 3)])
                if bells and k % 3 == 0 and sd:
                    b.blossom(px + ox, py, 0, 1.2, col, None)
    return b.done()


def shrub(seed, cols=GREEN, density=80, leaf=3.2, width=1.4, shape='oval', stem='5a4632', berries=None, bloom=None, round_=1.0):
    b = Brush(seed=seed)
    r = b.r
    for _ in range(6):
        b.stem(15.5 + r.uniform(-3, 3), 31, r.uniform(12, 22), r.uniform(-9, 9), 0, stem)
    pts = []
    for _ in range(density):
        a, d = r.uniform(0, 6.28), np.sqrt(r.random())
        pts.append((15.5 + np.cos(a) * d * 14.2, 15.5 + np.sin(a) * d * 14 * round_ + 1.2))
    pts.sort(key=lambda p: -((p[0] - 9) + (p[1] - 7)))
    for i, (x, y) in enumerate(pts):
        lum = 1 - i / len(pts)
        k = int((1 - lum) * (len(cols) - 3))
        b.leaf(x, y, r.uniform(0, 6.28), leaf * r.uniform(0.8, 1.2), width, cols[k:k + 3], vein=False, shape=shape)
    for spec in (berries, bloom):
        if spec:
            col, count, size = spec
            for _ in range(count):
                x, y = pts[r.integers(len(pts) // 3, len(pts))]
                b.blossom(x, y, 0 if spec is berries else 5, size, col, 'f2d95c' if spec is bloom and size > 1.4 else None)
    return b.done()


# ---------------------------------------------------------------- canopy

def foliage(seed, cols=GREY, count=150, length=5.0, width=1.9, shape='oval', gaps=0.13, twig='5b4a38', accents=None, droop=0.0):
    """Tiling leaf cluster: many overlapping leaves painted back to front with light on the upper layers."""
    b = Brush(seed=seed, wrap=True)
    r = b.r
    hole = fbm(4, 4, f'{seed}hole', 2)
    for _ in range(9):
        x, y, a = r.uniform(0, N), r.uniform(0, N), r.uniform(0, 6.28)
        for k in range(12):
            b.px(x + np.cos(a) * k, y + np.sin(a) * k, hexrgb(twig) * r.uniform(0.7, 1.0), 0.1)
    n = len(cols)
    for i in range(count):
        s = i / count
        x, y = r.uniform(0, N), r.uniform(0, N)
        if hole[int(y) % N, int(x) % N] < gaps * 1.9 and s > 0.1:
            continue
        lo = s * (n - 3)
        k = int(np.clip(lo + r.uniform(-0.7, 0.7), 0, n - 3))
        c = cols[k:k + 3]
        if accents and r.random() < accents[1]:
            c = tones(accents[0][r.integers(0, len(accents[0]))], 0.4, 3)
        a = r.uniform(0, 6.28) if not droop or r.random() > droop else r.uniform(-2.2, -0.9)
        if shape == 'maple':
            for da in (-1.15, -0.58, 0, 0.58, 1.15):
                b.leaf(x, y, a + da, length * (1 - 0.30 * abs(da)), width * 0.62, c, vein=False, shape='lance')
        elif shape == 'needle':
            ca, sa = np.cos(a), np.sin(a)
            for q in range(int(length)):
                px, py = x + ca * q, y + sa * q
                b.px(px, py, hexrgb(c[0]))
                for sd in (-1, 1):
                    for w in (1, 2):
                        b.px(px - sa * sd * w + ca * w * 0.8, py + ca * sd * w + sa * w * 0.8, hexrgb(c[2 if sd < 0 else 1]))
        else:
            b.leaf(x, y, a, length * r.uniform(0.8, 1.15), width, c, vein=length > 4, shape=shape)
    return b.done()


def strands(seed, cols, count=13, leaf=2.6, lo=18, hi=32, tufted=True):
    """Hanging growth such as willow whips, moss and wisteria. Tiles vertically at the top edge only."""
    b = Brush(seed=seed)
    r = b.r
    for i in range(count):
        x = (i + r.uniform(0.2, 0.8)) * N / count
        L = r.uniform(lo, hi)
        for k in range(int(L)):
            sway = np.sin(k * 0.22 + i) * 0.9
            c = cols[int(np.clip(1 + (k / L) * (len(cols) - 2) + r.uniform(-0.6, 0.6), 0, len(cols) - 1))]
            b.px(x + sway, k, hexrgb(c))
            if tufted and k % 2 == 0:
                sd = 1 if (k // 2) % 2 else -1
                for q in range(1, int(leaf) + 1):
                    b.px(x + sway + sd * q, k + q * 0.8, hexrgb(cols[min(len(cols) - 1, 2 + (sd < 0))]))
    return b.done()


def litter(seed, cols, count=16, leaf=4.2, width=1.7, shape='oval', twigs=2, needles=0):
    """Leaves lying flat on the ground, drawn with a soft contact shadow."""
    b = Brush(seed=seed)
    r = b.r
    for _ in range(twigs):
        x, y, a = r.uniform(4, 28), r.uniform(4, 28), r.uniform(0, 6.28)
        for k in range(r.integers(5, 11)):
            b.px(x + np.cos(a) * k, y + np.sin(a) * k + np.sin(k * 0.7) * 0.6, hexrgb('5d4630') * r.uniform(0.8, 1.1))
    for _ in range(needles):
        x, y, a = r.uniform(0, 32), r.uniform(0, 32), r.uniform(0, 6.28)
        c = hexrgb(cols[r.integers(0, len(cols))]) * r.uniform(0.8, 1.1)
        for k in range(r.integers(3, 7)):
            b.px(x + np.cos(a) * k, y + np.sin(a) * k, c)
    for _ in range(count):
        x, y, a = r.uniform(3, 29), r.uniform(3, 29), r.uniform(0, 6.28)
        c = tones(cols[r.integers(0, len(cols))], 0.45, 4)
        if shape == 'maple':
            for da in (-1.2, -0.6, 0, 0.6, 1.2):
                b.leaf(x, y, a + da, leaf * (1 - 0.3 * abs(da)), 0.9, c, vein=False, shape='lance')
        else:
            b.leaf(x, y, a, leaf * r.uniform(0.8, 1.2), width, c, vein=True, shape=shape)
    return b.done()


def patch(seed, cols, cover=0.55, leaves=0, leaf=2.2, bloom=None, shape='heart'):
    """Low ground cover seen from above."""
    b = Brush(seed=seed)
    r = b.r
    x, y = grid()
    n = fbm(4, 4, seed, 3) - 0.62 * (np.hypot(x - 15.5, y - 15.5) / 16) ** 3
    order = [(r.uniform(1, 31), r.uniform(1, 31)) for _ in range(leaves)]
    for px, py in order:
        if n[int(py), int(px)] < 1 - cover - 0.12:
            continue
        k = r.integers(0, len(cols) - 2)
        a = r.uniform(0, 6.28)
        if shape == 'clover':
            for q in range(3):
                b.leaf(px, py, a + q * 2.09, leaf, 1.1, cols[k:k + 3], vein=False, shape='heart')
        else:
            b.leaf(px, py, a, leaf, 1.2, cols[k:k + 3], vein=False, shape=shape)
    if bloom:
        col, count, size = bloom
        for _ in range(count):
            b.blossom(r.uniform(5, 27), r.uniform(5, 27), 5, size, col, 'f0d860')
    return b.done()


def reeds(seed, cols, stalks=9, lo=22, hi=32, cattail=0.0, plume=0.0, top=True):
    b = Brush(seed=seed)
    r = b.r
    for i in range(stalks):
        x = 2 + (i + r.uniform(0.2, 0.8)) * 28 / stalks
        h = r.uniform(lo, hi) if top else 32
        lean = r.uniform(-2.5, 2.5) if top else 0
        b.blade(x, 31.5, h, lean, r.uniform(-1.5, 1.5) if top else 0, cols if top else cols[:3], w=1.7)
        q = r.random()
        if top and q < cattail:
            tx, ty = x + lean, 31.5 - h
            for k in range(8):
                for d in (0, 1):
                    b.px(tx + d, ty + 2 + k, hexrgb('6b4125') * (1.15 - 0.3 * d))
            b.px(tx, ty + 1, hexrgb('b89b62'))
            b.px(tx, ty, hexrgb('b89b62'))
        elif top and q < cattail + plume:
            tx, ty = x + lean, 31.5 - h
            for k in range(9):
                for d in range(-1, 2):
                    if r.random() < 0.7:
                        b.px(tx + d * (1 - abs(k - 4) / 6), ty + k, hexrgb(['a88f66', 'c7ae82', '8d7450'][r.integers(0, 3)]))
    return b.done()


def mushroom(seed, cap, stem='e6dcc6', count=3, size=4.0, spots=None, flat=0.6, tall=7):
    b = Brush(seed=seed)
    r = b.r
    cs = tones(cap, 0.45, 5)
    for i in range(count):
        x = 6 + (i + r.uniform(0.25, 0.75)) * 20 / count
        s = size * r.uniform(0.6, 1.1)
        h = tall * r.uniform(0.6, 1.1)
        w = max(1, int(s * 0.45))
        for k in range(int(h)):
            for d in range(w):
                b.px(x + d - w / 2 + 0.5, 31 - k, hexrgb(stem) * (0.98 - 0.14 * d / w - (0.12 if k > h - 2 else 0)))
        cy = 31 - h
        for yy in range(-int(s * flat + 1), 2):
            for xx in range(-int(s + 1), int(s + 2)):
                if yy <= 0 and (xx / s) ** 2 + (yy / (s * flat)) ** 2 <= 1.05:
                    lit = 0.62 - 0.35 * xx / s - 0.25 * (yy / (s * flat) + 0.5)
                    b.px(x + xx + 0.5, cy + yy, cs[int(np.clip(lit, 0, 0.99) * 5)])
        if spots:
            for _ in range(int(s * 1.4)):
                b.px(x + r.uniform(-s * 0.7, s * 0.7), cy - r.uniform(0, s * flat * 0.8), hexrgb(spots))
    return b.done()


def cactus_skin(mid, seed, ribs=4, spines='e8dfb8'):
    t = Tex()
    x, y = grid()
    f = (x % (N / ribs)) / (N / ribs) * 2 - 1
    dome = np.sqrt(np.clip(1 - f * f * 0.95, 0, 1))
    t.h = dome * 0.9
    t.rgb = ramp(0.16 + 0.56 * dome + 0.14 * (fbm(6, 6, seed, 2) - 0.5), tones(mid, 0.44, 6), 9)
    m = (np.abs(f) < 0.14) & (y % 5 < 1.2)
    t.tint(m, spines, 0.9)
    return t


def frond(seed, cols=DEEP, comb=True):
    """Palm frond: midrib along the horizontal axis with drooping leaflets."""
    b = Brush(seed=seed)
    r = b.r
    for x in range(32):
        s = x / 31
        w = 14 * np.sin(np.pi * min(1, s * 0.85 + 0.12)) ** 0.6
        for sd in (-1, 1):
            if comb and x % 3 == 2:
                continue
            n = int(w * r.uniform(0.85, 1.0))
            for k in range(n):
                c = cols[int(np.clip(1.4 + (1.2 if sd < 0 else 0) + 1.6 * k / n + (x % 3) * 0.5, 0, len(cols) - 1))]
                b.px(x + k * 0.55, 15.5 + sd * (k + 1), hexrgb(c))
        b.px(x, 15, hexrgb(cols[-1]))
        b.px(x, 16, hexrgb(cols[1]))
    return b.done()


def big_leaf(seed, cols=DEEP, kind='monstera'):
    b = Brush(seed=seed)
    r = b.r
    if kind == 'monstera':
        for i, (x, y, a, L) in enumerate(((15, 30, 2.3, 17), (16, 30, 0.85, 18), (15.5, 30, 1.6, 25), (14, 31, 2.75, 14), (17, 31, 0.4, 14))):
            b.stem(x, 31, L * 0.4, np.cos(a) * L * 0.4, 0, '4d7a3a')
            sx, sy = x + np.cos(a) * L * 0.4, 31 - np.sin(a) * L * 0.4
            b.leaf(sx, sy, a, L * 0.72, 5.0, cols, shape='heart')
            for k in range(4):
                s = 0.3 + 0.15 * k
                for sd in (-1, 1):
                    for q in (3, 4, 5):
                        px = sx + np.cos(a) * L * 0.72 * s - np.sin(a) * sd * q * -1
                        py = sy - np.sin(a) * L * 0.72 * s + np.cos(a) * sd * q
                        ix, iy = int(px), int(py)
                        if 0 <= ix < 32 and 0 <= iy < 32:
                            b.t.a[iy, ix] = 0
    elif kind == 'banana':
        for a, L in ((2.4, 24), (0.75, 24), (1.95, 30), (1.2, 30), (1.57, 28)):
            b.leaf(15.5, 31, a, L, 3.4, cols, shape='oval')
    elif kind == 'agave':
        for a in np.linspace(0.25, 2.9, 11):
            b.leaf(15.5, 31, a, 17 + 6 * np.sin(a), 1.9, cols, shape='lance', vein=False)
    elif kind == 'yucca':
        for a in np.linspace(0.1, 3.04, 17):
            b.leaf(15.5, 24, a, 13 + 7 * np.sin(a), 1.0, cols, shape='lance', vein=False)
    return b.done()


def ivy(seed, cols=GREEN, cover=0.62, leaf=3.2, bloom=None):
    b = Brush(seed=seed, wrap=True)
    r = b.r
    n = fbm(3, 3, seed, 3)
    for _ in range(5):
        x, y = r.uniform(0, 32), 0
        for k in range(34):
            x += r.uniform(-0.8, 0.8)
            b.px(x, k, hexrgb('5a4a34') * r.uniform(0.8, 1.05), 0.2)
    for i in range(105):
        x, y = r.uniform(0, 32), r.uniform(0, 32)
        if n[int(y), int(x)] < 1 - cover:
            continue
        k = min(int(i / 105 * (len(cols) - 2)), len(cols) - 3)
        b.leaf(x, y, r.uniform(-2.6, -0.5), leaf, 1.7, cols[k:k + 3], shape='heart', vein=False)
    if bloom:
        for _ in range(bloom[1]):
            b.blossom(r.uniform(0, 32), r.uniform(0, 32), 5, bloom[2], bloom[0], 'f4e3a0')
    return b.done()
