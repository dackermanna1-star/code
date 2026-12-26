"""Before the title: thirteen trips."""
from base import *
CLIP = FW + 'clips.npz'; CF = 8      # security cameras run at eight frames a second
def clips():
    """The two passes through the door, once, for the wall of monitors."""
    if not os.path.exists(CLIP):
        o = {}
        for n, out, bag in (('out', 1, 1), ('back', 0, 0)): o[n] = np.stack([cv2.resize(cctv(_pass(k / CF, out, bag), '', '', k / CF, seed=k), (480, 270), interpolation=cv2.INTER_AREA) for k in range(int(7.5 * CF))])
        np.savez(CLIP[:-4] + f'.{os.getpid()}.npz', **o); os.replace(CLIP[:-4] + f'.{os.getpid()}.npz', CLIP)
    d = np.load(CLIP); return {k: d[k] for k in d.files}
def _pass(t, out, bag): entrance(G.st, G.door, G.man, t, out, bag); return G.st.finish(exp=.72, seed=int(t * 24), grain=0.)
def cam(t, out, bag, h, m, s, z=1., cx=.5, cy=.5, day='FRI 12-06-2009', ck=None):
    q = math.floor(t * CF) / CF; return stamp(zoom(cctv(_pass(q, out, bag), '', '', t), z, cx, cy), 'CAM 02  ENTRANCE', f'{day}  {clk(h, m, s + (q if ck is None else ck))}')
a1 = P(1)
@shot(0, P(2) - .15, fi=1.6)
def c1(t, d, T): x = T - at(1, 'a', 0) + .9; return cam(clamp(at(1, 'a', 0) * 0 + T - (at(1, 'man') - 1.7), 0, 7.4), 1, 1, 19, 41, 12, 1.0 + .22 * sss(1, d + 3, t), .5 - .04 * sss(0, d, t), .5, ck=t)
@shot(P(2) - .15, P(3) - .2)
def c2(t, d, T): return cam(min(t + .9, 7.4), 0, 0, 20, 16, 40, 1.18, .52, .5)
@shot(P(3) - .2, P(4) - .45)
def c3(t, d, T): return cam(clamp(T - (at(3, 'down') - 1.), 0, 7.4), 1, 1, 20, 24, 3, 1.18 + .3 * sss(1, d + 2, t), .5, .53, ck=t)

SCREEN = 'uniform sampler2D tAt; uniform vec4 uCell; uniform float uOn; void surf(inout Surf s){ vec2 u=uCell.xy+vec2(vUV.x,1.-vUV.y)*uCell.zw; vec3 c=texture(tAt,u).rgb; c=pow(c,vec3(2.2)); vec2 e=smoothstep(vec2(0),vec2(.03),vUV)*smoothstep(vec2(0),vec2(.03),1.-vUV); s.alb=vec3(.012); s.emi=c*1.25*uOn*e.x*e.y; vec3 V=normalize(uEye-vP); float F=pow(1.-clamp(dot(V,s.n),0.,1.),4.); s.emi+=vec3(.02,.024,.028)*F; }'
def wall_():
    def crt():
        X_, Y_ = np.meshgrid(np.linspace(-1, 1, 15), np.linspace(-1, 1, 11)); z = .045 * (1 - (X_ ** 2 + Y_ ** 2) / 2); v = np.stack([X_ * .8, Y_ * .45, z], -1).reshape(-1, 3); i = np.arange(15 * 11).reshape(11, 15); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); return Mesh(v, np.r_[np.c_[a, b, c], np.c_[a, c, d]], uv=np.stack([X_ * .5 + .5, Y_ * .5 + .5], -1).reshape(-1, 2))
    fr = join(*[moved(rbox(w, h, .22, r=.03, col=(.05, .05, .055)), Tr(x, y, -.02)) for w, h, x, y in ((1.82, .10, 0, .51), (1.82, .12, 0, -.52), (.10, 1.10, .86, 0), (.10, 1.10, -.86, 0))]); return crt(), fr
SPOT = [(c, r) for r in range(3) for c in range(5)]; DEAD = [(4, 0), (1, 2)]; ORDER = [(2, 1), (3, 1), (1, 1), (2, 0), (2, 2), (3, 2), (1, 0), (0, 1), (4, 1), (3, 0), (0, 2), (4, 2), (0, 0)]
CX, CY = 1.96, 1.26
def wall(t, eye, look_, fov, on, phase, mode=None, roll=0.):
    """on: brightness of each monitor; phase: seconds into its loop; mode: which clip."""
    s = G.st; C = G('clips', clips); scr, fr = G('crt', wall_); at_ = np.zeros((270 * 4, 480 * 4, 3), np.uint8); L = []; q = math.floor(t * CF)
    for i, (c, r) in enumerate(SPOT):
        dead = (c, r) in DEAD
        if dead: n = np.random.default_rng(q * 3 + i).normal(18, 9, (45, 80)).clip(0, 60).astype(np.uint8); im = cv2.resize(np.dstack([n] * 3), (480, 270), interpolation=cv2.INTER_NEAREST); k = Ink(480, 270); k.text('NO SIGNAL', 240, 142, 'mono', 17, (.7, .7, .7), .8, 'c'); im = k.over(im)
        else:
            j = ORDER.index((c, r)); clip, f = (mode or (lambda j, p: ('out' if (p // 7.5) % 2 == 0 else 'back', p % 7.5)))(j, phase(j)); f = int(clamp(f, 0, 7.4) * CF); im = C[clip][f].copy(); k = Ink(480, 270); hh = [19, 20, 21, 9, 10, 12, 14, 17, 19, 10, 13, 16, 18][j]; dd = ['FRI', 'FRI', 'FRI', 'SAT', 'SAT', 'SAT', 'SAT', 'SAT', 'SAT', 'SUN', 'SUN', 'SUN', 'SUN'][j]; k.text(f'{dd}  {clk(hh, 7 + j * 4, 11 + j * 13 % 47 + phase(j) % 50)}', 462, 26, 'mono', 14, (.95, .95, .95), .9, 'r'); k.text(f'{j + 1:02d}', 18, 26, 'mono', 14, (.95, .95, .95), .9); im = k.over(im, .5)
        at_[r * 270:r * 270 + 270, c % 4 * 480:c % 4 * 480 + 480] = im if c < 4 else at_[r * 270:r * 270 + 270, 0:480]
        if c == 4: at_[810:1080, r * 480:r * 480 + 480] = im
    tx = s.texture('wall', at_, new=True); P_ = lambda c, r: ((c - 2) * CX, (1 - r) * CY)
    for i, (c, r) in enumerate(SPOT): x, y = P_(c, r); L.append((on(c, r), dict(p=(x, y, .7), c=(.42, .5, .5), k=.05 * on(c, r))))
    L = [l for o, l in sorted(L, key=lambda a: -a[0])[:12] if o > .02]; s.begin(eye, look_, fov=fov, near=.05, far=60, roll=roll, lights=L, **VOID)
    for c, r in SPOT:
        x, y = P_(c, r); s.add(fr, Tr(x, y, 0)); cc = (c % 4 * .25, r * .25, .25, .25) if c < 4 else (r * .25, .75, .25, .25); s.add(scr, Tr(x, y, 0), surf=SCREEN, tex={'tAt': tx}, uCell=cc, uOn=float(on(c, r)))
    s.add(G('wallback', lambda: moved(plane(40, 24, col=(.09, .09, .095)), Tr(0, 0, -.35) @ R('x', 90)))); return s.finish(exp=1.15, bloom=.5, th=.35, vig=.5, seed=int(t * 24), dof=(max(2., eye[2]), 9, 7))
wa, wb = P(4) - .45, P(6) + (E(6) - P(6)) * .86
def lit(c, r, T):
    k0 = at(4, 'thirteen'); off = P(6) - .3 + np.linspace(.0, (E(6) - P(6)) * .82, 15)
    if (c, r) in DEAD: i = 13 + DEAD.index((c, r)); on = ss(k0 + 1.9, k0 + 2.6, T) * .8
    else: i = ORDER.index((c, r)); on = 1. if i == 0 else float(T > k0 - .55 + i * .115)
    o = [3, 9, 1, 12, 6, 14, 4, 10, 2, 13, 5, 8, 11, 7, 0].index(i); return on * (1. if o == 14 else float(T < off[o]) if o < 14 else 1.)
@shot(wa, wb, fo=.0)
def monitors(t, d, T):
    e = path([(0, 0., 0., 1.62), (at(4, 'thirteen') - wa - .3, 0, 0, 1.75), (E(4) - wa + 1.4, 0, 0, 7.6), (P(5) - wa + 1., -1.2, .1, 6.4), (E(5) - wa, 2.3, .25, 5.0), (P(6) - wa + 1, 2.6, .1, 5.6), (d, .0, .0, 7.9)], t); l = path([(0, 0, 0), (E(4) - wa + 1.4, 0, 0), (P(5) - wa + 1., -1.7, 0), (E(5) - wa, 2.9, .3), (P(6) - wa + 1, 2.4, .1), (d, 0, 0)], t)
    return wall(T, e, (l[0], l[1], 0), 41, lambda c, r: lit(c, r, T), lambda j: T * 1. + j * 3.37 + (.4 if j == 0 else 0))

SLICE = 'uniform float uGone, uLift1; void surf(inout Surf s){ float b=floor(clamp(vL.y/1.785,0.,.9999)*13.); float k=mod(b*5.+3.,13.); float g=uGone-k; if(g>1.) discard; float e=smoothstep(0.,1.,clamp(g,0.,1.)); if(h21(floor(vP.xy*220.)+floor(vP.z*220.))<e*e) discard; float f=abs(fract(clamp(vL.y/1.785,0.,.9999)*13.)-.5); s.alb*=.9; s.emi=vec3(.42,.12,.85)*(e*(1.-e)*5.+smoothstep(.46,.5,f)*.05); s.spec=.12; s.gloss=18.; }'
@shot(wb, P(7) + (E(7) - P(7)) + 1.9, fi=.6, fo=.5)
def slices(t, d, T):
    """A man, taken away one bag at a time."""
    s = G.st; u = E(7) + .9 - wb; k0 = at(7, 'carrying') - wb; g = 13.2 * clamp((t - k0) / (u - k0)) ** 1.0; g = math.floor(g) + ss(0, .75, g - math.floor(g)); a = -24 + 5.5 * t
    s.begin((math.sin(math.radians(a)) * 4.6, 1.25, math.cos(math.radians(a)) * 4.6), (0, .93, 0), fov=27, near=.1, far=40, lights=[dict(p=(-2.2, 2.7, -1.6), c=(.95, 1., 1.15), k=6.5), dict(p=(2.6, 2.2, -1.2), c=(.9, .8, .7), k=3.6), dict(p=(-.8, 2.9, 3.2), c=(1, 1, 1), k=2.6)], shadow=None, **VOID); m = G.free.f; mm = m.stand(); mm = G('sl', lambda: Mesh(mm.v, mm.f, n=m.sn, col=np.array([[.30, .27, .25], [.13, .13, .14], [.06, .06, .06], [.3, .3, .3]])[m.part])); mm.update(m.st, m.sn)
    s.add(mm, surf=SLICE, uGone=float(g), uLift1=0.); s.add(G('vfloor', lambda: plane(30, 30, col=(.05, .05, .055))), surf='void surf(inout Surf s){ s.alb*=smoothstep(5.,.5,length(vP.xz)); s.spec=.25; s.gloss=14.; }'); return s.finish(exp=1.15, bloom=.35, th=.6, seed=int(T * 24), dof=(4.6, 26, 6))
TA = P(7) + (E(7) - P(7)) + 2.2
@shot(TA, P(8) - .9, fo=.6)
def title(t, d, T):
    """The title, which goes the same way."""
    k = Ink(); L = ['THE MAN WHO', 'ERASED HIMSELF']; z = 64; tr = .34; keep = 'ERASED HIMSELF'; rng = np.random.default_rng(8); idx = [(i, j) for i, l in enumerate(L) for j, c in enumerate(l) if c != ' ']; rng.shuffle(idx); go = {tuple(q): d - 2.5 + 1.5 * n / len(idx) for n, q in enumerate(idx)}; f = font('sansl', z); zoomk = 1 + .035 * t / d
    k.c.save(); k.c.translate(W / 2, H / 2); k.c.scale(zoomk, zoomk); k.c.translate(-W / 2, -H / 2)
    for i, l in enumerate(L):
        w = width(l, 'sansl', z, tr); x = W / 2 - w / 2; y = H / 2 - 26 + i * 104
        for j, c in enumerate(l):
            a = ss(.3 + j * .055 + i * .35, 1.5 + j * .055 + i * .35, t) * (1 - ss(go.get((i, j), 9e9), go.get((i, j), 9e9) + .35, t)); k.text(c, x, y, 'sansl', z, INK, a); x += f.measureText(c) + tr * z
    k.c.restore(); return k.over(black(3))
