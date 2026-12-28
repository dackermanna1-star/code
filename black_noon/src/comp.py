"""Compositor: EXR + metadata -> graded 1920x800 frames piped to x264."""
import numpy as np, cv2, json, os, sys, subprocess, math, OpenEXR
from PIL import Image, ImageDraw, ImageFont
WORK = os.environ.get('BN_WORK', '/tmp/claude-0/s/174764344655/scratchpad/work'); FPS = 24; OW, OH = 1920, 800
cv2.setNumThreads(1)
def read(fn):
    with OpenEXR.File(fn, separate_channels=True) as e:
        ch = {k: v for q in e.parts for k, v in q.channels.items()}; f = lambda s: next(ch[k].pixels for k in ch if k.endswith(s)); rgb = np.dstack([f('Combined.R'), f('Combined.G'), f('Combined.B')]).astype(np.float32); z = next((ch[k].pixels for k in ch if 'Depth' in k or k.endswith('.Z') or k.endswith('.V')), None)
    return np.nan_to_num(rgb, posinf=1e3), (np.minimum(z.astype(np.float32), 1e6) if z is not None else np.full(rgb.shape[:2], 1e3, np.float32))
def proj(m, p, W, H):
    M = np.linalg.inv(np.array(m['cam'])); q = M @ np.r_[np.asarray(p, float), 1]; f = m['lens'] / 36 * W; z = -q[2]
    return (W / 2 + q[0] / max(z, 1e-3) * f, H / 2 - q[1] / max(z, 1e-3) * f, z, f)
def reproject_blur(im, z, m, mp, shutter=.5, taps=9):
    """Camera motion blur by reprojecting depth into the previous frame; 'movers' share their own velocity."""
    H, W = z.shape; f = m['lens'] / 36 * W; y, x = np.mgrid[0:H, 0:W].astype(np.float32); d = np.stack([(x - W / 2) / f, -(y - H / 2) / f, -np.ones_like(x)], -1); zz = np.minimum(z, 2e4); P = d * zz[..., None]; A = np.array(m['cam']); wp = P @ A[:3, :3].T + A[:3, 3]
    B = np.linalg.inv(np.array(mp['cam'])); prev = wp.copy()
    for p, r, v in m.get('movers', []): k = ((wp - np.asarray(p)) ** 2).sum(-1) < r * r; prev[k] = prev[k] - np.asarray(v) / FPS
    q = prev @ B[:3, :3].T + B[:3, 3]; fz = mp['lens'] / 36 * W; w = np.maximum(-q[..., 2], 1e-2); vx = (x - (W / 2 + q[..., 0] / w * fz)) * shutter; vy = (y - (H / 2 - q[..., 1] / w * fz)) * shutter; L = np.hypot(vx, vy); lim = W * .055; s = np.minimum(1, lim / (L + 1e-6)); vx, vy = (vx * s).astype(np.float32), (vy * s).astype(np.float32)
    if np.percentile(L, 95) < .8: return im
    # dilate dominant velocity so blur spreads past silhouettes
    vx, vy = cv2.blur(vx, (7, 7)), cv2.blur(vy, (7, 7)); out = np.zeros_like(im)
    for k in np.linspace(-.5, .5, taps): out += cv2.remap(im, x + vx * float(k), y + vy * float(k), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return out / taps
def warp(im, m, W, H):
    L = m.get('lens_fx', []); R = m.get('rings', [])
    if not L and not R: return im
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); dx = np.zeros_like(x); dy = np.zeros_like(y)
    for p, r, s in L:          # gravitational lens: pulls the background round the moon
        cx, cy, z, f = proj(m, p, W, H)
        if z < 0: continue
        rp = r * f / z; ex, ey = x - cx, y - cy; d = np.hypot(ex, ey) + 1e-3; a = s * rp * rp / d; a = np.where(d > rp * 1.02, np.minimum(a, d * .9), 0) * np.clip(6 - d / rp, 0, 1); dx -= ex / d * a; dy -= ey / d * a
    for p, r, w, s in R:       # pressure ring
        cx, cy, z, f = proj(m, p, W, H)
        if z < 0: continue
        rp, wp = r * f / z, max(2.0, w * f / z); ex, ey = x - cx, y - cy; d = np.hypot(ex, ey) + 1e-3; a = s * W * .02 * np.exp(-((d - rp) / wp) ** 2) * np.sin((d - rp) / wp * 2.2); dx += ex / d * a; dy += ey / d * a
    return cv2.remap(im, x + dx.astype(np.float32), y + dy.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def rays(im, z, m, W, H):
    g = m.get('rays')
    if not g: return im
    p, s, dirn = g; far = np.clip((z - 700) / 900, 0, 1)[..., None] if dirn else 1.0; cx, cy, zc, _ = proj(m, np.asarray(p, float) + (0 if not dirn else np.array(m['cam'])[:3, 3]), W, H)
    if zc < 0: return im
    q = cv2.resize(np.maximum(im * far - .55, 0).astype(np.float32), (W // 2, H // 2)); q = np.minimum(q, 6); acc = q.copy(); cx, cy = cx / 2, cy / 2
    for k in range(7):         # doubling: 2^7 evenly spaced taps streaming outward from the light
        sc = 1 + .0035 * 2 ** k; M = np.array([[sc, 0, cx * (1 - sc)], [0, sc, cy * (1 - sc)]], np.float32); acc = (acc + cv2.warpAffine(acc, M, (W // 2, H // 2), flags=cv2.INTER_LINEAR)) * .5
    return im + cv2.resize(acc, (W, H)) * s * (.30 + .70 * far)
def font(sz, bold=False): 
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf', '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf'):
        if os.path.exists(p): return ImageFont.truetype(p, sz)
    return ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', sz)
def text(im, s, xy, sz, col=(1, .95, .86), a=1.0, track=0, anchor='l', jp=False):
    if a <= .003: return im
    ft = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', sz) if jp else font(sz); L = Image.new('L', (OW, OH), 0); d = ImageDraw.Draw(L); ws = [d.textlength(c, font=ft) + track for c in s]; x = xy[0] - (sum(ws) - track) / 2 if anchor == 'm' else xy[0]
    for c, w in zip(s, ws): d.text((x, xy[1]), c, font=ft, fill=255, anchor='lm'); x += w
    k = np.asarray(L, np.float32)[..., None] / 255 * a; glow = cv2.GaussianBlur(k, (0, 0), 9)[..., None] * .35; im = im * (1 - np.clip(cv2.GaussianBlur(cv2.dilate(k, np.ones((19, 19))), (0, 0), 22) * 1.0, 0, .72))[..., None]; return im * (1 - k) + (k + glow * (1 - k)) * np.array(col, np.float32)
def hud(im, m):
    h = m.get('hud')
    if not h: return im
    L = np.zeros((OH, OW), np.uint8); c = 255; sx, sy = OW / 1152, OH / 480; X = lambda a, b: (int(a), int(b)); cx, cy = OW // 2, int(OH * .47); t = h['t']
    for k in range(-3, 4):
        y = int(cy + k * 92 + 14 * math.sin(t * 1.3)); w = 150 if k else 250; cv2.line(L, X(cx - w, y), X(cx - 70, y), c, 2, cv2.LINE_AA); cv2.line(L, X(cx + 70, y), X(cx + w, y), c, 2, cv2.LINE_AA); cv2.putText(L, f'{-k * 5:+d}', X(cx + w + 10, y + 7), 0, .6, c, 1, cv2.LINE_AA)
    cv2.circle(L, (cx, cy), 9, c, 2, cv2.LINE_AA)
    for a, b in ((-28, -9), (28, 9)): cv2.line(L, (cx + a, cy), (cx + b, cy), c, 2, cv2.LINE_AA)
    for i, v in enumerate(range(-4, 5)):
        for sx_, base, stp in ((-1, 512, 10), (1, 5480, 100)):
            y = cy + v * 34 + int((t * (90 if sx_ > 0 else 40)) % 34); cv2.line(L, (cx + sx_ * 400, y), (cx + sx_ * (416 if v % 2 else 428), y), c, 2, cv2.LINE_AA)
    cv2.rectangle(L, (cx - 540, cy - 18), (cx - 440, cy + 18), c, 2); cv2.putText(L, str(int(512 + 9 * math.sin(t * 2))), (cx - 524, cy + 9), 0, .8, c, 2, cv2.LINE_AA); cv2.rectangle(L, (cx + 440, cy - 18), (cx + 560, cy + 18), c, 2); cv2.putText(L, str(int(5480 + 40 * t)), (cx + 456, cy + 9), 0, .8, c, 2, cv2.LINE_AA)
    if h.get('target') is not None:
        x, y, z, f = proj(m, h['target'], 1152, 480); x, y = x * sx, y * sy; r = int(26 + 190 * (1 - h['lock']) ** 2); on = h['lock'] >= .999
        if z > 0:
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)): cv2.line(L, X(x + a * r, y + b * r), X(x + a * r * .45, y + b * r), c, 3, cv2.LINE_AA); cv2.line(L, X(x + a * r, y + b * r), X(x + a * r, y + b * r * .45), c, 3, cv2.LINE_AA)
            if on and int(t * 10) % 2 == 0: cv2.putText(L, 'LOCK', X(x + r + 14, y + 8), 0, .9, c, 2, cv2.LINE_AA); cv2.circle(L, X(x, y), r + 16, c, 2, cv2.LINE_AA)
    if h.get('lost') and int(t * 8) % 2 == 0: cv2.putText(L, 'NO TARGET', (cx - 95, cy + 150), 0, 1.1, c, 2, cv2.LINE_AA)
    k = L.astype(np.float32)[..., None] / 255; k = k + cv2.GaussianBlur(k, (0, 0), 5)[..., None] * .7; col = np.array(h.get('col', (.18, 1.0, .42)), np.float32); return im + k * col * .85
def tone(x): x = np.maximum(x, 0); return np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1)
_G = {}
def grain(f):
    if 'g' not in _G: r = np.random.default_rng(0); _G['g'] = [cv2.GaussianBlur(r.normal(0, 1, (OH, OW)).astype(np.float32), (0, 0), .7) for _ in range(6)]; y, x = np.mgrid[0:OH, 0:OW].astype(np.float32); _G['v'] = 1 - .42 * np.clip((((x / OW - .5) * 2) ** 2 * .62 + ((y / OH - .5) * 2) ** 2 * .38), 0, 1)[..., None] ** 1.5
    return _G['g'][f % 6]
def comp(im, z, m, mp=None):
    H, W = z.shape; f = m.get('frame', 0)
    if m.get('dof'):
        fd, st = m['dof']; coc = np.clip(np.abs(1 / np.maximum(z, .05) - 1 / fd) * st * W / 40, 0, 1)[..., None].astype(np.float32); coc = cv2.GaussianBlur(coc, (0, 0), 1.5)[..., None]; b1 = cv2.GaussianBlur(im, (0, 0), W / 420); b2 = cv2.GaussianBlur(im, (0, 0), W / 150); im = np.where(coc < .5, im * (1 - coc * 2) + b1 * coc * 2, b1 * (2 - coc * 2) + b2 * (coc * 2 - 1))
    if mp is not None and not m.get('cut'): im = reproject_blur(im, z, m, mp, m.get('shutter', .5))
    im = warp(im, m, W, H); im = im * m.get('exp', 1.0); im = rays(im, z, m, W, H)
    rb = m.get('rblur', 0)
    if rb:
        cx, cy = m.get('rc', (.5, .5)); acc = im.copy()
        for k in range(1, 7): s = 1 + rb * k / 6; acc += cv2.warpAffine(im, np.array([[s, 0, W * cx * (1 - s)], [0, s, H * cy * (1 - s)]], np.float32), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        im = acc / 7
    # bloom: three octaves + anamorphic streak
    h = np.minimum(np.maximum(im - .85, 0), 12); s2 = cv2.resize(h, (W // 2, H // 2), interpolation=cv2.INTER_AREA); s4 = cv2.resize(s2, (W // 4, H // 4), interpolation=cv2.INTER_AREA); s8 = cv2.resize(s4, (W // 8, H // 8), interpolation=cv2.INTER_AREA); u = lambda a: cv2.resize(a, (W, H), interpolation=cv2.INTER_LINEAR); bl = m.get('bloom', 1.0)
    im = im + bl * (u(cv2.GaussianBlur(s2, (0, 0), 2.2)) * .16 + u(cv2.GaussianBlur(s4, (0, 0), 4)) * .13 + u(cv2.GaussianBlur(s8, (0, 0), 9)) * .11 + u(cv2.GaussianBlur(s8, (0, 0), sigmaX=26, sigmaY=.6)) * np.array([.45, .62, 1.0], np.float32) * .10 * m.get('streak', 1.0))
    if m.get('sun'):
        dv, sr, sg = m['sun']; dv = np.array(dv, float); dv /= np.linalg.norm(dv); y_, x_ = np.mgrid[0:H, 0:W].astype(np.float32); fl_ = m['lens'] / 36 * W; v = np.stack([(x_ - W / 2 + .5) / fl_, -(y_ - H / 2 + .5) / fl_, -np.ones_like(x_)], -1); v /= np.linalg.norm(v, axis=-1, keepdims=True); an = np.arccos(np.clip(v @ (np.array(m['cam'])[:3, :3].T @ dv).astype(np.float32), -1, 1)); im = im * (1 - .80 * sg * np.clip((sr * .992 - an) / (sr * .05), 0, 1) * cv2.GaussianBlur(np.clip((z - 5000) / 2000, 0, 1).astype(np.float32), (0, 0), .9))[..., None]
    im = cv2.resize(im.astype(np.float32), (OW, OH), interpolation=cv2.INTER_CUBIC); im = np.maximum(im, 0)
    ca = m.get('ca', .0012)                       # lateral chromatic aberration
    for c, s in ((0, 1 + ca), (2, 1 - ca)): im[..., c] = cv2.warpAffine(im[..., c], np.array([[s, 0, OW / 2 * (1 - s)], [0, s, OH / 2 * (1 - s)]], np.float32), (OW, OH), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    fl = m.get('flash', 0)
    if fl: im = im * (1 + fl * 5) + fl * .22 * np.array(m.get('flash_col', (1, .9, .75)), np.float32)
    g = grain(f); im = tone(im * 1.35 * _G['v'])
    lum = im @ np.array([.21, .72, .07], np.float32); sat = m.get('sat', 1.06); im = lum[..., None] + (im - lum[..., None]) * sat; sh = np.array(m.get('shadow', (.94, 1.0, 1.10)), np.float32); hi = np.array(m.get('high', (1.05, 1.0, .93)), np.float32); k = np.clip(lum, 0, 1)[..., None]; im = im * (sh * (1 - k) + hi * k)
    im = np.clip(im, 0, 1) ** (1 / 2.2); im = im + (im - cv2.GaussianBlur(im, (0, 0), 1.6)) * .42; im = np.clip(im, 0, 1); im = (im - .5) * 1.06 + .5 - .008
    im = hud(im, m) if m.get('hud') else im
    for tx in m.get('text', []): im = text(im, tx['s'], (tx['x'] * OW, tx['y'] * OH), tx['sz'], tx.get('col', (1, .95, .86)), tx['a'], tx.get('track', 0), tx.get('anchor', 'l'), tx.get('jp', False))
    im = im * (1 - m.get('fade', 0)) + g[..., None] * .016; return (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)
def black_sun(d, t):
    """(direction, angular radius, strength) of the black sun: glare must never lift the disc itself."""
    s = os.path.basename(d.rstrip('/'))[:2]; k = min(1, max(0, (t - .6) / 5.4)); k = k * k * (3 - 2 * k); g = min(1, max(0, (t - .7) / 1.9)); g = g * g * (3 - 2 * g)      # the disc darkens only as its corona lights
    return {'30': ((0, 1, -.24 + .53 * k), .175, g), '32': ((0, 1, .175), .20, 1), '35': ((0, 1, 1.0), .078 + .0014 * t, 1)}.get(s)
def one(d, f):
    m = json.load(open(f'{d}/{f:04d}.json')); mp = None
    if os.path.exists(f'{d}/{f - 1:04d}.json') and f > 0: mp = json.load(open(f'{d}/{f - 1:04d}.json'))
    m['sun'] = black_sun(d, m['t']); im, z = read(f'{d}/{f:04d}.exr'); return comp(im, z, m, mp)
def movie(d, out, crf=14):
    fs = sorted(int(x[:4]) for x in os.listdir(d) if x.endswith('.json')); p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', str(crf), '-pix_fmt', 'yuv420p', '-threads', '1', out], stdin=subprocess.PIPE)
    for f in fs: p.stdin.write(one(d, f).tobytes())
    p.stdin.close(); p.wait(); return len(fs)
if __name__ == '__main__':
    if sys.argv[1] == 'sheet':      # contact sheet: out, dirs...
        rows = []
        for d in sys.argv[3:]:
            fs = sorted(int(x[:4]) for x in os.listdir(d) if x.endswith('.json')); r = [cv2.resize(one(d, f), (480, 200), interpolation=cv2.INTER_AREA) for f in fs]
            while len(r) < 4: r.append(r[0] * 0)
            rows.append(np.hstack(r[:4]))
        cv2.imwrite(sys.argv[2], np.vstack(rows)[..., ::-1])
    else:
        for d in sys.argv[1:]: n = os.path.basename(d.rstrip('/')); print(n, movie(d, f'{WORK}/clips/{n}.mp4'), flush=True)
