"""YouTube thumbnail: python thumb.py OUT.jpg"""
import sys, cv2, skia, numpy as np, engine, scenes as Z
from engine import *
s = skia.Surface(W, H); c = s.getCanvas(); c.clear(skia.ColorBLACK); g = 3.0
c.save(); c.translate(-560, -250); c.scale(1.36, 1.36); Z.clay(c, "wings", 5.5, gain=1.75); c.restore()
x, y = 1386, 176
Z.tag(c, g, "", x, y, 54, 1.0, minw=330, seed=97)
Z.tag(c, g, "EVERYONE ELSE", 1330, 885, 104, 1.0, seed=5)
a = engine.finish(s.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType), 1); cv2.imwrite(sys.argv[1], cv2.resize(a, (1280, 720), interpolation=cv2.INTER_AREA)[..., ::-1], [1, 94])
