"""Monday: seen by everybody."""
from base import *
import act1
from act1 import keys_, BRASS, WOOD, NUMS
from act2 import CARDS, sheet, crowd, FLOOR, side_cam, shopwall
from act3 import feet, WAVY
# ---------------------------------------------------------------- the key comes back
A0 = P(34) - 3.3
@shot(A0, P(35) - .35, fi=1.4, fo=.35)
def keyback(t, d, T):
    s = G.st; ky, hk = G('keys', keys_); g = lambda x: x - A0; rows, cols = 5, 13; rng = np.random.default_rng(7); M, HK, NM, NC = [], [], [], []; tk = g(at(34, 'hands')) + .15; u = sss(tk - 1.7, tk, t)
    act1.key.__globals__['G'];     # the same rack as on Friday, in the light of another day
    if 'numt' not in G.d:
        k = Ink(16 * 96, 8 * 64); [k.text(f'{3 + r}{c + 1:02d}', c * 96 + 48, r * 64 + 48, 'sansb', 42, (1, 1, 1), 1, 'c') for r in range(rows) for c in range(cols)]; G.d['numt'] = k.a
    tx = s.texture('nums', G.d['numt'])
    for r in range(rows):
        for c in range(cols):
            x, y = (c - 4) * .115, (r - 2) * .21; HK.append(Tr(x, y + .06, 0)); n = (3 + r, c + 1)
            if n != (7, 5) and rng.random() < .24: continue
            sw = 1.0 * math.sin(t * 1.3 + c * 2 + r); q = np.eye(4); z = rng.normal(0, 2)
            if n == (7, 5): k = 1 - u; q = Tr(-.06 * k, .012 * ss(0, .3, k) + .30 * k ** 2, .15 * k) @ R('y', -25 * k); a = max(0, t - tk); sw = 8 * math.sin(a * 6.2) * math.exp(-a * 1.1) * (t > tk)
            m = Tr(x, y + .058, .016) @ q @ R('z', sw + z); M.append(m); NM.append(m @ Tr(0, -.074, -.0005) @ R('z', 3) @ S(.030, .020, 1)); NC.append((c, r, 0, 0))
    e = path([(0, .34, .30, 1.05), (tk - .4, .10, .46, .62), (d, -.02, .43, .50)], t); l = path([(0, .22, .22, 0), (tk - .4, .03, .43, 0), (d, .01, .42, 0)], t); s.begin(e, l, fov=33, near=.02, far=20, sun=(.75, .45, .65), sunc=(1.7, 1.55, 1.35), shadow=((l[0], l[1], 0), .62), bias=.0012, soft=2.6, amb=((.12, .13, .15), (.04, .04, .045)), fogc=(.02, .02, .02)); s.add(G('wd', lambda: moved(plane(5, 4, 1, 1), Tr(0, 0, -.03) @ R('x', 90))), surf=WOOD, uWood=(.105, .058, .034))
    for mm in (ky, hk): mm.ivb = None; mm.va = {}
    s.add(hk.instances(HK), surf=BRASS); s.add(ky.instances(M), surf=BRASS); qd = G('qd', lambda: Mesh([[-.5, -.5, 0], [.5, -.5, 0], [.5, .5, 0], [-.5, .5, 0]], [[0, 1, 2], [0, 2, 3]], uv=[[0, 0], [1, 0], [1, 1], [0, 1]])); qd.ivb = None; qd.va = {}; s.add(qd.instances(NM, NC), surf=NUMS, tex={'tNum': tx}, cast=False); im = s.finish(exp=1.2, bloom=.2, th=1., dof=(float(np.linalg.norm(e - l)), 5.5, 15), seed=int(T * 24)); k = Ink(); k.text('13:06', W - 110, H - 110, 'mono', 54, INK, ss(tk + .1, tk + .9, t), 'r'); return day(k.over(im, .5), 'MONDAY', '15 June 2009', t, .4, 4.4)

# ---------------------------------------------------------------- standing in a doorway
def arcade():
    c = (.47, .46, .45); g = [moved(box(5.2, 4.4, .4, col=c), Tr(-4.2, 2.2, -.2)), moved(box(5.2, 4.4, .4, col=c), Tr(4.2, 2.2, -.2)), moved(box(3.4, 1.5, .4, col=c), Tr(0, 3.65, -.2)), moved(box(.12, 2.9, 2.4, col=(.33, .33, .33)), Tr(-1.6, 1.45, -1.4)), moved(box(.12, 2.9, 2.4, col=(.33, .33, .33)), Tr(1.6, 1.45, -1.4)), moved(box(3.4, .1, 2.4, col=(.3, .3, .3)), Tr(0, 2.92, -1.4)), moved(box(3.4, .5, .1, col=(.12, .12, .13)), Tr(0, 3.35, .06))]
    for x in (-4.3, 4.3): g += [moved(box(3.4, 2.3, .06, col=(.10, .105, .115)), Tr(x, 1.55, .02)), moved(box(3.6, .3, .1, col=(.2, .2, .2)), Tr(x, .25, .04)), moved(box(.05, 2.3, .07, col=(.5, .5, .48)), Tr(x + .7, 1.55, .03)), moved(box(3.5, .42, .1, col=(.16, .16, .17)), Tr(x, 2.98, .06))]
    for x in (-.8, .8): g += [moved(box(1.45, 2.4, .05, col=(.09, .10, .11)), Tr(x, 1.25, -2.45)), moved(box(.06, 2.4, .08, col=(.5, .5, .5)), Tr(x * .08, 1.25, -2.4))]
    return join(*g)
@shot(P(35) - .35, P(36) - .35, fi=.25)
def waits(t, d, T):
    """He is the only one not going anywhere."""
    s = G.st; g = lambda x: x - (P(35) - .35); tl = g(at(35, 'stands')); go = g(at(35, 'And')) - .1; f = 1 + 13 * ss(tl - .6, tl + .5, t) * (1 - ss(go - .5, go, t)); G.d.setdefault('wt', None); clock = 13 * 3600 + 9 * 60 + 14 + t + (max(0, min(t, go) - tl) / max(go - tl, .1)) * 398; q = math.floor(t * 8) / 8; s.begin((3.9, 3.5, 6.4), (-.15, 1.0, -.2), fov=50, near=.1, far=80, sun=(.35, .75, .6), sunc=(1.5, 1.45, 1.4), shadow=((0, 1, 1), 8), bias=.02, amb=((.50, .54, .6), (.2, .2, .2)), fogc=(.4, .4, .4)); s.add(G('arc', arcade)); s.add(G('opv', lambda: moved(plane(40, 24, col=(.34, .335, .32)), Tr(0, 0, 9))), surf=PAVE); c = crowd()
    if t < go: G.man.add(-.15, -.45, 12 + 5 * math.sin(clock * .02), 0, purple='full', holdall=True, shoulder=True, stand=True, t=q)
    else: x = (q - go) * 1.2; a = min(1, x / 1.6); G.man.add(-.15 - max(0, x - 1.1), -.45 + min(x, 1.5), 12 - 100 * ss(.4, 1.6, x), x, purple='full', holdall=True, shoulder=True, t=q)
    im = None; n = 1 if f < 2 else 3; items = list(s.items)
    for j in range(n):
        s.items = list(items); u = clock * 1. + j * .34 * (f > 2)
        for i in range(7): sp = (1.25, 1.1, 1.4, 1.2, 1.32, 1.05, 1.18)[i]; di = 1 if i % 2 else -1; x = ((u * sp + i * 5.7) % 26) - 13; c.add(i, di * x, 1.5 + .42 * (i % 4), 90 * di, u * sp, cast=f < 2)
        fr = s.finish(exp=.74, grain=0.).astype(np.float32); im = fr if im is None else im + fr
    im = (im / n).astype(np.uint8); z = 1 + .16 * sss(0, d, t); return stamp(zoom(cctv(im, '', '', t, seed=12), z, .45, .52), 'CAM 03  SHOPPING CENTRE', 'MON 15-06-2009  ' + clk(0, 0, clock))

# ---------------------------------------------------------------- three bags, then two
@shot(P(36) - .35, P(37) - 1.0, fo=.6)
def two(t, d, T):
    s = G.st; g = lambda x: x - (P(36) - .35); tb = g(at(36, 'bus')) - .9
    if t < tb:
        tw = G.town; L, ex = light(13.4); p, D_ = route('foot_mon2'); k = sss(.1, tb - .1, t); m = G('fm2', lambda: ribbon(smooth(p, 1.5, 5), 3.4, .6)); h = along('foot_mon2', k); a = math.radians(mix(150, 185, t / tb)); c = np.array([-270, 110]) * .55 + h * .45; s.begin((c[0] + math.sin(a) * 330, 270, c[1] + math.cos(a) * 330 * -1 + 0), (c[0], 0, c[1]), fov=34, near=5, far=6000, shadow=((c[0], 0, c[1]), 380), soft=1.1, bias=.5, fog=(.0006, 300, 0, 1), time=t, **L); tw.add(road=(.21, .215, .22), land=(.16, .165, .165)); s.add(m, surf=LINE, cast=False, uUpto=float(k * D_[-1]), uFrom=0., uGlow2=1.7, uCol=(1, .97, .9)); im = s.finish(exp=ex * .56, seed=int(T * 24)); q = Ink(); pin(q, s, (*np.insert(p[0], 1, 8),), 'Shopping centre', '13:16', ss(.1, .7, t), 110); pin(q, s, (*np.insert(p[-1], 1, 8),), 'Bus station', '13:32', ss(tb - 1.6, tb - .9, t), 110); return q.over(im, .5)
    u = t - tb; q = math.floor(u * 8) / 8; x = 1.2 + q * 1.05; im = busdoor(x, q); c = stamp(cctv(im, '', '', t, seed=14), 'CAM 02  BUS STATION', 'MON 15-06-2009  ' + clk(13, 32, 6 + q)); return c
def busdoor(x, q):
    s = G.st; h = G('hall', lambda: act1.Hall(s)); P_ = smooth([[4.6, -7.], [3.2, -2.5], [2.2, 1.5], [1.9, 5.5], [2.6, 9.5], [4.4, 13.]], .05, 14); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P_, axis=0).T))]; p = lambda v: np.array([np.interp(v, L, P_[:, 0]), np.interp(v, L, P_[:, 1])]); a, b = p(x + 4), p(x + 4.1); yaw = math.degrees(math.atan2(*(b - a))); s.begin((4.9, 3.1, 9.6), (1.4, .7, .6), fov=54, near=.1, far=90, sun=(.75, .55, .1), sunc=(1.5, 1.45, 1.35), shadow=((1.5, 0, 4), 11), bias=.03, soft=2.4, amb=((.42, .46, .52), (.17, .17, .17)), fogc=(.62, .64, .66)); h.add(); G.man.add(a[0], a[1], yaw, x, purple='full', shoulder=True, t=q); return s.finish(exp=.70, grain=0.)

# ---------------------------------------------------------------- the bag that is missing
GONE = 'uniform float uG; void surf(inout Surf s){ float n=fbm(vL.xy*9.+vL.z*11.)*.75+.25*(vL.y+.16)/.45; float k=n-uG; if(k<0.) discard; float e=1.-smoothstep(0.,.035,k); s.emi=vec3(.85,.9,1.)*e*1.6*step(.001,uG); s.n=normalize(s.n+(vec3(fbm(vL.xy*260.),fbm(vL.yz*260.),fbm(vL.zx*260.))-.5)*.30); s.spec=.16; s.gloss=16.; }'
def zipbag():
    c = (.040, .040, .045); g = [rbox(.56, .32, .27, r=.075, col=c), moved(rbox(.40, .17, .03, r=.012, col=(.045, .045, .05)), Tr(0, -.03, .135)), moved(rbox(.50, .014, .02, r=.005, col=(.16, .16, .17)), Tr(0, .163, 0))]
    for z in (.10, -.10): g.append(moved(tube(smooth(np.array([[-.15, -.10, z * 1.42], [-.15, .16, z * 1.42], [-.13, .30, z * .9], [0, .36, z * .7], [.13, .30, z * .9], [.15, .16, z * 1.42], [.15, -.10, z * 1.42]]), .02, 5), .011, 8, col=(.05, .05, .055)), np.eye(4)))
    return join(*g)
@shot(P(37) - 1.0, P(38) - .9, fi=.6, fo=.6)
def missing(t, d, T):
    s = G.st; g = lambda x: x - (P(37) - 1.0); a = math.radians(-30 + 7 * t); r = path([(0, 1.45), (d, 1.9)], t)[0]; s.begin((math.sin(a) * r, .42, math.cos(a) * r), (0, .20, 0), fov=36, near=.05, far=40, sun=(-.6, .65, .35), sunc=(2.3, 2.2, 2.1), shadow=((0, .15, 0), 1.1), bias=.003, soft=2.4, amb=((.17, .19, .23), (.05, .05, .055)), fog=(.35, 2.2, 0, 0), fogc=(.006, .007, .009)); s.add(G('bfl', lambda: plane(60, 40, col=(.075, .08, .088))), surf=FLOOR); u = ss(g(at(37, 'It')) - .2, g(at(37, 'found')) + .9, t) * 1.05; s.add(G('zip', zipbag), Tr(0, .165, 0), surf=GONE, uG=float(u), cast=u < .62); im = s.finish(exp=1.25, bloom=.3, th=.7, dof=(r, 2., 10), seed=int(T * 24)); k = Ink(); on = ss(g(at(37, 'found')) + .2, g(at(37, 'found')) + 1.4, t)
    if on > 0:
        for z in (.12, -.12): c = [proj(s, (x, y + .165, z))[:2] for x, y in [(math.copysign(min(abs(.35 * math.cos(q)), .27), math.cos(q)), math.copysign(min(abs(.22 * math.sin(q)), .15), math.sin(q))) for q in np.linspace(0, 2 * math.pi, 90)]]; k.line(c, 1.7, INK, .5 * on, dash=(7, 8))
        for x, y in ((-.265, -.145), (.265, -.145), (-.265, .145), (.265, .145)): k.line([proj(s, (x, y + .165, z))[:2] for z in (.12, -.12)], 1.7, INK, .5 * on, dash=(7, 8))
        for z in (.055, -.055): k.line([proj(s, (x, y + .165, z))[:2] for x, y in smooth(np.array([[-.15, .15], [-.13, .30], [0, .36], [.13, .30], [.15, .15]]), .02, 4)], 1.7, INK, .5 * on, dash=(7, 8))
    return k.over(im)

# ---------------------------------------------------------------- a cappuccino
COFFEE = '''uniform float uSw; void surf(inout Surf s){ vec2 p=vP.xz; float r=length(p); float a=atan(p.y,p.x); a+=uSw*(1.2-r*14.)+r*18.; vec2 q=vec2(cos(a),sin(a))*r*30.; float f=fbm(q*1.1+3.); float b=fbm(q*7.); float rim=smoothstep(.030,.0375,r); vec3 foam=vec3(.80,.72,.60)*(.92+.12*b); vec3 cof=vec3(.30,.15,.065); float k=smoothstep(.40,.62,f+rim*.32); s.alb=mix(foam,cof,k*.85); vec2 c=floor(p*2600.); float cell=h21(c); float choc=step(.965-.05*fbm(p*190.),cell)*(1.-smoothstep(.020,.030,r)); s.alb=mix(s.alb,vec3(.10,.045,.02),choc*.8); s.n=normalize(s.n+vec3(vn(p*1700.)-.5,0,vn(p*1700.+9.)-.5)*.35*(1.-k*.6)); s.spec=.12; s.gloss=30.; }'''
def cup():
    o = [(0, 0), (.024, 0), (.026, .003), (.030, .010), (.040, .030), (.0445, .055), (.0455, .060), (.0440, .0605), (.0420, .055), (.0375, .032), (.027, .012), (0, .010)]; w = (.80, .80, .78); h = tube(smooth(np.array([[.041, .048, 0], [.056, .052, 0], [.066, .044, 0], [.064, .030, 0], [.052, .020, 0], [.036, .020, 0]]), .003, 4), .0038, 12, col=w); sc = lathe([(0, 0), (.040, 0), (.045, .002), (.072, .010), (.0735, .0125), (.070, .012), (.045, .005), (.028, .004), (0, .004)], 90, col=w); return join(moved(lathe(o, 90, col=w), Tr(0, .004, 0)), moved(h, Tr(0, .004, 0) @ R('y', -35)), sc)
@shot(P(38) - .9, at(38, 'He', 1) - .4, fi=.6, fo=.4)
def coffee(t, d, T):
    s = G.st; r = path([(0, .30), (d, .17)], t)[0]; a = math.radians(20 + 6 * t); s.begin((math.sin(a) * r * .45, r, math.cos(a) * r * .45), (.004, .03, 0), fov=34, near=.01, far=6, sun=(-.62, .48, -.5), sunc=(2.4, 2.1, 1.7), shadow=((0, .02, 0), .13), bias=.0006, soft=3., amb=((.20, .23, .28), (.07, .07, .07)), fogc=(.01, .01, .01)); s.add(G('cft', lambda: plane(3, 3, col=(.055, .052, .05))), surf='void surf(inout Surf s){ float f=fbm(vP.xz*vec2(18.,140.)); s.alb*=.7+.7*f; s.spec=.10; s.gloss=30.; }'); s.add(G('cup', cup), surf='void surf(inout Surf s){ s.spec=.5; s.gloss=90.; vec3 V=normalize(uEye-vP); s.ao*=.6+.4*smoothstep(0.,.03,vP.y); }'); s.add(G('cof', lambda: lathe([(.0425, .0555), (.0405, .0570), (.02, .0577), (0, .0578)], 90)), surf=COFFEE, uSw=float(t * .55)); 
    for i in range(6): z = (t * .021 + i / 6 * .12) % .12; s.add(G('stm_', lambda: plane(.09, .09)), Tr(.004 * math.sin(t + i), .062 + z, .0), surf='uniform float uK; void surf(inout Surf s){ vec2 p=vUV-.5; float r=length(p); float n=fbm(p*7.+vec2(uTime*.2,vP.y*30.-uTime*.5)); s.alb=vec3(0); s.ao=0.; s.emi=vec3(.55,.6,.65)*uK*smoothstep(.45,.75,n)*(1.-smoothstep(.15,.48,r)); }', blend='add', cast=False, uK=.10 * math.sin(math.pi * z / .12), uTime=t)
    return s.finish(exp=1.05, bloom=.15, dof=(float(np.hypot(r, r * .45)) - .03, .26, 12), seed=int(T * 24))

# ---------------------------------------------------------------- the torn papers
def scrap_tex():
    k = Ink(1400, 1000); k.rect(0, 0, 1400, 1000, (.84, .82, .76)); r = np.random.default_rng(12)
    for i in range(17):
        x = 90
        while x < 1290 - (i % 5 == 4) * 600:
            w = r.uniform(40, 170); n = int(w / 7); xs = x + np.arange(n) * 7; ys = 92 + i * 53 + r.normal(0, 1, n).cumsum() * .9 + 9 * np.sin(np.arange(n) * r.uniform(1.2, 2.2)) * r.uniform(.5, 1.3); k.line(list(zip(xs, ys)), 3.2, (.10, .13, .26), .80); x += w + r.uniform(16, 34)
    return k.a
TORN = 'uniform sampler2D tPap; uniform vec4 uCut; void surf(inout Surf s){ vec2 u=vUV; float e=.0; float q=(u.x-.5)*cos(uCut.x)+(u.y-.5)*sin(uCut.x)-uCut.y; float n=(fbm(u*24.)-.5)*.045+(fbm(u*110.)-.5)*.014; float k=(q+n)*uCut.z; if(k<0.) discard; vec3 c=pow(texture(tPap,vec2(gl_FrontFacing?u.x:1.-u.x,u.y)).rgb,vec3(2.2)); if(!gl_FrontFacing) c=mix(vec3(.60,.57,.49),c,.12); float w=1.-smoothstep(.0,.016+.01*fbm(u*60.),k); s.alb=mix(c,vec3(.86),w); s.trans=.5; }'
B0 = at(38, 'He', 1) - .4
@shot(B0, P(39) - .5, fi=.4, fo=.7)
def torn(t, d, T):
    """Read, torn in half, and gone. What was on them, nobody knows."""
    s = G.st; g = lambda x: x - B0; tr = g(at(38, 'tears')) + .1; tx = s.texture('scrap', G('scr', scrap_tex)); u = clamp((t - tr) / 1.0); f = max(0, t - tr - .5); z = path([(0, 1.25), (tr, .98), (d, 1.5)], t)[0]; y0 = -.62 * max(0, t - g(at(38, 'puts')) + .5); s.begin((.10 * math.sin(t * .4), .05 + y0 * .32, z), (0, y0 * .42, 0), fov=38, near=.02, far=20, sun=(-.35, .8, .5), sunc=(2.3, 2.15, 1.9), shadow=((0, y0 * .5, 0), 1.3), bias=.004, soft=2.2, amb=((.10, .12, .15), (.03, .03, .035)), fogc=(.004, .004, .005))
    for i in range(3):
        px, py, pz, rz = ((-.02, .0, .0, -3), (.13, .10, -.16, 8), (-.17, -.05, -.26, -11))[i]; dl = i * .55; k = ss(tr + dl, tr + dl + .55, t); fl = max(0, t - tr - dl - .45); ang = (.10, .22, -.12)[i]
        for sd in (-1, 1):
            drop = -.055 * fl ** 2 - .20 * fl; M = Tr(px + sd * (.012 * k + .055 * fl + .02 * math.sin(fl * 2.4 + i)), py + drop + .008 * math.sin(t * 1.1 + i), pz + .04 * math.sin(fl * 1.7 + sd)) @ R('z', rz + sd * (9 * k + 13 * fl) + 1.5 * math.sin(t * .8 + i)) @ R('x', 25 * math.sin(fl * 1.9 + i + sd)) @ R('y', sd * 22 * fl + 7 * math.sin(t * .6 + i * 2)); s.add(G('scm', lambda: sheet(.42, .30, .05, 16)), M, surf=TORN, tex={'tPap': tx}, uCut=(ang, .0, float(sd), 0))
    return s.finish(exp=1.1, bloom=.12, dof=(z, .55, 13), seed=int(T * 24))
@shot(P(39) - .5, P(40) - 1.3, fi=.7, fo=.8)
def behind(t, d, T):
    """One second behind him, and nothing to read."""
    s = G.st; k = sss(-.6, d * .66, t); e = np.array([mix(-.75, .46, k), mix(1.55, 1.79, k), mix(-2.3, -.48, k) + .12 * t / d]); l = np.array([mix(.0, .10, k), mix(1.35, 1.20, k), mix(.2, .62, k)]); s.begin(e, l, fov=36, near=.05, far=40, lights=[dict(p=(.15, 1.75, 1.25), c=(1., .96, .88), k=1.15), dict(p=(-1.9, 2.4, 1.1), c=(.7, .8, 1.), k=1.5), dict(p=(1.6, 2.6, -1.4), c=(.7, .8, 1.), k=.35)], **{**VOID, 'amb': ((.018, .02, .025), (.006, .006, .007))}); s.add(G.man.f.stand()); br = 1.9 + .25 * math.sin(t * 1.3)
    for sd in (-1, 1): s.add(G('scm2', lambda: sheet(.19, .27, .10, 16)), Tr(.02 + sd * .098, 1.20 + .004 * math.sin(t * 1.4), .56) @ R('x', 28) @ R('y', 180 + sd * 10), surf='void surf(inout Surf s){ s.alb=vec3(.8,.78,.72); float b=smoothstep(.45,.6,fbm(vUV*vec2(5.,16.)))*.10; s.emi=vec3(1.,.97,.9)*(.62-b)*(.9+.1*fbm(vUV*3.)); }', cast=False)
    return s.finish(exp=3.2, bloom=.35, th=.45, dof=(mix(2.4, .55, k), mix(1.0, .55, k), 16), seed=int(T * 24))

# ---------------------------------------------------------------- the departure board
LET = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.'
BOARD = ['14:10 DUBLIN BUSARAS  3', '14:20 DONEGAL         1', '14:40 ROSSES POINT    2', '15:00 GALWAY          4', '15:15 STRANDHILL      2']
def flap_tex():
    k = Ink(8 * 128, 5 * 192)
    for i, c in enumerate(LET): x, y = i % 8 * 128, i // 8 * 192; k.rect(x, y, 128, 192, (.085, .088, .095)); k.text(c, x + 64, y + 146, 'sansb', 142, (.90, .89, .84), 1, 'c')
    return k.a
FLAP = 'uniform sampler2D tPap; void surf(inout Surf s){ if(vI.w<0.) discard; float v=vUV.y; float a=floor(vI.x+.5),b=floor(vI.y+.5),f=vI.z; vec2 ca=vec2(mod(a,8.),floor(a/8.+.001)),cb=vec2(mod(b,8.),floor(b/8.+.001)); bool top=v<.5; float vv=v; float who; float sh=1.; if(top){ float fold=f<.5?1.-2.*f:0.; float d=(.5-v)/.5; if(f<.5&&d<fold){ who=0.; vv=.5-(.5-v)/max(fold,.02); sh=1.-f*1.1; } else who=1.; } else { float fold=f>.5?2.*f-1.:0.; float d=(v-.5)/.5; if(f>.5&&d<fold){ who=1.; vv=.5+(v-.5)/max(fold,.02); sh=.6+.4*fold; } else who=0.; } vec2 c=who>.5?cb:ca; vec3 t=pow(texture(tPap,(c+vec2(vUV.x,vv))/vec2(8.,5.)).rgb,vec3(2.2)); float sl=smoothstep(.0,.012,abs(v-.5)); vec2 e=smoothstep(vec2(0),vec2(.05,.03),vUV)*smoothstep(vec2(0),vec2(.05,.03),1.-vUV); s.alb=t*sh*sl*e.x*e.y+vec3(.004); s.alb*=mix(1.,.72,smoothstep(.0,.5,v)*step(v,.5)); s.spec=.05*sl; s.gloss=12.; }'
@shot(P(40) - 1.3, at(40, 'And', 0) + .1, fi=.8, fo=.5)
def board(t, d, T):
    s = G.st; tx = s.texture('flap', G('flt', flap_tex)); I, K = [], []; r = np.random.default_rng(5); t0 = at(40, 'bus') - (P(40) - 1.3) - 1.6
    for j, row in enumerate(BOARD):
        for i, c in enumerate(row.ljust(24)):
            tgt = LET.index(c); st = r.integers(9, 26); beg = .2 + .022 * i + .10 * j + (0 if j != 2 else t0); q = max(0., (t - beg) * 13); n = min(int(q), st); f = min(q - n, 1.) if n < st else 0.; cur = (tgt - st + n) % len(LET); nx = (cur + 1) % len(LET) if n < st else cur
            if j == 2 and t < beg: cur = nx = 0; f = 0.
            I.append(Tr((i - 11.5) * .070, (2 - j) * .125, 0)); K.append((cur, nx, f, 1.))
    e = path([(0, -.80, -.20, 1.25), (t0 + 1.8, -.26, .02, 1.18), (d, -.12, .03, 1.02)], t); l = path([(0, -.36, .02, 0), (t0 + 1.8, -.22, .0, 0), (d, -.19, .0, 0)], t); s.begin(e, l, fov=40, near=.02, far=20, sun=(-.3, .8, .55), sunc=(2.4, 2.3, 2.1), amb=((.22, .24, .27), (.08, .08, .09)), fogc=(.004, .004, .005)); m = G('flm', lambda: sheet(.064, .112, 0, 2)); m.ivb = None; m.va = {}; s.add(m.instances(I, K), surf=FLAP, tex={'tPap': tx}, cast=False); s.add(G('flb', lambda: moved(plane(6, 4, col=(.012, .012, .013)), Tr(0, 0, -.006) @ R('x', 90))), cast=False); return s.finish(exp=1.25, bloom=.12, dof=(float(np.linalg.norm(e - l)), 1.0, 13), seed=int(T * 24))
@shot(at(40, 'And', 0) + .1, P(41) - .9, fi=.5, fo=.7)
def business(t, d, T):
    """An ordinary man at an ordinary bus stop."""
    s = G.st; g = lambda x: x - (at(40, 'And', 0) + .1); L, ex = light(14.4, .2); x = -3.2 + t * 1.18; e = (x + .55, 1.35, 5.2 - .8 * t / d); s.begin(e, (x + .85, 1.12, 0), fov=34, near=.1, far=200, shadow=((x, 1, 0), 5), bias=.008, soft=2.4, fog=(.006, 12, 0, 1), time=t, **{**L, 'sun': norm(np.array([-.55, .55, .6]))}); s.add(G('longw', lambda: join(moved(box(60, 5, .3, col=(.30, .295, .28)), Tr(10, 2.5, -1.0)), moved(box(60, .5, .36, col=(.17, .17, .165)), Tr(10, .25, -1.0)), *[moved(box(1.4, 1.7, .1, col=(.05, .055, .065)), Tr(q, 2.0, -.83)) for q in np.arange(-12, 34, 3.4)], *[moved(box(.06, 5, .1, col=(.24, .235, .225)), Tr(q, 2.5, -.82)) for q in np.arange(-13.7, 34, 6.8)])), surf='void surf(inout Surf s){ s.alb*=.80+.35*fbm(vP.xy*1.3); s.ao*=.5+.5*smoothstep(0.,1.2,vP.y); }'); s.add(G('opv', lambda: moved(plane(40, 24, col=(.34, .335, .32)), Tr(0, 0, 9))), Tr(round(x / .6) * .6 if False else 0, 0, 0), surf=PAVE); G.man.add(x, .3, 90, t * 1.18, purple='full', shoulder=True, t=t); im = s.finish(exp=ex * .60, bloom=.1, dof=(e[2] - .3, 1.8, 12), seed=int(T * 24)); k = Ink(); quote(k, ['“He looked like a man', 'that was on business.”'], 1080, 420, 60, t - g(at(40, 'he', 0) if False else at(40, 'looked')) + .3, .9); k.text('The bus inspector', 1084, 575, 'sans', 27, (.88, .88, .86), ss(g(at(40, 'business')), g(at(40, 'business')) + 1., t)); return k.over(im, .7)

# ---------------------------------------------------------------- nine hours
def beachlight(h, dull=0., ex=1.): L, e = light(h, dull); al = sunpos(h)[0]; return L, e * ex * float(np.interp(al, [-14, -4, 1, 10, 50], [.95, .92, .84, .70, .62]))
@shot(P(41) - .9, P(42) - .5, fi=.7, fo=.6)
def hours(t, d, T):
    """From three until midnight, up and down."""
    s = G.st; u = clamp((t - 1.2) / (d - 1.8)); h = 15 + 8.9 * u; L, ex = beachlight(h, .05); xm = 9.5 * math.sin(t * .95 + .4); vx = math.cos(t * .95 + .4); s.begin((mix(-5, 5, t / d), mix(4.2, 3.2, t / d), 25), (mix(-1.5, 1.5, t / d), 2.6, 0), fov=44, near=.2, far=9000, shadow=((xm, .5, 5), 16), soft=1.6, bias=.02, fog=(.0010, 60, 0, 1), time=t * 3.2, cloud=1., **L); G.beach.add(tide=mix(-.30, .02, u), chop=1.); G.man.add(xm, 5.2, 90 if vx > 0 else -90, 9.5 * math.sin(t * .95 + .4) * (1 if vx > 0 else -1) + 40, y=float(sandh(xm, 5.2)), shoulder=True); im = s.finish(exp=ex, bloom=.18, th=.95, seed=int(T * 24)); k = Ink(); m = int(h * 60) // 5 * 5; k.text(f'{m // 60:02d}:{m % 60:02d}', W - 110, 140, 'mono', 54, INK, ss(.5, 1.3, t) * (1 - ss(d - .8, d - .2, t)), 'r'); return k.over(im, .5)

# ---------------------------------------------------------------- sixteen people, and his shadow
SPOTS = [(-7.5, 5.), (-5.2, 8.2), (-3.4, 4.4), (-1.6, 7.4), (.6, 4.8), (2.6, 8.4), (4.4, 5.4), (6.8, 7.6), (8.8, 4.6), (11., 7.9), (13.2, 5.2), (15.2, 8.3), (17.2, 4.7), (19.4, 7.2), (21.6, 5.1), (23.8, 7.9)]
@shot(P(42) - .5, P(43) - .9, fi=.6, fo=.8)
def sixteen(t, d, T):
    s = G.st; g = lambda x: x - (P(42) - .5); L, ex = beachlight(19.6, .0); x = -9 + 32.5 * clamp((t - .4) / (d - .8)) ** 1.0; zp = 6.3 + .35 * math.sin(x * .5); last = ss(g(at(42, 'spends')) - .2, g(E(42)), t); e = path([(0, -13., 3.6, 17.), (d * .6, 5, 3.0, 16.), (d, 11., 8.5, 24.)], t); l = path([(0, -6., .9, 5.), (d * .6, 9, .9, 5.), (d, 9., .6, 4.)], t); s.begin(e, l, fov=36, near=.2, far=9000, shadow=((l[0], .5, 5.5), 17), soft=1.5, bias=.02, fog=(.001, 60, 0, 1), time=t + 80, cloud=.8, **{**L, 'sun': norm(np.array([-.30, .21, -.62]))}); tx = s.texture('f16', feet(np.array([[-14 + .2 * i, 6.3 + .35 * math.sin((-14 + .2 * i) * .5)] for i in range(200)]), x + 14, -12., -7., 40., 40., 2048), new=True); G.beach.add(tide=-.12, foot=(tx, (-12., -7., 40., 40.))); c = crowd()
    for i, (a, b) in enumerate(SPOTS): y = math.degrees(math.atan2(x - a, zp - b)); c.add(i, a, b, y, None, y=float(sandh(a, b)), sc=(.94, 1.02, .97, 1.05, .9)[i % 5])
    G.man.add(x, zp, 90, x + 40, y=float(sandh(x, zp)), show=False, shoulder=True); im = s.finish(exp=ex * 1.0, bloom=.15, seed=int(T * 24)); return im

# ---------------------------------------------------------------- four, five, half past nine
def masts():
    r = np.random.default_rng(9); g = []
    for i in range(15):
        x = -52 + i * 7.6 + r.uniform(-2, 2); z = r.uniform(-60, -34); h = r.uniform(7, 10.5); L_ = r.uniform(5.5, 8); y = np.linspace(-1, 1, 14); hull = np.array([[q * L_ / 2, .35 + .25 * abs(q) ** 3, .95 * math.sqrt(max(0, 1 - abs(q) ** 2.6)) * sd] for q in y for sd in (-1, 1)]); keel = np.array([[q * L_ / 2 * .9, -.25, 0] for q in y]); V_ = np.r_[hull, keel]; F_ = []
        for j in range(13): a, b, c, e = 2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 3; k = 28 + j; F_ += [[a, c, k], [c, k + 1, k], [b, k, e], [e, k, k + 1], [a, b, c], [b, e, c]]
        g += [moved(Mesh(V_, F_, col=(.62, .63, .63), flat=True), Tr(x, 0, z) @ R('y', 24)), moved(tube([[0, .4, 0], [0, h, 0]], .055, 6, col=(.5, .5, .5)), Tr(x, 0, z)), moved(tube([[0, 1.3, 0], [-2.4, 1.35, .4]], .05, 6, col=(.45, .45, .45)), Tr(x, 0, z)), moved(tube([[0, h, 0], [L_ * .46, .7, -.4]], .014, 4, col=(.35, .35, .35)), Tr(x, 0, z)), moved(tube([[0, h, 0], [-L_ * .46, .7, .4]], .014, 4, col=(.35, .35, .35)), Tr(x, 0, z))]
    return join(*g)
C1, C2, C3 = P(43) - .9, at(43, 'At', 1) - .25, at(43, 'At', 2) - .3
def clocktag(im, s, t, d): k = Ink(); k.text(s, 110, H - 96, 'mono', 54, INK, ss(.2, .8, t) * (1 - ss(d - .7, d - .1, t))); return k.over(im, .6)
@shot(C1, C2, fi=.7)
def four_pm(t, d, T):
    s = G.st; L, ex = beachlight(16., .25); x = -2.4 + 1.15 * t; s.begin((x + 3.4 - .3 * t, 1.5, 11.0), (x + .5, 1.15, 3.2), fov=33, near=.1, far=9000, shadow=((x, .7, 4), 7), soft=2., bias=.012, fog=(.001, 60, 0, 1), time=t + 12, cloud=1., **L); G.beach.add(tide=-.12); G.man.add(x, 4.4, 90, x + 30, y=float(sandh(x, 4.4)), shoulder=True, side=-1); return clocktag(s.finish(exp=ex, bloom=.1, dof=(6.8, 1.2, 10), seed=int(T * 24)), '16:00', t, d)
@shot(C2, C3)
def five_pm(t, d, T):
    s = G.st; L, ex = beachlight(17.2, .1); s.begin((-18 + 2.2 * t, 2.2, 15), (4 + .8 * t, 3.2, -40), fov=34, near=.2, far=9000, shadow=((0, 0, -30), 60), soft=1.4, bias=.06, fog=(.002, 40, 0, 1), time=t + 30, cloud=1., **{**L, 'sun': norm(np.array([-.6, .45, -.35]))}); G.beach.add(tide=-.1, chop=.45); m = G('masts', masts); s.add(m, Tr(0, .10 + .05 * math.sin(t * 1.3), 0) @ R('z', .6 * math.sin(t * .8))); x = -9 + 1.15 * t; G.man.add(x, 6.5, 90, x + 30, y=float(sandh(x, 6.5)), shoulder=True, side=-1); im = s.finish(exp=ex * .95, bloom=.12, seed=int(T * 24)); return clocktag(im, '17:00', t, d)
@shot(C3, P(44) - .9, fo=.7)
def deliberately(t, d, T):
    """How he puts down his feet."""
    s = G.st; g = lambda x: x - C3; L, ex = beachlight(21.5, .0); v = .62; x = -2 + v * t; zz = 3.0; p = np.array([[-8., zz], [12., zz]]); x0, z0, ww = x - 3., zz - 2., 5.; tx = s.texture('fd', feet(p, x + 8 + .1, x0, z0, ww, ww, 1200, fr=.0), new=True); e = (x + 1.25, .42 + float(sandh(x, zz)), zz + 1.9 + .25 * math.sin(t * .2)); s.begin(e, (x + .12, .30 + float(sandh(x, zz)), zz), fov=36, near=.05, far=9000, shadow=((x, .4, zz), 2.6), soft=2.2, bias=.006, fog=(.001, 60, 0, 1), time=t + 60, cloud=.7, **{**L, 'sun': norm(np.array([.55, .20, -.62]))}); G.beach.add(tide=-.05, wet=.33, foot=(tx, (x0, z0, ww, ww))); G.man.add(x, zz, 90, x + 8, y=float(sandh(x, zz))); im = s.finish(exp=ex * 1.05, bloom=.2, dof=(2.1, 1.1, 14), seed=int(T * 24)); k = Ink(); u = t - g(at(43, 'Stepping')) + .25; quote(k, ['“Stepping very deliberately.”'], 110, 190, 58, u, .5); return clocktag(k.over(im, .6), '21:30', t, g(at(43, 'Stepping')) - .2)

# ---------------------------------------------------------------- never quite dark
@shot(P(44) - .9, P(45) - .9, fi=.7, fo=.6)
def neverdark(t, d, T):
    s = G.st; u = clamp((t - 1.) / (d - 1.6)); h = 21.6 + 4.6 * u; L, ex = beachlight(h, .0); al, az = sunpos(h); b = az + 6 * math.sin(t * .1) - 4; v = bearing(b); E_ = np.array([0, 5.2, 14.]); s.begin(E_, E_ + v * 10 + (0, .55, 0), fov=52, near=.2, far=9000, fog=(.0010, 60, 0, 1), time=t * 5., cloud=.75, **L); G.beach.add(tide=.0, chop=.8); im = s.finish(exp=ex * .92, bloom=.3, th=.8, seed=int(T * 24)); k = Ink(); r = np.random.default_rng(1); dk = ss(-5, -10, al)
    for i in range(170):
        q = r.normal(0, 1, 3); q[1] = abs(q[1]); q /= np.linalg.norm(q)
        if q[1] > .12: a = proj(s, E_ + q * 4000); (k.circle(a[0], a[1], r.uniform(.6, 1.5), (.9, .93, 1.), dk * r.uniform(.2, .8) * ss(.12, .4, q[1]) * (.75 + .25 * math.sin(t * 3 + i)))) if a[2] > 0 else None
    m = int(h * 60) // 5 * 5; k.text(f'{m // 60 % 24:02d}:{m % 60:02d}', W - 110, 140, 'mono', 54, INK, ss(.5, 1.3, t) * (1 - ss(d - .8, d - .2, t)), 'r'); return k.over(im, .3)

# ---------------------------------------------------------------- a bench, and his glasses
def bench():
    w = (.12, .085, .055); i = (.03, .03, .033); g = [moved(rbox(1.7, .028, .085, r=.008, col=w), Tr(0, .44 + .004 * j, -.17 + j * .105)) for j in range(4)] + [moved(rbox(1.7, .085, .028, r=.008, col=w), Tr(0, .58 + j * .115, -.225 - j * .028) @ R('x', -13)) for j in range(3)]
    for x in (-.68, .68): g += [moved(tube(smooth(np.array(P_), .02, 3), .017, 8, col=i), Tr(x, 0, 0)) for P_ in ([[0, 0, .18], [0, .42, .16], [0, .43, -.2], [0, .86, -.31]], [[0, 0, -.30], [0, .22, -.24], [0, .43, -.2]])] + [moved(tube(smooth(np.array([[0, .43, .15], [0, .63, .17], [0, .64, -.02], [0, .62, -.24]]), .02, 3), .014, 8, col=i), Tr(x, 0, 0))]
    return join(*g)
def specs():
    c = (.05, .05, .055); el = lambda cx: [[cx + .025 * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)), .0175 * math.copysign(abs(math.sin(a)) ** .8, math.sin(a)), 0] for a in np.linspace(0, 2 * math.pi, 48)]; fr = [tube(el(x), .0012, 8, col=c) for x in (-.034, .034)] + [tube([[-.009, .003, 0], [0, .007, .002], [.009, .003, 0]], .0012, 8, col=c)] + [tube([[x * .059, .006, 0], [x * .066, .007, -.006], [x * .068, .006, -.05], [x * .067, .002, -.095], [x * .064, -.018, -.125]], .0011, 8, col=c) for x in (-1, 1)]
    ln = lambda cx: Mesh(np.r_[[[cx, 0, .001]], np.array(el(cx)) * (1, 1, 1) * 1.], [[0, i, i + 1] for i in range(1, 48)], n=np.tile([0, 0, 1.], (49, 1))); return join(*fr), join(ln(-.034), ln(.034))
@shot(P(45) - .9, P(46) - 1., fi=.6, fo=.7)
def benchshot(t, d, T):
    """Nobody on the bench. Only the glasses."""
    s = G.st; L, ex = beachlight(23.17, .0); by = float(sandh(0., 13.)); k = sss(.0, d + .6, t); a = math.radians(mix(28, 8, k)); r = mix(4.8, 1.75, k); c = np.array([0, by + mix(.75, 1.14, k), 13.]); e = c + np.array([math.sin(a) * r, .12, math.cos(a) * r]); s.begin(e, c, fov=38, near=.05, far=9000, shadow=None, fog=(.001, 60, 0, 1), time=t + 25, cloud=.6, **L); G.beach.add(tide=-.02, chop=.8); s.add(G('bench', bench), Tr(0, by - .02, 13.) @ R('y', 180)); f, l = G('specs', specs); M = Tr(.0, by + 1.16 + .003 * math.sin(t), 12.86) @ R('y', 180 + 6 * math.sin(t * .35)) @ R('x', 4) @ S(1.25); on = ss(.4, 1.6, t); s.add(f, M, surf='void surf(inout Surf s){ s.spec=.8; s.gloss=80.; vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,s.n); s.emi=sky(vec3(r.x,abs(r.y),r.z))*.35; }', show=on > .02); s.add(l, M, surf='uniform float uK; void surf(inout Surf s){ vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,s.n); s.alb=vec3(0); s.ao=0.; vec3 k=sky(normalize(vec3(vP.x-uEye.x,.03+abs(vL.y)*6.,vP.z-uEye.z))); s.emi=(k*vec3(1.,.96,.9)*.55+vec3(.5,.42,.3)*smoothstep(.012,.0,abs(vL.y-.002-vL.x*.10))*.5)*uK; }', blend='add', cast=False, uK=float(on)); return clocktag(s.finish(exp=ex * 1.12, bloom=.3, th=.7, dof=(r, .85, 14), seed=int(T * 24)), '23:10', t, d + 9)

# ---------------------------------------------------------------- ten minutes to midnight
F0 = P(46) - 1.
@shot(F0, P(48) - 4.0, fi=.8, fo=1.6)
def lastone(t, d, T):
    """At the edge of the water, with a plastic bag."""
    s = G.st; g = lambda x: x - F0; L, ex = beachlight(23.83, .0); f = ss(g(P(47)) - .4, g(E(47)) + 1.6, t); e = path([(0, 7.5, 2.6, 24.), (g(P(47)), 3.2, 2.1, 17.), (d, 1.2, 1.9, 14.5)], t); l = path([(0, 1.5, 1.4, 0.), (g(P(47)), .4, 1.35, 0), (d, .2, 1.35, 0)], t); s.begin(e, l, fov=34, near=.2, far=9000, shadow=None, fog=(.001, 60, 0, 1), time=t + 5, cloud=.6, **L); td = mix(-.035, .035, t / d); G.beach.add(tide=td, chop=.85, surge=1.1); y = float(sandh(0, 1.55)); items = list(s.items)
    if f < 1: G.man.add(0, 1.55, 176, 0, purple='full', stand=True, y=y, t=t)
    im = s.finish(exp=ex * .90, bloom=.25, th=.8, seed=int(T * 24))
    if 0 < f < 1: s.items = items; im = lay(im, s.finish(exp=ex * .90, bloom=.25, th=.8, seed=int(T * 24)), f)
    return clocktag(im, '23:50', t, g(P(47)) - .2)
