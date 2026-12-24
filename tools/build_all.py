"""geometry -> build.pkl (run with the bpy python).  usage: build_all.py SRC OUT.pkl"""
import sys, os, pickle, numpy as np, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
import room, props, layout as L
from meshlib import *
t = time.time(); X, PR = room.shell(np.random.default_rng(5)); S, D, DEC, MR, tubes = props.build(np.random.default_rng(9), sys.argv[1])
S["ceil"] += [p for p in PR if p.v[:, 2].mean() > 2.06]; S["main"] += [p for p in PR if p.v[:, 2].mean() <= 2.06]
pages = {}
for n, p in X.items(): pages.setdefault(p.page, []).append(p.mesh())
# entrance door face + cubicle door leaves are panels too
ed = room.Panel("ED"); w, h = ed.w, ed.h
xs = [0, .10, w - .10, w]; n = 40; u, v = np.meshgrid(np.linspace(0, w, n), np.linspace(0, h, 80)); z = .010 + .0035 * np.exp(-((u - .30)/.12)**2 - ((v - .75)/.15)**2) * -1 - .004 * np.exp(-((u - .62)/.09)**2 - ((v - .42)/.09)**2)
du, dv = np.gradient(z, axis=1) / (w/(n-1)), np.gradient(z, axis=0) / (h/79); ed.add(np.c_[u.ravel(), v.ravel(), z.ravel()], np.c_[-du.ravel(), -dv.ravel(), np.ones(u.size)], grid(n, 80), "door_steel", rnd=(.3, .5, .5)); pages.setdefault(ed.page, []).append(ed.mesh())
doors = {}
for i in range(3):
    t2 = .017; a = room.Panel(f"D{i+1}O", (-t2, 0, 0), (0, -1, 0)); b = room.Panel(f"D{i+1}I", (t2, -L.DOOR_W, 0), (0, 1, 0)); seg = 8
    for P, m_ in ((a, "door_brown"), (b, "door_red" if i == 1 else "door_brown")):
        u, v = np.meshgrid(np.linspace(0, L.DOOR_W, seg), np.linspace(0, L.DOOR_H, seg)); P.add(np.c_[u.ravel(), v.ravel(), 0*u.ravel()], np.tile([0, 0, 1.], (u.size, 1)), grid(seg, seg), m_, rnd=(.2 + .3*i, .5, .5), tl=np.c_[u.ravel(), L.DOOR_W - u.ravel(), v.ravel(), L.DOOR_H - v.ravel()])
        doors[f"door{i}", P.name] = (P.page, P.mesh())
R = dict(pages={k: join(v) for k, v in pages.items()}, props={k: join(v) for k, v in S.items()}, dyn=D, dec={k: join(v) for k, v in DEC.items() if v}, mirror=MR, tubes=tubes, doors=doors)
def plain(o):
    if isinstance(o, M): return {"__m": 1, **{a: getattr(o, a) for a in M.__slots__}}
    if isinstance(o, dict): return {k: plain(v) for k, v in o.items()}
    if isinstance(o, tuple): return tuple(plain(v) for v in o)
    return o
pickle.dump(plain(R), open(sys.argv[2], "wb"), protocol=4)
print("tris", sum(len(m.f) for g in ("pages", "props", "dec") for m in R[g].values()) + sum(len(d["m"].f) for d in D.values()), "verts", sum(len(m.v) for g in ("pages", "props") for m in R[g].values()), round(time.time() - t, 1), "s")
