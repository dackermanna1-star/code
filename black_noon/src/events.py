"""Dump the exact time of every explosion, dust burst and camera hit in every shot, so the sound mix is cut to the picture."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fx; from stage import *; EV = []
def wrap(k):
    f = getattr(fx.Blasts, k)
    def g(s, t0, pos, size, *a, **kw): EV.append([k, float(t0), [float(x) for x in pos], float(size)]); return f(s, t0, pos, size, *a, **kw)
    setattr(fx.Blasts, k, g)
[wrap(k) for k in ('air', 'ground', 'dust')]; import shots_a, shots_b; out = {}; T = 0.0
for n, S_ in SHOTS.items():
    EV.clear(); X = Ctx(reset(64, 32, 1, 1), 64, 32); S_['fn'](X); d = S_['frames'] / FPS; out[n] = dict(start=round(T, 4), dur=d, hits=[list(map(float, h)) for h in X.hits], ev=[e for e in EV if -.2 < e[1] < d]); T += d
json.dump(out, open(f'{WORK}/events.json', 'w')); print('total', T)
