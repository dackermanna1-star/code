"""Profile picture for the page. PICS picks which to write: planet, still, shadow, sun. usage: FILM=nemo python films/nemo/avatar.py OUT_DIR"""
import os, sys; os.environ.setdefault("FILM", "nemo"); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src")); import film
from n1 import *
from engine import Canvas, finish
CX, CY = W / 2, H / 2                                       # the square is cut from the middle of the upright canvas
def sky(c, top=(.10, .22, .46), low=(.012, .022, .060), stars_=True):
    c.drawPaint(P(shader=rgrad((CX, CY - 60), 760, [top, tuple((a + b) / 2.4 for a, b in zip(top, low)), low], [0, .55, 1])))
    if stars_: r = np.random.default_rng(21); [circle(c, CX + 540 * math.sqrt(a) * math.cos(b * 6.283), CY + 540 * math.sqrt(a) * math.sin(b * 6.283), 1.6 + 4.2 * q ** 4, WHITE, .35 + .6 * q) for a, b, q in r.random((70, 3))]
def planet(c, pose="wave1"):
    """Waving from a very small world, with a big moon behind"""
    sky(c, (.08, .18, .42), (.012, .022, .065)); my, mr = CY - 70, 385; glow(c, CX, my, 640, (1, .70, .30), .35); c.drawCircle(CX, my, mr, P(shader=lgrad((0, my - mr), (0, my + mr), [(1.0, .84, .46), (1.0, .60, .20)])))
    R = 430; top = CY + 235; globe(c, CX, top + R, R, NEMO[0] + 26, NEMO[1] + 62); person(c, CX, top + 12, 590, (.05, .06, .10), pose=pose, turn=-math.pi / 2 + .12, top=(.90, .24, .04), skin=(.52, .32, .22), seed=2, form=.7, gaze=.05)
def still(c): planet(c, "front")
INKY, PAPER, FIRE = (.030, .034, .042), (.955, .935, .895), (1.0, .36, .07)
def shape(c, x, y, h, col, pose="front", turn=-math.pi / 2, **k): person(c, x, y, h, col, pose=pose, turn=turn, top=col, skin=col, legs=col, hairc=col, seed=2, form=0, gaze=.05, **k)
def shadow(c, h=470):
    """A small figure and its long shadow on plain orange"""
    c.drawPaint(P(FIRE)); x, y = CX - 120, CY + 130; m = skia.Matrix(); q, z = .78, .56; m.setAll(1, -q, q * (y - 10), 0, -z, (1 + z) * (y - 10), 0, 0, 1)
    c.save(); c.concat(m); shape(c, x, y, h, (.70, .19, .02)); c.restore(); shape(c, x, y, h, INKY)
def sun(c):
    """A figure cut out of a plain orange disc"""
    c.drawPaint(P(INKY)); r = 385; circle(c, CX, CY, r, FIRE); shape(c, CX, CY + r + 38, 640, INKY)
if __name__ == "__main__":
    out = sys.argv[1]; k = 2; cv = Canvas(W * k, H * k); q = (H - W) * k // 2; pics = []
    for f in [globals()[n] for n in os.environ.get('PICS', 'planet still').split()]: c = cv.begin(); f(c); im = finish(cv.arr, 1, bloom=.15, grain=.002, vig=0)[q:q + W * k]; cv2.imwrite(f"{out}/{f.__name__}.png", im[..., ::-1]); pics.append(im[..., ::-1])
    if len(sys.argv) > 2:                                   # as the page shows it: a circle, large and very small
        rows = []
        for im in pics:
            tiles = []
            for s_ in (480, 176, 40): z = cv2.resize(im, (s_, s_), interpolation=cv2.INTER_AREA).astype(np.float32); y, x = np.mgrid[0:s_, 0:s_]; m = np.clip(s_ / 2 - np.hypot(x - s_ / 2 + .5, y - s_ / 2 + .5) + .5, 0, 1)[..., None]; t = np.full((480, s_ + 24, 3), 250, np.float32); o = (480 - s_) // 2; t[o:o + s_, 12:12 + s_] = z * m + 250 * (1 - m); tiles.append(t)
            rows.append(np.hstack(tiles))
        cv2.imwrite(sys.argv[2], np.vstack(rows).astype(np.uint8))
