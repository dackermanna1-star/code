"""Looks at every single picture of a film for what an eye would catch: something there for one picture only, a picture shown twice, a jump.
What merely moves is followed (needs cv2: optical flow from the pictures before and after), so only what neither of them has is a find.
python3 -I dev/frames.py out.png film.mp4 [film.mp4 ...]    env: K how strict (1), TOP how many finds are drawn (12)"""
import os, subprocess, sys
import cv2, numpy as np
from PIL import Image, ImageDraw
OUT, FILMS, K, TOP = sys.argv[1], sys.argv[2:], float(os.environ.get('K', 1)), int(os.environ.get('TOP', 12)); W, H, B = 960, 540, 12
def read(f):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3: return
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
cv2.setNumThreads(1); FL = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST); XY = np.stack(np.meshgrid(np.arange(W), np.arange(H)), -1).astype(np.float32); K3 = np.ones((3, 3), np.uint8)
def to(m, a): return cv2.remap(a, XY + FL.calc(cv2.convertScaleAbs(m), cv2.convertScaleAbs(a), None), None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
blk = lambda a: a.reshape(H // B, B, W // B, B).mean((1, 3)); finds = []
for f in FILMS:
    name = os.path.basename(f)[:-4]; c = []; g = []; step = []; one = 0; twice = []
    for i, im in enumerate(read(f)):
        c.append(im); g.append(im.astype(np.float32).mean(2)); c, g = c[-3:], g[-3:]
        if len(g) > 1: d = np.abs(g[-1] - g[-2]); step.append(float(d.mean())); twice += [i] if d.max() < 1.5 else []
        if len(g) == 3:
            a, m, b = g; a, b = to(m, a), to(m, b); lo, hi = cv2.erode(np.minimum(a, b), K3), cv2.dilate(np.maximum(a, b), K3); lo[:8] = lo[-8:] = lo[:, :8] = lo[:, -8:] = 0; hi[:8] = hi[-8:] = hi[:, :8] = hi[:, -8:] = 255; # the rim: what comes in is new
            out = np.maximum(m - hi, 0) + np.maximum(lo - m, 0); still = blk(np.abs(a - b)); e = blk(out); s = e / (still + 3.) * np.minimum(1, e / 5.); y, x = np.unravel_index(s.argmax(), s.shape) # outside what lies between the picture before and the one after
            if s[y, x] > .55 / K: finds.append((float(s[y, x]), name, i - 1, int(x * B + B / 2), int(y * B + B / 2), [q.copy() for q in c])); one += 1
            if len(finds) > 400: finds = sorted(finds, key=lambda q: -q[0])[:200]
    n = len(step) + 1; S = np.array(step); med = np.array([np.median(np.r_[S[max(0, i - 6):i], S[i + 1:i + 7]]) for i in range(len(S))]); jump = [(i + 1, round(S[i] / (med[i] + .4), 1)) for i in range(len(S)) if S[i] > 3.2 * med[i] + 1.2]
    print(f'{name}: {n} pictures | one-picture finds {one} | shown twice {len(twice)} {twice[:8]} | jumps {jump[:6]}')
finds.sort(key=lambda q: -q[0]); best = []
for q in finds: # the same place counts once
    if len(best) >= TOP: break
    if not any(r[1] == q[1] and abs(r[2] - q[2]) < 8 and abs(r[3] - q[3]) + abs(r[4] - q[4]) < 60 for r in best): best.append(q)
if best:
    w, h = 240, 160; o = Image.new('RGB', (w * 3 * 2 + 20, (h + 16) * ((len(best) + 1) // 2))); D = ImageDraw.Draw(o)
    for k, (s, n, i, x, y, c) in enumerate(best):
        X, Y = k % 2 * (w * 3 + 20), k // 2 * (h + 16); x0, y0 = min(max(x - 60, 0), W - 120), min(max(y - 40, 0), H - 80); D.text((X + 4, Y + 2), f'{n} picture {i} at {x * 2},{y * 2}  {s:.2f}', fill=(255, 220, 60)); print(f'  {s:.2f} {n} picture {i} at {x * 2},{y * 2}')
        for j in range(3): o.paste(Image.fromarray(c[j][y0:y0 + 80, x0:x0 + 120]).resize((w, h), Image.LANCZOS), (X + j * w, Y + 16))
    o.save(OUT)
