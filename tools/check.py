"""Looks for glitches in rendered chunks: sudden jumps between frames that are not scene changes, and frozen or black stretches.
usage: check.py build/v_1080p30 [fps]"""
import sys, os, glob, subprocess, numpy as np; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, ROOT + "/src")
from concurrent.futures import ThreadPoolExecutor
D = sys.argv[1]; FPS = 30; w, h = 192, 108
def load(f): b = subprocess.run(["ffmpeg", "-loglevel", "error", "-threads", "1", "-i", f, "-vf", f"scale={w}:{h}:flags=area,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout; return int(os.path.basename(f)[:5]), np.frombuffer(b, np.uint8).reshape(-1, h, w).astype(np.float32)
with ThreadPoolExecutor(int(os.environ.get("J", "2"))) as ex: R = sorted(ex.map(load, [f for f in sorted(glob.glob(D + "/?????.mp4"))]), key=lambda r: r[0])
F = {}
for k, a in R:
    for i, q in enumerate(a): F[k + i] = q
ks = sorted(F); print(len(R), "chunks,", len(ks), "frames, expected", sum(len(a) for _, a in R)); d = {k: float(np.abs(F[k] - F[k - 1]).mean()) for k in ks if k - 1 in F}; g = {k: float(F[k].mean()) for k in ks}; bad = []
for k in d:
    nb = [d[j] for j in range(k - 6, k + 7) if j != k and j in d]
    if d[k] > 1.2 and d[k] > 4 * (np.median(nb) + .05): bad.append((round(k / FPS, 2), round(d[k], 1)))
print(len(bad), "jumps:", bad[:60]); run = 0; st = []
for k in ks:
    if g[k] < 1.2: run += 1
    else:
        if run > 2.2 * FPS: st.append((round((k - run) / FPS, 1), round(run / FPS, 1)))
        run = 0
print("black stretches over 2.2 s (start, length):", st)
