#!/usr/bin/env python3
"""Packs CC0 scans (Poly Haven, ambientCG) into the texture layers the game loads.

usage: build_textures.py <raw dir> <out dir> [group ...]      groups: foliage wood ground

Every layer becomes two files:
  <group>_<i>_a.webp   RGB = calibrated albedo (sRGB), A = opacity (foliage) or height (wood, ground)
  <group>_<i>_d.jpg    R,G = tangent-space normal xy, B = roughness       (4:4:4, linear)
"""
import sys, os, math
from concurrent.futures import ProcessPoolExecutor
import numpy as np, cv2
from scipy import ndimage as ndi

RAW, OUT = sys.argv[1], sys.argv[2]
GROUPS = sys.argv[3:] or ['foliage', 'wood', 'ground']

def rd(p, gray=False):
    im = cv2.imread(os.path.join(RAW, p), cv2.IMREAD_GRAYSCALE if gray else cv2.IMREAD_COLOR)
    if im is None: raise FileNotFoundError(p)
    return (im if gray else im[:, :, ::-1]).astype(np.float32) / 255
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
fit = lambda im, w, h=None: cv2.resize(im, (w, h or w), interpolation=cv2.INTER_AREA)

def fill(rgb, a, t=.6):
    """Push leaf colour outwards so mip-maps never pull in the background."""
    idx = ndi.distance_transform_edt(a < t, return_distances=False, return_indices=True)
    return rgb[idx[0], idx[1]]

def grade(rgb, target, mask=None, keep=.35, contrast=1.):
    """Move mean linear reflectance to `target`; `keep` retains some of the source hue."""
    l = lin(rgb); m = l[mask > .6].mean(0) if mask is not None else l.reshape(-1, 3).mean(0)
    t = np.array(target); lum = np.array([.2126, .7152, .0722])
    g = (t / m) ** (1 - keep) * ((t @ lum) / (m @ lum)) ** keep
    l = l * g
    if contrast != 1: l = (t @ lum) * (l / (t @ lum)) ** contrast
    return srgb(np.clip(l, 0, .9))

def save(group, i, rgb, a, nxy, rough, q=82):
    os.makedirs(OUT, exist_ok=True); u8 = lambda x: np.clip(np.round(x * 255), 0, 255).astype(np.uint8)
    from PIL import Image
    Image.fromarray(np.dstack([u8(rgb), np.maximum(u8(a), 1 if group != 'foliage' else 0)])).save(
        f'{OUT}/{group}_{i}_a.webp', quality=q, method=5, exact=True, alpha_quality=80)
    Image.fromarray(np.dstack([u8(nxy), u8(rough)])).save(f'{OUT}/{group}_{i}_d.jpg', quality=82, subsampling=0, optimize=True)
    print(group, i, 'ok', flush=True)

# ------------------------------------------------------------------ foliage
LEAF, DARK, PALM = (.050, .098, .026), (.030, .062, .018), (.045, .085, .024)
SCANS = {  # layer: (dir, diffuse, normal, roughness/arm, size, albedo target)
 0: ('anthurium_botany_01', 'anthurium_botany_01_diff_1k', 'anthurium_botany_01_nor_gl_1k', 'anthurium_botany_01_arm_1k', DARK),
 1: ('calathea_orbifolia_01', 'calathea_orbifolia_01_diff_2k', 'calathea_orbifolia_01_nor_gl_2k', 'calathea_orbifolia_01_arm_2k', DARK),
 2: ('fern_02', 'fern_02_diff_1k', 'fern_02_nor_gl_1k', 'fern_02_arm_1k', (.042, .088, .020)),
 3: ('pachira_aquatica_01', 'pachira_aquatica_01_leaves_diff_1k', 'pachira_aquatica_01_leaves_nor_gl_1k', 'pachira_aquatica_01_leaves_arm_1k', (.036, .075, .022)),
 4: ('potted_plant_02', 'potted_plant_02_leaves_diff_2k', 'potted_plant_02_leaves_nor_gl_2k', 'potted_plant_02_leaves_rough_2k', (.040, .082, .024)),
 5: ('weed_plant_02', 'weed_plant_02_diff_1k', 'weed_plant_02_nor_gl_1k', 'weed_plant_02_arm_1k', (.046, .085, .024)),
 6: ('nettle_plant', 'nettle_plant_diff_1k', 'nettle_plant_nor_gl_1k', 'nettle_plant_arm_1k', LEAF),
 7: ('shrub_sorrel_01', 'shrub_sorrel_01_diff_1k', 'shrub_sorrel_01_nor_gl_1k', 'shrub_sorrel_01_arm_1k', LEAF),
}
def bark15():
    """Layer 15: pachira stems, opaque, kept with the leaves so a plant is one draw."""
    p = 'ph/pachira_aquatica_01/textures/pachira_aquatica_01_bark_'; c = grade(rd(p + 'diff_1k.jpg'), (.060, .066, .034), None, .5)
    save('foliage', 15, c, np.ones(c.shape[:2]), rd(p + 'nor_gl_1k.jpg')[:, :, :2], rd(p + 'arm_1k.jpg')[:, :, 1])

def scan(i):
    d, c, n, r, t = SCANS[i]; b = f'ph/{d}/textures/'; N = 1024
    rgb = fit(rd(b + c + '.jpg'), N); a = fit(rd(b + 'alpha.png', True), N)
    nor = fit(rd(b + n + '.jpg'), N); rr = fit(rd(b + r + '.jpg'), N)[:, :, 1]
    rgb = fill(grade(rgb, t, a, .5), a)
    save('foliage', i, rgb, a, nor[:, :, :2], np.clip(rr * .9, .22, 1))

def acg(name, res):
    b = f'acgz/{name}/{name}_{res}-JPG_'
    g = lambda k, gray=False: rd(b + k + '.jpg', gray)
    return g('Color'), g('Opacity', True), g('NormalGL'), g('Roughness', True)

def leaves(name, res, rot=0, top=99):
    """Cut a leaf sheet into single upright leaves (base at the bottom), normals rotated to match."""
    c, a, n, r = acg(name, res)
    lab, k = ndi.label(a > .5); out = []
    for s in sorted(ndi.find_objects(lab), key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start)):
        h, w = s[0].stop - s[0].start, s[1].stop - s[1].start
        if h * w < .008 * a.size or len(out) >= top: break
        id_ = np.bincount(lab[s].ravel())[1:].argmax() + 1
        m = (lab[s] == id_) * a[s]; C = fill(c[s], m, .97); N = n[s][:, :, :2] * 2 - 1; R = r[s]
        for _ in range(rot):  # quarter turns counter-clockwise
            m, C, R = np.rot90(m), np.rot90(C), np.rot90(R); N = np.rot90(N); N = np.dstack([-N[:, :, 1], N[:, :, 0]])
        out.append((np.array(C), np.array(m), np.array(N), np.array(R)))
    return out

def put(cv, leaf, x, y, ang, length, width=1., tilt=(0, 0), tint=(1, 1, 1), shade=.55):
    """Composite one leaf: base at (x,y), pointing `ang` rad from up, `length` px long, foreshortened by `width`."""
    C, m, N, R = leaf; h, w = m.shape; s = length / h; ca, sa = math.cos(ang), math.sin(ang)
    sx = s * width
    M = np.float32([[ca * sx, -sa * s, 0], [sa * sx, ca * s, 0]])      # leaf px (centred, base origin) -> canvas
    M[:, 2] = [x - M[0, 0] * w / 2 - M[0, 1] * h, y - M[1, 0] * w / 2 - M[1, 1] * h]
    H, W = cv['a'].shape
    cs = M @ np.float32([[0, w, 0, w], [0, 0, h, h], [1, 1, 1, 1]])
    x0, x1 = int(max(0, cs[0].min() - 14)), int(min(W, cs[0].max() + 14)); y0, y1 = int(max(0, cs[1].min() - 14)), int(min(H, cs[1].max() + 14))
    if x1 - x0 < 4 or y1 - y0 < 4: return
    M[:, 2] -= [x0, y0]; f = lambda im, b=cv2.BORDER_REPLICATE: cv2.warpAffine(im, M, (x1 - x0, y1 - y0), flags=cv2.INTER_AREA if s > .5 else cv2.INTER_LINEAR, borderMode=b)
    if s < .5:
        k = max(1, int(.5 / s)); B = lambda im: cv2.blur(im, (k, k)); C, m, N, R = B(C), B(m), B(N), B(R)
    a = f(m.astype(np.float32), cv2.BORDER_CONSTANT); sl = np.s_[y0:y1, x0:x1]
    sh = cv2.GaussianBlur(a, (0, 0), max(3, length * .05)); sh = np.roll(sh, int(length * .03) + 2, 0)
    cv['c'][sl] *= (1 - shade * sh * (1 - a))[:, :, None]                # contact occlusion on what lies beneath
    n = f(N); n = np.dstack([n[:, :, 0] * ca - n[:, :, 1] * -sa * -1, n[:, :, 1] * ca - n[:, :, 0] * sa]) + np.float32(tilt)
    A = a[:, :, None]
    cv['c'][sl] = cv['c'][sl] * (1 - A) + np.clip(lin(f(C)) * np.float32(tint), 0, 1) * A
    cv['n'][sl] = cv['n'][sl] * (1 - A) + n * A; cv['r'][sl] = cv['r'][sl] * (1 - a) + f(R) * a; cv['a'][sl] = np.maximum(cv['a'][sl], a)

def canvas(W, H=None): H = H or W; return dict(c=np.full((H, W, 3), .02, np.float32), n=np.zeros((H, W, 2), np.float32), r=np.full((H, W), .6, np.float32), a=np.zeros((H, W), np.float32))
def finish(i, cv, target, keep=.4, rough=(.28, .6), N=1024):
    a = np.clip(cv['a'], 0, 1); rgb = srgb(cv['c'])
    rgb = fill(grade(rgb, target, a, keep), a, .985); n = cv['n']; l = np.maximum(1, np.hypot(n[:, :, 0], n[:, :, 1]) / .9)[:, :, None]
    r = cv['r']; r = rough[0] + (rough[1] - rough[0]) * np.clip((r - r[a > .5].min()) / (np.ptp(r[a > .5]) + 1e-3), 0, 1)
    save('foliage', i, fit(rgb, N), fit(a, N), fit(n / l, N) * .5 + .5, fit(r.astype(np.float32), N))

def twig(cv, p0, p1, w0, w1, bend=0, col=(.045, .038, .022)):
    p0, p1 = np.array(p0, float), np.array(p1, float); d = p1 - p0; nrm = np.array([-d[1], d[0]]); pts = []
    for t in np.linspace(0, 1, 24):
        p = p0 + d * t + nrm * bend * 4 * t * (1 - t); w = w0 + (w1 - w0) * t
        if pts:
            a, b = tuple(int(v) for v in pts[-1]), tuple(int(v) for v in p); u = nrm / (np.linalg.norm(nrm) + 1e-6) * w * .28
            for dx, k in ((0, 1.), (-1, .6), (1, 1.5)):
                o = (u * dx).astype(int); th = max(2, int(w if dx == 0 else w * .35))
                cv2.line(cv['c'], (a[0] + int(o[0]), a[1] + int(o[1])), (b[0] + int(o[0]), b[1] + int(o[1])), [float(c * k) for c in col], th)
            mk = np.zeros(cv['a'].shape, np.uint8); cv2.line(mk, a, b, 255, max(3, int(w)), cv2.LINE_AA); cv['a'] = np.maximum(cv['a'], mk.astype(np.float32) / 255)
        pts.append(p)
    return np.array(pts)

def atlas():
    """Layer 8: eight upright living leaves, 4x2 cells of 256x512 (drawn at 2x)."""
    L = leaves('LeafSet022', '2K', 0, 6); V = leaves('LeafSet018', '2K', 0, 3)
    cv = canvas(2048); rng = np.random.default_rng(3)
    for k, l in enumerate((L + V)[:8]):
        h, w = l[1].shape; ln = min(980, 470 * h / w); put(cv, l, (k % 4 + .5) * 512, (k // 4 + 1) * 1024 - 22, 0, ln, shade=0)
    finish(8, cv, LEAF, .25, (.25, .5))

def hearts():
    """Layer 9: 4 heart leaves (climbing aroids) above, 4 dead leaves (litter) below."""
    H = leaves('LeafSet023', '2K', 1, 3) + leaves('LeafSet004', '1K', 0, 1)
    D = leaves('LeafSet011', '1K', 0, 2) + leaves('LeafSet008', '1K', 1, 4)[2:3] + leaves('LeafSet006', '1K', 1, 1)
    a, b = canvas(2048), canvas(2048)
    for k, l in enumerate(H): h, w = l[1].shape; put(a, l, (k + .5) * 512, 1024 - 20, 0, min(980, 480 * h / w), shade=0)
    for k, l in enumerate(D): h, w = l[1].shape; put(b, l, (k + .5) * 512, 2048 - 20, 0, min(980, 480 * h / w), shade=0)
    for c, t, kp in ((a, DARK, .2), (b, (.105, .066, .036), .45)):
        rgb = lin(grade(srgb(c['c']), t, c['a'], kp)); c['c'] = rgb.astype(np.float32)
    for k in a: a[k][1024:] = b[k][1024:]
    A = a['a']; rgb = fill(srgb(a['c']), A, .985); save('foliage', 9, fit(rgb, 1024), fit(A, 1024), fit(a['n'] * .9, 1024) * .5 + .5, np.where(np.arange(1024)[:, None] < 512, .36, .72) * np.ones((1024, 1024)))

def palm():
    """Layer 10: long leaflets for palms, 8 strips of 128x1024."""
    L = leaves('Foliage008', '2K', 1, 7); cv = canvas(2048)
    for k in range(8):
        C, m, N, R = L[k % len(L)]; h, w = m.shape; rows = []
        for y in range(h):                                                       # straighten the curved blades
            xs = np.where(m[y] > .5)[0]; rows.append((xs.min(), xs.max()) if len(xs) > 3 else (0, 0))
        rows = np.array(rows, np.float32); rows = ndi.gaussian_filter1d(rows, 12, axis=0)
        yy, xx = np.mgrid[0:2048, 0:256].astype(np.float32); t = yy / 2047; src = .03 * h + t * .86 * h
        lo = np.interp(src[:, 0], np.arange(h), rows[:, 0]); hi = np.interp(src[:, 0], np.arange(h), rows[:, 1])
        prof = .03 + .9 * np.sin(np.clip(t[:, 0] * (.86 if k % 2 else .92), 0, 1) ** (.8 if k % 2 else .62) * math.pi) ** (.75 if k % 2 else .6)
        u = (xx - 128) / 128 / prof[:, None]; mx = (lo[:, None] + hi[:, None]) / 2 + u * (hi - lo)[:, None] * .44
        g = lambda im: cv2.remap(im.astype(np.float32), mx.astype(np.float32), src.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        sl = np.s_[:, k * 256:(k + 1) * 256]; cv['a'][sl] = np.clip((1 - np.abs(u)) * prof[:, None] * 128 / 3, 0, 1)
        fold = np.clip(np.abs(u) * 30, 0, 1); rib = .07 * np.sin(u * 46) * fold
        c = lin(g(C)); cv['c'][sl] = c.mean((0, 1)) * (.75 + .5 * (c / c.mean((0, 1))).clip(.4, 1.8)) / 1.25 * (1 + rib[:, :, None] * 1.5) * (1 + .5 * (1 - fold))[:, :, None]
        cv['n'][sl] = np.dstack([np.sign(u) * .38 * fold + rib * 2.2, 0 * u]); cv['r'][sl] = .5 + rib
    finish(10, cv, PALM, .2, (.3, .5))

def branch(i, sets, seed, target, leaf=(150, 235), subs=12, pinnate=False, ncl=1):
    """Canopy branch cards. Base of the branch sits at the bottom centre of the card."""
    rng = np.random.default_rng(seed); W = 2048; cv = canvas(W)
    L = [l for s in sets for l in leaves(*s)]
    jobs = []                                                                       # leaves, painted far to near
    main = twig(cv, (W / 2, W - 4), (W / 2 + rng.uniform(-120, 120), 420), 26, 8, rng.uniform(-.05, .05))
    good = [k for k, l in enumerate(L) if lin(l[0])[l[1] > .5].mean(0)[0] < lin(l[0])[l[1] > .5].mean(0)[1] * .72] or list(range(len(L)))
    pick = lambda: L[rng.integers(len(L))] if rng.uniform() < .12 else L[good[rng.integers(len(good))]]
    for k in range(subs):
        t = .16 + .8 * k / (subs - 1); side = 1 if k % 2 else -1; p = main[int(t * 23)]
        ln = (1 - .55 * abs(t - .42) * 1.6) * 900 * rng.uniform(.5, 1.12); an = side * (1.15 - .75 * t) * rng.uniform(.85, 1.15)
        q = p + np.array([math.sin(an), -math.cos(an)]) * ln; q = np.clip(q, 275, W - 275)
        pts = twig(cv, p, q, 11, 4, rng.uniform(-.09, .09))
        n = int(ln / (66 if pinnate else 52))
        for j in range(1, n + 1):
            r = pts[min(23, int(j / n * 23))]; s2 = 1 if j % 2 else -1; d = an + s2 * rng.uniform(.6, 1.15) * (1 - .6 * (j == n))
            jobs.append((rng.uniform(), r + rng.normal(0, 14, 2), d, rng.uniform(*leaf)))
        if not pinnate:
            for j in range(5): jobs.append((rng.uniform(.4, 1), pts[-1], an + rng.uniform(-1.5, 1.5), rng.uniform(*leaf)))   # terminal rosette
    for z, r, d, ln in sorted(jobs, key=lambda j: j[0]):
        tn = rng.normal(1, .13) * (.62 + .55 * z); tint = (tn * rng.uniform(.9, 1.2), tn, tn * rng.uniform(.8, 1.1))
        tl = rng.uniform(-.42, .42, 2); wd = rng.uniform(.62, 1)
        if pinnate:                                                                  # compound leaf: rachis + paired leaflets
            e = r + np.array([math.sin(d), -math.cos(d)]) * ln * 1.45; pt = twig(cv, r, e, 4, 2, rng.uniform(-.08, .08), (.05, .06, .025)); m = 11; lf = pick()
            for j in range(m):
                c = pt[int((j + 1) / m * 23)]
                for s in (-1, 1): put(cv, lf, c[0], c[1], d + s * 1.2, ln * .46 * math.sin(.5 + 2.2 * j / m), .74, tl + rng.uniform(-.1, .1, 2), tint, .5)
        else: put(cv, pick(), r[0], r[1], d, ln, wd, tl, tint)
    finish(i, cv, target, .3)

def climber():
    """Layer 14: mat of climbing aroid leaves, tip-down shingles hugging a trunk."""
    rng = np.random.default_rng(9); W = 2048; cv = canvas(W); L = leaves('LeafSet023', '2K', 1, 6) + leaves('LeafSet004', '1K', 0, 6)
    for k in range(5): twig(cv, (W * (.2 + .15 * k), W), (W * (.2 + .15 * k) + rng.uniform(-200, 200), 30), 12, 7, rng.uniform(-.08, .08))
    for y in np.linspace(40, W - 380, 300):
        x = W / 2 + rng.uniform(-1, 1) ** 3 * W * .2 + rng.uniform(-1, 1) * W * .2; tn = rng.normal(1, .18); z = rng.uniform(.6, 1.15)
        put(cv, L[rng.integers(len(L))], x, y, math.pi + rng.normal(0, .5), rng.uniform(190, 360) * z, rng.uniform(.75, 1), rng.uniform(-.35, .35, 2), (tn, tn, tn * .9), .6)
    finish(14, cv, DARK, .25)

FOL = {**{i: (scan, i) for i in SCANS}, 8: (atlas,), 9: (hearts,), 10: (palm,),
 11: (branch, 11, [('LeafSet022', '2K')], 1, LEAF), 12: (branch, 12, [('LeafSet018', '2K'), ('LeafSet024', '2K')], 5, (.042, .088, .022), (135, 205), 12),
 13: (branch, 13, [('LeafSet022', '2K')], 8, (.046, .095, .024), (170, 240), 11, True), 14: (climber,), 15: (bark15,)}

# ------------------------------------------------------------------ tiling materials
def tile(group, i, base, N, target, keep=.5, rmul=1., contrast=1., nmul=1., model=None, flip=False):
    if model: p = f'ph/{base}/textures/{base}_'; c, n, arm = rd(p + 'diff_1k.jpg'), rd(p + 'nor_gl_1k.jpg'), rd(p + 'arm_1k.jpg'); r, ao = arm[:, :, 1], arm[:, :, 0]; h = cv2.GaussianBlur(c.mean(2), (0, 0), 2)
    elif base.startswith('acg:'):
        b = base[4:]; p = f'acgz/{b}/{b}_1K-JPG_'; c, n, r = rd(p + 'Color.jpg'), rd(p + 'NormalGL.jpg'), rd(p + 'Roughness.jpg', True); h = rd(p + 'Displacement.jpg', True); ao = np.ones_like(h)
        if os.path.exists(f'{RAW}/{p}AmbientOcclusion.jpg'): ao = rd(p + 'AmbientOcclusion.jpg', True)
    else: p = f'ph/tex/{base}_'; c, n, r, ao, h = rd(p + 'diff.jpg'), rd(p + 'nor.jpg'), rd(p + 'rough.jpg', True), rd(p + 'ao.jpg', True), rd(p + 'disp.jpg', True)
    c, n, r, ao, h = [fit(x, N) for x in (c, n, r, ao, h)]
    lo, hi = np.percentile(h, [.5, 99.5]); h = np.clip((h - lo) / (hi - lo + 1e-5), 0, 1)
    c = grade(c, target, None, keep, contrast); c = srgb(lin(c) * (.45 + .55 * ao)[:, :, None])
    save(group, i, c, h * .98 + .02, np.clip((n[:, :, :2] * 2 - 1) * nmul, -1, 1) * .5 + .5, np.clip(r * rmul, .1, 1), 80)

WOOD = {0: ('chinese_hackberry_bark', (.105, .088, .066)), 1: ('japanese_hackberry_bark', (.100, .088, .062)), 2: ('jolcham_oak_bark_01', (.082, .070, .054)),
 3: ('bark_brown_02', (.090, .078, .056)), 4: ('fever_tree_bark', (.050, .066, .030)), 5: ('palm_bark', (.095, .084, .070)), 6: ('dead_tree_trunk', (.072, .054, .036)),
 7: ('dead_tree_trunk_02', (.092, .068, .044)), 8: ('dry_branches_medium_01', (.088, .074, .056)), 9: ('tree_stump_01', (.070, .056, .036)), 10: ('acg:Moss002', (.030, .052, .012))}
GROUND = {0: ('forest_leaves_03', (.072, .055, .035), .6), 1: ('dry_decay_leaves', (.098, .060, .037), .45), 2: ('mud_forest', (.045, .031, .020), .7),
 3: ('brown_mud_03', (.082, .051, .028), .05), 4: ('forest_leaves_02', (.058, .056, .026), .5)}

def run(job): job[0](*job[1:])
if __name__ == '__main__':
    jobs = []
    for g in GROUPS:
        g, _, only = g.partition(':'); only = only and [int(x) for x in only.split(',')]
        src = {'foliage': FOL, 'wood': {i: (tile, 'wood', i, b, 1024, t, .5, .95, 1., 1., i in (6, 7, 8, 9)) for i, (b, t) in WOOD.items()},
               'ground': {i: (tile, 'ground', i, b, 2048, t, k, .95) for i, (b, t, k) in GROUND.items()}}[g]
        jobs += [j for i, j in src.items() if not only or i in only]
    with ProcessPoolExecutor(4) as ex: list(ex.map(run, jobs))
