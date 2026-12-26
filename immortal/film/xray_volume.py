"""The bird again, hollow this time, with three stones in it: density for the X-ray."""
import re, numpy as np, os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "bird_sculpt.py")).read(); exec(src[:src.index("V, F, N, _ = marching")])
wall = .125 + .012 * n1 / n1.std(); shell = np.clip(-f / h + .5, 0, 1) * np.clip((f + wall) / h + .5, 0, 1); head = np.clip(-f / h + .5, 0, 1) * np.clip((x - .30) / .1, 0, 1); d = np.maximum(shell, head * .92)
for c, s, ro in (((-.02, -.10, .245), (.125, .10, .085), 20), ((-.27, .10, .265), (.10, .085, .080), -30), ((.20, .06, .27), (.085, .095, .075), 50)): d = np.maximum(d, np.clip(-ell(c, s, ro) / h + .5, 0, 1) * 2.5)
np.savez_compressed(f"{WORK}/geo/xray.npz", v=(np.clip(d / 2.5, 0, 1) * 255).astype(np.uint8)); print(d.shape)
