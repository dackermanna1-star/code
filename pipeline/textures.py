"""Tile layers for the runtime texture arrays: neutralise paint so it can be tinted per vertex, keep rust and dirt as shot."""
import os, sys, numpy as np, cv2
from multiprocessing import Pool
SRC = os.environ.get('TEXSRC', '/tmp/claude-0/s/219663119348/scratchpad/tex/src/'); OUT = '/home/user/code/assets/tex/'
N = 1024
# layer -> (source, tile metres, mode, target mean)
from core import LAYERS
L = dict(pebble=('gravel_concrete_02', 2.1, 'grey', .46), concrete=('dirty_concrete', 2.0, 'grey', .44), plaster=('white_plaster_02', 2.4, 'grey', .50), silicate=('whitewashed_brick', 2.0, 'half', .52), redbrick=('red_brick_03', 1.05, 'keep', .36),
         mosaic=(None, .96, 'gen', 0), peelpaint=('peeling_painted_wall', 2.0, 'hue', .48), paintmetal=('green_metal_rust', 1.6, 'hue', .50), rust=('rusty_metal_04', 1.5, 'keep', .36), corrpaint=('rusty_painted_metal', 1.9, 'hue', .48), corrzinc=('corrugated_iron', 1.12, 'grey', .55),
         woodgrey=('wood_planks_grey', 1.5, 'half', .34), woodpaint=('wood_peeling_paint_weathered', 1.3, 'wood', .46), bark=('bark_brown_02', 1.2, 'grey', .30), birch=(None, 1.0, 'gen', 0), snow=(None, 1.5, 'gen', 0), snowpack=('snow_floor', 1.6, 'white', .74), snowdirt=('snow_field_aerial', 4.0, 'dirt', .58),
         asphalt=('asphalt_02', 3.0, 'grey', .26), slush=('asphalt_snow', 2.2, 'half', .44), smooth=('plastered_wall_04', 1.7, 'flat', .5), stained=('concrete_wall_003', 2.2, 'half', .56), bitumen=('clean_asphalt', 1.5, 'grey', .5))


def rd(n, k): return cv2.resize(cv2.imread(SRC + n + '_' + k + '.jpg'), (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def tnoise(cell, seed, sx=1, sy=1):
    """Tileable smooth noise."""
    r = np.random.default_rng(seed); gy, gx = max(1, int(N / cell / sy)), max(1, int(N / cell / sx)); g = r.standard_normal((gy, gx)).astype(np.float32); g = np.pad(g, 3, mode='wrap'); k = cv2.resize(g, ((gx + 6) * 16, (gy + 6) * 16), interpolation=cv2.INTER_CUBIC)[48 - 0:-48, 48:-48]; return cv2.resize(k, (N, N), interpolation=cv2.INTER_AREA if k.shape[0] > N else cv2.INTER_LINEAR)


def nrm(h, s):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s; k = 1 / np.sqrt(dx * dx + dy * dy + 1); return np.stack([-dx * k, dy * k], -1) * .5 + .5   # OpenGL, image rows go down


def one(i):
    n = LAYERS[i]; src, sz, mode, tgt = L[n]
    if src:
        a, nn, r = rd(src, 'a'), rd(src, 'n'), rd(src, 'r')[..., 1]; lum = a @ np.array([.114, .587, .299], np.float32); g3 = lum[..., None] * np.ones(3, np.float32); NR = nn[..., [2, 1]]
        if mode == 'grey': a = g3 * .88 + a * .12
        if mode == 'half': a = g3 * .55 + a * .45
        if mode == 'flat': a = .5 + (g3 - cv2.GaussianBlur(g3, (0, 0), 90)) * 1.2
        if mode == 'hue':                              # paint -> grey, everything of another hue stays
            hsv = cv2.cvtColor(a, cv2.COLOR_BGR2HSV); h0 = np.median(hsv[..., 0]); d = np.abs((hsv[..., 0] - h0 + 180) % 360 - 180); w = np.clip((d - 14) / 22, 0, 1) * np.clip((hsv[..., 1] - .18) / .15, 0, 1); med = np.median(lum); q = np.clip(.5 * (lum / med) ** .9, 0, 1)[..., None] * np.ones(3, np.float32); a = q * (1 - w[..., None]) + a * 1.15 * w[..., None]
        if mode == 'wood': w = np.clip((a[..., 2] - a[..., 0] - .06) / .12, 0, 1)[..., None]; q = np.clip(.44 + (g3 - .2) * .9, 0, 1); a = q * (1 - w) + (a * .9 + .06) * w
        if mode == 'white': a = tgt + (g3 - g3.mean()) * .55
        if mode == 'dirt': a = g3 * .75 + a * .25
        if mode in ('keep', 'half', 'grey', 'dirt'): a = a * (tgt / lum.mean())
        if n == 'bark': a = a * np.array([.92, 1, 1.04], np.float32)
        r = r.astype(np.float32)
    elif n == 'mosaic':                                # 48 mm glazed tiles in paper-set sheets, a few missing
        r0 = np.random.default_rng(4); k = 20; c = N // k; y, x = np.mgrid[:N, :N]; iy, ix = (y * k // N), (x * k // N); fy, fx = (y * k / N) % 1, (x * k / N) % 1; e = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)); j = np.clip((e - .035) / .05, 0, 1); t = .5 * (1 + .09 * r0.standard_normal((k, k)))[iy, ix]; miss = (r0.random((k, k)) < .02)[iy, ix]
        v = np.where(miss, .36 + .05 * tnoise(6, 3), t + .02 * tnoise(9, 5)); v = v * j + (.33 + .05 * tnoise(5, 9)) * (1 - j); a = np.stack([v] * 3, -1).astype(np.float32); tl = r0.normal(0, .5, (k, k, 2))[iy, ix]; h = j * np.where(miss, .2, 1.) * 5 + (fx * tl[..., 0] + fy * tl[..., 1]) * 1.2; NR = nrm(cv2.GaussianBlur(h.astype(np.float32), (0, 0), 1), .5); r = np.where(j > .5, np.where(miss, .9, .30), .9) + .05 * tnoise(20, 8)
    elif n == 'birch':                                 # papery white skin, short lenticels, black fissured scars
        y, x = np.mgrid[:N, :N].astype(np.float32); r0 = np.random.default_rng(6); fine = np.zeros((N, N), np.float32); scar = np.zeros((N, N), np.float32)
        for _ in range(620): cx, cy, w, h = r0.integers(0, N), r0.integers(0, N), int(r0.exponential(20) + 5), int(r0.uniform(1, 3.4)); [cv2.ellipse(fine, (cx + o, cy), (w, h), 0, 0, 360, float(r0.uniform(.25, .9)), -1, cv2.LINE_AA) for o in (-N, 0, N)]
        for _ in range(11):
            cx, cy, w, h = r0.integers(0, N), r0.integers(0, N), r0.uniform(30, 105), r0.uniform(14, 44)
            for ox in (-N, 0, N):
                for oy in (-N, 0, N): q = np.abs(x - cx - ox) / w + np.maximum((y - cy - oy) / h, (cy + oy - y) / (h * 1.7)) ** 1.0; scar = np.maximum(scar, np.clip(1.25 - q, 0, 1))
        wx, wy = 9 * tnoise(22, 21) + 4 * tnoise(6, 22), 5 * tnoise(26, 23) + 3 * tnoise(5, 24); rm = lambda m: cv2.remap(m, (x + wx.astype(np.float32)) % (N - 1), (y + wy.astype(np.float32)) % (N - 1), cv2.INTER_LINEAR)
        fine = cv2.remap(cv2.GaussianBlur(fine, (0, 0), 1.0), (x + wx.astype(np.float32)) % (N - 1), (y + (4 * tnoise(40, 25) + .8 * tnoise(7, 26)).astype(np.float32)) % (N - 1), cv2.INTER_LINEAR); crack = np.clip(.5 + .55 * tnoise(3.5, 31, 1, 3), 0, 1); sc = np.clip((rm(scar) * 1.5 + .16 * tnoise(9, 32, 3, 1) + .10 * tnoise(2.5, 33)) * 2.4 - .75, 0, 1)
        v = .69 + .045 * tnoise(46, 1, 3, 1) + .03 * tnoise(8, 2, 5, 1) + .018 * tnoise(1.6, 9); grey = np.clip(.5 + .5 * tnoise(60, 41), 0, 1) * .10; v = v - grey; v = v * (1 - .78 * fine); dark = .05 + .13 * crack ** 2; v = v * (1 - sc) + dark * sc
        a = np.stack([v * (.955 - .03 * fine), v * .985, v * (1 + .03 * fine)], -1).astype(np.float32); NR = nrm((-fine * 1.6 + sc * (2.5 * crack - .5) + .45 * tnoise(6, 3, 4, 1)).astype(np.float32), .8); r = .76 + .16 * sc
    else:                                              # fresh powder: soft lumps, fine crystals
        h = 2.6 * tnoise(70, 1) + 1.1 * tnoise(26, 2) + .45 * tnoise(9, 3) + .26 * tnoise(3.2, 4) + .22 * tnoise(1.7, 5); c = cv2.GaussianBlur(h, (0, 0), 1); cv = c - cv2.GaussianBlur(c, (0, 0), 6); v = .90 + .018 * cv + .010 * tnoise(2, 7); a = np.stack([v * 1.006, v, v * .992], -1).astype(np.float32); NR = nrm(h.astype(np.float32), .42); r = .62 + .06 * tnoise(3, 8)
    os.makedirs(OUT, exist_ok=True); q = [cv2.IMWRITE_JPEG_QUALITY, 86, cv2.IMWRITE_JPEG_OPTIMIZE, 1]
    cv2.imwrite(OUT + f'{i:02d}a.jpg', np.clip(a * 255 + .5, 0, 255).astype(np.uint8), q)
    B = np.stack([np.clip(r, .03, 1), NR[..., 1], NR[..., 0]], -1); cv2.imwrite(OUT + f'{i:02d}n.jpg', np.clip(B * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444, cv2.IMWRITE_JPEG_OPTIMIZE, 1])
    return n, round(float(a.mean()), 3), round(float(np.mean(r)), 2)


def fir():
    W = 512; im = np.zeros((W * 2, W * 2, 4), np.float32); r = np.random.default_rng(3); s = 2
    def tw(x, y, a, L, lv):
        n = int(L / 3); px = []
        for k in range(n):
            t = k / n; X, Y = x + np.cos(a) * L * t, y - np.sin(a) * L * t; px.append((X, Y))
            for sg in (-1, 1):
                for _ in range(2): b = a + sg * r.uniform(.5, 1.05); l = r.uniform(11, 19) * (1 - .4 * t); g = r.uniform(.5, 1.1); c = (.085 * g, .135 * g, .092 * g, 1.); cv2.line(im, (int(X * s), int(Y * s)), (int((X + np.cos(b) * l) * s), int((Y - np.sin(b) * l) * s)), c, 2, cv2.LINE_AA)
        cv2.line(im, (int(x * s), int(y * s)), (int((x + np.cos(a) * L) * s), int((y - np.sin(a) * L) * s)), (.07, .10, .14, 1.), 4 if lv else 7, cv2.LINE_AA)
        if lv < 2:
            for t in np.arange(.12, .95, .085 if lv == 0 else .2):
                for sg in (-1, 1): tw(x + np.cos(a) * L * t, y - np.sin(a) * L * t, a + sg * r.uniform(.72, .95), L * (.50 if lv == 0 else .34) * (1 - t) ** .7 * r.uniform(.8, 1.1) + 10, lv + 1)
    tw(W / 2, W - 6, np.pi / 2, W * .95, 0); im = cv2.resize(im, (W, W), interpolation=cv2.INTER_AREA); al = im[..., 3:]; c = im[..., :3] / np.maximum(al, 1e-3); c = np.where(al > .02, c, [.05, .08, .055]); cv2.imwrite(OUT + 'fir.png', np.clip(np.concatenate([c, al], -1) * 255, 0, 255).astype(np.uint8))


def curtains():
    """RGBA window dressings seen from outside: nets, drapes, blinds, plants on the sill."""
    W = 384; out = []; r = np.random.default_rng(9); y, x = np.mgrid[:W, :W].astype(np.float32) / W
    def folds(f, p, k=1.):
        w = x + .018 * np.sin(x * 11 + p) + .011 * np.sin(x * 29 + p * 2) + k * .006 * np.sin(y * 4 + p); a = .5 + .5 * np.sin(x * 7.3 + p * 1.7); q = .5 + .5 * np.sin(w * f * 6.28 + p); return np.clip(.62 + (q ** 1.5 - .45) * (.16 + .34 * a) + .10 * np.sin(x * 5 + p), 0, 1)
    def drape(C, A, lo, hi, col, f): m = ((x > lo) & (x < hi)).astype(np.float32); m = cv2.GaussianBlur(m, (0, 0), 1); s = .45 + .55 * folds(f, lo * 9 + f); return C * (1 - m[..., None]) + (np.array(col) * s[..., None]) * m[..., None], np.maximum(A, m)
    def plant(C, A, cx, h, col=(.20, .30, .13)):
        pot = (np.abs(x - cx) < .055 - .02 * (y - .90) * 8) & (y > .88); C[pot] = np.array([.42, .25, .17]) * (1 - .4 * ((x[pot] - cx) / .05)[..., None]); A[pot] = 1
        L = np.zeros((W, W), np.float32)
        for _ in range(26): a = r.uniform(.25, 2.9); l = h * r.uniform(.5, 1.05) * W; p0 = np.array([cx * W, .885 * W]); p1 = p0 + [np.cos(a) * l * .55, -np.sin(a) * l]; cv2.ellipse(L, tuple(((p0 + p1) / 2).astype(int).tolist()), (int(l / 2), int(r.uniform(3, 9))), float(-np.degrees(np.arctan2(-(p1 - p0)[1], (p1 - p0)[0]))), 0, 360, float(r.uniform(.6, 1)), -1, cv2.LINE_AA)
        m = np.clip(L * 1.5, 0, 1); return C * (1 - m[..., None]) + np.array(col) * (.6 + .5 * L[..., None]) * m[..., None], np.maximum(A, m)
    for i in range(12):
        C = np.ones((W, W, 3), np.float32) * .8; A = np.zeros((W, W), np.float32)
        if i in (0, 1, 2, 4, 7, 9): s = folds([23, 31, 27, 19, 35, 29][i % 6], i); C = (.66 + .28 * s)[..., None] * np.array([[1, .99, .95], [.97, .99, 1], [1, .97, .88]][i % 3]); A = .40 + .30 * s + .08 * np.sin(x * 90) * np.sin(y * 90); A = np.where((i == 4) & (y < .45), .12, A)
        if i in (0, 3, 5, 8): col = [[.50, .21, .17], [.62, .50, .30], [.25, .33, .42], [.45, .42, .34]][[0, 3, 5, 8].index(i)]; C, A = drape(C, A, -.1, [.20, .30, .24, .15][[0, 3, 5, 8].index(i)], col, 21); C, A = drape(C, A, [.80, .66, .78, .86][[0, 3, 5, 8].index(i)], 1.1, col, 21)
        if i == 6: m = y < .62; sl = .55 + .4 * ((y * 42) % 1); C[m] = (sl[m])[:, None] * np.array([.80, .78, .72]); A[m] = .96
        if i == 10: C, A = drape(C, A, -.1, 1.1, [.60, .48, .33], 17); A *= .97
        if i in (2, 3, 8, 11): C, A = plant(C, A, .30, .34); C, A = plant(C, A, .62, .22, (.24, .33, .16))
        if i == 11: C, A = plant(C, A, .82, .46, (.16, .26, .13))
        out.append(np.concatenate([np.clip(C, 0, 1), np.clip(A, 0, 1)[..., None]], -1))
    S = np.concatenate([np.concatenate(out[k * 4:k * 4 + 4], 1) for k in range(3)], 0); cv2.imwrite(OUT + 'curtains.png', (S[..., [2, 1, 0, 3]] * 255).astype(np.uint8))


if __name__ == '__main__':
    with Pool(4) as p:
        jobs = [p.apply_async(fir), p.apply_async(curtains)]
        for r in p.imap(one, range(len(LAYERS))): print(*r, end=' | ')
        [j.get() for j in jobs]
