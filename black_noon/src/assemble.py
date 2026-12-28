"""Composite every rendered shot (one process per core), join them on the cut and marry the soundtrack.   assemble.py [out.mp4] [--workers 4] [--mbps 4.2] [--join]"""
import sys, os, subprocess, json, argparse, threading
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get('BN_WORK', '/tmp/claude-0/s/174764344655/scratchpad/work'); a = argparse.ArgumentParser(); a.add_argument('out', nargs='?', default=f'{HERE}/../BLACK_NOON.mp4'); a.add_argument('--workers', type=int, default=4); a.add_argument('--mbps', type=float, default=4.2); a.add_argument('--only', default=''); a.add_argument('--join', action='store_true'); a = a.parse_args()
EV = json.load(open(f'{WORK}/events.json')); S = list(EV); os.makedirs(f'{WORK}/clips', exist_ok=True); q = sorted([s for s in S if not a.join and (not a.only or s[:2] in a.only.split(','))], key=lambda s: -EV[s]['dur']); L = threading.Lock(); bad = []
for s in S:
    n = len([x for x in os.listdir(f'{WORK}/frames/{s}') if x.endswith('.json')]) if os.path.isdir(f'{WORK}/frames/{s}') else 0
    if n != round(EV[s]['dur'] * 24): bad.append((s, n, round(EV[s]['dur'] * 24)))
if bad and not a.only: sys.exit(f'missing frames: {bad}')
def w():
    while True:
        with L:
            if not q: return
            s = q.pop(0)
        subprocess.run([sys.executable, f'{HERE}/comp.py', f'{WORK}/frames/{s}'], check=True)
T = [threading.Thread(target=w) for _ in range(a.workers)]; [t.start() for t in T]; [t.join() for t in T]
if a.only and not a.join: sys.exit()
open(f'{WORK}/list.txt', 'w').write(''.join(f"file '{WORK}/clips/{s}.mp4'\n" for s in S)); V = ['-map', '0:v', '-c:v', 'libx264', '-preset', 'medium', '-b:v', f'{a.mbps}M', '-maxrate', f'{a.mbps * 2.2}M', '-bufsize', f'{a.mbps * 4}M', '-passlogfile', f'{WORK}/x264', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709']; I = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', f'{WORK}/list.txt']
subprocess.run(I + V + ['-pass', '1', '-an', '-f', 'null', '-'], check=True)      # two passes: the grain needs its bits where the picture is busy
subprocess.run(I + ['-i', f'{WORK}/mix.wav'] + V + ['-pass', '2', '-map', '1:a', '-af', 'volume=-1.5dB', '-c:a', 'aac', '-b:a', '224k', '-movflags', '+faststart', '-shortest', a.out], check=True); print(a.out, os.path.getsize(a.out) / 1e6, 'MB')
