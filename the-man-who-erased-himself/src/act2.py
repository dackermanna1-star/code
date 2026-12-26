"""Saturday: letters nobody saw, and thirteen walks."""
from base import *
from act1 import keys_, BRASS, WOOD
# ---------------------------------------------------------------- morning, and the way to the post office
S0 = P(18) - 3.4; S1 = at(18, 'buys') - .35
@shot(S0, S1 + .5, fi=1.4)
def saturday(t, d, T):
    s = G.st; tw = G.town; L, ex = light(9.6); p, D_ = route('foot_post'); k = clamp((T - P(18) + .2) / (S1 - P(18))); m = G('fp', lambda: ribbon(smooth(p, 1.5, 5), 2.2, .5)); hd = np.array([np.interp(k * D_[-1], D_, p[:, i]) for i in (0, 1)]); e = path([(0, -260, 420, 330), (3.2, -120, 300, 260), (d, 60, 92, 215)], t); l = path([(0, 60, 0, -40), (3.2, 30, 0, 20), (d, 30, 0, 74)], t)
    s.begin(e, l, fov=34, near=2, far=6000, shadow=((l[0], 0, l[2]), 420 if t < 3.2 else 260), soft=1.1, bias=.5, fog=(.0011, 200, 0, 1), time=t, **L); tw.add(); s.add(m, surf=LINE, cast=False, uUpto=float(k * D_[-1]), uFrom=0., uGlow2=1.8, uCol=(1., .97, .9)); im = s.finish(exp=ex * .50, seed=int(T * 24)); q = Ink(); pin(q, s, (40, 9, 88), 'Post office', '', ss(d - 2.6, d - 1.6, t), 170); im = q.over(im, .5); return day(im, 'SATURDAY', '13 June 2009', t, .4, 4.4)

# ---------------------------------------------------------------- stamps
def stamp_tex(kind=0):
    w, h = 720, 860; k = Ink(w, h); r = 21; k.rect(r, r, w - 2 * r, h - 2 * r, (.90, .885, .84)); c = k.c; p = skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear)
    for i in range(17): c.drawCircle(r + i * (w - 2 * r) / 16, r, 14, p); c.drawCircle(r + i * (w - 2 * r) / 16, h - r, 14, p)
    for i in range(21): c.drawCircle(r, r + i * (h - 2 * r) / 20, 14, p); c.drawCircle(w - r, r + i * (h - 2 * r) / 20, 14, p)
    x0, y0, x1, y1 = 74, 78, w - 74, h - 78; c.save(); c.clipRect(skia.Rect.MakeLTRB(x0, y0, x1, y1)); k.rect(x0, y0, x1 - x0, y1 - y0, (.30, .39, .41)); g = np.random.default_rng(4); xs = np.linspace(x0, x1, 80)
    for i, (y, a, cc) in enumerate(((430, 30, (.25, .33, .35)), (500, 36, (.19, .26, .28)))): yy = y + a * np.sin(xs * .008 + i * 2) + a * .4 * np.sin(xs * .021 + i); yy = np.where((xs > 330) & (xs < 560) & (i == 0), np.minimum(yy, 380 + np.maximum(0, np.abs(xs - 445) - 70) * 1.1), yy); k.poly([(x0, y1)] + list(zip(xs, yy)) + [(x1, y1)], cc)
    for j in range(17): y = 560 + j * 15 + j * j * .18; k.line([(x, y + 3.2 * math.sin(x * .03 + j * 1.3)) for x in np.arange(x0, x1, 8)], 1.5 + j * .10, (.55, .64, .64), .55)
    for bx, by, z in ((250, 262, 40), (330, 215, 26), (200, 320, 19)): k.line([(bx - z, by + z * .16), (bx - z * .5, by - z * .28), (bx, by + z * .1), (bx + z * .5, by - z * .28), (bx + z, by + z * .16)], z * .11, (.92, .91, .87), .95)
    k.text('ÉIRE', x0 + 26, y1 - 30, 'sansm', 60, (.94, .93, .89), 1, tr=.1); k.text('82c', x1 - 24, y0 + 78, 'sansb', 74, (.94, .93, .89), 1, 'r'); c.restore(); return k.a
def air_tex():
    k = Ink(1000, 420); k.rect(8, 8, 984, 404, (.10, .20, .36), 1, r=16); k.rect(30, 30, 940, 360, (.9, .9, .87), 1, 4, r=8); k.text('AERPHOST', 500, 190, 'sansb', 118, (.93, .93, .9), 1, 'c', tr=.10); k.text('PAR AVION', 500, 325, 'sansb', 98, (.93, .93, .9), 1, 'c', tr=.12); return k.a
CARDS = 'uniform sampler2D tPap; uniform float uGhost; void surf(inout Surf s){ vec2 u=vUV; vec4 t=texture(tPap,vec2(gl_FrontFacing?u.x:1.-u.x,u.y)); if(t.a<.5) discard; vec3 c=pow(t.rgb,vec3(2.2)); if(!gl_FrontFacing) c=vec3(.52,.50,.44)*(.9+.2*fbm(vUV*30.)); if(uGhost>0.&&h21(floor(gl_FragCoord.xy*.5)+floor(uTime*12.))<uGhost) discard; s.alb=c*vI.rgb; s.trans=.35; s.n=normalize(s.n+vec3(vn(vUV*400.)-.5,vn(vUV*400.+9.)-.5,0)*.06); s.spec=.06; s.gloss=20.; }'
def sheet(w, h, bend=0., n=14):
    """An upright piece of paper, slightly curled; uv origin at the top left."""
    X_, Y_ = np.meshgrid(np.linspace(-1, 1, n), np.linspace(1, -1, n)); z = bend * (X_ ** 2 - .5) * w; i = np.arange(n * n).reshape(n, n); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); return Mesh(np.stack([X_ * w / 2, Y_ * h / 2, z], -1).reshape(-1, 3), np.r_[np.c_[a, d, c], np.c_[a, c, b]], uv=np.stack([X_ * .5 + .5, .5 - Y_ * .5], -1).reshape(-1, 2))
@shot(S1, P(19) - .5, fi=.5, fo=.6)
def stamps(t, d, T):
    """Eight stamps, or ten."""
    s = G.st; g = lambda x: x - S1; tx = s.texture('stamp', G('stt', stamp_tex)); ax = s.texture('air', G('airt', air_tex)); m = G('stm', lambda: sheet(.72, .86, .10)); a_ = G('airm', lambda: sheet(1.0, .42, .06)); x = path([(0, -.6), (g(at(18, 'Or')), 5.4), (g(E(18)) - 3.2, 7.2), (d, 9.2)], t)[0]
    e = (x + .5, .35 + .1 * math.sin(t * .3), 4.3 - .9 * sss(g(at(18, 'airmail')) - 1.6, d, t)); s.begin(e, (x - .1, .0, 0), fov=33, near=.1, far=40, sun=(-.55, .5, .75), sunc=(2.0, 1.85, 1.6), shadow=((x, 0, -.4), 4.6), bias=.006, soft=2.5, amb=((.20, .24, .30), (.05, .05, .06)), fogc=(.012, .014, .017))
    for i in range(10):
        r = np.random.default_rng(i + 11); f = r.uniform(.25, .45, 3); ph = r.uniform(0, 6, 3); gh = 0. if i < 8 else mix(.25, .72, .5 + .5 * math.sin(t * 1.7 + i * 2)) if t > g(at(18, 'Or')) - .8 else .82
        M = Tr(i * .98 - .1, .10 * math.sin(t * f[0] + ph[0]) + r.uniform(-.14, .14), r.uniform(-.25, .25)) @ R('y', 13 * math.sin(t * f[1] + ph[1])) @ R('x', 9 * math.sin(t * f[2] + ph[2])) @ R('z', r.uniform(-7, 7) + 2 * math.sin(t * .4 + i)); s.add(m, M, surf=CARDS, tex={'tPap': tx}, uGhost=float(gh), cast=i < 8)
    ta = g(at(18, 'airmail')) - .7
    for j in range(5):
        k = ss(ta + j * .28, ta + 1.7 + j * .28, t); y = mix(2.4, (-.5, .52, -.1, .35, -.62)[j], k); s.add(a_, Tr(x + (-.95, .55, 1.35, -1.9, .1)[j] * .9 + .03 * t, y - .015 * t, (1.0, .75, .3, .3, .6)[j]) @ R('z', (-9, 7, -4, 12, 3)[j] + 24 * (1 - k)) @ R('y', 14 * math.sin(t * .5 + j)) @ R('x', 30 * (1 - k)), surf=CARDS, tex={'tPap': ax}, uGhost=0.) if k > 0 else None
    s.add(G('stw', lambda: moved(plane(60, 30, col=(.035, .042, .048)), Tr(0, 0, -1.6) @ R('x', 90)))); im = s.finish(exp=1.1, bloom=.12, dof=(e[2], 3.2, 12), seed=int(T * 24)); return source(im, 'Accounts differ: eight stamps, or ten.  Irish Times, 2019 and 2023', t, d)

# ---------------------------------------------------------------- from inside a letterbox
ENV = 'uniform sampler2D tPap; void surf(inout Surf s){ s.alb*=.92+.14*fbm(vL.xz*26.); float a=abs(vL.x)*.62+vL.z; float f=smoothstep(.004,.0,abs(vL.z+.055-(.10-abs(vL.x)*.75))); s.alb*=1.-.22*f*step(0.,vL.y); }'
OUTS = 'uniform float uPass; void surf(inout Surf s){ vec2 q=vP.xy; float a=0.; for(int i=0;i<3;i++){ float c=-6.+mod(uTime*(1.1+.35*float(i))+float(i)*4.7,12.); a=max(a,(1.-smoothstep(.30,.55,abs(q.x-c)))*smoothstep(-1.,.3,q.y+3.)); } s.alb=vec3(0); s.ao=0.; s.emi=vec3(1.05,1.16,1.3)*mix(2.6,.35,a*.85)*(.8+.4*fbm(q*.8)); }'
@shot(P(19) - .5, at(19, 'There', 1) - .15, fi=.7, fo=.25)
def inside(t, d, T):
    s = G.st; rng = np.random.default_rng(6); sw = math.sin(t * .37); sun = (.10 + .16 * sw, .92, .52); e = path([(0, .30, -.22, -.66), (d, -.24, -.10, -.62)], t); l = path([(0, .02, -.16, .4), (d, .02, -.13, .4)], t); s.begin(e, l, fov=62, near=.02, far=30, sun=sun, sunc=(5.2, 4.8, 4.2), shadow=((0, -.1, 0), 1.25), bias=.004, soft=1.6, amb=((.030, .036, .042), (.016, .017, .019)), fogc=(0, 0, 0))
    def body():
        c = (.10, .16, .12); g = [moved(box(1.6, .62, .03, col=c), Tr(0, .57, .5)), moved(box(1.6, 1.1, .03, col=c), Tr(0, -.40, .5)), moved(box(.52, .12, .03, col=c), Tr(-.53, .205, .5)), moved(box(.52, .12, .03, col=c), Tr(.53, .205, .5)), moved(box(.03, 1.8, 1.4, col=c), Tr(-.62, 0, -.2)), moved(box(.03, 1.8, 1.4, col=c), Tr(.62, 0, -.2)), moved(box(1.6, .03, 1.4, col=c), Tr(0, .84, -.2)), moved(box(1.6, .03, 1.4, col=c), Tr(0, -.74, -.2)), moved(box(1.6, 1.8, .03, col=c), Tr(0, 0, -.9))]; return join(*g)
    s.add(G('lbox', body), surf='void surf(inout Surf s){ float r=fbm(vP.xy*9.+vP.z*7.); s.alb*=.7+.6*r; s.alb=mix(s.alb,vec3(.16,.09,.05),smoothstep(.60,.72,r)*.6); s.spec=.1; }'); s.add(G('lout', lambda: moved(plane(14, 9), Tr(0, .6, 3.4) @ R('x', 90))), surf=OUTS, cast=False, uTime=t * 1.)
    def env():
        I = []; C_ = []
        for i in range(70): I.append(Tr(rng.uniform(-.42, .42), -.72 + i * .0034 + rng.uniform(0, .02), rng.uniform(-.5, .36)) @ R('y', rng.uniform(0, 360)) @ R('x', rng.normal(0, 7)) @ R('z', rng.normal(0, 7))); v = rng.uniform(.6, .95); C_.append((v, v * rng.uniform(.95, 1), v * rng.uniform(.82, 1), 1))
        return rbox(.22, .006, .11, r=.0025, n=1, col=(.80, .79, .75)).instances(I, C_)
    s.add(G('lenv', env), surf=ENV)
    for i in range(46): z = .49 - i * .0098; y = .20 - (.5 - z) * sun[1] / sun[2]; x = -(.5 - z) * sun[0] / sun[2]; s.add(G('lsh', lambda: plane(.54, .12)), Tr(x, y, z) @ R('x', 90), surf='uniform float uK; void surf(inout Surf s){ vec2 e=smoothstep(vec2(0),vec2(.12,.35),vUV)*smoothstep(vec2(0),vec2(.12,.35),1.-vUV); s.alb=vec3(0); s.ao=0.; float m=.5+.9*fbm(vP.xy*7.+uTime*.12+vP.z*5.); s.emi=vec3(.9,.95,1.)*uK*e.x*e.y*m; }', blend='add', cast=False, uK=.034 * (1 - i / 60), uTime=t)
    return s.finish(exp=1.15, bloom=.55, th=.9, seed=int(T * 24), dof=(1.1, 2.0, 10))

# ---------------------------------------------------------------- the camera that was there, and the box that had none
class Crowd:
    """Other people: the same figure in other coats."""
    def __init__(s, st, n=6): s.st = st; s.m = [Figure('other' if i % 2 else 'runner', [((.5, .4, .34), a, b, c)][0]) for i, (a, b, c) in enumerate([tuple(tuple(v * .62 for v in q) for q in o) for o in [((.30, .29, .27), (.09, .09, .1), (.1, .08, .06)), ((.13, .15, .18), (.16, .15, .13), (.2, .17, .12)), ((.17, .16, .15), (.08, .08, .10), (.07, .05, .04)), ((.10, .10, .11), (.10, .11, .15), (.24, .22, .2)), ((.22, .20, .17), (.07, .07, .08), (.13, .1, .08)), ((.27, .30, .32), (.12, .11, .13), (.05, .04, .04))]][:n])]
    def add(s, i, x, z, yaw, dist=None, y=0., sc=1., cast=True, show=True, rest=0.): f = s.m[i % len(s.m)]; s.st.add(f.stand() if dist is None or rest == 1 else f.at(dist, rest), Tr(x, y, z) @ R('y', yaw) @ S(sc), cast=cast, show=show)
crowd = lambda: G('crowd', lambda: Crowd(G.st))
U0 = at(19, 'There', 2) - .2
@shot(at(19, 'There', 1) - .15, U0)
def indoors(t, d, T):
    s = G.st; q = math.floor(t * 8) / 8; s.begin((3.7, 3.0, 4.6), (.3, .85, .4), fov=56, near=.1, far=60, sun=(.3, .9, .5), sunc=(.9, .9, .9), shadow=((0, 0, 1), 7), bias=.02, soft=4, amb=((.62, .64, .66), (.3, .3, .3)), fogc=(.4, .4, .4))
    def room():
        g = [moved(box(12, 3.4, .2, col=(.52, .52, .50)), Tr(0, 1.7, -.1)), moved(box(.2, 3.4, 12, col=(.46, .46, .45)), Tr(-4.2, 1.7, 5)), moved(box(12, .16, .04, col=(.2, .2, .2)), Tr(0, .08, .02)), moved(box(3.0, 1.1, .7, col=(.30, .29, .27)), Tr(-2.6, .55, .35)), moved(box(3.0, .05, .8, col=(.12, .12, .12)), Tr(-2.6, 1.12, .38)), moved(box(3., 1.3, .03, col=(.42, .45, .46)), Tr(-2.6, 1.8, .35))]
        for x in (.55, 1.45): g += [moved(rbox(.74, 1.0, .10, r=.02, col=(.16, .19, .18)), Tr(x, 1.25, .04)), moved(box(.5, .075, .02, col=(.01, .01, .01)), Tr(x, 1.42, .10)), moved(box(.56, .02, .05, col=(.6, .6, .58)), Tr(x, 1.48, .11)), moved(box(.46, .2, .012, col=(.7, .7, .68)), Tr(x, 1.12, .095))]
        return join(*g)
    s.add(G('proom', room)); s.add(G('pfl', lambda: moved(plane(16, 14, col=(.36, .36, .355)), Tr(0, 0, 5))), surf=TILE, uTile=.5, uGrout=(.7, .7, .7)); c = crowd(); c.add(0, -2.2, 1.5, 180); c.add(1, -2.0, 2.4, 172); c.add(4, -2.35, 3.3, 185); x = -4.2 + q * 1.1; c.add(2, x + 1.6, 2.1, 90, q * 1.1)
    return stamp(zoom(cctv(s.finish(exp=.8, grain=0.), '', '', t, keep=False, seed=9), 1.02 + .10 * t / d, .62, .45), 'CAM 01  LETTER BOXES', 'SAT 13-06-2009  ' + clk(10, 52, 3 + q))
def pillar():
    g = (.055, .125, .085); b = lathe([(0, 0), (.27, 0), (.27, .10), (.25, .12), (.235, .16), (.235, 1.22), (.25, 1.24), (.285, 1.27), (.295, 1.31), (.285, 1.35), (.24, 1.41), (.15, 1.46), (.05, 1.49), (0, 1.495)], 72, col=g); k = join(lathe([(0, 0), (.275, 0), (.275, .12), (.255, .135), (0, .135)], 72, col=(.02, .02, .022)))
    y = np.linspace(-.42, .42, 18); arc = lambda r, h: join(*[moved(box(.018, h, .02, col=(.02, .025, .022)), R('y', math.degrees(a)) @ Tr(0, 0, r)) for a in np.linspace(-.42, .42, 40)]); door = tube([[math.sin(a) * .238, h, math.cos(a) * .238] for a, h in [(v, .28) for v in np.linspace(-.6, .6, 14)] + [(.6, h) for h in np.linspace(.3, .86, 10)] + [(v, .88) for v in np.linspace(.6, -.6, 14)] + [(-.6, h) for h in np.linspace(.86, .3, 10)] + [(-.6, .28)]], .003, 6, col=(.03, .07, .05)); hood = join(*[moved(box(.022, .012, .055, col=(.05, .115, .08)), R('y', math.degrees(a)) @ Tr(0, 1.155, .255)) for a in np.linspace(-.48, .48, 40)]); return join(b, k, moved(arc(.236, .042), Tr(0, 1.115, 0)), door, hood, moved(box(.15, .11, .004, col=(.62, .61, .56)), Tr(0, .98, .238)))
def shopwall():
    g = [moved(box(16, 5, .3, col=(.36, .35, .33)), Tr(0, 2.5, -1.0)), moved(box(16, .5, .36, col=(.20, .20, .19)), Tr(0, .25, -1.0))]
    for x in (-3.4, 3.2): g += [moved(box(1.7, 2.1, .1, col=(.05, .055, .065)), Tr(x, 1.9, -.83)), moved(box(1.95, .09, .3, col=(.5, .49, .46)), Tr(x, .82, -.78)), moved(box(.06, 2.1, .06, col=(.55, .54, .52)), Tr(x, 1.9, -.77)), moved(box(1.7, .05, .06, col=(.55, .54, .52)), Tr(x, 2.0, -.77))]
    return join(*g)
@shot(U0, P(20) - .45, fo=.4)
def outside(t, d, T):
    """The one outside, in the evening sun, with nobody watching it."""
    s = G.st; a = math.radians(path([(0, -34), (d, 34)], t)[0]); r = path([(0, 3.4), (d, 2.5)], t)[0]; L, ex = light(18.6); L = {**L, 'sun': (-.52, .44, .66)}; e = (math.sin(a) * r, .95 + .25 * t / d, math.cos(a) * r); s.begin(e, (0, .82, 0), fov=36, near=.05, far=200, shadow=((0, .5, .6), 4.4), bias=.006, soft=2.2, fog=(.006, 12, 0, 1), time=t, **L)
    s.add(G('ost', shopwall), surf='void surf(inout Surf s){ s.alb*=.80+.35*fbm(vP.xy*1.3)+.12*(fbm(vP.xy*28.)-.5); s.ao*=.5+.5*smoothstep(0.,1.2,vP.y); }')
    s.add(G('opv', lambda: moved(plane(40, 24, col=(.34, .335, .32)), Tr(0, 0, 9))), surf=PAVE); s.add(G('pil', pillar), surf='void surf(inout Surf s){ s.spec=.42; s.gloss=55.; s.n=normalize(s.n+(vec3(vn(vP.xy*60.),vn(vP.yz*60.),vn(vP.zx*60.))-.5)*.07); s.ao*=.55+.45*smoothstep(0.,.5,vP.y); vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,s.n); s.emi=sky(vec3(r.x,abs(r.y),r.z))*(.03+.4*pow(1.-clamp(dot(V,s.n),0.,1.),5.)); }')
    x = -5 + t * 1.25; crowd().add(3, x, 3.3 if r > 3 else 3.6, 90, t * 1.25, show=False); return s.finish(exp=ex * .85, bloom=.2, dof=(r, 1.7, 14), seed=int(T * 24))

# ---------------------------------------------------------------- the copy that failed
V0 = P(21) - .25
def pofilm():
    f = FW + 'post.npy'
    if not os.path.exists(f): a = np.stack([cv2.resize(indoors(i * .47, 8., i * .47), (480, 270), interpolation=cv2.INTER_AREA) for i in range(16)]); np.save(f[:-4] + f'.{os.getpid()}.npy', a); os.replace(f[:-4] + f'.{os.getpid()}.npy', f)
    return np.load(f)
TAPE = 'uniform sampler2D tAt; uniform float uT; void surf(inout Surf s){ vec2 uv=vec2(vUV.x,vUV.y); float dead=vI.z, st=vI.w; vec2 u=vI.xy+uv*vec2(.25); vec3 c=texture(tAt,u).rgb; if(st>0.){ vec2 b=floor(uv*vec2(16.,9.)*(1.+3.*h21(vec2(uT,vI.x)))); float r=h21(b+floor(uT*9.)+vI.x*7.); vec2 o=vec2(h21(b+3.)-.5,h21(b+7.)-.5)*.22*st; vec3 q=texture(tAt,clamp(vI.xy+clamp(uv+o,vec2(.01),vec2(.99))*.25,vec2(0),vec2(1))).rgb; c=mix(c,q,step(1.-st*1.2,r)); c=mix(c,vec3(h21(floor(uv*vec2(160.,90.))+floor(uT*24.)))*.30,step(1.-st*.95,h21(b*1.7+floor(uT*5.)))); } c=pow(c,vec3(2.2)); vec2 e=smoothstep(vec2(0),vec2(.02),uv)*smoothstep(vec2(0),vec2(.02),1.-uv); s.alb=vec3(.01); s.ao=0.; s.emi=c*(1.-dead)*e.x*e.y*1.2+vec3(.018)*(1.-e.x*e.y); }'
@shot(P(20) - .45, V0, fi=.4)
def copy(t, d, T):
    """Two strips of pictures: the recording above, the copy below."""
    s = G.st; fr = G('pof', pofilm); A_ = np.zeros((1080, 1920, 3), np.uint8)
    for i, f in enumerate(fr[:16]): A_[i // 4 * 270:i // 4 * 270 + 270, i % 4 * 480:i % 4 * 480 + 480] = f
    tx = s.texture('tape', A_); g = lambda x: x - (P(20) - .45); tb = g(at(20, 'But')); tg = g(at(20, 'the', 1)) if False else g(at(20, 'original')); x = path([(0, 1.), (tb, 8.4), (tg - .4, 12.2), (d, 17.4)], t)[0]; n = 26; I, K = [], []; head = clamp(t / (tb * .92)) * (n + 1)
    for i in range(n):
        c = i % 16; uv = (c % 4 * .25, c // 4 * .25); og = ss(tg + .2 + (abs(i - 15) % 7) * .16, tg + .7 + (abs(i - 15) % 7) * .16, t); I.append(Tr(i * .98, .30, 0)); K.append((*uv, og, 0.)); w = 1 - ss(head - .3, head + .02, i) if head < n else 1.; bad = ss(tb - .6 + (i % 5) * .13, tb + .8 + (i % 5) * .13, t); I.append(Tr(i * .98, -.34, .0)); K.append((*uv, 1 - w * (1 - .5 * bad), bad))
    e = path([(0, x - 1.9, .5, 2.7), (tb, x - .6, .05, 2.1), (tg, x - .4, .12, 1.9), (d, x + .8, .35, 2.4)], t); s.begin(e, (x, .0, 0), fov=40, near=.05, far=60, **VOID); m = G('tpm', lambda: sheet(.94, .53, 0, 2)); m.ivb = None; m.va = {}; s.add(m.instances(I, K), surf=TAPE, tex={'tAt': tx}, uT=float(t)); im = s.finish(exp=1.1, bloom=.35, th=.5, dof=(float(np.linalg.norm(e - (x, 0, 0))), 2.2, 12), seed=int(T * 24)); k = Ink(); a = ss(.3, 1., t)
    for y, l, z in ((.63, 'RECORDING, POST OFFICE, SATURDAY', 1 - .6 * ss(tg, tg + 1.4, t)), (-.74, 'COPY FOR THE POLICE', 1.)):
        i = round(x - .6) ; p = proj(s, ((i) * .98 - .47, y, 0)); k.text(l, 110, 118 if y > 0 else H - 86, 'mono', 25, INK, a * z)
    q = ss(tb + .8, tb + 1.5, t); k.text('UNREADABLE', 110 + 330, H - 86, 'mono', 25, (.95, .62, .56), q); k.text('ERASED', 110 + 520, 118, 'mono', 25, (.95, .62, .56), ss(tg + .9, tg + 1.6, t)); return k.over(im, .3)
@shot(V0, P(22) - 1.5, fo=.1)
def static(t, d, T):
    """Nothing on the tape, and then not even that."""
    r = np.random.default_rng(int(T * 24)); n = r.normal(70, 46, (270, 480)).clip(0, 255).astype(np.float32); n = cv2.GaussianBlur(n, (0, 0), .5); y = np.arange(270); n *= (.75 + .25 * np.sin(y * .05 - t * 5.))[:, None]; b = int((t * 90) % 330) - 30
    if b > 0: n[max(b, 0):b + 22] *= 1.7
    n = np.roll(n, int(3 * math.sin(t * 40)), 1); im = cv2.resize(n, (W, H), interpolation=cv2.INTER_NEAREST); im = np.dstack([im * .93, im, im * .99]).clip(0, 255).astype(np.uint8); im = cv2.remap(im, *_b(), cv2.INTER_LINEAR); u = E(21) + .9 - V0; k = Ink()
    if t < u: return fade(stamp(im, 'CAM 01  LETTER BOXES', '--:--:--', 1.), .8 * ss(0, .15, t) + .0)
    q = clamp((t - u) / .22); h = max(2, int(H * (1 - q) ** 3)); o = black(); w = W if q < 1 else max(0, int(W * (1 - clamp((t - u - .22) / .3)) ** 2)); 
    if w > 8: s_ = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) * (1 + 2.2 * q); o[H // 2 - h // 2:H // 2 - h // 2 + h, W // 2 - w // 2:W // 2 - w // 2 + w] = s_.clip(0, 255)
    dot = math.exp(-max(0, t - u - .5) * 3.) * float(t > u + .4); k.circle(W / 2, H / 2, 5, (.9, 1, .97), dot); return cv2.GaussianBlur(k.over(o), (0, 0), 1.6)
_b = lambda: __import__('ink')._barrel(W, H)

# ---------------------------------------------------------------- thirteen walks
W0 = P(22) - 1.5
@shot(W0, P(23) - .35, fi=.7, fo=.4)
def walks(t, d, T):
    s = G.st; tw = G.town; g = lambda x: x - W0; L, ex = light(15.); a = math.radians(path([(0, 28), (d, -22)], t)[0]); r = path([(0, 780), (d, 1010)], t)[0]; e = (math.sin(a) * r * .62 + 20, r * .80, math.cos(a) * r * .62 + 60); s.begin(e, (25, 0, 70), fov=36, near=10, far=8000, shadow=((25, 0, 60), 780), soft=1., bias=.8, fog=(.00025, 800, 0, 1), time=t, **L); tw.add(road=(.20, .205, .215), land=(.115, .12, .122)); st = np.linspace(g(at(22, 'Out')) - .4, d - 5.2, 13) if d > 12 else np.linspace(.6, d - 5.0, 13); O_ = [3, 0, 7, 10, 1, 4, 12, 5, 9, 2, 11, 6, 8]; n = 0
    for j, i in enumerate(O_):
        p, D_ = route(f'walk_{i}'); m = G(f'w{i}', lambda: ribbon(smooth(p, 3., 4), 8., .8)); L_ = D_[-1]; q = t - st[j]; up = L_ * sss(0, 2.0, q); back = L_ * sss(2.3, 4.2, q)
        if q <= 0: continue
        n += 1; s.add(m, surf=LINE, cast=False, uUpto=float(up if q < 2.15 else L_ - back), uFrom=0., uGlow2=2.0, uCol=(.34, .07, .95) if q < 2.15 else (1.1, 1.1, 1.05))
    im = s.finish(exp=ex * .52, bloom=.2, th=1.1, seed=int(T * 24)); k = Ink(); pin(k, s, (0, 12, 0), 'Hotel', '', ss(.5, 1.4, t), 70); k.text(f'{n}', W - 110, 170, 'sansl', 110, INK, ss(st[0] - .1, st[0] + .4, t), 'r'); return tag(k.over(im, .45), 'Routes imagined', t, d, 1.)

# ---------------------------------------------------------------- up to the edge of the picture
STREET = [('walk_3', .30, 0, 7.5, (4.6, 5.0)), ('walk_0', .42, 1, 7., (-4.2, 5.2)), ('walk_12', .5, 0, 8., (3.8, 4.6))]
def street(i, q, bag=True, man=True, u0=0.):
    """A camera over a street; he walks through its picture."""
    s = G.st; f, k, side, back, (lat, hh) = STREET[i]; p, D_ = route(f); L_ = D_[-1]; c = lambda x: np.array([np.interp(x, D_, p[:, 0]), np.interp(x, D_, p[:, 1])]); s0 = L_ * k; a, b = c(s0 - 6), c(s0 + 6); v = (b - a) / np.linalg.norm(b - a); nn = np.array([-v[1], v[0]]); m = (a + b) / 2; ce = m - v * back + nn * lat; ca = m + v * 3 - nn * .3; L, ex = light(16.); s.begin((ce[0], hh, ce[1]), (ca[0], .8, ca[1]), fov=52, near=.2, far=2500, shadow=((m[0], 0, m[1]), 26), soft=2., bias=.05, **L); G.town.add(road=(.33, .335, .34), land=(.30, .31, .30)); x = u0 + q * 1.2; w = m - v * 5 + v * x + nn * .4; yaw = math.degrees(math.atan2(v[0], v[1]))
    if man: G.man.add(w[0], w[1], yaw, x, purple='full' if bag else None, t=q)
    return s.finish(exp=ex * .72, grain=0.), proj(s, (w[0], 1.2, w[1]))
@shot(P(23) - .35, P(24) - .4, fi=.3, fo=.0)
def edge(t, d, T):
    """Each camera hands him on to nobody."""
    g = lambda x: x - (P(23) - .35); c3 = g(at(23, 'step')) - 2.6; cut = [0, c3 * .42, c3]; i = 0 if t < cut[1] else 1 if t < c3 else 2; q0 = t - cut[i]; q = math.floor(q0 * 8) / 8
    if i < 2: im, _ = street(i, q, True, u0=1.5); return stamp(cctv(im, '', '', t, seed=i), ('CAM 07  STREET', 'CAM 11  STREET')[i], ('FRI 12-06-2009  ' + clk(21, 14, 9 + q), 'SAT 13-06-2009  ' + clk(12, 38, 41 + q))[i])
    im, p = side_cam(q); im = stamp(cctv(im, '', '', t, seed=3), 'CAM 09  STREET', 'SUN 14-06-2009  ' + clk(16, 20, 33 + q)); z = mix(1., .60, sss(.2, 2.6, q0)); w, h = int(W * z) // 2 * 2, int(H * z) // 2 * 2; o = black(4); o[H // 2 - h // 2:H // 2 + h // 2, W // 2 - w // 2:W // 2 + w // 2] = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA); return o
def side_cam(q):
    """Across the pavement: he crosses from left to right and leaves."""
    s = G.st; s.begin((0, 2.7, 6.4), (0, .95, 0), fov=52, near=.1, far=80, sun=(-.45, .7, .5), sunc=(1.5, 1.45, 1.4), shadow=((0, 1, 1), 8), bias=.02, amb=((.50, .54, .6), (.2, .2, .2)), fogc=(.4, .4, .4))
    def sh():
        g = [moved(box(20, 5, .3, col=(.44, .43, .41)), Tr(0, 2.5, -1.)), moved(box(20, .4, .36, col=(.2, .2, .2)), Tr(0, .2, -1.))]
        for x in (-4.4, -1.2, 3.4): g += [moved(box(2.3, 2.2, .1, col=(.09, .10, .11)), Tr(x, 1.7, -.82)), moved(box(2.5, .34, .2, col=(.24, .24, .25)), Tr(x, 3.0, -.78)), moved(box(.05, 2.2, .06, col=(.55, .55, .53)), Tr(x - .5, 1.7, -.76))]
        return join(*g)
    s.add(G('shop', sh)); s.add(G('opv', lambda: moved(plane(40, 24, col=(.34, .335, .32)), Tr(0, 0, 9))), surf=PAVE); x = -1.55 + q * 1.28
    if x < 6: G.man.add(x, 1.2, 90, q * 1.28, purple='full', t=q)
    return s.finish(exp=.74, grain=0.), None
@shot(P(24) - .4, P(25) - .9, fo=.6)
def said(t, d, T):
    q = 6 + math.floor(t * 8) / 8; im, _ = side_cam(9.); im = cctv(im, '', '', t, seed=3); im = (im.astype(np.float32) * mix(1., .34, ss(.2, 1.6, t))).astype(np.uint8); z = mix(.60, .92, sss(0, d + 2, t)); w, h = int(W * z) // 2 * 2, int(H * z) // 2 * 2; o = black(4); o[H // 2 - h // 2:H // 2 + h // 2, W // 2 - w // 2:W // 2 + w // 2] = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA); k = Ink(); u = t - (at(24, 'not') - (P(24) - .4)); quote(k, ['“Not once does it show anywhere', 'where he may have disposed', 'of that property.”'], W / 2 - 480, H / 2 - 70, 66, u, 1.15); k.text('Detective Inspector John O’Reilly, An Garda Síochána', W / 2 - 474, H / 2 + 190, 'sans', 28, (.85, .85, .83), ss(3.2, 4.3, u)); return k.over(o)

# ---------------------------------------------------------------- a blind town
def bin_():
    b = lathe([(0, 0), (.24, 0), (.255, .04), (.27, .78), (.285, .80), (.285, .84), (.25, .845), (.235, .80), (.225, .1), (0, .1)], 40, col=(.10, .105, .11)); bars = join(*[moved(box(.02, .66, .012, col=(.05, .05, .055)), R('y', a) @ Tr(0, .42, .272)) for a in range(0, 360, 15)]); hood = join(moved(lathe([(0, .0), (.30, .0), (.29, .03), (.15, .10), (0, .115)], 40, col=(.06, .06, .065)), Tr(0, 1.12, 0)), *[moved(box(.03, .32, .03, col=(.05, .05, .055)), R('y', a) @ Tr(0, .98, .26)) for a in (45, 135, 225, 315)]); return join(b, bars, hood)
CONES = [dict(p=(-14, 9), d=(-.2, 1), a=32, r=62, k=1.), dict(p=(42, 76), d=(.6, .8), a=30, r=58, k=1.), dict(p=(-140, 66), d=(.3, 1), a=34, r=70, k=1.), dict(p=(-402, 160), d=(.9, -.3), a=32, r=74, k=1.), dict(p=(96, -28), d=(-.8, .4), a=28, r=54, k=.9), dict(p=(168, 120), d=(-.7, -.6), a=28, r=56, k=.9), dict(p=(-60, -110), d=(.5, .8), a=28, r=54, k=.9)]
@shot(P(25) - .9, P(26) - .5, fi=1., fo=.7)
def blind(t, d, T):
    s = G.st; g = lambda x: x - (P(25) - .9); tw = G.town; L, ex = light(24.4); t2 = g(at(25, 'Nobody')) - .5
    if t < t2:
        k = t / t2; e = path([(0, -330, 520, 560), (t2 * .55, -60, 380, 470), (t2, 60, 170, 260)], t); l = path([(0, -90, 0, 40), (t2 * .55, 10, 0, 20), (t2, 40, 0, 60)], t); s.begin(e, l, fov=36, near=2, far=6000, fog=(.0006, 300, 0, 1), time=t, **L); on = [ss(g(at(25, 'blind')) - .4 + i * .22, g(at(25, 'blind')) + .3 + i * .22, t) for i in range(7)]; tw.add(night=.55, lit=.10, road=(.12, .125, .135), land=(.055, .06, .065), cones=[{**c, 'k': 1.0 * o, 'd': (c['d'][0] * math.cos(.12 * math.sin(t * .4 + i)) - c['d'][1] * math.sin(.12 * math.sin(t * .4 + i)), c['d'][1])} for i, (c, o) in enumerate(zip(CONES, on))]); return s.finish(exp=ex * .85, bloom=.35, th=.7, seed=int(T * 24))
    u = t - t2; v = d - t2; a = math.radians(mix(-28, 18, u / v)); r = mix(3.1, 2.1, sss(0, v, u)); e = (math.sin(a) * r, mix(1.7, 1.25, u / v), math.cos(a) * r); s.begin(e, (0, .62, 0), fov=36, near=.05, far=80, lights=[dict(p=(-1.7, 4.4, 1.4), c=(1., .62, .30), k=9.), dict(p=(9, 4.4, 2.4), c=(1., .62, .30), k=8.)], fog=(.05, 4, 0, 0), fogc=(.010, .013, .020), amb=((.016, .022, .036), (.006, .007, .009)), sun=(-.4, .8, .3), sunc=(0, 0, 0))
    s.add(G('ost', shopwall), surf='void surf(inout Surf s){ s.alb*=.80+.35*fbm(vP.xy*1.3)+.12*(fbm(vP.xy*28.)-.5); s.ao*=.5+.5*smoothstep(0.,1.2,vP.y); }'); s.add(G('opv', lambda: moved(plane(40, 24, col=(.34, .335, .32)), Tr(0, 0, 9))), surf=PAVE + ''); s.add(G('contact', lambda: moved(plane(1.5, 1.5), Tr(.06, .006, -.04))), surf='void surf(inout Surf s){ float r=length(vUV-.5)*2.; s.alb=vec3(0); s.ao=0.; s.emi=vec3(1.-.8*(1.-smoothstep(.25,.8,r))); }', blend='mul', cast=False); s.add(G('bin', bin_), surf='void surf(inout Surf s){ s.spec=.35; s.gloss=30.; s.n=normalize(s.n+(vec3(vn(vP.xy*70.),vn(vP.yz*70.),vn(vP.zx*70.))-.5)*.10); }'); return s.finish(exp=1.35, bloom=.3, th=.8, dof=(r, 1.6, 14), seed=int(T * 24))

# ---------------------------------------------------------------- the scanner
XR = 'uniform vec3 uX; uniform float uD, uE; void surf(inout Surf s){ vec3 V=normalize(uEye-vP); float c=abs(dot(V,normalize(s.n))); float th=uD*(1.+uE*min(1./(c+.08)-1.,6.)); s.alb=vec3(0); s.ao=0.; s.spec=0.; s.emi=exp(-th*uX*vI.rgb); }'
ORG, MET, PLA = (.55, 1.35, 2.6), (3.2, 2.0, 1.0), (1.8, 2.2, .8)      # what lets which colour through
def xitems():
    ky, _ = keys_(); o = {}; o['passport'] = [(rbox(.88, 1.25, .030, r=.012), ORG, .10, .25), (moved(rbox(.80, 1.17, .004, r=.002), Tr(.01, 0, 0)), ORG, .05, .1), (moved(rbox(.26, .34, .006, r=.002), Tr(-.19, .10, .0)), ORG, .20, .1), (moved(lathe([(.0, -.004), (.10, -.004), (.10, .004), (0, .004)], 40), Tr(.2, -.34, 0) @ R('x', 90)), MET, .12, .0)] + [(moved(box(.62, .016, .004), Tr(0, -.42 - .06 * i, 0)), MET, .10, 0.) for i in range(2)]
    cl = lambda a, b, dy, dz: moved(rbox(a, b, .10, r=.045), Tr(0, dy, dz)); o['clothes'] = [(cl(1.5, 1.05, 0, z), ORG, .055, .35) for z in (-.12, 0, .12)] + [(moved(rbox(.9, .5, .09, r=.04), Tr(.1, .18, .2)), ORG, .05, .3)] + [(moved(lathe([(0, -.008), (.035, -.008), (.035, .008), (0, .008)], 24), Tr(-.02, .38 - i * .19, .05) @ R('x', 90)), MET, .35, 0.) for i in range(5)] + [(moved(tube([[-.42, .46, .06], [-.2, .54, .08], [.0, .42, .1], [.2, .54, .08], [.42, .46, .06]], .02, 8), np.eye(4)), ORG, .18, .1)]
    r = np.random.default_rng(4); pl = [T(*(np.array([r.uniform(-1, 1), 0, r.uniform(-1, 1)]) * .17 + (0, -.42 + i * .012, 0))) @ R('x', r.uniform(0, 180)) @ R('z', r.uniform(0, 180)) for i in range(46)]; pill = lathe([(0, -.02), (.05, -.02), (.062, 0), (.05, .02), (0, .02)], 16); pill = join(*[moved(pill, m) for m in pl]); o['prescription'] = [(lathe([(0, -.5), (.24, -.5), (.25, -.47), (.25, .30), (.18, .36), (.18, .44)], 40), PLA, .05, .5), (lathe([(0, .62), (.22, .62), (.225, .60), (.225, .40), (.0, .40)], 40), PLA, .08, .4), (pill, ORG, .22, .1)]
    o['card'] = [(rbox(1.36, .86, .014, r=.006), PLA, .14, .2), (moved(rbox(.18, .15, .010, r=.004), Tr(-.42, .06, 0)), MET, .9, .0), (moved(box(1.36, .16, .003), Tr(0, .26, 0)), MET, .22, .0)] + [(moved(box(.05, .07, .006), Tr(-.52 + i * .062 + (i // 4) * .035, -.13, 0)), MET, .18, 0.) for i in range(16)]
    o['photograph'] = [(rbox(1.3, .94, .008, r=.003), ORG, .16, .1), (rbox(1.18, .82, .006, r=.002), MET, .10, .0)] + [(moved(lathe([(0, 0), (.09, .0), (.085, .06), (.03, .10), (0, .10)], 24), Tr(x, -.40 + h, 0) @ S(1, 1.5, .1)), ORG, .1, 0.) for x, h in ()] + [(moved(lathe([(0, -.004), (r_, -.004), (r_, .004), (0, .004)], 40), Tr(x, y, 0) @ S(1, sy, 1) @ R('x', 90)), MET, .16, 0.) for x, y, r_, sy in ((-.18, .14, .085, 1.2), (-.18, -.16, .17, 1.05), (.17, -.02, .062, 1.2), (.17, -.24, .12, .95))]
    o['key'] = [(moved(ky, S(11.) @ Tr(-.01, .056, 0)), MET, .55, .15)]
    o['letter'] = [(rbox(1.5, .82, .010, r=.004), ORG, .10, .1), (moved(rbox(1.4, .30, .006, r=.002), Tr(0, .20, .01)), ORG, .10, .1), (moved(rbox(1.4, .74, .006, r=.002), Tr(0, 0, .02)), ORG, .10, .1)] + [(moved(box(L_, .011, .003), Tr(-.62 + L_ / 2, .28 - .062 * i, .02)), MET, .20, 0.) for i, L_ in enumerate((.5, 1.18, 1.10, 1.22, 1.05, 1.15, .62, .0001, .36))]
    return o
XS = dict(passport=0., clothes=3.0, prescription=5.6, card=7.5, photograph=9.7, key=11.6, letter=13.7)
X0 = P(26) - .5
@shot(X0, P(28) - .7, fi=.6, fo=.6)
def scanner(t, d, T):
    """What thirteen bags might have held. Nobody knows."""
    s = G.st; g = lambda x: x - X0; it = G('xi', xitems); k = [(0, -3.6), (g(at(26, 'passport')) - .3, -.35), (g(E(26)) + .6, .25)]
    for w, n in (('clothes', 'clothes'), ('prescription', 'prescription'), ('bank', 'card'), ('photograph', 'photograph'), ('key', 'key'), ('thing', 'letter')): c = g(at(27, w)); k += [(c + .15, XS[n] - .10), (c + (1.0 if n not in ('letter', 'clothes') else 2.0), XS[n] + .16)]
    k += [(d, XS['letter'] + .7)]; k = [q for i, q in enumerate(k) if i == 0 or q[0] > k[i - 1][0] + .02]; x = path(k, t)[0]; z = path([(0, 4.6), (g(P(27)), 3.6), (d - 2, 3.3), (d, 2.7)], t)[0]; s.begin((x + .22 * math.sin(t * .23), .30 * math.sin(t * .31), z), (x, 0, 0), fov=38, near=.05, far=60, fogc=(.80, .825, .84), sun=(0, 1, 0), sunc=(0, 0, 0), amb=((0, 0, 0), (0, 0, 0)))
    M = Tr(-.0, -.10, 0) @ R('y', 24 + 8 * math.sin(t * .2)) @ S(6.2); b = G.man.full; m = b.at(128); V_ = m.a[:, :3]; c = (V_.min(0) + V_.max(0)) / 2; s.add(m, M @ Tr(*(-c)), surf=XR, blend='mul', cast=False, uX=(.9, 1.55, .55), uD=.045, uE=.8)
    for n, L_ in it.items():
        if abs(XS[n] - x) > 3.6: continue
        r = 9 * math.sin(t * .33 + XS[n]); q = Tr(XS[n], .05 * math.sin(t * .5 + XS[n] * 2), 0) @ R('y', r + (20 if n in ('prescription', 'key') else 0)) @ R('z', -4 + 5 * math.sin(t * .27 + XS[n]) + (28 if n == 'key' else 0)) @ S(.92)
        for me, cc, dd, ee in L_: s.add(me, q, surf=XR, blend='mul', cast=False, uX=cc, uD=float(dd * 3.0), uE=float(ee))
    im = s.finish(exp=.80, bloom=0., vig=.12, seed=int(T * 24), dof=None, grain=.05, sat=.62); a = im.astype(np.float32); yy = (np.arange(H) + t * 60) % 4 < 1; a[yy] *= .965; sx = int((t * 420) % (W + 500)) - 250; xx = np.arange(W); a *= (1 + .05 * np.exp(-((xx - sx) / 60.) ** 2))[None, :, None]; im = a.clip(0, 255).astype(np.uint8); q = Ink(); dk = (.12, .13, .15); q.rect(W - 330, 74, 236, 2, dk, .5); q.text('CONTENTS', W - 94, 58, 'mono', 25, dk, .8 * ss(.4, 1.2, t), 'r'); q.text('imagined' if t > g(P(27)) - 1 else 'never found', W - 94, 112, 'mono', 25, dk, .8 * ss(.4, 1.2, t), 'r')
    if t < g(P(27)) - .6: q.text('“Possibly a passport.”', 110, H - 92, 'serifi', 44, dk, ss(g(at(26, 'passport')), g(at(26, 'passport')) + 1., t) * (1 - ss(g(P(27)) - 1.4, g(P(27)) - .7, t))); q.text('A detective’s guess', 112, H - 50, 'sans', 25, dk, .8 * ss(g(at(26, 'passport')) + .4, g(at(26, 'passport')) + 1.3, t) * (1 - ss(g(P(27)) - 1.4, g(P(27)) - .7, t)))
    return q.over(im)

# ---------------------------------------------------------------- thirteen bags
FLOOR = 'uniform float uF; void surf(inout Surf s){ float n=fbm(vP.xz*2.2); s.alb*=.8+.4*n; s.spec=.2; s.gloss=30.; }'
@shot(P(28) - .7, P(29) - 3.3, fi=.8, fo=1.2)
def bags(t, d, T):
    s = G.st; b = G.man.full; m = b.at(128); V_ = m.a[:, :3]; lo, hi = V_.min(0), V_.max(0); c = (lo + hi) / 2; g = lambda x: x - (P(28) - .7); I, K, J = [], [], []; r = np.random.default_rng(3)
    for i in range(13): M = Tr((i - 6) * .62 + r.normal(0, .02), 0, r.normal(0, .03)) @ R('y', r.uniform(-28, 28) + 90 * (i % 3 == 1)) @ S(r.uniform(.92, 1.08)) @ Tr(-c[0], -lo[1], -c[2]); I.append(M); J.append(S(1, -1, 1) @ M); K.append((1, 1, 1, 1))
    x = path([(0, -4.6), (g(at(28, 'think')), -1.6), (d, .4)], t)[0]; h = path([(0, .42), (g(at(28, 'think')), .5), (d, 1.5)], t)[0]; z = path([(0, 1.35), (g(at(28, 'think')) + .5, 1.9), (d, 6.6)], t)[0]; s.begin((x - .5, h, z), (x + .55 * (1 - t / d), .20, 0), fov=36, near=.05, far=60, sun=(-.5, .62, .45), sunc=(1.7, 1.65, 1.6), shadow=((x * .8, .2, 0), 4.6), bias=.004, soft=2.4, amb=((.20, .22, .27), (.05, .05, .055)), fogc=(.006, .007, .009), fog=(.10, 3., 0, 0)); mm = G('bagI', lambda: Mesh(m.a[:, :3].copy(), m.f, n=m.a[:, 3:6].copy(), col=(1, 1, 1))); s.add(G('bfl', lambda: plane(60, 40, col=(.075, .08, .088))), surf=FLOOR)
    s.add(mm.instances(I, K), surf=PLASTIC, uBag=(.13, .03, .26), uSheer=.35); im = s.finish(exp=1.15, bloom=.12, dof=(float(np.hypot(z, h)), 2.3, 14), seed=int(T * 24)); return im
