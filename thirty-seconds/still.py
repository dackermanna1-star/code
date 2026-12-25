"""still.py OUT t1 t2 ...  contact sheet of frames. Times are seconds, or beat+offset (t3+1.2)."""
import sys, time, re
from film import *
def when(a):
    m = re.match(r"^([a-z]\d+)([+-][\d.]+)?$", a)
    return tl().start(m[1]) + float(m[2] or 0) if m else float(a)
if __name__ == "__main__":
    out, ts = sys.argv[1], [when(a) for a in sys.argv[2:]]; n = len(ts); cols = 1 if n == 1 else 2 if n <= 4 else 3; k = 1.0 if n == 1 else .5 if n <= 4 else .34
    rows = -(-n // cols); S = skia.Surface(int(W * k * cols), int(H * k * rows)); C = S.getCanvas()
    for i, g in enumerate(ts):
        s = skia.Surface(W, H); t0 = time.time(); c = s.getCanvas(); frame(c, g, int(g * 30)); dt = time.time() - t0
        img = s.makeImageSnapshot(); x, y = (i % cols) * W * k, (i // cols) * H * k
        C.drawImageRect(img, skia.Rect.MakeXYWH(x, y, W * k, H * k), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
        C.drawString(f"{sys.argv[2 + i]}", x + 8, y + 18, skia.Font(None, 15), fill("#FFFF66")); print(sys.argv[2 + i], round(g, 2), f"{dt * 1000:.0f}ms")
    S.makeImageSnapshot().save(out, skia.kPNG)
