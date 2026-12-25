"""Draws the first and last frames of every scene on the exact frame grid, small, and reports any error (a figure still at zero opacity, a word not yet spoken...).
usage: FILM=<name> edges.py [group i of n: i/n]"""
import os, sys, math, traceback; sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src"))
import numpy as np, scenes; from engine import Canvas, finish; from timeline import T
i, n = map(int, (sys.argv[1] if len(sys.argv) > 1 else "0/1").split("/")); scenes.load(); cv = Canvas(480, 270); bad = done = 0
for s in scenes.SCENES[i::n]:
    a, b = s["a"], s["b"]; fr = {max(0, math.ceil(a * 30) + k) for k in (0, 1, 2)} | {math.ceil(b * 30) - k for k in (1, 2, 3)} | {int((a + (b - a) * u) * 30) for u in (.1, .3, .5, .7, .9)}
    for f in sorted(fr):
        try:
            c = cv.begin(); scenes.draw(c, f / 30); done += 1
            if not np.isfinite(np.asarray(cv.arr, np.float64)).all(): raise ValueError("not a number")
        except Exception as e: bad += 1; print("ERROR", s["fn"].__name__, f"{f/30:.2f}s", repr(e), traceback.extract_tb(e.__traceback__)[-1][:2], flush=True)
print(f"{len(scenes.SCENES[i::n])} scenes, {done} frames drawn, {bad} errors")
