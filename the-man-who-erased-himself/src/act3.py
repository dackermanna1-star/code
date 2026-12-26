"""Sunday: he goes and has a look at it first."""
from base import *
from act1 import ground
from act1 import FIELDS, WATER
from act2 import CARDS, sheet, crowd, FLOOR
# ---------------------------------------------------------------- in the mirror
RUN = 'uniform float uDir; void surf(inout Surf s){ float z=vP.z+uDir*uTime*15.; float x=vP.x; float n=fbm(vec2(x*1.3,z*.9)); vec3 road=vec3(.10,.102,.108)*(.8+.4*fbm(vec2(x*7.,z*4.))); vec3 g=mix(vec3(.10,.13,.06),vec3(.17,.17,.09),n); float r=smoothstep(3.3,3.4,abs(x-1.6)); s.alb=mix(road,g,r); float d=(1.-smoothstep(.05,.07,abs(x-1.6)))*step(fract(z/6.),.45); s.alb=mix(s.alb,vec3(.6),d); float e=1.-smoothstep(.04,.07,abs(abs(x-1.6)-3.1)); s.alb=mix(s.alb,vec3(.5,.42,.16),e*.8); }'
HEDGE = 'uniform float uDir; void surf(inout Surf s){ float z=vP.z+uDir*uTime*15.; float n=fbm(vec2(z*.8,vP.y*2.6)); float top=1.1+1.5*vn(vec2(z*.16,vP.x))+.5*fbm(vec2(z*1.4,3.)); if(vP.y>top||h21(vec2(floor(z/31.),floor(vP.x+.5)))<.22) discard; s.alb=mix(vec3(.05,.075,.03),vec3(.15,.17,.07),n)*(.35+.65*smoothstep(0.,top,vP.y)); }'
def outside_(s, t, dirn):
    s.add(G('runr', lambda: plane(260, 400)), surf=RUN, uDir=float(dirn), uTime=t, cast=False)
    for x in (-3.4, 6.8, 11.): s.add(G('hdg', lambda: moved(plane(400, 4), Tr(0, 2, 0) @ R('y', 90) @ R('x', 90))), Tr(x, 0, 0), surf=HEDGE, uDir=float(dirn), uTime=t, cast=False)
def mirror_pic(t):
    s = G.st; L, ex = light(11.1, .5); s.begin((0, 1.28, .15), (.10, .985, -1.2), fov=33, near=.05, far=300, shadow=((0, .9, -.8), 1.6), bias=.004, fog=(.012, 10, 0, 1), time=t, cloud=.8, **{**L, 'sun': (.7, .55, -.35)}); outside_(s, t, 1)
    def cab():
        c = (.055, .055, .06); return join(moved(rbox(1.5, .62, .16, r=.06, col=c), Tr(0, .66, -1.12) @ R('x', -9)), moved(rbox(1.6, .10, .7, r=.04, col=c), Tr(0, .97, -1.5)), moved(rbox(.24, .20, .10, r=.04, col=c), Tr(-.38, 1.05, -1.17)), moved(rbox(.24, .20, .10, r=.04, col=c), Tr(.40, 1.05, -1.17)), moved(rbox(1.7, .14, .1, r=.03, col=c), Tr(0, 1.47, -1.9)), moved(rbox(.16, .8, .5, r=.05, col=c), Tr(-.84, 1.2, -1.5)), moved(rbox(.16, .8, .5, r=.05, col=c), Tr(.84, 1.2, -1.5)), moved(box(1.8, .06, 2.4, col=(.12, .12, .12)), Tr(0, 1.52, -.8)))
    s.add(G('cabr', cab)); m = G.free.f; s.add(m.stand(), Tr(.30 + .012 * math.sin(t * 2.1), -.40 + .006 * math.sin(t * 7.3), -.98) @ R('y', 4 + 3 * math.sin(t * .4))); return s.finish(exp=ex * .95, bloom=.1, dof=(1.15, .5, 9), seed=int(t * 24))
M0 = P(29) - 3.3
@shot(M0, P(30) - .5, fi=1.4, fo=.6)
def taxi(t, d, T):
    s = G.st; im = mirror_pic(t + 40.); y0 = 300; cr = im[y0:y0 + 480]; tx = s.texture('mir', cr, new=True); L, ex = light(11.1, .5); sh = (.004 * math.sin(t * 9.1), .005 * math.sin(t * 7.3)); e = path([(0, .14, 1.20, .30), (d, .04, 1.29, -.02)], t); s.begin((e[0] + sh[0] * .3, e[1] + sh[1] * .4, e[2]), (.03, 1.29, -.5), fov=37, near=.05, far=400, shadow=((0, 1, 0), 1.6), bias=.004, fog=(.010, 14, 0, 1), time=t + 40, cloud=.9, **{**L, 'sun': (.55, .5, -.6)}); outside_(s, t + 40, -1)
    def dash():
        c = (.035, .035, .038); a = np.linspace(0, 2 * math.pi, 50); return join(moved(rbox(1.9, .34, .5, r=.10, col=c), Tr(0, .74, -.62)), moved(rbox(.50, .16, .30, r=.06, col=c), Tr(.38, .94, -.60)), moved(tube([[math.cos(x) * .19, math.sin(x) * .19, 0] for x in a], .015, 10, col=(.025, .025, .027)), Tr(.38, .90, -.26) @ R('x', -24)), moved(rbox(.34, .05, .03, r=.012, col=(.025, .025, .027)), Tr(.38, .90, -.26) @ R('x', -24)), moved(rbox(2.2, .10, .10, r=.03, col=c), Tr(0, 1.50, -.62)), moved(rbox(.09, .9, .09, r=.03, col=c), Tr(-.93, 1.18, -.66) @ R('z', 14) @ R('x', -28)), moved(rbox(.09, .9, .09, r=.03, col=c), Tr(.93, 1.18, -.66) @ R('z', -14) @ R('x', -28)), moved(box(2.4, .05, 1.8, col=(.09, .09, .09)), Tr(0, 1.55, .3)))
    s.add(G('dash', dash)); M = Tr(sh[0], 1.33 + sh[1], -.44) @ R('y', 5) @ R('x', 3); s.add(G('mirb', lambda: join(rbox(.31, .105, .030, r=.014, col=(.02, .02, .022)), moved(tube([[0, .03, -.02], [0, .10, -.06], [0, .17, -.12]], .010, 8, col=(.02, .02, .022)), np.eye(4)))), M); s.add(G('mirg', lambda: sheet(.285, .080, 0, 2)), M @ Tr(0, 0, .0165), surf='uniform sampler2D tPap; void surf(inout Surf s){ vec2 u=vec2(1.-vUV.x,vUV.y); vec3 c=pow(texture(tPap,vec2(u.x,.06+u.y*.88)).rgb,vec3(2.2)); s.alb=vec3(0); s.ao=0.; s.emi=c*1.05; }', tex={'tPap': tx}, cast=False)
    im = s.finish(exp=ex * .74, bloom=.15, dof=(float(e[2] + .43), 1.6, 15), seed=int(T * 24)); return day(im, 'SUNDAY', '14 June 2009', t, .4, 4.4, 200)

# ---------------------------------------------------------------- eight kilometres, on a paper model
CARDM = 'void surf(inout Surf s){ float h=vC.r*1000.; vec3 c=vec3(.40,.39,.365)*(.95+.08*fbm(vP.xz*60.)); float q=h/10.; float w=fwidth(q); float l=1.-smoothstep(0.,1.2,abs(fract(q-.5)-.5)/max(w,1e-4)); float q5=h/50.; float w5=fwidth(q5); float l5=1.-smoothstep(0.,1.8,abs(fract(q5-.5)-.5)/max(w5,1e-4)); float ok=1.-smoothstep(.35,.8,w); s.alb=mix(c,vec3(.10,.11,.12),max(l*.66*ok,l5*.85*step(5.,h))*step(1.,h)); s.ao=.75+.25*smoothstep(0.,.02,vP.y); }'
@functools.lru_cache(None)
def taxiline(): return np.array(json.load(open(OSM + 'taxi.json'))['routes'][0]['geometry']['coordinates'])
D1 = at(30, 'There', 0) - .3
@shot(P(30) - .5, D1, fi=.6, fo=.4)
def drive(t, d, T):
    s = G.st; m, f, hh = G('bayg', lambda: ground('bay2', 2, -8.525, 54.295, None, 2.2)); c = taxiline(); R_ = G('tl', lambda: smooth(f(c[:, 0], c[:, 1]).T, .03, 4)); L = G('tll', lambda: np.r_[0, np.cumsum(np.hypot(*np.diff(R_, axis=0).T))]); u = .15 * clamp(t / d) + .85 * sss(.2, d - .2, t); q = u * L[-1]; p = lambda v: np.array([np.interp(v, L, R_[:, 0]), np.interp(v, L, R_[:, 1])]); ce = np.mean([p(min(max(q + o, 0), L[-1])) for o in np.linspace(-1.2, 2.2, 9)], 0); a = math.radians(mix(118, 74, u)); r = mix(2.9, 3.7, u); e = ce + np.array([math.sin(a), math.cos(a)]) * r
    s.begin((e[0], mix(1.5, 1.25, u), e[1]), (ce[0], 0, ce[1]), fov=36, near=.05, far=60, sun=(-.60, .50, .55), sunc=(1.9, 1.75, 1.5), shadow=((ce[0], 0, ce[1]), 4.6), bias=.004, soft=1.8, amb=((.24, .27, .32), (.08, .08, .08)), fog=(.10, 3.5, 0, 0), fogc=(.10, .115, .13), time=t); s.add(m, surf=CARDM); s.add(G('bsea', lambda: plane(120, 120, col=(.030, .045, .055))), Tr(0, -.0035, 0), surf='void surf(inout Surf s){ s.alb*=.9+.2*fbm(vP.xz*40.); s.spec=.09; s.gloss=30.; }'); y = G('tly', lambda: hh(R_[:, 0], R_[:, 1])); yy = G('tlyy', lambda: np.convolve(np.r_[[y[0]] * 5, y, [y[-1]] * 5], np.ones(11) / 11, 'valid') + .006); s.add(G('tlr', lambda: ribbon(np.c_[R_[:, 0], yy, R_[:, 1]], .028)), surf='uniform float uUpto; void surf(inout Surf s){ if(vUV.x>uUpto) discard; s.alb=vec3(.02,.02,.022); s.ao=1.; }', uUpto=float(q), cast=False)
    def car():
        w = (.75, .75, .73); g = (.03, .035, .04); b = [rbox(1.8, .62, 4.4, r=.18, col=w), moved(rbox(1.5, .56, 2.2, r=.2, col=g), Tr(0, .5, -.15)), moved(rbox(1.42, .08, 1.7, r=.03, col=w), Tr(0, .78, -.15)), moved(rbox(.6, .16, .22, r=.05, col=(.9, .75, .25)), Tr(0, .90, -.15))]; b += [moved(lathe([(0, -.1), (.32, -.1), (.34, 0), (.32, .1), (0, .1)], 20, col=(.02, .02, .02)), Tr(x, -.28, z) @ R('z', 90)) for x in (-.82, .82) for z in (-1.35, 1.35)]; return join(*b)
    h = p(q); h2 = p(min(q + .03, L[-1])); h0 = p(max(q - .03, 0)); v = h2 - h0; s.add(G('car', car), Tr(h[0], float(np.interp(q, L, yy)) + .020, h[1]) @ R('y', math.degrees(math.atan2(v[0], v[1]))) @ S(.034)); im = s.finish(exp=1.05, bloom=.08, dof=(float(np.hypot(r, 1.3)), 2.0, 10), seed=int(T * 24)); k = Ink(); z = R_[-1]; pin(k, s, (z[0], yy[-1] + .01, z[1]), 'Rosses Point', 'eight kilometres', ss(at(30, 'Rosses') - P(30) + .3, at(30, 'Rosses') - P(30) + 1.3, t), 110); z = R_[0]; pin(k, s, (z[0], yy[0] + .01, z[1]), 'Sligo', '', ss(.5, 1.3, t), 90); return k.over(im, .5)

# ---------------------------------------------------------------- a mountain somebody had started to rub out
@functools.lru_cache(None)
def flat_top():
    S_ = np.load(D + 'skyline.npy'); e = S_[:, 1:].max(0); az = np.arange(0, 360, .1); w = (az > 30) & (az < 70); i = np.argmax(np.where(w, e, -1)); top = e[i]; q = np.where(w & (e > top * .90))[0]; return az[q[0]], az[q[-1]], top, az, e
@shot(D1, P(31) - .5, fi=.5, fo=.5)
def mountain(t, d, T):
    s = G.st; L, ex = light(11.6, .15); a0, a1, top, az, el = flat_top(); mid = (a0 + a1) / 2; g = lambda x: x - D1; b0 = path([(0, 352), (g(at(30, 'behind')) - .2, 20), (g(at(30, 'mountain')) + 1.2, mid + .5), (d, mid - .8)], t)[0]; fov = path([(0, 44), (g(at(30, 'mountain')), 30), (d, 21)], t)[0]; y = path([(0, 2.4), (g(at(30, 'mountain')), 11), (d, 14)], t)[0]; v = bearing(b0, 0.); E_ = np.array([0, y, 9.]); s.begin(E_, E_ + v * 10 + (0, path([(0, -.55), (g(at(30, 'mountain')), -.05), (d, .22)], t)[0], 0), fov=fov, near=.2, far=9000, shadow=((v[0] * 25, 1, 9 + v[2] * 25), 46), soft=1.6, bias=.05, fog=(.00016, 60, 0, 1), time=t + 20, cloud=1., **L); G.beach.add(tide=-.25, glit=.6, haze=.80); im = s.finish(exp=ex * .66, bloom=.1, seed=int(T * 24)); k = Ink()
    # the rest of the mountain, in pencil, being rubbed out from the top
    pr = lambda A, h: proj(s, E_ * (1, 0, 1) + bearing(A) * 4400 + np.array([0, h * 4400, 0]))[:2]; on = ss(g(at(30, 'mountain')) + .1, g(at(30, 'mountain')) + 1.1, t); rub = ss(g(at(30, 'started')) - .3, d - .9, t); pk = top * 1.72; am = mid - .4; r = np.random.default_rng(3)
    lv = pk - (pk - top) * rub * 1.02; left = lambda h: a0 + (am - a0) * ((h - top) / (pk - top)) ** .85; right = lambda h: a1 - (a1 - am) * ((h - top) / (pk - top)) ** .85
    if on > 0 and lv > top * 1.01:
        hs = np.linspace(top, lv, 30); wob = lambda n: np.convolve(r.normal(0, 1, n + 8), np.ones(9) / 9, 'valid') * .10
        for o in range(3): k.line([pr(left(h) + w * (.6 + .5 * o), h) for h, w in zip(hs, wob(30))], 2.2, (.16, .17, .19), on * .62); k.line([pr(right(h) + w * (.6 + .5 * o), h) for h, w in zip(hs, wob(30))], 2.2, (.16, .17, .19), on * .62)
        for i in range(46):
            h1 = top + (pk - top) * (i + .5) / 46
            if h1 < lv: l_, r_ = left(h1), right(h1); x0 = mix(l_, r_, r.uniform(.42, .72)); n = 9; k.line([pr(mix(x0, r_, j / n) + r.normal(0, .03), h1 - .0018 * j / n) for j in range(n + 1)], 1.5, (.16, .17, .19), on * .34)
        for i in range(60): h1 = lv + abs(r.normal(0, .0016)); x_, y_ = pr(mix(left(min(h1, pk)), right(min(h1, pk)), r.random()), h1); k.circle(x_, y_ + r.uniform(-3, 16) * rub, r.uniform(.8, 2.4), (.2, .2, .22), .5 * on * (rub > .02))
    im = k.over(im); return place(im, 'Benbulben', '526 metres', t - g(at(30, 'mountain')) - .4, d - g(at(30, 'mountain')) - .4)

# ---------------------------------------------------------------- he gets out, and looks
def feet(P_, upto, x0, z0, w, h, n=1024, size=1., fr=0.):
    """Footprints along a path, as a height map."""
    a = np.zeros((n, n), np.float32); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P_, axis=0).T))]; k = 0; q = fr
    while q < min(upto, L[-1]):
        x, z = np.interp(q, L, P_[:, 0]), np.interp(q, L, P_[:, 1]); x2, z2 = np.interp(q + .2, L, P_[:, 0]), np.interp(q + .2, L, P_[:, 1]); v = np.array([x2 - x, z2 - z]); l = np.linalg.norm(v)
        if l > 1e-6:
            v /= l; sd = 1 if k % 2 else -1; nn = np.array([-v[1], v[0]]); c = np.array([x, z]) + nn * .085 * sd; an = math.degrees(math.atan2(v[1], v[0]))
            for off, la, lb in ((.055, .085, .046), (-.095, .043, .036)): p = c + v * off * size; cv2.ellipse(a, (int((p[0] - x0) / w * n * 16), int((p[1] - z0) / h * n * 16)), (int(la * size / w * n * 16), int(lb * size / h * n * 16)), an, 0, 360, 1., -1, cv2.LINE_AA, 4)
        q += .508; k += 1
    return cv2.GaussianBlur(a, (0, 0), max(.6, .012 / w * n))
LOOKP = lambda: G('lookp', lambda: smooth([[5.5, 30.], [3.4, 20], [1.2, 9.5], [.1, 3.6]], .05, 10))
D2 = at(31, 'And', 0) - .35
@shot(P(31) - .5, D2, fi=.5, fo=.6)
def looks(t, d, T):
    """Down to the water, and no further."""
    s = G.st; g = lambda x: x - (P(31) - .5); p = LOOKP(); L_ = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; u = min(L_[-1] - 8.4 + t * 1.12, L_[-1] - .01); w = [np.interp(u, L_, p[:, i]) for i in (0, 1)]; w2 = [np.interp(u - .15, L_, p[:, i]) for i in (0, 1)]; yaw = math.degrees(math.atan2(w[0] - w2[0], w[1] - w2[1])); L, ex = light(11.6, .1); x0, z0, ww = -8., 0., 32.; tx = s.texture('fl', feet(p, u, x0, z0, ww, ww, 1536)); s.texture('fl', feet(p, u, x0, z0, ww, ww, 1536), new=True); tx = s.tex['fl']
    e = path([(0, 5.6, 3.6, 21.5), (d, 3.0, 2.3, 14.5)], t); l = path([(0, 1.2, .9, 4.), (d, .2, 1.0, 0.)], t); s.begin(e, l, fov=36, near=.2, far=9000, shadow=((w[0], .5, w[1]), 9), soft=1.6, bias=.02, fog=(.0010, 60, 0, 1), time=t + 50, cloud=1., **L); G.beach.add(tide=-.10, foot=(tx, (x0, z0, ww, ww))); st = float(ss(L_[-1] - .7, L_[-1] - .02, u)); G.man.add(w[0], w[1], yaw, u, y=float(sandh(w[0], w[1])), shoulder=True, stand=st); return s.finish(exp=ex * .64, bloom=.1, seed=int(T * 24))
@shot(D2, P(32) - .35, fi=.6, fo=.5)
def turnback(t, d, T):
    """Only the marks of it, and the sea already working on them."""
    s = G.st; p = smooth([[-3.4, 4.6], [-1.6, 1.9], [-.2, .75], [.9, .95], [1.9, 2.6], [2.7, 5.4]], .03, 12); L, ex = light(11.8, .1); x0, z0, ww = -4., -1., 8.; q = sss(.8, d - .4, t); k = G('fbk', lambda: feet(p, 99, x0, z0, ww, ww, 1400)); zz = np.linspace(z0, z0 + ww, 1400)[:, None]; xx = np.linspace(x0, x0 + ww, 1400)[None]; reach = mix(-.6, 3.0, q) + .30 * np.sin(xx * 1.1 + 1) + .16 * np.sin(xx * 2.7); a = (k * ss_(reach - .15, reach + .5, zz)).astype(np.float32); tx = s.texture('fbk', a, new=True); e = path([(0, .8, 2.9, 5.7), (d, -.4, 2.1, 4.9)], t); s.begin(e, (.1, 0, 1.15), fov=40, near=.1, far=9000, shadow=((0, 0, 2), 5), soft=1.6, bias=.02, fog=(.001, 60, 0, 1), time=t * 1.25 + 9, cloud=1., **{**L, 'sun': norm(np.array([-.7, .42, .3]))}); G.beach.add(tide=mix(-.045, .055, q), surge=1.2, wet=.25, foot=(tx, (x0, z0, ww, ww)), ridges=False); return s.finish(exp=ex * .66, bloom=.1, seed=int(T * 24))
def ss_(a, b, x): k = np.clip((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)

# ---------------------------------------------------------------- twenty euros
def note_tex():
    w, h = 2400, 1300; k = Ink(w, h); k.rect(0, 0, w, h, (.80, .83, .84)); b = (.13, .26, .40)
    for i in range(150): f = i / 150; k.line([(x, h * f + 34 * math.sin(x * .0052 + f * 9) + 17 * math.sin(x * .013 - f * 21)) for x in range(-20, w + 20, 16)], 1.3, b, .30)
    for cx, cy, R0 in ((560, 660, 430), (1760, 640, 380)):
        for j in range(54): ph = j / 54 * 2 * math.pi; k.line([(cx + (R0 * (.62 + .36 * math.cos(6 * a + ph))) * math.cos(a), cy + (R0 * (.62 + .36 * math.cos(6 * a + ph))) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 220)], 1.2, (.12, .22, .38) if cx < 900 else (.30, .22, .34), .42)
    k.text('20', 1150, 940, 'sansl', 760, (.10, .20, .34), .92, 'c'); k.text('20', 170, 230, 'sansb', 190, b, .95); k.text('EURO', w - 170, 210, 'sansm', 120, b, .9, 'r', tr=.24); k.rect(60, 60, w - 120, h - 120, b, .5, 5); return k.a
WAVY = 'uniform float uAmp; void disp(inout vec3 p, inout vec3 n){ float a=uAmp*(sin(p.x*3.1+uTime*1.3)*.5+sin(p.x*1.3-p.y*1.9+uTime*.9)); p.z+=a; float dx=uAmp*(3.1*cos(p.x*3.1+uTime*1.3)*.5+1.3*cos(p.x*1.3-p.y*1.9+uTime*.9)); float dy=uAmp*(-1.9*cos(p.x*1.3-p.y*1.9+uTime*.9)); n=normalize(vec3(-dx,-dy,1.)); }'
@shot(P(32) - .35, P(33) - .4, fi=.4, fo=.5)
def note(t, d, T):
    s = G.st; tx = s.texture('note', G('nt', note_tex)); x = path([(0, -.95), (d, .75)], t)[0]; e = (x - .25, .12 + .1 * t / d, mix(1.15, 2.1, sss(0, d, t))); s.begin(e, (x * .9, 0, 0), fov=40, near=.05, far=30, sun=(-.7, .35, .6), sunc=(1.7, 1.6, 1.45), shadow=((0, 0, 0), 2.4), bias=.01, amb=((.20, .23, .28), (.06, .06, .07)), fogc=(.010, .012, .014), time=t + 2, roll=-5 + 4 * t / d); s.add(G('notm', lambda: sheet(2.4, 1.3, 0, 60)), surf=CARDS, disp=WAVY, tex={'tPap': tx}, uGhost=0., uAmp=.13, cast=False); return s.finish(exp=1.0, bloom=.08, dof=(e[2], 2.2, 12), seed=int(T * 24))

# ---------------------------------------------------------------- three doors
def doorway_():
    c = (.105, .11, .118); w = join(moved(box(9, 6, .16, col=c), Tr(-5.0, 3, 0)), moved(box(9, 6, .16, col=c), Tr(5.0, 3, 0)), moved(box(1.2, 3.9, .16, col=c), Tr(0, 4.05, 0)), *[moved(box(a, b, .24, col=(.30, .30, .29)), Tr(x, y, 0)) for a, b, x, y in ((.09, 2.2, -.54, 1.1), (.09, 2.2, .54, 1.1), (1.17, .09, 0, 2.16))]); lf = join(moved(box(1.0, 2.1, .045, col=(.26, .27, .275)), Tr(.5, 1.05, 0)), *[moved(box(.72, h, .055, col=(.23, .24, .245)), Tr(.5, y, 0)) for h, y in ((.62, .48), (.92, 1.45))], *[moved(tube([[.9, 1.02, z], [.9, 1.02, z * 2.2], [.80, 1.02, z * 2.3]], .011, 8, col=(.55, .52, .45)), np.eye(4)) for z in (.03, -.03)]); return w, lf
def flat_():
    g = [moved(box(5, .06, 5, col=(.30, .21, .13)), Tr(0, -.03, -2.6)), moved(box(.1, 3, 5, col=(.62, .61, .58)), Tr(-2.2, 1.5, -2.6)), moved(box(.1, 3, 5, col=(.62, .61, .58)), Tr(2.2, 1.5, -2.6)), moved(box(5, .08, 5, col=(.66, .65, .63)), Tr(0, 2.8, -2.6))]; b = (.60, .59, .56); g += [moved(box(1.5, 3, .1, col=b), Tr(-1.55, 1.5, -5)), moved(box(1.5, 3, .1, col=b), Tr(1.55, 1.5, -5)), moved(box(1.7, .9, .1, col=b), Tr(0, .45, -5)), moved(box(1.7, .7, .1, col=b), Tr(0, 2.6, -5)), moved(box(.04, 1.4, .06, col=(.8, .8, .78)), Tr(0, 1.6, -5)), moved(box(1.6, .04, .06, col=(.8, .8, .78)), Tr(0, 1.7, -5)), moved(box(1.8, .05, .3, col=(.8, .8, .78)), Tr(0, .92, -4.9)), moved(box(1.1, .5, .1, col=(.75, .75, .73)), Tr(0, .42, -4.9)), moved(tube([[.0, 2.76, -2.6], [.0, 2.3, -2.6]], .008, 6, col=(.1, .1, .1)), np.eye(4)), moved(lathe([(math.sin(a) * .05, -math.cos(a) * .05) for a in np.linspace(0, math.pi, 12)], 20, col=(.9, .88, .8)), Tr(0, 2.27, -2.6))]; return join(*g)
def resto():
    g = [moved(box(9, .06, 9, col=(.16, .10, .07)), Tr(0, -.03, -4.6)), moved(box(9, 3.4, .1, col=(.20, .13, .10)), Tr(0, 1.7, -8)), moved(box(.1, 3.4, 9, col=(.20, .13, .10)), Tr(-3.6, 1.7, -4.6)), moved(box(.1, 3.4, 9, col=(.20, .13, .10)), Tr(3.6, 1.7, -4.6)), moved(box(9, .1, 9, col=(.08, .06, .05)), Tr(0, 3.1, -4.6))]
    for x, z in ((-1.5, -2.4), (1.5, -2.7), (-1.6, -4.8), (1.5, -5.1), (0, -6.6)):
        g += [moved(lathe([(0, .73), (.44, .73), (.45, .75), (.44, .77), (0, .77)], 36, col=(.82, .80, .76)), Tr(x, 0, z)), moved(lathe([(.46, .42), (.45, .74), (.46, .765)], 36, col=(.78, .76, .72)), Tr(x, 0, z)), moved(lathe([(0, 0), (.22, 0), (.04, .05), (.04, .73)], 16, col=(.05, .05, .05)), Tr(x, 0, z)), moved(lathe([(0, .775), (.03, .775), (.006, .79), (.006, .86), (.034, .89), (.03, .97)], 20, col=(.6, .62, .62)), Tr(x + .15, 0, z + .1))]
        for a in (0, 180): M = Tr(x, 0, z) @ R('y', a + 90) @ Tr(0, 0, .62); g += [moved(m, M) for m in (moved(rbox(.40, .04, .40, r=.015, col=(.07, .045, .03)), Tr(0, .45, 0)), moved(rbox(.40, .46, .035, r=.015, col=(.07, .045, .03)), Tr(0, .74, .19) @ R('x', 7)), *[moved(box(.03, .45, .03, col=(.05, .035, .025)), Tr(p, .22, q)) for p in (-.17, .17) for q in (-.17, .17)])]
        g += [moved(lathe([(.02, .24), (.05, .2), (.20, .0), (.19, .0), (.04, .19)], 30, col=(.04, .05, .045)), Tr(x, 1.75, z)), moved(tube([[x, 1.98, z], [x, 3.1, z]], .006, 6, col=(.03, .03, .03)), np.eye(4))]
    return join(*g)
def door_shot(t, d, T, kind, op, zz, hold=0.):
    """A door in a dark wall. Behind it, whatever he wants to look at first."""
    s = G.st; wl, lf = G('dw', doorway_); z, x, y = zz; bk = dict(shadow=None)
    if kind == 'sea': L, ex = light(12.2, .1); s.begin((x, y, z), (x * .2, y - .03 - .05 * max(0, 1 - z), z - 6), fov=42, near=.05, far=9000, fog=(.001, 60, 0, 1), time=t + 70, cloud=1., shadow=((0, 1, 0), 6), bias=.01, soft=2, **{**L, 'sun': norm(np.array([-.4, .5, -.6]))}); G.beach.add(tide=-.02, x=0.) ; exx = ex * .66; amb = 1.
    elif kind == 'flat': s.begin((x, y, z), (x * .2, y - .06, z - 6), fov=42, near=.05, far=60, sun=(.18 + .05 * math.sin(t), .52, -.75), sunc=(5.5, 5.0, 4.2), shadow=((0, 1.2, -1.2), 8.5), bias=.024, soft=1.4, amb=((.26, .28, .31), (.15, .14, .13)), fogc=(.85, .9, .95)); s.add(G('flat', flat_)); exx = .95
    else: s.begin((x, y, z), (x * .2, y - .10, z - 6), fov=42, near=.05, far=60, sun=(0, 1, 0), sunc=(0, 0, 0), amb=((.055, .045, .04), (.03, .024, .02)), lights=[dict(p=(a, 1.72, b), c=(1., .66, .36), k=.85) for a, b in ((-1.5, -2.4), (1.5, -2.7), (-1.6, -4.8), (1.5, -5.1), (0, -6.6))], fogc=(0, 0, 0)); s.add(G('resto', resto), surf='void surf(inout Surf s){ s.spec=.12; s.gloss=30.; }'); exx = 1.35
    dk = dict(flat=.42, resto=1.4, sea=.30)[kind]; sf = 'uniform float uDk; void surf(inout Surf s){ float r=length((vP.xy-vec2(0,1.2))*vec2(1.,.8)); s.alb*=uDk*(1.+3.4*exp(-r*r*.55)); s.ao*=.6; }'; Q = Tr(0, 0, 0)
    if z > -.3: s.add(wl, Q, surf=sf, uDk=float(dk), cast=kind != 'resto'); s.add(lf, Q @ Tr(-.5, 0, -.05) @ R('y', op), surf=sf, uDk=float(dk) * 1.4, cast=False); s.add(G('dfl', lambda: moved(plane(20, 9, col=(.10, .10, .105)), Tr(0, .004 if kind != 'sea' else .30, 4.58))), Q, surf=sf, uDk=float(dk), cast=False)
    return s.finish(exp=exx, bloom=.22, th=1., seed=int(T * 24))
K1, K2, K3 = P(33) - .4, at(33, 'restaurant') - 1.25, at(33, 'You', 2) - .35
KA = at(33, 'You', 0) - .9
@shot(K1, KA, fi=.5, fo=.5)
def closed(t, d, T): return door_shot(t, d, T, 'flat', 3. + 9. * ss(0, d, t), (path([(0, 6.9), (d, 4.3)], t)[0], -1.25 * (1 - t / d) + .1, 1.5))
@shot(KA, K2, fi=.3)
def flat(t, d, T): return door_shot(t, d, T, 'flat', 12. + 92 * sss(0, 2.2, t), (path([(0, 4.3), (d, 2.3)], t)[0], .1 * (1 - t / d), 1.5))
@shot(K2, K3)
def restaurant(t, d, T): return door_shot(t, d, T, 'resto', 60 + 44 * sss(0, 1.6, t), (path([(0, 3.4), (d, 1.9)], t)[0], -.15 * (1 - t / d), 1.5))
@shot(K3, P(34) - 3.3, fo=1.3)
def firstlook(t, d, T): u = E(33) - K3; return door_shot(t, d, T, 'sea', 50 + 56 * sss(0, 2.0, t), (path([(0, 3.1), (u, .9), (u + 2.6, -1.4), (d, -2.2)], t)[0], .12 * (1 - t / d), 1.62))
