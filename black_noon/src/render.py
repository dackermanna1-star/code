import sys, os, argparse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
a = argparse.ArgumentParser(); a.add_argument('shots', nargs='+'); a.add_argument('--n', type=int, default=0, help='preview: n evenly spaced frames'); a.add_argument('--at', default='', help='explicit times'); a.add_argument('--scale', type=float, default=1.0); a.add_argument('--spp', type=int, default=4); a.add_argument('--threads', type=int, default=0); a.add_argument('--out', default=''); a.add_argument('--mod', default='0/1'); a.add_argument('--noskip', action='store_true'); a = a.parse_args()
from stage import *; import shots_a
try: import shots_b
except ImportError as e:
    if 'shots_b' not in str(e): raise
i, n = [int(x) for x in a.mod.split('/')]
for s in a.shots:
    F = SHOTS[s]['frames']; fr = [int(float(x) * FPS) for x in a.at.split(',')] if a.at else ([int((k + .5) / a.n * F) for k in range(a.n)] if a.n else [f for f in range(F) if f % n == i]); render_shot(s, int(1152 * a.scale), int(480 * a.scale), a.spp, fr, f'{a.out}/{s}' if a.out else None, a.threads, not a.noskip)
