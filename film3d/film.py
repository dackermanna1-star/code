"""The film, shot by shot. python film.py list | python film.py look name [pictures] | python film.py render name[,name]   (OUT, REC, W, N, TH in the environment)
Rendering skips pictures that are already there, so it can be stopped and started. x is measured from where she stands when a take begins, y and z are the game's."""
import sys, time, stage; from hound import *
E_ = os.environ.get; REC = E_('REC', '/tmp/rec') + '/'; OUT = E_('OUT', '/tmp/film') + '/'; GIRL = (0, 0); BLUE, COLD, WARM, RED = (.75, .88, 1.), (.86, .94, 1.), (1., .62, .30), (1., .12, .05); SHOTS = {}; MORE = {'22aim': 24, '26end': 20, '11above': 16, '08face': 16}; V = lambda *a: np.array(a, float)
def shot(name, sec):
    def f(fn): SHOTS[name] = (fn, round(sec * FPS)); return fn
    return f
class Set:
    def __init__(s, rec, t0=0., stretch=1., gain=1., only=4): s.k = Take(REC + rec, t0, 1 / stretch); s.k.lamps(gain, only=only)
    def b(s, who, bone, p, w=0): return s.k.bone(who, bone, p) if not w else np.mean([s.k.bone(who, bone, p + i) for i in np.linspace(-w, w, 7)], 0)
    def h(s, p, w=0, who=GIRL): return s.b(who, 'head', p, w) + [0, .10 if who[0] < 2 else 0, 0]
    def c(s, p, w=5, who=GIRL): return s.b(who, 'spine1' if who[0] == 2 and 'chest' not in s.k.sk[who]['names'] else 'chest', p, w)
    def hide(s, w): [x.__setattr__("hide_render", True) for a, q in s.k.sk.items() if a[0] == w for x in [q["o"], q["hair"], *q.get("parts", [])] if x]
def follow(o, f, n):
    for i in range(0, n + 6, 3): o.location = W(f(i)); o.keyframe_insert('location', frame=i)
ease = lambda x: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, x)))
def back(at, d, power, colour=BLUE, size=.4, angle=45): return lamp(V(*at) + d, at, power, colour, 'SPOT', size, angle, .5)
def fog(d=.03, x=0, y=0, sky=(.005, .008, .013), g=.55, up=24): air(d, g=g, box=((x - 60, y - 4, -45), (x + 60, y + up, 16)), sky=sky)
def key(s, n, off=(2.4, .9, 1.7), power=45, colour=(.95, .90, .85), size=.7, who=GIRL): # a soft light that runs along with someone
    l = lamp([0, 0, 0], [0, 0, 0], power, colour, 'AREA', size); l.rotation_euler = W(-V(*off)).to_track_quat('-Z', 'Y').to_euler(); follow(l, lambda i: s.h(i, 7, who) + V(*off), n)
# ---- dread
@shot('01queue', 2.8)
def _(n):
    s = Set('14man', .1, 1.7, .8); fog(.034, 0, 3); back(V(-9, 5, -2), V(-5, 3.4, -1.5), 9000); return lambda t, p: (V(-1.2 + t * .62, 4.25, 2.6), V(-6.5 + t * .62, 3.95, -.6), V(-4.4 + t * .62, 4.1, -.4)), 50, 2., .25, .5
@shot('02crawl', 2.6)
def _(n):
    s = Set('02crawl', .4, 1., .9); fog(.036, 0, 3); back(V(-2, 3.6, -2), V(-6, 3, -8), 6000); return lambda t, p: (s.h(p, 9) * [1, 0, 0] + V(1.9 + t * .05, 3.22, 1.25), s.h(p, 9) * [1, 0, 0] + V(-.5, 3.75, -1.0), s.h(p)), 30, 2., .3, .5
@shot('03dog', 1.9)
def _(n):
    s = Set('07turn', .2, 1., .8); d = (2, 10); a = s.h(20, 0, d); fog(.03, 0, 3); back(a, V(-3, 1.4, -4), 1500); return lambda t, p: (a + V(.35, -.02, 1.9 - t * .1), a + V(-.05, -.06, 0), s.h(p, 0, d), 62), 62, 2., .25, .5
@shot('04turn', 2.7)
def _(n):
    s = Set('07turn', .8, 1., .8); fog(.032, 0, 3); back(V(6, 4, -.6), V(9, 4, -2), 9000); return lambda t, p: (V(-1.25 + t * .10, 4.28, .55), V(4, 3.95, -.45), V(2.6, 4, -.7)), 42, 2., .3, .5
# ---- hunted
def squad_run(s, n, x=5., **k):
    s.hide(2); c = s.c(1); return squad(s.k, REC + 'squad_run.json', at=(c[0] - x, -.2, 0), torch=260., beam=24, lit=2, **k)
@shot('05squad', 2.3)
def _(n):
    s = Set('11dog', .0, 1., 1.3, 3); squad_run(s, n); fog(.032); lamp([-30, 7, -3], [0, 1, 0], 15000, BLUE, 'SPOT', .3, 40, .4); key(s, n); return lambda t, p: (s.c(p, 6) * [1, 0, 0] + [0, .3, 0] * s.c(p, 6) + V(3.4, .08, .75), s.c(p, 6) * [1, 1.15, 1] + V(-1.5, .04, 0), s.c(p)), 32, 2., .7, .5
@shot('06feet', 1.1)
def _(n):
    s = Set('11dog', .1, 1., 1.2, 3); squad_run(s, n, 3.6); fog(.032); lamp([-30, 7, -3], [0, 1, 0], 16000, BLUE, 'SPOT', .3, 40, .4); return lambda t, p: (s.c(p, 8) * [1, 0, 0] + V(1.5, -.05, .8), s.c(p, 8) * [1, 0, 0] + V(-.8, .22, 0), s.c(p) * [1, 0, 0] + V(.1, .1, .1)), 28, 2.4, .8, .5
@shot('07dog', 1.1)
def _(n):
    s = Set('12gate', .05, 1.25, 1.2); d = (2, 1); fog(.032); back(V(0, .5, 0), V(-20, 6, -4), 14000, size=.3); return lambda t, p: (s.c(p, 6, d) * [1, 0, 0] + V(2.25 - t * .35, .12, .62), s.h(p, 3, d) + V(-.10, -.10, 0), s.h(p, 0, d)), 40, 2., .8, .5
@shot('30near', 1.4)
def _(n):
    s = Set('12gate', .35, 1.15, 1.1); d = (2, 1); fog(.030); back(V(0, .5, 0), V(-20, 6, -4), 14000, size=.3); l = lamp([0, 0, 0], [0, 0, 0], 40, COLD, 'AREA', .6); l.rotation_euler = W([-1, -.3, -.5]).to_track_quat('-Z', 'Y').to_euler(); follow(l, lambda i: s.c(i, 8) + V(2.2, -.15, 1.6), n); return lambda t, p: (s.c(p, 8) * [1, 0, 0] + V(2.5, .22, 1.15), s.c(p, 8) * [1, .86, 1] + V(-.8, 0, 0), s.c(p) * .5 + s.h(p, 0, d) * .5), 28, 4., .9, .5
@shot('08face', 1.2)
def _(n):
    s = Set('11dog', .0, 1., 1.3, 3); fog(.032); lamp([-30, 7, -3], [0, 1, 0], 15000, BLUE, 'SPOT', .3, 40, .4); key(s, n, power=30); return lambda t, p: (s.h(p, 7) + V(1.15, -.20, .55), s.h(p, 4) + V(-.05, -.05, 0), s.h(p) + V(.1, -.05, .05)), 42, 2., .8, .5
@shot('09crowd', 1.8)
def _(n):
    s = Set('10crowd', .1, 1., .9); fog(.032, 0, 3); back(V(12, 4, 0), V(8, 5, -2), 14000); return lambda t, p: (s.c(p, 8) * [1, .5, 0] + V(-2.3, 2.2, .75), s.c(p, 8) * [1, .8, 0] + V(3, .9, -.1), s.c(p)), 26, 2., .9, .5
@shot('10gate', 1.3)
def _(n):
    s = Set('12gate', 1.1, 1., 1.2); fog(.032); back(V(5, .5, 0), V(-16, 5, -3), 14000); lamp([10, 2.6, 2.6], [6.5, .6, 0], 60, BLUE, 'AREA', .8); return lambda t, p: (V(9.0, .55, .8), V(5.6, .62, 0), s.c(p)), 32, 2., .9, .5
@shot('11above', 2.0)
def _(n):
    s = Set('11dog', .0, 1., .22); squad_run(s, n, 3.4); fog(.016, sky=(.003, .005, .008)); lamp([4, 16, -6], [4, 0, 0], 12000, BLUE, 'SPOT', .3, 75, .5); return lambda t, p: (s.c(p, 9) * [1, 0, 0] + V(-1.9, 8.8 - t * .4, .6), s.c(p, 9) * [1, 0, 0] + V(-2., 0, 0), 8., 32, .25 + t * .05), 32, 2.8, .4, .5
@shot('12man', 1.1)
def _(n):
    s = Set('11dog', .0, 1., .7); Q = squad_run(s, n); fog(.032); lamp([-30, 7, -3], [0, 1, 0], 15000, BLUE, 'SPOT', .3, 40, .4); l = lamp([0, 0, 0], [0, 0, 0], 26, COLD, 'AREA', .25); l.rotation_euler = (W([-1, .1, -.5])).to_track_quat('-Z', 'Y').to_euler(); follow(l, lambda i: s.h(i, 6, Q[0]) + V(1.7, -.1, 1.0), n); return lambda t, p: (s.h(p, 6, Q[0]) + V(1.45, -.34, .70), s.h(p, 4, Q[0]) + V(0, -.10, 0), s.h(p, 0, Q[0]) + V(.1, 0, .05)), 40, 2., .8, .5
@shot('13bridge', 1.8)
def _(n):
    s = Set('13bridge', .5, 1., 1.2); fog(.026, 5, 9); back(V(4, 10, 0), V(-18, 6, -6), 16000); key(s, n, power=30, colour=COLD); return lambda t, p: (s.c(p, 8) * [1, 0, 0] + V(3.0, 9.75, 1.5), s.c(p, 8) * [1, .7, 1] + V(-1.6, 3.2, 0), s.c(p)), 28, 2., .8, .5
@shot('14glass', 1.7)
def _(n):
    s = Set('15glass', 1.45, 1.5, 1.); fog(.026, 9, 6); back(V(8, 9, 0), V(-5, 8, -7), 9000); return lambda t, p: (V(12.4, 5.0, 2.4), s.c(p, 5), s.c(p)), 28, 2., .8, .5
@shot('16leap', 1.7)
def _(n):
    s = Set('17crane', 2.05, 1.4, 1.6); fog(.016, 13, 10); lamp([6, 27, -9], [14, 16, 0], 16000, BLUE, 'SPOT', .4, 60, .5); return lambda t, p: (s.c(p, 9) + V(-1.6, 3.2, 1.1), s.c(p, 6) + V(.7, -1., 0), s.c(p)), 24, 2.4, .7, .5
@shot('17drop', 1.6)
def _(n):
    s = Set('18drop', 1.0, 1.3, 1.); fog(.022, 6, 0); back(V(6, 4, 0), V(8, 8, -10), 14000); return lambda t, p: (V(6.0, 15.6, 1.3), s.c(p, 3), s.c(p)), 26, 2.4, .8, .5
@shot('27train', 1.8)
def _(n):
    s = Set('06train', .3, 1., 1.2); fog(.026, 3, 7); return lambda t, p: (s.c(p, 8) * [1, 0, 0] + V(3.2, 7.35, .9), s.c(p, 8) * [1, .8, 1] + V(-1.5, 1.6, 0), s.c(p)), 30, 2., 1., .5
# ---- under
@shot('18water', 2.0)
def _(n):
    s = Set('18drop', 3.1, 2.2, .7); fog(.07, 9, -9, sky=(.002, .007, .010), up=16); a = s.c(40); back(a, V(-1.2, 1.4, -3.2), 1500, (.5, .88, 1.), .2, 50); return lambda t, p: (s.c(p, 12) + V(1.1, .05 - t * .05, 2.9), s.c(p, 9) + V(0, .1, 0), s.c(p)), 32, 2., .4, .5
@shot('19lamps', 2.4)
def _(n):
    s = Set('05lamps', 1.6, 1., .8); fog(.034, 0, 8); back(V(3, 9, -3), V(5, 5, -10), 9000); return lambda t, p: (V(-1.0 + t * .12, 9.05, 2.3), V(4.0, 9.2, -1.8), s.c(p)), 28, 2., .3, .5
@shot('20edge', 3.4)
def _(n):
    s = Set('20edge', .3, 1., .8, 2); fog(.014, 0, 2, up=34); lamp([22, 14, -26], [0, 1, 0], 50000, BLUE, 'SPOT', 1.2, 70, .5); lamp([11, -7, -5], [5, 8, -5], 40000, (.70, .92, 1.), 'SPOT', .8, 95, .8); return lambda t, p: (V(-3.4 + t * .22, 3.9, 1.5), V(6, 2.3, -2.2), s.c(p)), 26, 2.4, .25, .5
@shot('21lean', 3.6)
def _(n):
    s = Set('22lean', 1.25, 1.7, .6, 2); X = (3, 7); f = s.h(46); fog(.035, 0, 8); lamp(f + V(-4, 9, -16), f + V(0, 1, 0), 16000, BLUE, 'SPOT', .5, 50, .5); return lambda t, p: (f + V(-2.1 + t * .10, -.35, 2.9 - t * .15), f * .55 + s.h(46, 0, X) * .45 + V(-.25 + t * .08, 0, 0), s.h(p)), 30, 2., .25, .5
@shot('22aim', 2.8)
def _(n):
    s = Set('24man', .1, 1., .7, 2); s.hide(2); Q = squad(s.k, REC + 'squad_aim.json', at=(7.2, 0, 0), torch=700., beam=26); fog(.034, 0, 2); return lambda t, p: (V(-2.3 + t * .22, 2.85, .65), V(4, 3.15, -.1), s.c(p)), 34, 2., .3, .5
@shot('23leap', .7)
def _(n):
    s = Set('12gate', .4, 1., 1.0); d = (2, 1); fog(.032); lamp([-20, 6, -4], [3, 0, 0], 16000, BLUE, 'SPOT', .3, 40, .4); return lambda t, p: (s.h(p, 6, d) + V(1.35 - t * 1.6, -.12, .32), s.h(p, 3, d) + V(0, -.03, 0), s.h(p, 0, d)), 30, 2., 1., .5
# ---- what she is
@shot('24fall', 3.2)
def _(n):
    s = Set('30fall', .3, 1.2, .9, 2); fog(.05, 0, -48, up=30); l = lamp([0, 0, 0], [0, 0, 0], 42000, BLUE, 'SPOT', .5, 40, .7); up = V(.6, 11, -5.5); l.rotation_euler = W(-up).to_track_quat('-Z', 'Y').to_euler(); follow(l, lambda i: s.c(i, 9) + up, n)
    b = s.c(74, 9); return lambda t, p: (b + V(.5, -2.5 + .5 * max(0, t / 3.1) ** 1.5, 1.35), s.h(p, 9) + V(0, .42, 0), s.h(p), 38, .10 - t * .08), 38, 2., .3, .5 # from below: the light opens behind her
@shot('25bow', 3.8)
def _(n):
    s = Set('31bow', 1.2, 1., .7, 3); fog(.026, 5, 4); back(V(8, 5, 0), V(14, 9, -8), 26000, size=.6); return lambda t, p: (s.c(p, 12) * [1, 0, 0] + V(-3.4 - t * .2, 7.0 + t * .15, 2.0), s.c(p, 12) + V(4, .3, -.4), s.c(p)), 26, 2.4, .25, .5
@shot('26end', 3.4)
def _(n):
    s = Set('20edge', .8, 1., .5, 1); s.hide(3); h = s.h(20); fog(.03, 0, 2); back(h, V(-4, 2.2, -3.5), 1400, BLUE, .25, 30); lamp(h + V(1.4, .4, 1.8), h, 10, COLD, 'AREA', .5); return lambda t, p: (s.h(p, 12) + V(1.5 - t * .12, -.03, .75 - t * .06), s.h(p, 12) + V(0, -.05, 0), s.h(p) + V(.09, -.05, .05)), 55, 2., .15, .5
def build(name, w, samples):
    stage.BARE = name == '20edge'; fn, n = SHOTS[name]; fresh(); TOPS.clear(); path, lens, stop, shake, blur = fn(n)[:5]; camera(path, n, lens, stop, shake, seed=int(name[:2])); film(w, round(w * 536 / 1280 / 2) * 2, samples, blur); r = bpy.context.scene.render; r.threads_mode = 'FIXED'; r.threads = int(E_('TH', 2)); return n
if __name__ == '__main__':
    what = sys.argv[1]
    if what == 'list': print(*[f'{k} {n}' for k, (f, n) in SHOTS.items()], sum(n for f, n in SHOTS.values()), sep='\n'); sys.exit()
    for name in sys.argv[2].split(','):
        T = time.time(); look = what == 'look'; d = OUT + ('look/' if look else name + '/'); os.makedirs(d, exist_ok=True); full = SHOTS[name][1]; pics = ([int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else [2, full // 2, full]) if look else range(1, min(full, next((round(q[1] * FPS) for q in json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/edit.json'))['shots'] if q[0] == name), full)) + 1); todo = [p for p in pics if look or not os.path.exists(d + f'{p:04d}.png')]
        if not todo: continue
        try: build(name, int(E_('W', 480 if look else 1280)), int(E_('N', 6 if look else MORE.get(name, 12))))
        except Exception as e: import traceback; print(name, 'FAILED', traceback.format_exc()[-500:], flush=True); continue
        for p in todo:
            f = d + (f'{name}_{p:04d}.png' if look else f'{p:04d}.png')
            if not look and os.path.exists(f): continue
            bpy.context.scene.frame_set(p); bpy.context.scene.render.filepath = f + '.part.png'; bpy.ops.render.render(write_still=True); os.replace(f + '.part.png', f)
        print(name, len(todo), 'pictures', round(time.time() - T), 's', flush=True)
