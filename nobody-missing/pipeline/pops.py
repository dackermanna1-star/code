"""look for single-frame jumps (picture or sharpness) inside finished shots: python pops.py [shots...]"""
import subprocess, numpy as np, sys, glob, os
O = '/tmp/claude-0/s/580219458783/scratchpad/derry/out/shots'; W, H = 640, 360
PART = [int(v) for v in os.environ.get('PART', '0/1').split('/')]
ids = sys.argv[1:] or sorted(os.path.basename(p)[:-4] for p in glob.glob(f'{O}/*.mp4') if '.tmp' not in p)[PART[0]::PART[1]]
for s in ids:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-i', f'{O}/{s}.mp4', '-vf', f'scale={W}:{H}:flags=area,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
    a = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32); n = len(a)
    if n < 8: print(s, 'short', n); continue
    d = np.abs(np.diff(a, axis=0)).mean((1, 2)); lap = np.array([np.abs(4 * f[1:-1, 1:-1] - f[:-2, 1:-1] - f[2:, 1:-1] - f[1:-1, :-2] - f[1:-1, 2:]).mean() for f in a]); dl = np.abs(np.diff(lap)) / lap[:-1].clip(.5)
    out = []
    for i in range(2, len(d) - 2):
        nb = max(d[i - 2], d[i - 1], d[i + 1], d[i + 2])
        if d[i] > 2.2 * nb + 1.2: out.append(f'jump {i / 24:.2f}s {d[i]:.1f}/{nb:.1f}')
        ln = max(dl[i - 2], dl[i - 1], dl[i + 1], dl[i + 2])
        if dl[i] > 3 * ln + .04: out.append(f'sharp {i / 24:.2f}s {dl[i]:.2f}')
    print(s, n, 'black' if a.mean() < 2 else '', '; '.join(out[:6]), flush=True)
