"""Render farm for one machine: N workers pull whole shots from a queue, each shot in its own process. Safe to stop and restart (finished frames are skipped).
   farm.py [--workers 4] [--threads 1] [shots...]"""
import sys, os, subprocess, argparse, threading, time, re
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get('BN_WORK', '/tmp/claude-0/s/174764344655/scratchpad/work')
a = argparse.ArgumentParser(); a.add_argument('shots', nargs='*'); a.add_argument('--workers', type=int, default=4); a.add_argument('--threads', type=int, default=1); a = a.parse_args()
al = []
for f in ('shots_a.py', 'shots_b.py'): al += re.findall(r"^@shot\('([^']+)', ([\d.]+)", open(f'{HERE}/{f}').read(), re.M)
N = {s: int(round(float(d) * 24)) for s, d in al}; have = lambda s: len([x for x in os.listdir(f'{WORK}/frames/{s}') if x.endswith('.json')]) if os.path.isdir(f'{WORK}/frames/{s}') else 0
q = sorted([s for s in (a.shots or N) if have(s) < N[s]], key=lambda s: -(N[s] - have(s))); lock = threading.Lock(); t0 = time.time(); os.makedirs(f'{WORK}/log', exist_ok=True)
def work():
    while True:
        with lock:
            if not q: return
            s = q.pop(0)
        t = time.time(); r = subprocess.run([sys.executable, f'{HERE}/render.py', s, '--threads', str(a.threads)], stdout=open(f'{WORK}/log/{s}.log', 'w'), stderr=subprocess.STDOUT).returncode; print(f'{(time.time() - t0) / 60:6.1f} min  {s}  {have(s)}/{N[s]} frames  {time.time() - t:.0f}s  rc={r}', flush=True)
T = [threading.Thread(target=work) for _ in range(a.workers)]; [x.start() for x in T]; [x.join() for x in T]; print('done', sum(map(have, N)), 'of', sum(N.values()))
