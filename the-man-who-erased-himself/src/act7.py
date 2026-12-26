"""What he could not take away."""
from base import *
from times import END
import copy
from act1 import cardtex, CARD, FIELD, PAPER, qx
from act2 import CARDS, sheet, crowd, stamp_tex
from act3 import feet
from act4 import beachlight
from act5 import blob, _v3
from act6 import cemetery, news_tex, Mourners
# ---------------------------------------------------------------- so, he did it
SOLVE = 'uniform float uG; void surf(inout Surf s){ float n=h31(floor(vL*230.)); float q=n*.55+.45*clamp((1.75-vL.y)/1.75,0.,1.); if(q<uG) discard; }'
B0 = P(66) - 3.9
@shot(B0, P(68) - .9, fi=1.6, fo=1.0)
def didit(t, d, T):
    """He walks away and comes apart in the wind. The footprints do not."""
    s = G.st; g = lambda x: x - B0; L, ex = beachlight(21.85, .0); t0 = g(at(66, 'managed')) - 1.6; t1 = t0 + 3.2; zp = 6.1; v = 1.0; xm = lambda u: -9. + v * min(u, t1 + .3); u = clamp((t - t0) / (t1 - t0)); xe = xm(9e9); e = path([(0, -14.6, 1.55, 8.2), (t0, xm(t0) - 5.4, 1.45, 7.6), (g(P(67)), xe - 4.0, 1.25, 7.2), (d, xe - 1.9, .95, 6.9)], t); l = path([(0, -6, 1.25, 5.6), (t0, xm(t0) + 1, 1.05, 5.9), (g(P(67)), xe + .6, .62, 5.9), (d, xe + .3, .05, 6.05)], t)
    pth = G('did_p', lambda: np.array([[-16 + .1 * i, zp + .10 * math.sin((-16 + .1 * i) * .7)] for i in range(500)])); tx = s.texture('did_f', feet(pth, xm(t) + 16.15, -14., -4., 28., 28., 2048), new=True); s.begin(e, l, fov=38, near=.1, far=9000, shadow=((xm(t), .5, zp), 9), soft=1.6, bias=.012, fog=(.0010, 60, 0, 1), time=t + 12, cloud=.9, **L); G.beach.add(tide=-.14, foot=(tx, (-14., -4., 28., 28.))); x = xm(t); z = zp + .10 * math.sin(x * .7); y = float(sandh(x, z)); f = G.man.f
    if u < 1: s.add(f.at(x + 40), Tr(x, y, z) @ R('y', 90), surf=SOLVE, uG=float(u * 1.02), cast=u < .55)
    if t > t0:
        def grains(): r = np.random.default_rng(5); m = f.at(xm(t0 + 1.4) + 40); q = m.a[r.choice(len(m.a), 9000), :3].copy(); return q, r.uniform(0, 1, 9000), r.normal(0, 1, (9000, 3)), r.uniform(.6, 1.5, 9000)
        q, n, w, sz = G('grains', grains); rel = t0 + (n * .55 + .45 * np.clip((1.75 - q[:, 1]) / 1.75, 0, 1)) / 1.02 * (t1 - t0); a = t - rel; k = (a > 0) & (a < 3.4); a = a[k]; Q = q[k]; bx = np.array([xm(r_) for r_ in rel[k]]); wd = 1.15 * a + .55 * a * a; X = bx + Q[:, 2] + v * a * .3 + wd * .9 + .16 * np.sin(a * 2.3 + w[k, 0] * 2); Z = zp - Q[:, 0] - wd * .42 + .20 * w[k, 1] * a; Y = y + Q[:, 1] + .22 * w[k, 2] * a + .20 * np.sin(a * 1.9 + w[k, 1]) - .06 * a * a; Y = np.maximum(Y, y + .01); sc = .0062 * sz[k] * np.clip(1 - a / 3.4, 0, 1) ** .7; M = np.tile(np.eye(4), (len(a), 1, 1)); M[:, 0, 0] = M[:, 1, 1] = M[:, 2, 2] = sc; M[:, :3, 3] = np.c_[X, Y, Z]; b = G('grn', lambda: box(2, 2, 2, col=(1, 1, 1))); b.va = {}; b.ivb = None
        if len(a): s.add(b.instances(M, np.tile((.030, .030, .034, 1.), (len(a), 1))), surf='void surf(inout Surf s){ s.alb=vI.rgb; }', cast=False)
    return s.finish(exp=ex, bloom=.14, dof=(max(1.2, float(np.linalg.norm(e - np.array(l)))), .8, 8), seed=int(T * 24))

# ---------------------------------------------------------------- look at what we have
WORDS = ['a cappuccino', 'a toasted ham and cheese sandwich', 'he said hello', 'three nights, in cash', 'he was polite', 'a twenty euro note', 'a quiet beach', 'size 44', 'stepping very deliberately', 'a man that was on business', 'he read his papers', 'glasses', 'a purple bag', 'he said he was from Austria', 'the bus from Derry', 'a black shoulder bag', 'fourth floor? no, the seventh', 'eighty-two cent stamps', 'Finn Comfort', 'a yacht, going out', 'the evening light']
WORDS = [w for w in WORDS if '?' not in w and 'yacht' not in w]
A0, A1 = P(68) - .9, P(69) - .7
@shot(A0, A1, fi=.9, fo=.9)
def known(t, d, T):
    """A man made of what people remember."""
    s = G.st; g = lambda x: x - A0; f = G.man.f; a = 205 + 11.5 * t; r = path([(0, 3.3), (g(at(68, 'feet')) - 3.2, 3.0), (g(at(68, 'feet')) + .6, 1.7), (g(at(68, 'There')) + 1.6, 3.15), (d, 3.45)], t)[0]; cy = path([(0, .98), (g(at(68, 'feet')) - 3.2, 1.05), (g(at(68, 'feet')) + .6, .36), (g(at(68, 'There')) + 1.6, .92), (d, .92)], t)[0]; s.begin((0, cy + .05, r), (0, cy, 0), fov=34, near=.05, far=50, sun=(-.6, .5, .7), sunc=(1.5, 1.5, 1.5), amb=((.42, .42, .42), (.30, .30, .30))); s.add(f.at(t * .55), R('y', a), surf='void surf(inout Surf s){ s.alb=vec3(.55); }', cast=False); m = s.finish(exp=1., bloom=0., vig=0., grain=0.).astype(np.float32)[..., 1] / 255; m = np.clip(m * 6, 0, 1) * np.clip(.42 + 1.25 * m, 0, 1.15)
    k = Ink(); z = 27 * 3.3 / r; rows = int(H / (z * 1.18)) + 2; hot = {'lunch': ('cappuccino', 'sandwich'), 'polite': ('polite', 'hello'), 'feet': ('deliberately', 'size 44')}; h_ = {w: ss(g(at(68, c)) - .5, g(at(68, c)) + .5, t) * (1 - .55 * ss(g(at(68, c)) + 2.6, g(at(68, c)) + 4., t)) for c, L_ in hot.items() for w in L_}; al = ss(g(at(68, 'they', 0)) - .5, g(at(68, 'they', 0)) + 1.5, t)
    for i in range(rows):
        r_ = np.random.default_rng(i * 13 + 1); o = r_.permutation(len(WORDS)); x = -r_.uniform(0, 900) + (1 if i % 2 else -1) * t * r_.uniform(7, 19); y = (i + .8) * z * 1.18
        while x > 0: x -= 1500
        j = 0
        while x < W: w = WORDS[o[j % len(o)]]; h = max([v for q, v in h_.items() if q in w] + [0.]); n = width(w, 'sansm', z); (k.text(w, x, y, 'sansm', z, tuple(mix(np.array((.58, .66, .76)), np.array((1., .93, .80)), max(h, .6 * al))), .62 + .38 * max(h, .7 * al)) if x + n > 0 else 0); x += n + z * .7; j += 1
    o = k.a.astype(np.float32) * m[..., None]; o = np.clip(o[..., :3] + 7 * np.minimum(m * 3, 1)[..., None] * np.array([.8, .9, 1.]), 0, 255); b = cv2.GaussianBlur(cv2.resize(o, (W // 6, H // 6), interpolation=cv2.INTER_AREA), (0, 0), 7); return np.clip(o + cv2.resize(b, (W, H)) * .55, 0, 255).astype(np.uint8)

# ---------------------------------------------------------------- a few lines in a local paper
CURL = 'uniform float uT; void disp(inout vec3 p, inout vec3 n){ float w=1.0; float x=p.x+.5; float X=0.,Y=0.; float th=0.; for(int i=0;i<20;i++){ float q=(float(i)+.5)/20.*x; th=3.1416*smoothstep(0.,1.,clamp(uT*2.1-1.1*(1.-q)-.0*q,0.,1.))*smoothstep(0.,.25,q+uT*.5); X+=cos(th)*x/20.; Y+=sin(th)*x/20.; } p=vec3(X-.5,p.y+Y,p.z); n=normalize(vec3(-sin(th),cos(th),0.)); }'
PAGE = 'uniform float uT; uniform sampler2D tPap; void surf(inout Surf s){ vec3 c=pow(texture(tPap,vUV).rgb,vec3(2.2)); if(!gl_FrontFacing) c=vec3(.60,.585,.53)*(.93+.05*step(.5,fract(vUV.y*90.))*step(.1,vUV.x)*step(vUV.x,.9)); s.alb=c*(.95+.08*fbm(vUV*vec2(500.,700.))); s.trans=.15; }'
def notice_tex():
    k = Ink(1400, 860); k.rect(0, 0, 1400, 860, (.80, .785, .735)); b = (.12, .12, .125); k.rect(0, 20, 1400, 4, b, .7); k.text('Visitor dies at Rosses Point', 20, 130, 'serifm', 96, b, .95)
    for i, l in enumerate(('A visitor to Sligo was found dead on the', 'beach at Rosses Point early on Tuesday.', 'His death is not thought to be suspicious.', 'He was named locally as')): k.text(l, 20, 262 + i * 92, 'serif', 71, b, .92)
    k.rect(20 + width('He was named locally as ', 'serif', 71), 262 + 3 * 92 - 50, 520, 58, b, .86); k.text('Funeral arrangements will be announced', 20, 262 + 4 * 92, 'serif', 71, b, .92); k.text('later.', 20, 262 + 5 * 92, 'serif', 71, b, .92); k.rect(0, 838, 1400, 4, b, .7); return k.a
C0, C1 = A1, P(70) - .6
@shot(C0, C1, fi=.8, fo=.8)
def column(t, d, T):
    s = G.st; g = lambda x: x - C0; tx, t2, tn = s.texture('nwA', G('nA', lambda: news_tex(8, False))), s.texture('nwB', G('nB', lambda: news_tex(21, False))), s.texture('nt', G('nT', notice_tex)); n = np.array([.285, 0, .535]); e = path([(0, -.55, 1.25, .95), (g(at(69, 'tourist')), .05, .62, .92), (g(at(69, 'few')) + .8, n[0] + .015, .235, n[2] + .135), (g(at(69, 'would', 1)) - .4, n[0] - .02, .215, n[2] + .12), (d, .05, .95, .85)], t); l = path([(0, 0, 0, .05), (g(at(69, 'tourist')), .16, 0, .35), (g(at(69, 'few')) + .8, n[0] - .002, 0, n[2] + .002), (g(at(69, 'would', 1)) - .4, n[0] + .004, 0, n[2]), (d, .0, 0, .15)], t); q = g(at(69, 'would', 1)) - .1; u = sss(q, q + 3.4, t); s.begin(e, l, fov=36, near=.01, far=20, sun=(-.62, .50, -.35), sunc=(2.1, 1.95, 1.7), shadow=((0, .1, .1), 1.15), bias=.002, soft=2.2, amb=((.14, .16, .20), (.05, .05, .055)), fogc=(.01, .011, .013)); s.add(G('pgb', lambda: moved(plane(1., 1.4), Tr(0, 0, 0))), Tr(0, 0, 0), surf=PAGE, tex={'tPap': t2}, uT=0.); s.add(G('pgu', lambda: moved(box(1.01, .012, 1.41, col=(.55, .53, .48)), Tr(0, -.0075, 0)))); s.add(G('pga', lambda: plane(1., 1.4, 70, 4)), Tr(0, .0015, 0), surf=PAGE, disp=CURL, tex={'tPap': tx}, uT=float(u), cast=True); s.add(G('pgn', lambda: moved(plane(.180, .1106, 14, 1), Tr(n[0], 0, n[2]))), Tr(0, .0021 if u <= 0 else .0021, 0), surf=PAGE, disp=CURL, tex={'tPap': tn}, uT=float(u), cast=False, show=u < .75); s.add(G('grdn', lambda: plane(8, 8, col=(.030, .032, .036))), Tr(0, -.016, 0)); im = s.finish(exp=1.05, bloom=.1, dof=(float(np.linalg.norm(e - np.array(l))), .22, 12), seed=int(T * 24)); return tag(im, 'Not a real report', t, d, 1.)

# ---------------------------------------------------------------- he took away his name
def unname(k):
    a0, aF = G('cc0', lambda: cardtex(0, 1, 1)[0][..., :3].astype(np.float32)), G('cc1', lambda: cardtex(1, 1, 1)[0][..., :3].astype(np.float32)); m = G('ccm', lambda: np.clip((a0 - aF).mean(-1) / 120, 0, 1)); gr = G('ccg', lambda: (lambda b: a0 * (1 - .15 * np.roll(b, (-2, -2), (0, 1)) + .13 * np.roll(b, (3, 3), (0, 1)) - .035 * b)[..., None])(cv2.GaussianBlur(m, (0, 0), 1.6))); x0, x1 = (FIELD['name'][0] - 20) * 2, (FIELD['name'][0] + 640) * 2; c = x0 + (x1 - x0) * k; w = np.clip((c - np.arange(a0.shape[1])) / 60 + .5, 0, 1)[None, :, None]; return np.clip(aF * w + gr * (1 - w), 0, 255).astype(np.uint8)
D1 = P(71) - 1.2
@shot(C1, D1, fi=.6, fo=.9)
def name(t, d, T):
    s = G.st; g = lambda x: x - C1; k = 1.04 - 1.10 * sss(g(P(70)) + .1, g(E(70)) - 1.9, t); tx = s.texture('unn', unname(k), new=True); c = lambda f, u: qx(f, u); x = path([(0, qx('name', 560)[0]), (g(E(70)) - 1.4, qx('name', 90)[0]), (d, qx('name', 250)[0])], t)[0]; z = qx('name', 0)[2]; r = path([(0, .070), (g(E(70)) - 1.4, .056), (d, .098)], t)[0]; e = np.array([x + .016, r * .62, z + r * .86]); l = np.array([x - .002, 0, z - .005]); s.begin(e, l, fov=30, near=.004, far=5, roll=-5 + 6 * t / d, sun=(-.86, .20 + .10 * t / d, -.30), sunc=(3.0, 2.6, 2.0), shadow=((x, 0, z), .1), bias=.0003, soft=2.4, amb=((.10, .12, .16), (.04, .04, .04)), fogc=(.01, .01, .01)); s.add(G('cardm', lambda: join(plane(.21, .14))), surf=PAPER, tex={'tPap': tx}); return s.finish(exp=1.15, bloom=.12, dof=(float(np.linalg.norm(e - l)), .05, 13), seed=int(T * 24))

# ---------------------------------------------------------------- about those stamps
D2 = P(72) - .5
@shot(D1, D2, fi=.9, fo=.8)
def falling(t, d, T):
    s = G.st; tx = s.texture('stamp', G('stt', stamp_tex)); m = G('stm8', lambda: sheet(.72, .86, .12)); s.begin((.8 * math.sin(t * .1), .2, 6.2 - .25 * t), (0, 0, 0), fov=36, near=.1, far=60, sun=(-.8, .35, .5), sunc=(2.6, 2.3, 1.8), amb=((.08, .10, .14), (.03, .03, .035)), fogc=(.004, .005, .007), fog=(.09, 5, 0, 0))
    for i in range(8): r = np.random.default_rng(i + 40); x, z = (i % 4 - 1.5) * 1.75 + r.uniform(-.4, .4), r.uniform(-3.6, 1.0); y = 2.9 - ((t * r.uniform(.42, .60) + i * .83) % 6.2); s.add(m, Tr(x + .3 * math.sin(t * .8 + i), y, z) @ R('y', r.uniform(-50, 50) + 34 * math.sin(t * .7 + i * 2)) @ R('x', 40 * math.sin(t * .9 + i * 1.3)) @ R('z', 24 * math.sin(t * .8 + i)), surf=CARDS, tex={'tPap': tx}, uGhost=0., cast=False)
    return s.finish(exp=1.15, bloom=.15, dof=(5.6, .8, 13), seed=int(T * 24))

# ---------------------------------------------------------------- in a kitchen somewhere
def scrawl(k, x, y, w, h, seed, z=5.):
    """Handwriting that cannot be read."""
    r = np.random.default_rng(seed); q = x; P_ = []
    while q < x + w:
        n = int(r.integers(3, 8))
        for j in range(n):
            a = h * (r.choice([.45, .5, 1., .42, .95])); s_ = r.uniform(.9, 1.2) * h * .36; P_ += [(q, y), (q + s_ * .5, y - a), (q + s_ * .72, y - a * .92), (q + s_ * .6, y - .02 * h)]; q += s_
        k.line(smooth(np.array(P_), 2.5, 3), z, (.06, .08, .22), .9); P_ = []; q += h * .45
def env_tex():
    k = Ink(1600, 1120); k.rect(0, 0, 1600, 1120, (.80, .80, .76)); w = 74
    for i in range(-1, 40):
        c = ((.62, .16, .14), (.80, .80, .76), (.14, .24, .42), (.80, .80, .76))[i % 4]; p = i * w
        for y0, y1 in ((0, 34), (1086, 1120)): k.poly([(p + 24, y0), (p + w + 24, y0), (p + w, y1), (p, y1)], c)
        for x0, x1 in ((0, 34), (1566, 1600)): k.poly([(x0, p + 24), (x0, p + w + 24), (x1, p + w), (x1, p)], c)
    for i, (x, w_) in enumerate(((420, 560), (420, 700), (420, 420), (420, 520))): k.text(('Wulmne Ausem', 'Renlumesum ur', 'Imulne', 'Arusleme')[i], 380, 545 + i * 124, 'hand2', 112, (.06, .08, .22), .92)
    b = cv2.GaussianBlur(k.a, (0, 0), 13); m = np.clip((np.arange(1600)[None] - 560 - 90 * np.sin(np.arange(1120)[:, None] * .021)) / 160, 0, 1)[..., None] * .93 * (np.abs(np.arange(1120)[:, None, None] - 720) < 330) * (np.abs(np.arange(1600)[None, :, None] - 800) < 740); k.a[:] = (k.a * (1 - m) + b * m).astype(np.uint8)
    st = G('stt', stamp_tex); a = cv2.resize(st, (258, 308), interpolation=cv2.INTER_AREA); o = k.a[80:388, 1230:1488]; al = a[..., 3:4].astype(np.float32) / 255; o[..., :3] = (o[..., :3] * (1 - al) + a[..., :3] * al).astype(np.uint8)
    k.c.save(); k.c.rotate(-9, 1240, 250); [k.circle(1190, 250, r_, (.12, .12, .14), .5, 5) for r_ in (118, 84)]; [k.line([(1300 + q, 170 + i * 34 + 9 * math.sin(q * .035)) for q in range(0, 240, 6)], 5, (.12, .12, .14), .45) for i in range(5)]; k.c.restore(); return k.a
def kitchen():
    wd, wh = (.42, .41, .38), (.50, .49, .46); g = [moved(box(3.2, 3., .16, col=wh), Tr(-2.1, 1.5, -.08)), moved(box(3.2, 3., .16, col=wh), Tr(2.1, 1.5, -.08)), moved(box(1.1, .9, .16, col=wh), Tr(0, 2.55, -.08)), moved(box(8, .10, .03, col=(.36, .35, .33)), Tr(-4.5, .05, .015))]
    for x, w in ((-.47, .10), (.47, .10)): g.append(moved(box(w, 2.1, .05, col=wd), Tr(x, 1.05, -.05)))
    for y, h in ((.12, .24), (.93, .15), (2.03, .14)): g.append(moved(box(.86, h, .05, col=wd), Tr(0, y, -.05)))
    g += [moved(box(.86, .62, .02, col=(.38, .37, .34)), Tr(0, .55, -.055)), moved(box(.03, .96, .04, col=wd), Tr(0, 1.48, -.05)), moved(box(.86, .03, .04, col=wd), Tr(0, 1.48, -.05)), moved(lathe([(0, 0), (.022, 0), (.028, .03), (.02, .05), (0, .055)], 30, col=(.45, .36, .18)), Tr(.38, 1.0, -.02) @ R('x', 90)), moved(rbox(.29, .085, .012, r=.004, col=(.45, .36, .18)), Tr(0, .93, -.022))]
    for i in range(4): x = 1.55 + i * .62; g += [moved(rbox(.60, .72, .03, r=.006, col=(.24, .30, .29)), Tr(x, .50, .60)), moved(tube([[x - .06, .78, .625], [x - .06, .78, .65], [x + .06, .78, .65], [x + .06, .78, .625]], .006, 6, col=(.4, .4, .4)), np.eye(4))]
    g += [moved(box(2.6, .05, .66, col=(.30, .22, .15)), Tr(2.5, .90, .32)), moved(box(2.6, .1, .5, col=(.05, .05, .05)), Tr(2.5, .05, .30)), moved(box(2.6, .8, .56, col=(.22, .27, .26)), Tr(2.5, .48, .29))]; return join(*g)
def chair():
    c = (.20, .14, .09); g = [moved(box(.40, .03, .40, col=c), Tr(0, .45, 0))] + [moved(tube([[x, 0, z], [x * .92, .45, z * .92]], .017, 8, col=c), np.eye(4)) for x in (-.18, .18) for z in (-.18, .18)] + [moved(tube([[x, .45, -.17], [x, .95, -.23]], .014, 8, col=c), np.eye(4)) for x in (-.17, 0, .17)] + [moved(box(.40, .07, .025, col=c), Tr(0, .95, -.23))]; return join(*g)
K1 = at(72, 'with') - .45
@shot(D2, K1, fi=.8, fo=.35)
def letter(t, d, T):
    """An envelope comes through a door in summer."""
    s = G.st; g = lambda x: x - D2; t0 = g(at(72, 'opened')) - .3; dr = t - t0; tx = s.texture('env', G('envt', env_tex)); e = path([(0, 1.5, .85, 3.1), (d, .95, .50, 1.95)], t); l = path([(0, .10, .62, 0), (d, .22, .10, .62)], t); L, ex = light(9.2); s.begin(e, l, fov=38, near=.05, far=60, sun=(-.21 - .02 * t / d, .80, -.44), sunc=(3.3, 2.9, 2.2), shadow=((0, .5, .7), 2.4), bias=.006, soft=2., amb=((.36, .37, .38), (.30, .27, .23)), fogc=(.05, .05, .05)); s.add(G('kit', kitchen), surf='void surf(inout Surf s){ s.alb*=.94+.10*fbm(vP.xy*vec2(9.,3.)); }'); s.add(G('kfl', lambda: moved(plane(10, 9, col=(.30, .285, .26)), Tr(0, 0, 4.4))), surf='void surf(inout Surf s){ vec2 q=vP.xz/.24; vec2 f=abs(fract(q)-.5); float ck=mod(floor(q.x)+floor(q.y),2.); s.alb=mix(vec3(.235,.225,.20),vec3(.055,.065,.066),ck)*(.9+.15*fbm(vP.xz*8.)); s.alb*=1.-.5*smoothstep(.475,.49,max(f.x,f.y)); s.spec=.35; s.gloss=40.; }'); s.add(G('kgl', lambda: moved(plane(.86, .98), Tr(0, 1.48, -.06) @ R('x', 90))), surf='void surf(inout Surf s){ s.alb=vec3(0); s.ao=0.; s.emi=vec3(1.15,1.16,1.05)*(.55+.6*vUV.y)*(.8+.35*fbm(vP.xy*vec2(6.,5.))); }', cast=False); s.add(G('chr', chair), Tr(-.95, 0, .85) @ R('y', 38))
    fl = max(0., 62 * ss(-.55, -.10, dr) * (1 - ss(.25, .42, dr) * (1 + .15 * math.sin(max(0, dr - .4) * 22) * math.exp(-max(0, dr - .4) * 6)))); s.add(G('kflap', lambda: moved(rbox(.25, .055, .006, r=.002, col=(.40, .32, .16)), Tr(0, -.026, 0))), Tr(0, .955, -.012) @ R('x', -fl))
    m = G('envm', lambda: rbox(.200, .0022, .140, r=.0008, n=1, col=(.66, .66, .62))); f = G('envf', lambda: sheet(.200, .140, 0, 2)); q = dr - .12
    if dr > -.35:
        if q < 0: M = Tr(0, .93, mix(-.12, .05, ss(-.45, 0, q))) @ R('x', 6)
        else: h = max(.006, .93 - 1.9 * q * q - .1 * q); u = clamp(q / .66); M = Tr(.34 * u, h, .06 + .58 * u + .10 * (1 - math.exp(-max(0, q - .66) * 7))) @ R('y', 22 * u + 9 * (1 - math.exp(-max(0, q - .66) * 7))) @ R('x', mix(6, 0, u) + 38 * math.sin(math.pi * u))
        s.add(m, M); s.add(f, M @ Tr(0, .00125, 0) @ R('x', -90), surf=CARDS, tex={'tPap': tx}, uGhost=0., cast=False)
    w = g(at(72, 'person')) - 1.5
    if t > w: o = crowd().m[1]; k_ = t - w; di = 1.05 * (k_ if k_ < 1.3 else 1.3 + .45 * (1 - math.exp(-(k_ - 1.3) / .45))); st = float(ss(1.25, 2.1, k_)); s.add(o.at(di + .3, st), Tr(-1.55 + di * .60, 0, 1.75 - di * .42) @ R('y', 124))
    im = s.finish(exp=.95, bloom=.3, th=.9, dof=(float(np.linalg.norm(e - np.array(l))), 1.1, 9), seed=int(T * 24)); return tag(im, 'Imagined', t, d, 1.)
D3 = P(73) - .5
@shot(K1, D3, fi=.35, fo=.8)
def knew(t, d, T):
    """An Irish stamp, and a handwriting."""
    s = G.st; tx = s.texture('env', G('envt', env_tex)); e = path([(0, .075, .020, .135), (d, -.060, -.045, .150)], t); l = path([(0, .060, .032, 0), (d, -.018, -.022, 0)], t); s.begin(e, l, fov=34, near=.01, far=6, roll=5 - 8 * t / d, sun=(-.70, .55, .46 + .1 * t / d), sunc=(2.7, 2.35, 1.8), shadow=((0, 0, 0), .2), bias=.0004, amb=((.20, .22, .25), (.10, .10, .10)), fogc=(.05, .045, .04)); s.add(G('envb', lambda: sheet(.200, .140, .012, 20)), R('z', 2 * math.sin(t * .7)) @ R('x', 2 * math.sin(t * .9)), surf=CARDS, tex={'tPap': tx}, uGhost=0.); s.add(G('envs', lambda: moved(plane(3, 3, col=(.12, .11, .095)), Tr(0, 0, -.5) @ R('x', 90)))); return s.finish(exp=1.0, bloom=.12, dof=(float(np.linalg.norm(e - np.array(l))), .11, 12), seed=int(T * 24))

# ---------------------------------------------------------------- keeping a promise
D4 = P(75) - .6
@shot(D3, D4, fi=.9, fo=.5)
def promise(t, d, T):
    """Letters in a drawer, and the drawer closing."""
    s = G.st; g = lambda x: x - D3; o = 1 - sss(g(at(74, 'Perhaps', 1)) - .5, g(E(74)) + 1.0, t); tx = s.texture('env', G('envt', env_tex)); a = math.radians(-20 + 2.4 * t); r = mix(.50, .36, t / d); e = np.array([math.sin(a) * r * .5, r * .92, .06 + math.cos(a) * r * .5]); s.begin(e, (0, .02, .0), fov=38, near=.01, far=10, roll=4 - .5 * t, sun=(-.28, .88, .38), sunc=(1.55, 1.30, .98), shadow=((0, .04, 0), .55), bias=.001, soft=5., amb=((.11 * o + .004, .12 * o + .005, .15 * o + .006), (.04 * o, .04 * o, .04 * o)), fogc=(.002, .002, .003)); wd = (.16, .105, .062)
    s.add(G('dwr', lambda: join(moved(box(.62, .012, .46, col=wd), Tr(0, -.006, 0)), *[moved(box(*q, col=wd), Tr(*p)) for q, p in (((.62, .13, .014), (0, .06, -.23)), ((.62, .13, .02), (0, .06, .235)), ((.014, .13, .46), (-.31, .06, 0)), ((.014, .13, .46), (.31, .06, 0)))])), surf='void surf(inout Surf s){ float f=fbm(vP.xz*vec2(6.,70.)); s.alb*=.65+.7*f; }'); r_ = np.random.default_rng(6); m, f = G('envm', lambda: rbox(.200, .0022, .140, r=.0008, n=1, col=(.66, .66, .62))), G('envf', lambda: sheet(.200, .140, 0, 2))
    for i in range(8): M = Tr(r_.normal(0, .0022), .003 + i * .0030, r_.normal(0, .0022)) @ R('y', 11 + r_.normal(0, 1.1)); s.add(m, M)
    s.add(f, M @ Tr(0, .00125, 0) @ R('x', -90), surf=CARDS, tex={'tPap': tx}, uGhost=0., cast=False); st = (.42, .30, .20); s.add(G('strg', lambda: join(moved(box(.206, .0014, .0022, col=st), Tr(0, .0268, .004)), moved(box(.0022, .0014, .146, col=st), Tr(.006, .0270, 0)), moved(tube(smooth(np.array([[.006, .028, .004], [.026, .036, .018], [.040, .030, .004], [.020, .029, -.004], [.006, .029, .004], [-.016, .036, .016], [-.028, .031, .020], [-.018, .029, .002], [.006, .029, .004]]), .002, 2), .0011, 6, col=st), np.eye(4)), moved(tube(smooth(np.array([[.006, .028, .004], [.016, .029, -.022], [.030, .028, -.034]]), .002, 2), .0011, 6, col=st), np.eye(4)), moved(tube(smooth(np.array([[.006, .028, .004], [-.008, .029, -.020], [-.026, .028, -.026]]), .002, 2), .0011, 6, col=st), np.eye(4)))), R('y', 11)); s.add(G('pap2', lambda: moved(plane(.60, .44, col=(.145, .125, .10)), Tr(0, .0006, 0))))
    s.add(G('lid', lambda: box(1.6, .05, 1.6)), Tr(0, .165, -.80 - .30 + (1 - o) * .62), show=False); return s.finish(exp=1.1, bloom=.1, dof=(r, .3, 11), seed=int(T * 24))

# ---------------------------------------------------------------- unknown to us
def cell(): return join(moved(box(3.0, .55, .3, col=(.10, .10, .105)), Tr(0, 1.32, 0)), moved(box(3.0, .75, .3, col=(.10, .10, .105)), Tr(0, -1.22, 0)), moved(box(.75, 1.9, .3, col=(.10, .10, .105)), Tr(-1.12, .10, 0)), moved(box(.75, 1.9, .3, col=(.10, .10, .105)), Tr(1.12, .10, 0)), moved(box(1.66, .07, .42, col=(.17, .17, .17)), Tr(0, -.86, .05)), *[moved(box(*q, col=(.22, .22, .215)), Tr(*p)) for q, p in (((.06, 1.9, .08), (0, .1, -.02)), ((.06, 1.9, .08), (-.72, .1, -.02)), ((.06, 1.9, .08), (.72, .1, -.02)), ((1.5, .06, .08), (0, 1.02, -.02)), ((1.5, .06, .08), (0, -.82, -.02)), ((1.5, .05, .08), (0, .55, -.02)))])
D5 = P(76) - 2.2
@shot(D4, D5, fi=.8, fo=1.2)
def lit(t, d, T):
    """One window in a great many."""
    s = G.st; g = lambda x: x - D4; I, K = [], []; r = np.random.default_rng(2)
    for i in range(-13, 14):
        for j in range(-7, 9): on = i == 0 and j == 0; I.append(Tr(i * 3., j * 3.2, 0)); K.append((*([r.uniform(.90, 1.06)] * 3), float(on)))
    q = sss(-1.5, d + 1, t); h = mix(5.2, 47, q ** 1.35); s.begin((mix(1.4, 8, q), mix(-.5, -3, q), h), (mix(.1, 2, q), mix(.1, 1., q), 0), fov=38, near=.1, far=300, sun=(-.4, .5, .7), sunc=(.10, .13, .19), amb=((.040, .052, .080), (.012, .014, .02)), fogc=(.004, .006, .011), lights=[dict(p=(0, .3, 1.2), c=(1., .66, .32), k=.55)]); m = G('cel', cell); m.ivb = None; m.va = {}; s.add(m.instances(I, K), surf='void surf(inout Surf s){ s.alb*=(.8+.35*fbm(vP.xy*1.7))*mix(1.,vI.x,.25); }', cast=False); w = G('win', lambda: moved(plane(1.5, 1.9), Tr(0, .1, -.03) @ R('x', 90))); w.ivb = None; w.va = {}; s.add(w.instances(I, K), surf='void surf(inout Surf s){ s.alb=vec3(.01); s.ao=0.; vec2 u=vUV; float cu=smoothstep(.30,.0,min(u.x,1.-u.x)); float f=.5+.5*sin(u.x*70.+2.*sin(u.y*3.)); vec3 lit=vec3(1.,.66,.34)*(1.25-.35*u.y)*(1.-.45*cu*f)*(.9+.2*vn(vL.xy*2.)); vec3 V=normalize(uEye-vP); vec3 off=vec3(.018,.025,.040)*(.5+1.1*pow(1.-u.y,1.5))*vI.y+vec3(.03,.032,.035)*cu*(.4+.6*f)*.5; s.emi=mix(off,lit*1.15,vI.w); }', cast=False)
    o = crowd().m[4]; s.add(o.stand(), Tr(-.22 + .04 * math.sin(t * .4), -1.36, .012) @ R('y', 150 + 8 * math.sin(t * .3)) @ S(1, 1, .02), surf='void surf(inout Surf s){ if(vP.y<-.78||abs(vP.x)>.72) discard; s.alb=vec3(0); s.ao=0.; s.emi=vec3(.055,.030,.014); }', cast=False); return s.finish(exp=1.25, bloom=.5, th=.55, seed=int(T * 24))

# ---------------------------------------------------------------- someone who thinks that he stopped calling
def phone():
    b, dk = (.44, .42, .37), (.36, .345, .30); g = [moved(rbox(.205, .245, .050, r=.014, n=4, col=b), Tr(0, 0, .025)), moved(rbox(.100, .150, .012, r=.005, n=2, col=dk), Tr(.042, -.018, .052)), moved(rbox(.060, .030, .030, r=.006, n=2, col=dk), Tr(-.062, .088, .055)), moved(rbox(.060, .030, .030, r=.006, n=2, col=dk), Tr(-.062, -.088, .055)), moved(rbox(.030, .022, .003, r=.002, n=1, col=(.62, .60, .54)), Tr(.042, .092, .051))]
    for i in range(3):
        for j in range(4): g.append(moved(rbox(.021, .017, .009, r=.004, n=2, col=(.60, .58, .52)), Tr(.015 + i * .027, .032 - j * .027, .060)))
    h = np.array([[-.062, y, .085 + .020 * math.cos(y / .105 * math.pi / 2) ** .7] for y in np.linspace(-.1049, .1049, 30)]); g += [moved(tube(h, .0155, 14, col=b), np.eye(4)), *[moved(lathe([(0, -.022), (.024, -.022), (.029, -.012), (.029, .004), (.022, .014), (0, .016)], 32, col=b), Tr(-.062, y, .080) @ R('x', 90)) for y in (-.098, .098)]]
    c = smooth(np.array([[-.062, -.122, .078], [-.066, -.20, .07], [-.055, -.36, .045], [-.012, -.455, .035], [.032, -.38, .030], [.040, -.24, .028], [.038, -.118, .028]]), .002, 4); L_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; n = int(L_[-1] / .0068 * 12); q = np.linspace(0, L_[-1], n); C_ = np.stack([np.interp(q, L_, c[:, k]) for k in range(3)], -1); tn = np.gradient(C_, axis=0); tn /= np.linalg.norm(tn, axis=1, keepdims=True); u = np.cross(tn, (0, 0, 1.)); u /= np.linalg.norm(u, axis=1, keepdims=True); w = np.cross(tn, u); an = np.arange(n) / 12 * 2 * math.pi; rr = np.interp(q, [0, .02, L_[-1] - .02, L_[-1]], [.001, .0085, .0085, .001])[:, None]; g.append(tube(C_ + rr * (u * np.cos(an)[:, None] + w * np.sin(an)[:, None]), .0021, 6, col=b)); return join(*g)
def gobo():
    """The shape of a window, for the sun to come through."""
    z = 1.35; return join(moved(box(9, 6, .02), Tr(-5.0, 0, z)), moved(box(9, 6, .02), Tr(5.0, 0, z)), moved(box(1.1, 4, .02), Tr(0, 2.6, z)), moved(box(1.1, 4, .02), Tr(0, -2.65, z)), moved(box(.045, 2, .02), Tr(0, 0, z)), moved(box(1.1, .045, .02), Tr(0, .10, z)))
D6 = P(77) - .5
@shot(D5, D6, fi=1.2, fo=1.0)
def calling(t, d, T):
    """A telephone, and the light going round it for years."""
    s = G.st; u = t / d; ph = .20 + 3.9 * (u ** 1.35); f = ph % 1; day_ = math.sin(math.pi * clamp((f - .08) / .84)) ** .6 if .08 < f < .92 else 0.; az = mix(-48, 48, f); e = path([(0, .52, -.05, 1.15), (d * .55, .02, -.02, .74), (d, -.30, .06, .62)], t); l = path([(0, .10, -.07, 0), (d * .55, .02, -.04, .03), (d, -.02, .0, .04)], t); el = 14 + 30 * math.sin(math.pi * f); sd = norm(np.array([math.sin(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(el)), math.cos(math.radians(az)) * math.cos(math.radians(el))])); w = ss(0, .45, day_); col_ = mix(np.array([2.6, 1.3, .6]), np.array([2.3, 2.1, 1.75]), w); s.begin(e, l, fov=34, near=.02, far=20, sun=sd, sunc=tuple(col_ * day_), shadow=((0, -.05, .15), 1.15), bias=.004, soft=2.6, amb=tuple(tuple(q * (.35 + .65 * day_) for q in c) for c in ((.20, .23, .30), (.11, .115, .13))), fogc=(.01, .01, .012)); s.add(G('gobo', gobo), Tr(1.35 * math.tan(math.radians(az)) + mix(.62, -.62, f), 1.35 * math.tan(math.radians(el)) / math.cos(math.radians(az)) - .02, 0), show=False); s.add(G('phw', lambda: moved(plane(6, 5, col=(.30, .315, .30)), R('x', 90))), surf='void surf(inout Surf s){ vec2 q=vP.xy; float st=smoothstep(.46,.5,abs(fract(q.x*9.)-.5)); s.alb*=(.90+.14*fbm(q*3.))*(1.-.10*st); float f=fbm(q*260.); s.n=normalize(s.n+vec3(f-.5,0.,0.)*.10); }'); s.add(G('phn', phone), surf='void surf(inout Surf s){ s.spec=.35; s.gloss=34.; s.alb*=.94+.08*fbm(vP.xy*60.); }'); return s.finish(exp=.95, bloom=.14, dof=(float(np.linalg.norm(e - np.array(l))), .5, 11), seed=int(T * 24))

# ---------------------------------------------------------------- a few things they should know
E2, E3 = at(77, 'That', 1) - .4, at(77, 'That', 2) - .4; E4 = max(at(77, 'six') - .25, E3 + 2.6)
@shot(D6, E2, fi=.8, fo=.5)
def quiet(t, d, T):
    """The beach on Sunday, from high up, with one person on it."""
    s = G.st; L, ex = beachlight(11.6, .15); h = mix(34, 26, t / d); s.begin((mix(-9, 1, t / d), h, 8.5), (mix(-8, 2, t / d), 0, 2.5), fov=40, near=1, far=4000, shadow=((0, 0, 4), 30), soft=1.4, bias=.04, time=t * 1.0 + 7, cloud=.7, roll=mix(-10, 4, t / d), **L); G.beach.add(tide=-.12, chop=1., ridges=False); G.man.add(1.5, 5.4, 200, 0, stand=True, y=float(sandh(1.5, 5.4))); return s.finish(exp=ex * .95, bloom=.1, seed=int(T * 24))
@shot(E2, E3, fi=.5, fo=.5)
def hello(t, d, T):
    """People coming the other way."""
    s = G.st; L, ex = beachlight(20.6, .0); x = -4 + 1.0 * t; z = 6.6; s.begin((x - 2.5, 1.62, z + .95 - .2 * t / d), (x + 5, 1.35, z - .6), fov=40, near=.1, far=9000, shadow=((x + 2, .5, z), 10), soft=1.5, bias=.015, fog=(.001, 60, 0, 1), time=t + 50, cloud=.9, **{**L, 'sun': norm(np.array([.55, .24, -.62]))}); G.beach.add(tide=-.14); G.man.add(x, z, 90, x + 40, y=float(sandh(x, z)), shoulder=True); c = crowd(); [c.add(i, x0 - 1.15 * t, z0, -90 + dy, 60 + 1.15 * t + i * .3, y=float(sandh(x0 - 1.15 * t, z0)), sc=k) for i, x0, z0, k, dy in ((1, 4.4, 5.35, .96, 0), (4, 5.0, 4.75, 1.02, 0), (2, 12.4, 7.9, 1., 0), (3, 17.5, 5.2, .97, 0))]; return s.finish(exp=ex, bloom=.18, dof=(4.2, .7, 9), seed=int(T * 24))
@shot(E3, E4, fi=.4, fo=.4)
def evening(t, d, T):
    """Long, and light."""
    s = G.st; h = mix(20.7, 22.5, t / d); L, ex = beachlight(h, 0.); s.begin((mix(-3, 3, t / d), .55, 13.), (mix(-8, -3, t / d), 1.6, -20), fov=48, near=.2, far=9000, fog=(.0008, 60, 0, 1), time=t * 5, cloud=1.1, **L); G.beach.add(tide=.0, chop=1.); return s.finish(exp=ex * 1.05, bloom=.25, seed=int(T * 24))
F0 = P(78) - .7
@shot(E4, F0, fi=.5, fo=.9)
def sawhimoff(t, d, T): a = math.radians(mix(24, -6, sss(-1, d + 1, t))); r = 5.4; return cemetery(t + 60, 18.6, 1., (-.62, .20, -.55), True, (0, 1.0, .1), (math.sin(a) * r, 1.05, math.cos(a) * r), 36, seed=int(T * 24), expo=.85, dof=(4.4, 1.1, 9))

# ---------------------------------------------------------------- it would only take one person
F1 = P(79) - 1.6
@shot(F0, F1, fi=.9, fo=1.)
def onefile(t, d, T):
    """A pattern on file, and the half of it that is missing."""
    s = G.st; g = lambda x: x - F0; o = ss(g(at(78, 'one')) - .3, g(at(78, 'one')) + 1.5, t); r = path([(0, 1.5), (d, 2.6)], t)[0]; s.begin((r * .5, .15, r), (-.30 - .14 * t / d, 0, .15 + .07 * t / d), fov=36, near=.05, far=30, roll=24, **VOID); n = 56; r_ = np.random.default_rng(14); I, K = [], []; J, Q = [], []; a = np.arange(-n // 2, n // 2) * math.radians(34.3) + t * .35; y = np.arange(-n // 2, n // 2) * .058
    for i in range(n):
        b = r_.integers(0, 4); w = (.55, .72, .42, .85)[b]; p = np.array([math.cos(a[i]) * .22, y[i], math.sin(a[i]) * .22]); q = np.array([math.cos(a[i] + 2.45) * .22, y[i], math.sin(a[i] + 2.45) * .22]); m = p * .52 + q * .48
        for u, v, k, c in ((p, m, 1., (.60, .74, .84)), (q, m, .055 + .95 * o * ss(0, 1, o * 2 - abs(y[i]) * .5), (1., .72, .42))):
            dv = v - u; L_ = np.linalg.norm(dv); z_ = dv / L_; x_ = np.cross((0, 1, 0), z_); x_ /= np.linalg.norm(x_); y_ = np.cross(z_, x_); M = np.eye(4); M[:3, 0] = x_ * .012; M[:3, 1] = y_ * .012; M[:3, 2] = z_ * L_ / 2; M[:3, 3] = (u + v) / 2; I.append(M); K.append((*c, .62 * w * k))
            for sub in range(4): an = (a[i] if u is p else a[i] + 2.45) + sub / 4 * math.radians(34.3); S_ = np.eye(4) * .0155; S_[3, 3] = 1; S_[:3, 3] = (math.cos(an) * .22, y[i] + sub / 4 * .058, math.sin(an) * .22); J.append(S_); Q.append((*c, .85 * k))
    b1 = G('hbx', lambda: box(2, 2, 2, col=(1, 1, 1))); b2 = G('hbl', lambda: lathe([(math.sin(q), -math.cos(q)) for q in np.linspace(0, math.pi, 9)], 12, col=(1, 1, 1)))
    for b_, i_, k_ in ((b1, I, K), (b2, J, Q)): b_.va = {}; b_.ivb = None; s.add(b_.instances(i_, k_), surf='void surf(inout Surf s){ vec3 V=normalize(uEye-vP); float r=pow(1.-min(abs(dot(V,s.n)),1.),1.5); s.alb=vec3(0); s.ao=0.; s.emi=vI.rgb*vI.a*(.35+.9*r); }', blend='add', cast=False)
    im = s.finish(exp=1.2, bloom=.6, th=.35, dof=(r * 1.1, .55, 8), seed=int(T * 24)); k = Ink(); x = 130
    for i, (l, v, w) in enumerate((('Case', 'open', 'open'), ('DNA profile', 'held in Sligo', 'D'), ('Name', '—', 'one'))): q = ss(g(at(78, w)) - .1, g(at(78, w)) + .7, t); k.text(l, x, 420 + i * 62, 'sans', 30, DIM, q); k.text(v, x + 250, 420 + i * 62, 'sansm', 30, INK, q)
    q = ss(g(at(78, 'one')) + .5, g(at(78, 'one')) + 1.5, t); k.text('Sligo Garda Station', x, 690, 'sans', 27, DIM, q); k.text('+353 71 915 7000', x + 330, 690, 'mono', 27, INK, q); k.text('Garda Confidential Line', x, 738, 'sans', 27, DIM, q); k.text('1800 666 111', x + 330, 738, 'mono', 27, INK, q); return k.over(im, .5)

# ---------------------------------------------------------------- thirteen times
F2 = P(80) - .8
@shot(F1, F2, fi=1.0, fo=1.)
def thirteen(t, d, T):
    """All thirteen of him, one behind another."""
    s = G.st; g = lambda x: x - F1; q0 = g(at(79, 'full')) - .1; q1 = g(at(79, 'empty')) + .8; f = 13. - (t - q0) / (q1 - q0) * 13.4; gn = g(at(79, 'got')) - .1; gp = 1.55; cx = path([(0, 12.2 * gp), (q0, 10.6 * gp), (q1, 3.2 * gp), (gn + 1.6, 1.4 * gp), (d, .1)], t)[0]; r = path([(0, 4.4), (q0, 5.4), (q1, 8.6), (gn + 1.6, 8.4), (d, 6.2)], t)[0]; e = (cx - 2.4, path([(0, 1.25), (q1, 1.9), (d, 1.5)], t)[0], r); l = (cx - .3, .86, 0); s.begin(e, l, fov=38, near=.1, far=90, shadow=((cx + .5, .8, 0), min(12, 4.6 + r * .55)), bias=.01, soft=2., lights=[dict(p=(f * gp, 2.3, 1.3), c=(1., .9, .75), k=1.3 * ss(q0 - 1, q0, t) * (1 - ss(q1, q1 + 1, t)))], sun=(-.45, .72, .50), sunc=(.72, .78, .92), amb=((.055, .065, .085), (.03, .032, .036)), fogc=(.006, .007, .010), fog=(.035, 9, 0, 0)); s.add(G('thf', lambda: plane(140, 60, col=(.075, .08, .088))), surf='void surf(inout Surf s){ s.alb*=.8+.4*fbm(vP.xz*2.); }')
    def rank():
        o = []
        for i in range(13): m = copy.copy(G.man); m.f = copy.copy(G.man.f); m.f.mesh = Mesh(m.f.P[0], m.f.F, n=m.f.N[0]); m.f.mesh.a[:, 6:9] = G.man.f.mesh.a[:, 6:9]; o.append(m)
        return o
    for i in range(13):
        k = i > f; go = gn + .1 + (12 - i) * .13; vis = 1 - ss(go, go + .5, t) if t > gn and i else 1.
        if vis <= .02: continue
        G('rank', rank)[i].add(i * gp, 0, -90, .9 * t + i * .37, purple=None if (t > gn + .2 and i == 0) else 'empty' if k else 'full', t=t + i * .7, flat=.22 if k else 1.)
    return s.finish(exp=1.35, bloom=.15, seed=int(T * 24))

# ---------------------------------------------------------------- what he left
CRED = [('Written from', 'Rosita Boland, The Irish Times · An Garda Síochána', 'Locate International'), ('Maps and terrain', '© OpenStreetMap contributors (ODbL)', 'AWS Terrain Tiles, Mapzen'), ('Figures, objects, sound', 'MakeHuman · FreePats', 'University of Iowa Electronic Music Studios'), ('Narration', 'A synthetic voice', '')]
@shot(F2, END, fi=1.0, fo=2.6)
def left(t, d, T):
    """A shadow, a line of footprints, and the people who met him."""
    s = G.st; g = lambda x: x - F2; ln = g(E(81)); h = 21.0 + 1.25 * ss(0, ln + 8, t); L, ex = beachlight(h, .0); x = -7.5 + 1.02 * t; zp = 6.2; e = path([(0, -9.5, 1.5, 11.6), (ln * .55, 1.4, 1.35, 10.6), (ln + 1, 5.6, 1.9, 11.6), (d, 7.4, 2.6, 13.5)], t); l = path([(0, -4.4, .62, 4.5), (ln * .55, 4.6, .7, 4.0), (ln + 1, 7.5, 1.5, 0), (d, 8.0, 4.9, -10.)], t); pth = G('lf_p', lambda: np.array([[-20 + .1 * i, zp + .14 * math.sin((-20 + .1 * i) * .6)] for i in range(900)])); tx = s.texture('lf_f', feet(pth, x + 20., -12., -12., 32., 32., 2048), new=True); s.begin(e, l, fov=40, near=.1, far=9000, shadow=((l[0], .5, 5.5), 15), soft=1.6, bias=.018, fog=(.0010, 60, 0, 1), time=t + 140, cloud=1., **{**L, 'sun': norm(np.array([-.22, max(.10, L['sun'][1]) + .06, -.80]))}); G.beach.add(tide=-.12, foot=(tx, (-12., -12., 32., 32.))); z = zp + .14 * math.sin(x * .6)
    if x < 26: G.man.add(x, z, 90, x + 40, y=float(sandh(x, z)), show=False, shoulder=True)
    c = crowd(); [c.add(i, xx, zz, -90 + 30 * ss(-2.6, -.2, x - xx) * sg, 90 - xx + i * .2, y=float(sandh(xx, zz)), sc=k) for i, x0, zz, k, v, sg in ((1, 4.6, 5.0, .96, .80, 1), (4, 5.3, 4.5, 1.02, .80, 1), (2, 15.5, 7.6, 1., .72, -1), (0, 27., 5.0, .97, .62, 1), (3, 28, 4.6, 1.02, .62, 1)) for xx in (x0 - v * t,)]
    im = s.finish(exp=ex, bloom=.18, seed=int(T * 24)); q = ss(ln + 1.6, ln + 4.4, t); im = (im * (1 - .62 * q)).astype(np.uint8); k = Ink(); t1 = ln + 2.4; off = t1 + 7.2; LL = ['THE MAN WHO', 'ERASED HIMSELF']; z_ = 58; tr = .34; r = np.random.default_rng(3); fo = font('sansl', z_)
    for i, ll_ in enumerate(LL):
        xx = W / 2 - width(ll_, 'sansl', z_, tr) / 2
        for ch in ll_: dl = r.uniform(0, 1.9); k.text(ch, xx, H * .40 + i * 96, 'sansl', z_, INK, ss(t1 + dl, t1 + dl + .9, t) * (1 - ss(off, off + 1.0, t))); xx += fo.measureText(ch) + tr * z_
    c0 = off + .9
    for i, (a, b, b2) in enumerate(CRED): y = H * .165 + i * 132; o = ss(c0 + i * .25, c0 + 1. + i * .25, t); k.text(a, W / 2 - 36, y, 'sans', 27, (.72, .72, .71), o, 'r'); k.text(b, W / 2 + 36, y, 'sansm', 29, INK, o); k.text(b2, W / 2 + 36, y + 44, 'sansm', 29, INK, o)
    return k.over(im, .25)
