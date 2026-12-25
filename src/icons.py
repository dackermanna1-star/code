"""Line-art objects, drawn stroke by stroke. Units: roughly a 200-unit tall box centred on (0,0)."""
from engine import *
ICON = dict(
    bow=["M-14,-98 C22,-60 22,60 -14,98", "M-14,-98 L-14,98", "M12,-10 L12,10"],
    quiver=["M-17,-58 L17,-58 L13,86 Q0,96 -13,86 Z", "M-17,-34 L17,-34", "M-9,-58 L-11,-96 M0,-58 L0,-102 M9,-58 L12,-94", "M-15,-98 L-11,-88 L-7,-97 M-4,-104 L0,-94 L4,-104 M8,-96 L12,-86 L16,-94", "M17,-46 Q38,0 13,54"],
    axe=["M4,-74 L10,96 L2,96 L-6,-72 Z", "M4,-74 C0,-92 -14,-90 -22,-84 L-22,-70 L-6,-66", "M-18,-88 L-58,-94 Q-66,-78 -60,-60 L-18,-68", "M-20,-86 L-12,-64 M-14,-88 L-6,-66"],
    dagger=["M0,-84 L13,-14 L-13,-14 Z", "M0,-84 L0,-14", "M-7,-14 L-6,58 Q0,66 6,58 L7,-14", "M-8,-4 L8,-4 M-8,4 L8,4 M-7,12 L7,12"],
    pouch=["M-88,-34 Q0,-16 88,-34", "M-88,-20 Q0,-2 88,-20", "M-88,-34 L-88,-20 M88,-34 L88,-20", "M-40,-12 Q-52,48 0,56 Q52,48 40,-12", "M-40,8 Q0,22 40,8", "M-6,18 L-6,30 M6,18 L6,30"],
    fungus=["M-58,22 Q-62,-34 0,-44 Q62,-34 58,22 Q0,44 -58,22 Z", "M-52,2 Q0,20 52,2", "M-42,-16 Q0,0 42,-16"],
    box=["M-50,-62 A50,15 0 1 0 50,-62 A50,15 0 1 0 -50,-62", "M-50,-62 L-46,66 A46,14 0 0 0 46,66 L50,-62", "M20,-46 L20,78", "M14,-38 L26,-30 M14,-20 L26,-12 M14,-2 L26,6 M14,16 L26,24 M14,34 L26,42 M14,52 L26,60"],
    pot=["M-58,-52 Q0,-36 58,-52 Q0,-68 -58,-52", "M-58,-52 Q-50,-38 -62,-22 C-92,30 -58,84 0,84 C58,84 92,30 62,-22 Q50,-38 58,-52"],
    flame=["M0,-92 C14,-50 56,-30 50,28 C46,66 22,84 0,84 C-22,84 -46,66 -50,28 C-52,2 -34,-8 -28,-30 C-18,-14 -10,-14 -8,-24 C-12,-50 -8,-72 0,-92 Z", "M2,-6 C10,14 26,24 22,52 C18,72 8,78 0,78 C-10,78 -22,70 -22,50 C-22,30 -6,22 2,-6 Z"],
    log=["M-84,-22 L62,-22 A12,24 0 0 1 62,26 L-84,26 A12,24 0 0 1 -84,-22", "M62,-22 A12,24 0 0 0 62,26", "M62,-8 A5,10 0 1 0 62,12 A5,10 0 1 0 62,-8", "M-60,-6 L-10,-6 M-40,10 L24,10"],
    hand=["M-30,90 L-30,40 C-44,20 -62,2 -58,-10 C-54,-20 -42,-12 -30,2 L-30,-62 Q-24,-74 -17,-62 L-15,-18 L-13,-82 Q-6,-94 1,-82 L2,-20 L6,-76 Q13,-86 19,-75 L18,-14 L24,-54 Q32,-62 36,-52 L34,24 Q32,50 24,60 L24,90"],
    bowl=["M-90,-20 A90,20 0 1 0 90,-20 A90,20 0 1 0 -90,-20", "M-90,-20 C-86,50 -40,72 0,72 C40,72 86,50 90,-20"],
    eye=["M-90,0 Q0,-74 90,0 Q0,74 -90,0 Z", "M-30,0 A30,30 0 1 0 30,0 A30,30 0 1 0 -30,0"],
    drop=["M0,-90 C20,-46 54,-14 54,26 A54,54 0 0 1 -54,26 C-54,-14 -20,-46 0,-90 Z"],
)
@functools.lru_cache(None)
def _icon(name): return [svg_path(d) for d in ICON[name]]
def icon(c, name, x, y, s=1.0, k=1.0, col=INK, a=1.0, w=2.0, dash=None, rot=0, fill=0.0, fcol=None, flip=False, bg=None):
    """s = scale (200 units tall at 1). k draws the strokes on, one after another."""
    if a <= .003 or k <= 0: return
    ps = _icon(name); n = len(ps); c.save(); c.translate(x, y); c.rotate(rot); c.scale(-s if flip else s, s)
    if bg is not None: c.drawPath(ps[0], P(bg, a)); [c.drawPath(p, P(bg, a)) for p in ps[1:2]]
    if fill: c.drawPath(ps[0], P(fcol or col, fill * a * S(k, .4, 1)))
    for i, p in enumerate(ps): draw_on(c, p, ioc(seg(k * (1 + .35 * (n - 1)), .35 * i, .35 * i + 1)), col, a, w / s, dash=[q / s for q in dash] if dash else None)
    c.restore()

_mp = [(0, -1), (.10, -.72), (.27, -.80), (.23, -.44), (.33, -.40), (.47, -.60), (.54, -.45), (.88, -.52), (.77, -.31), (.92, -.17), (.50, .10), (.55, .27), (.07, .20)]
@functools.lru_cache(None)
def maple():
    p = poly([(x, y) for x, y in _mp] + [(-x, y) for x, y in _mp[:0:-1]], True); p.addPath(poly([(-.02, .18), (.02, .18), (.035, .78), (-.0, .78)], True)); return p
def mapleleaf(c, x, y, s, rot=0, col=MOSS, a=1.0, vein=None, shader=None):
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.drawPath(maple(), P(col, a, shader=shader))
    v = vein or mix(col, (0, 0, 0), .4)
    for q in ((0, -.92), (.72, -.42), (-.72, -.42), (.42, .16), (-.42, .16)): c.drawLine(0, .18, q[0], q[1], P(v, a * .8, .014))
    for q in ((.24, -.70), (-.24, -.70), (.46, -.50), (-.46, -.50)): c.drawLine(q[0] * .22, -.25, q[0], q[1], P(v, a * .55, .009))
    c.restore()
