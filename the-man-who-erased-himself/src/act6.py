"""Afterwards: what they looked for, and did not find."""
from base import *
from act2 import CARDS, sheet, crowd, FLOOR
from act3 import feet
from act4 import beachlight
from act5 import blob, soft, _v3, rrect
from act1 import PAPER
def glow(im, k, amt=.9, s=9):
    """Lay a sheet of lines over a frame with a glow around them."""
    a = k.a[..., :3].astype(np.float32); b = cv2.GaussianBlur(cv2.resize(a, (W // 4, H // 4), interpolation=cv2.INTER_AREA), (0, 0), s / 4 * 2); b = cv2.resize(b, (W, H)) * amt + cv2.resize(cv2.GaussianBlur(cv2.resize(a, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 9), (W, H)) * amt * .7; return np.clip(k.over(im).astype(np.float32) + b, 0, 255).astype(np.uint8)
# ---------------------------------------------------------------- one line: a swell, a heart, a horizon
def beat(p):
    g = lambda c, w, a: a * math.exp(-((p - c) / w) ** 2); return g(.18, .028, .13) - g(.285, .010, .16) + g(.31, .013, 1.) - g(.338, .012, .30) + g(.55, .055, .24)
H0 = P(56) - 3.1
@shot(H0, P(57) - .5, fi=1.2, fo=.7)
def heart(t, d, T):
    g = lambda x: x - H0; m = ss(g(at(56, 'But')) - .4, g(at(56, 'But')) + 1.6, t); stop = g(at(56, 'heart')) + .25; per = 1.18; xs = np.arange(-20, W + 24, 3.); k = Ink(); im = black(); y0 = H * .54; hz = ss(stop + .6, stop + 2.6, t)
    if hz > 0: yy = np.arange(H)[:, None]; sk = np.exp(-np.abs(yy - y0) / np.where(yy < y0, 250., 90.)) * hz; im = np.clip(np.dstack([sk * 34, sk * 44, sk * 58]).repeat(W, 1), 0, 255).astype(np.uint8)
    head = (t * .235 % 1.0) if False else None; P_ = []
    for x in xs:
        tt = t - (W * .80 - x) / 420.; sw = 46 * math.sin(tt * 1.9) + 22 * math.sin(tt * 3.1 + 1) + 10 * math.sin(tt * 5.3 + 2); n = tt - stop; e = beat((tt % per) / per) * (1 if tt < stop else 0) * (1 if tt < stop - 2.5 else 1 - .5 * ss(stop - 2.5, stop, tt)); wt = ss(g(at(56, 'But')) - .2, g(at(56, 'But')) + 1.0, tt); y = -sw * (1 - wt) - 250 * e * wt; P_.append((x, y0 + y))
    c = (.80, .90, .97); k.line(P_, 3.0, c, .95); a = ss(stop + .9, stop + 3., t); return glow(im, k, .75 * (1 - .5 * a))

# ---------------------------------------------------------------- the body, as the pathologist read it
SCANB = 'uniform float uScan, uFade; void surf(inout Surf s){ vec3 V=normalize(uEye-vP); float r=pow(1.-min(abs(dot(V,s.n)),1.),1.6); float q=vP.y/.0165; float w=fwidth(q); float l=1.-smoothstep(.10,.10+max(w,.12),abs(fract(q)-.5)); l*=1.-smoothstep(.35,.9,w); float b=exp(-abs(vP.y-uScan)*26.); s.alb=vec3(0); s.ao=0.; s.emi=vec3(.42,.56,.66)*(l*(.055+.36*r)+r*.075+b*.55*(l+.25))*uFade; }'
ORGAN = 'uniform vec3 uC; uniform float uK; void surf(inout Surf s){ vec3 V=normalize(uEye-vP); float r=pow(1.-min(abs(dot(V,s.n)),1.),1.3); s.alb=vec3(0); s.ao=0.; s.emi=uC*uK*(.10+.9*r)*(.8+.4*fbm(vL.xy*40.)); }'
def bones():
    g = [moved(rbox(.036, .017, .030, r=.006, n=2), Tr(0, .94 + i * .0255, -.020 - .022 * math.sin(i * .27))) for i in range(20)]
    for i in range(9): w = .058 + .050 * math.sin((i + 1.2) / 10 * math.pi * .72); y = 1.13 + i * .030; g += [moved(tube([[sd * w * math.sin(a) * 1.0, y - .045 * (1 - math.cos(a)) * .5, -.045 + (.075) * (1 - math.cos(a))] for a in np.linspace(.15, 2.75, 22)], .0040, 6), np.eye(4)) for sd in (-1, 1)]
    for sd in (-1, 1): g += [moved(blob(.052, .062, .030, 3, .12, 30), Tr(sd * .070, .955, -.01) @ R('z', sd * 24)), moved(tube([[sd * .088, .90, 0], [sd * .092, .70, .01], [sd * .088, .52, .005]], .011, 8), np.eye(4))]
    return join(*g)
@shot(P(57) - .5, P(58) - .6, fi=.7, fo=.7)
def reading(t, d, T):
    s = G.st; g = lambda x: x - (P(57) - .5); hrt, kid, can, bon, lun, wk = [g(at(57, w)) for w in ('scars', 'kidney', 'cancer', 'bones', 'lungs', 'weeks')]; a = math.radians(-18 + 3.2 * t); c = path([(0, 1.18, 3.4), (hrt + .6, 1.30, 1.55), (kid, 1.12, 1.45), (can + .4, .98, 1.5), (lun + 1., 1.18, 2.0), (d, 1.02, 3.9)], t); s.begin((math.sin(a) * c[1], c[0] + .06, math.cos(a) * c[1]), (0, c[0], 0), fov=32, near=.05, far=30, **VOID); F_ = G.free.f; fd = 1 - .72 * ss(wk, wk + 1.6, t); s.add(F_.stand(), surf=SCANB, blend='add', cast=False, uScan=float(1.9 - ((t * .55) % 2.6)), uFade=float(fd)); cool, warm = (.42, .52, .60), (1., .42, .16); on = lambda x, q=.9: ss(x - .2, x + q, t)
    s.add(G('bones', bones), surf=ORGAN, blend='add', cast=False, uC=cool, uK=float(.42 * fd)); hb = 1 + .035 * max(0, math.sin(t * 5.2)) ** 6; s.add(G('hrt', lambda: blob(.044, .056, .040, 2, .16, 40)), Tr(.022, 1.285, .035) @ R('z', 24) @ S(hb), surf=ORGAN, blend='add', cast=False, uC=(.75, .30, .26), uK=float((.35 + .9 * on(hrt) * (1 - .5 * on(kid))) * fd))
    for sd in (-1, 1): s.add(G('lng', lambda: blob(.050, .115, .052, 6, .10, 40)), Tr(sd * .078, 1.285, -.008), surf=ORGAN, blend='add', cast=False, uC=cool, uK=float(.30 * fd))
    s.add(G('kdn', lambda: blob(.026, .050, .022, 4, .08, 30)), Tr(.058, 1.075, -.038), surf=ORGAN, blend='add', cast=False, uC=(.60, .50, .46), uK=float((.35 + .6 * on(kid) * (1 - .6 * on(can))) * fd)); r = np.random.default_rng(3); M, C_ = [], []
    for i in range(130):
        if i < 8: p = np.array([0, .915, .012]) + r.normal(0, .008, 3); t0 = can + r.uniform(-.1, .5)
        elif i < 80: y = r.uniform(.90, 1.42); sp = r.random() < .55; p = np.array([r.normal(0, .010), y, -.030]) if sp else np.array([r.choice([-1, 1]) * r.uniform(.05, .10), r.uniform(.92, 1.36), r.uniform(-.04, .04)]); t0 = bon - .5 + (p[1] - .9) * 2.6 + r.uniform(0, .5)
        else: p = np.array([r.choice([-1, 1]) * .078, 1.285, -.008]) + r.normal(0, 1, 3) * (.020, .045, .020); t0 = lun - .2 + r.uniform(0, 1.)
        k = ss(t0, t0 + .7, t) * fd; q = np.eye(4); q[0, 0] = q[1, 1] = q[2, 2] = r.uniform(.0026, .0062); q[:3, 3] = p; M.append(q); C_.append((*warm, 2.6 * k))
    b = G('ball', lambda: lathe([(math.sin(q), -math.cos(q)) for q in np.linspace(0, math.pi, 7)], 8, col=(1, 1, 1))); b.va = {}; b.ivb = None; s.add(b.instances(M, C_), surf='void surf(inout Surf s){ s.alb=vec3(0); s.ao=0.; s.emi=vI.rgb*vI.a; }', blend='add', cast=False); im = s.finish(exp=1.35, bloom=.9, th=.25, seed=int(T * 24)); k = Ink(); kd = on(kid) * (1 - on(can))
    p = [proj(s, (-.058 + .026 * math.cos(q), 1.075 + .050 * math.sin(q), -.038))[:2] for q in np.linspace(0, 2 * math.pi, 50)]; k.line(p, 2.2, INK, .85 * kd, dash=(7, 8)); return k.over(im)

# ---------------------------------------------------------------- the blood
def rotor():
    st = (.34, .35, .37); g = [lathe([(0, .10), (.05, .10), (.055, .13), (.03, .15), (0, .15)], 60, col=(.10, .105, .115)), lathe([(0, .02), (.20, .02), (.46, .10), (.475, .12), (.46, .135), (.20, .062), (.06, .055), (.05, .10)], 120, col=(.060, .064, .072))]; return join(*g)
def tubes():
    gl, bl = [], []
    for i in range(12): M = R('y', i * 30) @ Tr(0, .125, .335) @ R('x', 62); gl.append(moved(lathe([(0, -.115), (.012, -.112), (.019, -.100), (.020, -.08), (.020, .085), (.022, .088)], 24, col=(.5, .55, .6)), M)); bl += [moved(lathe([(0, -.112), (.011, -.109), (.0175, -.098), (.0182, -.08), (.0182, .005), (0, .005)], 24, col=(.115, .006, .008)), M), moved(lathe([(0, .005), (.0182, .005), (.0182, .052), (0, .052)], 24, col=(.46, .33, .13)), M), moved(lathe([(0, .080), (.0235, .080), (.0235, .108), (0, .110)], 24, col=(.10, .10, .11)), M)]
    return join(*gl), join(*bl)
@shot(P(58) - .6, P(59) - .6, fi=.7, fo=.7)
def blood(t, d, T):
    s = G.st; g = lambda x: x - (P(58) - .6); a = math.radians(20 + 5 * t); r = path([(0, 1.05), (d, .74)], t)[0]; tn = g(at(58, 'found')) - 1.; sp = lambda u: 190 * u - 60 * max(0, u - tn) ** 1.6 * (u < tn + 3); th = (np.interp(t, np.linspace(0, d, 300), np.cumsum([260 * (1 - .93 * ss(tn - 1, tn + 2.6, u)) for u in np.linspace(0, d, 300)]) * d / 300)); s.begin((math.sin(a) * r, r * .92, math.cos(a) * r), (.05, .06, .02), fov=38, near=.03, far=20, sun=(-.5, .8, .4), sunc=(1.9, 1.95, 2.05), shadow=((0, .08, 0), .65), bias=.002, soft=2.2, amb=((.22, .25, .29), (.05, .06, .07)), fogc=(.006, .007, .009)); s.add(G('bwl', lambda: lathe([(0, -.08), (.56, -.08), (.62, .0), (.63, .22), (.70, .24), (1.6, .24)], 120, col=(.045, .050, .056))), surf='void surf(inout Surf s){ s.spec=.3; s.gloss=24.; s.ao*=.35+.65*smoothstep(.0,.24,vP.y); }'); gl, bl = G('tubs', tubes)
    n = 5 if t < tn + 1.5 else 1; vel = 260 * (1 - .93 * ss(tn - 1, tn + 2.6, t)); im = None; base = list(s.items)
    for j in range(n):
        s.items = list(base); M = R('y', th + vel / 24 * .5 * j / n); s.add(G('rot', rotor), M, surf='void surf(inout Surf s){ s.spec=.7; s.gloss=60.; vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,s.n); s.emi=vec3(.16,.18,.2)*smoothstep(.0,1.,r.y)*.6; }'); s.add(bl, M, surf='void surf(inout Surf s){ s.spec=.5; s.gloss=70.; }'); s.add(gl, M, surf='void surf(inout Surf s){ vec3 V=normalize(uEye-vP); float F=pow(1.-min(abs(dot(V,s.n)),1.),2.5); s.emi=vec3(.45,.52,.58)*F*.5; s.alb=vec3(0); s.ao=0.; s.spec=.5; s.gloss=90.; }', blend='add', cast=False); f = s.finish(exp=1.0, bloom=.15, seed=int(T * 24)).astype(np.float32); im = f if im is None else im + f
    im = (im / n); im = (im * (1 - .72 * ss(tn - .3, tn + .6, t) * np.clip(1 - np.hypot((np.arange(W)[None] - 420) / 900, (np.arange(H)[:, None] - 890) / 330), 0, 1)[..., None])).astype(np.uint8); k = Ink(); on = ss(tn - .3, tn + .6, t); y0 = H - 190; x0, x1 = 110, 820; u = clamp((t - tn) / 3.6); xs = np.linspace(x0, mix(x0, x1, u), 240); r_ = np.random.default_rng(1); nz = np.convolve(r_.normal(0, 1, 260), np.ones(6) / 6, 'same')[:240]; k.line([(x0, y0 + 16), (x1, y0 + 16)], 1.2, INK, .35 * on); k.line(list(zip(xs, y0 + nz * 2.4)), 2.4, (.80, .90, .97), on); k.text('Medication', x0, y0 - 46, 'sansm', 29, INK, on); k.text('none found', x1, y0 - 46, 'mono', 27, (.95, .62, .56), ss(g(at(58, 'None')) - .1, g(at(58, 'None')) + .7, t), 'r'); return k.over(im, .6)

# ---------------------------------------------------------------- still in his pocket
def strip():
    g = [rbox(.098, .0010, .060, r=.0004, n=1, col=(.50, .51, .53))]; tb, dm = [], []
    for i in range(5):
        for j in range(2): x, z = -.038 + i * .019, -.0145 + j * .029; tb.append(moved(lathe([(0, .0006), (.0052, .0006), (.0060, .0012), (.0060, .0030), (.0050, .0037), (0, .0039)], 40, col=(.80, .80, .78)), Tr(x, 0, z))); dm.append(moved(lathe([(.0096, .0005), (.0088, .0008), (.0080, .0030), (.0066, .0050), (.0040, .0056), (0, .0057)], 40), Tr(x, 0, z)))
    return g[0], join(*tb), join(*dm)
@shot(P(59) - .6, P(60) - 2.2, fi=.7, fo=.9)
def aspirin(t, d, T):
    s = G.st; f, tb, dm = G('strip', strip); x = path([(0, -.050), (d, .034)], t)[0]; e = (x + .012, .021 + .004 * t / d, .054); s.begin(e, (x, .002, -.004), fov=34, near=.004, far=3, roll=-3 + 5 * t / d, sun=(-.70, .42, -.55), sunc=(2.6, 2.5, 2.3), shadow=((x, 0, 0), .06), bias=.0002, soft=2.4, amb=((.10, .115, .14), (.03, .03, .035)), fogc=(.004, .004, .005)); s.add(G('leather', lambda: plane(3, 3, col=(.020, .021, .023))), Tr(0, -.0012, 0), surf='void surf(inout Surf s){ float f=fbm(vP.xz*900.); s.alb*=.6+.8*f; s.n=normalize(s.n+vec3(f-.5,0,vn(vP.xz*1300.)-.5)*.5); }'); s.add(f, surf='void surf(inout Surf s){ vec3 V=normalize(uEye-vP); vec2 q=vL.xz*1500.; s.n=normalize(s.n+vec3((fract((q.x+q.y)*.12)-.5),0,(fract((q.x-q.y)*.12)-.5))*.16+vec3(fbm(vL.xz*140.)-.5,0,fbm(vL.xz*140.+5.)-.5)*.35); vec3 r=reflect(-V,s.n); s.emi=vec3(.40,.42,.45)*smoothstep(.0,.9,r.y*.5-r.x*.55+.2)*.55; s.alb*=.35; s.spec=.8; s.gloss=50.; }'); s.add(tb, surf='void surf(inout Surf s){ s.alb*=.95+.08*fbm(vP.xz*4000.); }'); s.add(dm, surf='void surf(inout Surf s){ vec3 V=normalize(uEye-vP); float F=pow(1.-min(abs(dot(V,s.n)),1.),2.6); vec3 r=reflect(-V,s.n); s.alb=vec3(0); s.ao=0.; s.emi=vec3(.5,.55,.6)*(F*.30+.35*pow(max(dot(normalize(r),uSun),0.),60.)); s.spec=.9; s.gloss=140.; }', blend='add', cast=False); return s.finish(exp=1.15, bloom=.25, th=.9, dof=(.062, .036, 15), seed=int(T * 24))

# ---------------------------------------------------------------- that is all there is
@shot(P(60) - 2.2, P(61) - 1.7, fi=1., fo=1.2)
def allthereis(t, d, T):
    """From above: his steps, the edge, the water."""
    s = G.st; L, ex = beachlight(24.6, .0); z = path([(0, 15.), (d * .5, 5.2), (d, -7.5)], t)[0]; h = path([(0, 7.5), (d * .6, 9.), (d, 13.)], t)[0]; p = G('allp', lambda: smooth([[-5.5, 24.], [-3.2, 17], [-1.0, 11], [.6, 6.], [.5, 2.2], [.3, .4]], .05, 14)); x0, z0, ww = -14., -2., 26.; tx = s.texture('fall', G('allf', lambda: feet(p, 99, x0, z0, ww, ww, 2048, 1.15))); s.begin((mix(-1.8, .6, t / d), h, z + .01 + 1.8), (mix(-1.6, .8, t / d), 0, z), fov=40, near=.2, far=900, shadow=None, time=t + 3, roll=8 - 14 * t / d, **{**L, 'sun': norm(np.array([-.3, .30, -.7])), 'sunc': (.20, .24, .32)}); G.beach.add(tide=-.03, chop=.8, foot=(tx, (x0, z0, ww, ww)), ridges=False, glit=.3); return s.finish(exp=ex * 1.25, bloom=.12, seed=int(T * 24))

# ---------------------------------------------------------------- his teeth
def cast():
    """An upper jaw in plaster. Not his: nobody has published that."""
    pl = (.56, .55, .52); W_ = [.0088, .0068, .0078, .0072, .0068, .0102, .0098]; D_ = [.0070, .0062, .0082, .0090, .0090, .0112, .0112]; H_ = [.0105, .0092, .0105, .0085, .0078, .0072, .0066]; g, gold = [], None; r = np.random.default_rng(7); curve = smooth(np.array([[a_ * .0285 * math.sin(q) ** .92 if False else 0.030 * math.sin(q), .044 * (1 - math.cos(q)) ** .86] for a_, q in [(1, v) for v in np.linspace(0, 1.72, 120)]]), .0004, 3); L_ = np.r_[0, np.cumsum(np.hypot(*np.diff(curve, axis=0).T))]
    for sd in (-1, 1):
        q = .0
        for i in range(7):
            q += W_[i] / 2; x, z = np.interp(q, L_, curve[:, 0]), np.interp(q, L_, curve[:, 1]); x2, z2 = np.interp(q + .001, L_, curve[:, 0]), np.interp(q + .001, L_, curve[:, 1]); yaw = math.degrees(math.atan2(-(z2 - z), x2 - x)); q += W_[i] / 2; w, dd, h = W_[i] / 2 * .985, D_[i] / 2, H_[i]
            a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 61), np.linspace(0, np.pi, 34)); pw = lambda v, e: np.sign(v) * np.abs(v) ** e; X_ = pw(np.cos(a), .55) * pw(np.sin(b), .55) * w; Z_ = pw(np.sin(a), .60) * pw(np.sin(b), .55) * dd; Y_ = pw(np.cos(b), .62) * h
            if i < 3: tp = np.clip(Y_ / h, 0, 1); Z_ = Z_ * (1 - .72 * tp ** 1.3); Y_ = Y_ - (h * .16 * (np.abs(X_ / w) ** 2) if i == 2 else 0) * tp
            else: nx, nz = X_ / w, Z_ / dd; cusp = .16 * np.cos(nz * math.pi * 1.0) * -1 + (.10 * np.cos(nx * math.pi * 2) * -1 if i > 4 else 0); Y_ = Y_ + np.where(Y_ > 0, cusp * h * .75 * (1 - np.maximum(np.abs(nx), np.abs(nz)) ** 4), 0)
            P_ = np.stack([X_, Y_, Z_], -1); P_[:, -1] = P_[:, 0]; n = np.arange(P_.shape[0] * P_.shape[1]).reshape(P_.shape[:2]); A, B, C, D__ = n[:-1, :-1].ravel(), n[:-1, 1:].ravel(), n[1:, 1:].ravel(), n[1:, :-1].ravel(); m = Mesh(P_.reshape(-1, 3), np.r_[np.c_[A, B, C], np.c_[A, C, D__]], col=pl); M = Tr(sd * x, .006 + (0 if i < 3 else -.0012), z) @ R('y', sd * yaw) @ R('z', r.normal(0, 1.6)) @ R('x', (-9 if i < 3 else 0) + r.normal(0, 1.5)); m = moved(m, M)
            if sd == -1 and i == 5: gold = m
            else: g.append(m)
    # gum and base
    c = np.r_[(curve * (-1, 1))[::-1], curve[1:]]; nrm = np.gradient(c, axis=0); nrm = np.stack([-nrm[:, 1], nrm[:, 0]], -1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True); pr = np.array([(-.0105, -.020), (-.0105, -.006), (-.0085, .0), (-.0050, .0040), (0, .0046), (.0050, .0040), (.0080, .0), (.0098, -.007), (.0125, -.020)]); m = len(pr); V_ = np.array([[c[i, 0] + nrm[i, 0] * a * (1 + .035 * math.sin(i * .42)), b, c[i, 1] + nrm[i, 1] * a * (1 + .035 * math.sin(i * .42))] for i in range(len(c)) for a, b in pr]); n = np.arange(len(c) * m).reshape(len(c), m); A, B, C, D__ = n[:-1, :-1].ravel(), n[:-1, 1:].ravel(), n[1:, 1:].ravel(), n[1:, :-1].ravel(); gum = Mesh(V_, np.r_[np.c_[A, B, C], np.c_[A, C, D__]], col=pl); base = moved(rbox(.088, .016, .070, r=.005, col=pl), Tr(0, -.025, .024)); N_ = len(c); h_ = N_ // 2 + 1; u = np.linspace(0, 1, 26); inn = V_.reshape(N_, m, 3)[:, 1]; L__, R__ = inn[:h_], inn[::-1][:h_]; PV = np.array([[L__[i] * (1 - q) + R__[i] * q - np.array([0, .0085 * math.sin(math.pi * q) ** .8 * min(1, (h_ - 1 - i) / 14), 0]) for q in u] for i in range(h_)]); q_ = np.arange(h_ * 26).reshape(h_, 26); A, B, C, D__ = q_[:-1, :-1].ravel(), q_[:-1, 1:].ravel(), q_[1:, 1:].ravel(), q_[1:, :-1].ravel(); pal = Mesh(PV.reshape(-1, 3), np.r_[np.c_[A, B, C], np.c_[A, C, D__]], col=pl)
    bk = np.r_[PV[0], PV[0] * (1, 0, 1) + (0, -.022, 0)]; back = Mesh(bk, sum([[[i, i + 1, 27 + i], [i, 27 + i, 26 + i]] for i in range(25)], []), col=pl); X_ = V_.reshape(N_, m, 3); caps = [Mesh(np.r_[[(X_[e][0] + X_[e][-1]) / 2], X_[e]], [[0, i, i + 1] for i in range(1, m)], col=pl) for e in (0, -1)]; return join(*g, gum, base, pal, back, *caps), gold
J1 = at(61, 'So') - .4; J2 = at(61, 'Somewhere') - .5
@shot(P(61) - 1.7, J1 + .4, fi=1.2, fo=0.)
def teeth(t, d, T):
    s = G.st; pl, gd = G('cast', cast); g = lambda x: x - (P(61) - 1.7); gt = g(at(61, 'gold')); k = path([(0, 64, 34, .20), (gt - 1.2, -6, 48, .165), (gt + 1.6, -34, 40, .098), (d, -46, 34, .088)], t); a, b, r = math.radians(k[0]), math.radians(k[1]), k[2]; w = sss(gt - 1.4, gt + .8, t); c = np.array([0, 0, .020]) * (1 - w) + np.array([-.026, .006, .030]) * w; e = c + np.array([math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)]) * r; s.begin(e, c, fov=34, near=.004, far=4, sun=(.62, .52, .40), sunc=(1.55, 1.48, 1.36), shadow=((0, 0, .02), .085), bias=.0003, soft=2.6, amb=((.12, .14, .17), (.04, .04, .045)), fogc=(.004, .004, .005)); s.add(pl, surf='void surf(inout Surf s){ float f=fbm(vP.xz*700.+vP.y*500.); s.alb*=.90+.16*f; s.n=normalize(s.n+(vec3(fbm(vP.xy*1100.),fbm(vP.yz*1100.),fbm(vP.zx*1100.))-.5)*.14); s.ao*=.35+.65*smoothstep(-.006,.010,vP.y); }'); s.add(gd, surf='void surf(inout Surf s){ vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,s.n); float k=smoothstep(-.2,1.,r.y*.8+r.x*.5); s.alb=vec3(.30,.17,.035); s.spec=1.3; s.gloss=55.; s.emi=vec3(.95,.62,.20)*(.05+.60*k*k); }'); s.add(G('csf', lambda: plane(3, 3, col=(.022, .024, .027))), Tr(0, -.033, 0)); return s.finish(exp=1.15, bloom=.25, th=.9, dof=(r, .10, 13), seed=int(T * 24))
@shot(J1, J2 + .5, fi=.4)
def hoursofcare(t, d, T):
    """The dentist's lamp, from where he would have seen it."""
    s = G.st; e = (.02 * math.sin(t * .5), .015 * math.cos(t * .4), mix(.62, .42, t / d)); s.begin(e, (0, 0, -.4), fov=44, near=.02, far=20, sun=(0, 0, 1), sunc=(0, 0, 0), amb=((.05, .055, .06), (.03, .03, .03)), lights=[dict(p=(0, 0, .15), c=(1, .97, .9), k=.05)], fogc=(.020, .024, .028)); M = Tr(.04, .06, -.35) @ R('x', 12 + 2 * math.sin(t * .7)) @ R('y', -8 + 3 * math.sin(t * .5))
    def lamp(): return join(lathe([(.16, 0), (.155, .035), (.10, .06), (0, .065)], 80, col=(.30, .31, .32)), lathe([(.16, 0), (.150, -.004), (.145, 0)], 80, col=(.42, .43, .44)))
    s.add(G('dlamp', lamp), M @ R('x', -90)); s.add(G('dlens', lambda: lathe([(.146, .004), (0, .004)], 80)), M @ R('x', -90), surf='void surf(inout Surf s){ vec2 p=vL.xz/.146; float r=length(p); float a=atan(p.y,p.x); float cell=0.; for(int i=0;i<7;i++){ vec2 c=i==0?vec2(0):.58*vec2(cos(float(i)*1.0472),sin(float(i)*1.0472)); cell+=exp(-dot(p-c,p-c)*16.); } s.alb=vec3(.04); s.ao=0.; s.emi=vec3(1.,.96,.88)*(pow(cell,1.6)*1.5+.05); }', cast=False)
    s.add(G('dmir', lambda: join(moved(lathe([(.0, 0), (.012, 0), (.0128, .001), (.012, .002), (0, .002)], 50, col=(.5, .52, .54)), np.eye(4)), moved(tube([[.010, .001, 0], [.022, .006, 0], [.13, .045, 0]], .0014, 8, col=(.4, .41, .42)), np.eye(4)))), Tr(-.045 + .012 * math.sin(t * .9), -.060 + .008 * math.sin(t * 1.1), mix(.18, .16, t / d)) @ R('x', 64) @ R('z', 12), surf='void surf(inout Surf s){ s.spec=.8; s.gloss=80.; vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,s.n); s.emi=vec3(.7,.72,.72)*smoothstep(.2,.95,-r.z)*.8+vec3(.05); }', cast=False); return s.finish(exp=1.0, bloom=.5, th=.9, dof=(mix(.80, .60, t / d), .9, 16), seed=int(T * 24))
def chart_tex(): 
    k = Ink(2400, 1600); k.rect(0, 0, 2400, 1600, (.83, .82, .77)); b = (.22, .26, .32); k.text('Name', 150, 230, 'sans', 54, b); k.line([(330, 240), (1500, 240)], 2.5, b, .6); k.text('Upper', 150, 640, 'sans', 40, b, .8); k.text('Lower', 150, 1160, 'sans', 40, b, .8); wd = [52, 44, 48, 46, 46, 68, 66, 60]
    for row, y in ((0, 660), (1, 1060)):
        for sd in (-1, 1):
            x = 0
            for i in range(8):
                w = wd[i] * 1.72; cx = 1260 + sd * (x + w / 2 + 5); x += w + 10; h = 118 if i < 3 else 104; sg = 1 if row == 0 else -1; rt = 150 if i < 3 else 130; cr = [(cx - w / 2 + w * (.5 + .5 * math.copysign(abs(math.cos(a)) ** .55, math.cos(a))), y + h / 2 * math.copysign(abs(math.sin(a)) ** .6, math.sin(a))) for a in np.linspace(0, 2 * math.pi, 50)]; root = [(cx - w * .40, y - sg * h * .44), (cx - w * .22, y - sg * (h * .5 + rt)), (cx, y - sg * (h * .5 + rt * (.35 if i > 4 else 1.04))), (cx + w * .22, y - sg * (h * .5 + rt)), (cx + w * .40, y - sg * h * .44)]; k.line(smooth(np.array(root), 8, 4), 3, b, .8); k.poly(cr, (.83, .82, .77)); k.line(cr, 3, b, .9)
                if i > 3: k.circle(cx, y, w * .20, b, .7, 2.5)
                k.text(str(i + 1), cx, y + sg * 108 + 12, 'sans', 30, b, .7, 'c')
                if row == 0 and sd == -1 and i == 5: k.poly(cr, (.70, .50, .14), .85); k.line(cr, 3, b, .9)
                if (row, sd, i) in ((0, 1, 5), (0, 1, 3), (1, 1, 5), (1, -1, 4)): [k.line([(cx - w * .42 + q * 9, y - h * .38), (cx - w * .42 + q * 9 - 14, y + h * .38)], 2.4, (.10, .12, .30), .75) for q in range(1, int(w * .84 / 9))]
        if row == 1: k.line([(1260 + 190, y - 78), (1260 + 420, y - 78), (1260 + 420, y - 60)], 6, (.10, .12, .30), .8)
    return k.a
@shot(J2, P(62) - .6, fi=.5, fo=.7)
def chart(t, d, T):
    s = G.st; tx = s.texture('chart', G('cht', chart_tex)); w, h = .24, .16; e = path([(0, .035, .125, .125), (d, -.045, .072, .010)], t); l = path([(0, .020, 0, .006), (d, -.040, 0, -.055)], t); s.begin(e, l, fov=36, near=.004, far=4, roll=-4 + 5 * t / d, sun=(-.62, .50, -.42), sunc=(2.0, 1.75, 1.4), shadow=((0, 0, 0), .2), bias=.0004, amb=((.12, .14, .17), (.05, .05, .05)), fogc=(.01, .01, .01)); s.add(G('leather2', lambda: plane(3, 3, col=(.030, .026, .022))), Tr(0, -.0012, 0)); s.add(G('chm', lambda: plane(w, h)), surf=PAPER.replace('float f2=', 'vec2 nq=(u-vec2(.375,.135))/vec2(.215,.034); float nm=1.-smoothstep(.55,1.05,max(abs(nq.x),abs(nq.y))); float sm=smoothstep(.40,.72,fbm(vec2(u.x*46.,u.y*9.))); c=mix(c,vec3(.10,.115,.16),nm*sm*.55); float f2='), tex={'tPap': tx}); return s.finish(exp=1.0, bloom=.1, dof=(float(np.linalg.norm(e - l)), .085, 13), seed=int(T * 24))

# ---------------------------------------------------------------- everybody else's drawers
DRAW = 'void surf(inout Surf s){ vec2 q=vL.xy/vec2(.46,.30); float br=smoothstep(.0,.02,fbm(vec2(vL.x*2.,vL.y*220.))-.30); s.alb*=(.82+.10*br)*vI.rgb; vec2 lb=abs(vL.xy-vec2(0,.055))-vec2(.070,.028); float l=1.-smoothstep(-.001,.001,max(lb.x,lb.y)); s.alb=mix(s.alb,vec3(.62,.60,.54),l*step(.17,vL.z)); s.spec=.25; s.gloss=30.; if(vI.w>.5) s.emi=vec3(1.,.72,.40)*.0; }'
def drawer1(): return join(moved(rbox(.455, .295, .36, r=.006, n=2, col=(.17, .185, .19)), Tr(0, 0, 0)), moved(tube([[-.055, -.045, .18], [-.055, -.045, .205], [.055, -.045, .205], [.055, -.045, .18]], .006, 8, col=(.45, .45, .44)), np.eye(4)), *[moved(box(.150, .004, .006, col=(.4, .4, .4)), Tr(0, .055 + y, .181)) for y in (-.030, .030)])
@shot(P(62) - .6, P(63) - 1.7, fi=.7, fo=.8)
def drawers(t, d, T):
    s = G.st; I, C_ = [], []; r = np.random.default_rng(5); z = path([(0, 1.3), (E(62) - P(62) - 2.2, 2.4), (d, 9.5)], t)[0]; x = path([(0, -.6), (d, 1.6)], t)[0]
    for i in range(-22, 23):
        for j in range(-11, 13): o = .16 * (r.random() < .035) * (.3 + .7 * r.random()); v = r.uniform(.8, 1.12); I.append(Tr(i * .47, j * .31, o)); C_.append((v, v, v, 0))
    m = G('dr1', drawer1); m.ivb = None; m.va = {}; s.begin((x, .12 + .2 * t / d, z), (x * .55, .05, 0), fov=44, near=.05, far=60, lights=[dict(p=(x * .4 + 2.6 * math.sin(i * 2.4), 1.5 - 2. * (i % 2), 1.7 + .5 * i), c=(.85, .93, 1.), k=2.4) for i in range(4)], fog=(.10, 4., 0, 0), fogc=(.004, .005, .006), **{q: VOID[q] for q in ('sun', 'sunc', 'amb')}); s.add(m.instances(I, C_), surf=DRAW, cast=False); s.add(G('drb_', lambda: moved(plane(40, 24, col=(.01, .01, .011)), Tr(0, 0, .13) @ R('x', 90))), cast=False); return s.finish(exp=1.3, bloom=.12, dof=(z, 2., 10), seed=int(T * 24))

# ---------------------------------------------------------------- no match
PRINT_ = '''float ridges(vec2 p,float sd){ vec2 c1=vec2(.0,.10),c2=vec2(-.42,-.52),c3=vec2(.44,-.50); float o=.5*(2.*(atan(p.y-c1.y,p.x-c1.x))-atan(p.y-c2.y,p.x-c2.x)-atan(p.y-c3.y,p.x-c3.x)); vec2 w=p+.10*(vec2(fbm(p*2.+sd),fbm(p*2.+sd+7.))-.5); float r=length((w-c1)*vec2(1.,.72+.25*sin(sd*1.7))); float fl=.10+abs(w.y-c1.y)*.86+.10*sin(w.x*3.+sd); r=mix(r,fl,smoothstep(.10,.62,c1.y-w.y)); float s1=sin(r*104.+(mod(floor(sd),2.)<.5?1.:2.)*atan(w.y-c1.y,w.x-c1.x)*(1.-smoothstep(.10,.45,c1.y-w.y))+6.5*fbm(p*2.3+sd)); return s1; }'''
PRN = 'uniform float uSd, uScan, uK; ' + PRINT_ + ' void surf(inout Surf s){ vec2 p=(vUV-.5)*vec2(1.5,-2.); float sd=uSd+vI.x; float m=1.-smoothstep(.80,.98,length(p*vec2(1.28,.98))+.10*fbm(p*4.+sd)); float r=ridges(p,sd); float b=fbm(p*70.+sd); float l=smoothstep(-.1,.55,r+(b-.5)*1.1)*m*(.55+.6*fbm(p*5.+sd)); float sc=exp(-abs(vUV.y-uScan)*70.); s.alb=vec3(0); s.ao=0.; s.emi=vec3(.62,.72,.78)*l*uK*vI.w*(1.+2.2*sc)+vec3(.30,.40,.46)*sc*.35*vI.w*step(0.,uScan); }'
N1 = at(63, 'There') - .5
@shot(P(63) - 1.7, N1, fi=.8, fo=.4)
def nomatch(t, d, T):
    s = G.st; g = lambda x: x - (P(63) - 1.7); s.begin((.35 - .5 * t / d, .05, 3.15 - .35 * t / d), (.0, 0, 0), fov=40, near=.05, far=60, **VOID); m = G('prm', lambda: sheet(.78, 1.04, 0, 2)); m.ivb = None; m.va = {}; q = t * 9; i = int(q); fast = t > g(at(63, 'fingerprints')) - .4; sc = (t * .55) % 1.3 - .15; s.add(m.instances([Tr(-.62, 0, .1)], [(0, 0, 0, 1.)]), surf=PRN, cast=False, uSd=3.7, uScan=float(sc), uK=1.15); m2 = G('prm2', lambda: sheet(.78, 1.04, 0, 2)); I, K = [], []; done = ss(g(at(63, 'nothing')) - .1, g(at(63, 'nothing')) + .8, t); r = np.random.default_rng(3); w0 = g(at(63, 'nothing')) - .1; off = 1.9 * (min(t, w0) + (1 - math.exp(-max(0, t - w0) / .5)) * .5)
    for j in range(14): y = ((j - off) % 14) - 7; k = max(0, 1 - (y / 1.6) ** 2); I.append(Tr(.66, y * 1.16, .1)); K.append((11 + j * 7.7 + (int((off - j + 28) // 14)) * 3.1, 0, 0, .72 * k * (1 - .6 * done)))
    m2.ivb = None; m2.va = {}; s.add(m2.instances(I, K), surf=PRN, cast=False, uSd=0., uScan=-9., uK=.9, blend='add'); im = s.finish(exp=1.2, bloom=.5, th=.35, seed=int(T * 24)); k = Ink(); x0 = W * .5
    for n, (w, l) in enumerate((('photograph', 'photograph'), ('fingerprints', 'fingerprints'), ('D', 'DNA'))): o = ss(g(at(63, w)) - .1, g(at(63, w)) + .6, t); y = H - 176 + n * 44; k.text(l, 110, y, 'sansm', 28, INK, o); k.text('no match', 330, y, 'mono', 26, (.95, .62, .56), ss(g(at(63, 'nothing')) - .2 + n * .22, g(at(63, 'nothing')) + .3 + n * .22, t))
    return k.over(im, .4)
def news_tex(seed=3, notice=True):
    w, h = 2000, 2800; k = Ink(w, h); k.rect(0, 0, w, h, (.80, .785, .735)); r = np.random.default_rng(seed); b = (.13, .13, .135)
    def lines(x, y, ww, n, lh=17, z=7, last=.6):
        for i in range(n):
            q = x; e = x + ww * (1 if (i + 1) % 9 else last)
            while q < e - 8: l = min(r.uniform(12, 62), e - q); k.rect(q, y + i * lh, l, z, b, r.uniform(.50, .72)); q += l + 7
    k.rect(100, 96, w - 200, 6, b, .9); k.rect(100, 300, w - 200, 3, b, .9); q = 330
    while q < 1660: l = r.uniform(90, 210); k.rect(q, 150, min(l, 1670 - q), 100, b, .88); q += l + 36
    cw = 340; X0 = [100 + i * (cw + 25) for i in range(5)]
    for i, x in enumerate(X0):
        y = 350
        while y < h - 160:
            if (i in (1, 2)) and 350 <= y < 1300: y = 1330; continue
            hd = r.random() < .5
            if hd: lines(x, y, cw, int(r.integers(1, 3)), 50, 30, .7); y += 118
            n = int(r.integers(14, 34)); n = min(n, int((h - 150 - y) / 17)); lines(x, y, cw, n); y += n * 17 + 34; k.rect(x, y - 14, cw, 2, b, .5)
        if i: k.rect(x - 13, 330, 1.5, h - 460, b, .4)
    x = X0[1]; k.rect(x, 350, cw * 2 + 25, 930, (.80, .785, .735)); lines(x, 360, cw * 2 + 25, 2, 84, 54, .8)
    if not notice: k.rect(x, 560, cw * 2 + 25, 500, (.55, .54, .52)); k.rect(x, 560, cw * 2 + 25, 210, (.66, .65, .62)); k.poly([(x, 790)] + [(x + q, 770 - 60 * math.sin(q * .006 + 1) ** 2 - 14 * math.sin(q * .03)) for q in range(0, 706, 8)] + [(x + 705, 790)], (.36, .355, .34))
    if notice: k.rect(x + 150, 560, 405, 500, (.60, .59, .56)); k.circle(x + 352, 760, 92, (.44, .43, .41)); k.poly([(x + 352 + 176 * math.cos(a), 1060 + 190 * min(0, math.sin(a))) for a in np.linspace(math.pi, 2 * math.pi, 40)], (.44, .43, .41)); k.rect(x + 150, 560, 405, 500, b, .8, 4)
    lines(x, 1100, cw * 2 + 25, 10, 17); return k.a
WEB = 'uniform sampler2D tPap; uniform float uRun; void surf(inout Surf s){ vec2 u=vec2(vUV.x,fract(-vUV.y-uRun)); vec3 c=pow(textureGrad(tPap,u,dFdx(vUV),dFdy(vUV)).rgb,vec3(2.2)); s.alb=c*.92; s.trans=.35; s.ao=vC.a; }'
def webmesh():
    P_ = []; [P_.append((-2.6 + i * .06, 1.35)) for i in range(20)]
    def arc(cx, cy, r, a0, a1, n=30): [P_.append((cx + r * math.cos(a), cy + r * math.sin(a))) for a in np.linspace(a0, a1, n)]
    arc(-1.05, .95, .40, math.pi / 2, 0); arc(-.25, .35, .40, math.pi, 2 * math.pi); arc(.55, .95, .40, math.pi, 0); arc(1.35, .35, .40, math.pi, 2 * math.pi - .5); [P_.append((1.72 + i * .10, .16 + i * .055)) for i in range(1, 18)]; P_ = smooth(np.array(P_), .02, 2); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P_, axis=0).T))]; n = len(P_); V_ = np.r_[np.c_[P_, np.full(n, -.5)], np.c_[P_, np.full(n, .5)]]; uv = np.r_[np.c_[np.zeros(n), d / 1.4], np.c_[np.ones(n), d / 1.4]]; i = np.arange(n - 1); return Mesh(V_, np.r_[np.c_[i, i + 1, n + i + 1], np.c_[i, n + i + 1, n + i]], uv=uv)
def ramp_v(m): i = np.argmin(np.hypot(m.a[:, 0] - 2.55, m.a[:, 1] - .62)); return float(m.a[i, 10])
@shot(N1, P(64) - 1.1, fi=.4, fo=.9)
def press(t, d, T):
    """A picture of him, printed a great many times."""
    s = G.st; g = lambda x: x - N1; tx = s.texture('news', G('nwt', news_tex), repeat=True); st = g(at(63, 'nobody')) - .6; v = lambda u: 1.5 * (1 - ss(st - 1.6, st + 1.4, u)); us = np.linspace(0, d, 700); cr = np.r_[0, np.cumsum([v(u) * d / 699 for u in us[1:]])]; run = float(np.interp(t, us, cr)); wb = G('web', webmesh); vv = wb.a[:, 9:12] if False else None; G.d['runC'] = float(cr[-1]) - .286 - G('wv', lambda: ramp_v(wb)); e = path([(0, -2.3, 2.5, 1.7), (d * .5, .2, 2.5, 1.3), (d, 1.95, 1.72, .20)], t); l = path([(0, -.6, 1.0, 0), (d * .5, 1.0, .75, 0), (d, 2.52, .60, -.02)], t); s.begin(e, l, fov=38, near=.05, far=30, sun=(-.4, .8, .5), sunc=(2.0, 1.9, 1.7), shadow=((0, .7, 0), 2.6), bias=.006, soft=2.2, amb=((.13, .15, .18), (.04, .04, .045)), fogc=(.006, .007, .008)); s.add(G('web', webmesh), surf=WEB, tex={'tPap': tx}, uRun=float(-run + G.d['runC'])); rl = G('rl', lambda: moved(join(lathe([(.385, -.62), (.385, .62)], 72, col=(.055, .058, .062)), lathe([(.375, -.621), (0, -.621)], 72, col=(.03, .032, .034)), lathe([(0, .621), (.375, .621)], 72, col=(.03, .032, .034)), lathe([(.375, .612), (.375, .621), (.385, .62)], 72, col=(.05, .05, .055)), lathe([(0, .66), (.05, .66), (.05, .62)], 24, col=(.10, .10, .10))), R('x', 90))); [s.add(rl, Tr(x, y, 0) @ R('z', run * 200 * sg), surf='void surf(inout Surf s){ s.spec=.5; s.gloss=30.; s.alb*=.8+.4*fbm(vL.xy*9.); if(abs(vL.z)>.6&&length(vL.xy-vec2(.2,0))<.05) s.alb*=.2; }') for x, y, sg in ((-1.05, .95, -1), (-.25, .35, 1), (.55, .95, -1), (1.35, .35, 1))]; s.add(G('pfl_', lambda: plane(20, 20, col=(.03, .032, .035))), Tr(0, -.3, 0)); return s.finish(exp=1.15, bloom=.1, dof=(float(np.linalg.norm(e - l)), 1.5, 11), seed=int(T * 24))

# ---------------------------------------------------------------- three months; six people
G1 = at(64, 'And') - .4
@shot(P(64) - 1.1, G1, fi=.8, fo=.5)
def mortuary(t, d, T):
    s = G.st; x = path([(0, -1.6), (d, 1.5)], t)[0]; I = [Tr(i * .78, j * .72 + .36, 0) for i in range(-7, 9) for j in range(4)]; K = [(1, 1, 1, float(i == 1 and j == 1)) for i in range(-7, 9) for j in range(4)]; m = G('mdr', lambda: join(rbox(.74, .68, .08, r=.02, col=(.32, .335, .35)), moved(rbox(.05, .20, .05, r=.015, col=(.55, .56, .57)), Tr(.28, .02, .06)), moved(box(.16, .07, .006, col=(.62, .61, .57)), Tr(-.12, .18, .042)))); m.ivb = None; m.va = {}; fl = .8 + .2 * math.sin(t * 2.2 + 3 * math.sin(t * 1.3)); s.begin((x - .5, 1.35, 2.9), (x + .55, 1.15, 0), fov=40, near=.05, far=40, lights=[dict(p=(q, 3.1, 1.4), c=(.75, .95, 1.), k=2.1) for q in (-4, -1.4, 1.2, 3.8)], fog=(.12, 3.5, 0, 0), fogc=(.006, .009, .011), sun=(0, 1, 0), sunc=(0, 0, 0), amb=((.05, .062, .07), (.02, .025, .028))); s.add(m.instances(I, K), surf='void surf(inout Surf s){ float b=fbm(vec2(vL.x*190.,vL.y*3.)); s.alb*=.85+.25*b; s.n=normalize(s.n+vec3(b-.5,0,0)*.10); s.spec=.55; s.gloss=22.; }', cast=False); s.add(G('mfl', lambda: moved(plane(30, 12, col=(.16, .175, .18)), Tr(0, 0, 5))), surf=TILE, uTile=.3, uGrout=(.6, .6, .6), cast=False); return s.finish(exp=1.35, bloom=.25, th=.8, dof=(3., 1.5, 9), seed=int(T * 24))
GRASS = 'void surf(inout Surf s){ vec2 p=vP.xz; float d=length(uEye-vP); float n=fbm(p*1.1), f=fbm(p*26.), g=vn(p*vec2(120.,120.)); vec3 c=mix(vec3(.045,.066,.024),vec3(.098,.105,.045),n)*(.62+.55*f+.25*(g-.5)*exp(-d*.12)); vec2 q=abs(p-vec2(0,0))-vec2(.55,1.15); float gr=1.-smoothstep(-.03,.05,max(q.x,q.y)+.06*(f-.5)); vec3 e=mix(vec3(.075,.052,.034),vec3(.11,.082,.055),f)*(.7+.6*vn(p*40.)); s.alb=mix(c,e*vC.r+c*(1.-vC.r)*1.05,gr*.98); s.n=normalize(s.n+vec3(f-.5,0,vn(p*60.)-.5)*.5); }'
SIX = [(-1.0, -.95, 90), (-1.05, .15, 84), (-1.0, 1.15, 96), (1.02, -.7, -92), (1.0, .55, -86), (.12, 1.95, 182)]
def stones(gap=True):
    r = np.random.default_rng(4); g = []
    for i in range(-9, 10):
        for j in range(-5, 7):
            if (i == 0 and j in (0, 1, 2)) or r.random() < .10: continue
            x, z = i * 2.5 + r.normal(0, .07), j * 3.4 - 1.65; h = r.uniform(.75, 1.25); w = r.uniform(.55, .80); c = tuple(np.array((.22, .22, .21)) * r.uniform(.6, 1.3)); k = r.integers(0, 3); g.append(moved(rbox(w, .16, .32, r=.02, n=1, col=c), Tr(x, .08, z)))
            if k == 2: g += [moved(rbox(.14, h * 1.15, .12, r=.02, n=1, col=c), Tr(x, h * .57 + .1, z)), moved(rbox(.55, .13, .12, r=.02, n=1, col=c), Tr(x, h * .85 + .1, z))]
            else: a = np.linspace(0, math.pi, 14); pts = [(-w / 2 * .92, 0), (w / 2 * .92, 0)] + [(w / 2 * .92 * math.cos(q), h * .78 + (w * .42 if k else w * .12) * math.sin(q)) for q in a]; n = len(pts); V_ = [(p, q, zz) for zz in (.06, -.06) for p, q in pts]; F_ = [[0, q, q + 1] for q in range(1, n - 1)] + [[n, n + q + 1, n + q] for q in range(1, n - 1)] + sum([[[q, n + q, (q + 1) % n], [(q + 1) % n, n + q, n + (q + 1) % n]] for q in range(n)], []); g.append(moved(Mesh(np.array(V_), F_, flat=True, col=c), Tr(x, .14, z) @ R('x', r.normal(0, 1.5)) @ R('z', r.normal(0, 1.2))))
    return join(*g)
class Mourners:
    HAIR = ((.075, .045, .028), (.20, .15, .09), (.035, .030, .028), (.12, .075, .045), (.23, .22, .21), (.055, .040, .030))
    COAT = ((.022, .028, .046), (.016, .016, .018), (.022, .028, .046), (.022, .028, .046), (.030, .028, .027), (.022, .028, .046))
    def __init__(m, st): m.st = st; m.m = [Figure('other' if i in (1, 4) else 'free', [((.42, .33, .27), c, (.02, .02, .02), h)][0]) for i, (c, h) in enumerate(zip(m.COAT, m.HAIR))]
    def add(m, i, x, z, yaw, dist=None, sc=1.): f = m.m[i % 6]; m.st.add(f.stand(), Tr(x, 0, z) @ R('y', yaw) @ S(sc))
def cemetery(t, h, earth=1., sun=None, people=True, look_=None, eye=None, fov=36, up=(0, 1, 0), roll=0., expo=.72, dof=None, seed=0):
    s = G.st; L, ex = light(h, .1); s.begin(eye, look_, fov=fov, near=.1, far=900, roll=roll, shadow=((0, .5, 0), 13), soft=1.8, bias=.02, fog=(.006, 14, 0, 1), time=t, cloud=.8, **{**L, 'sun': norm(np.array(sun or (-.72, .36, .42)))}); m = G('gras', lambda: plane(400, 400)); m.a[:, 6:9] = earth; m.dirty = m.vbo is not None; s.add(m, surf=GRASS, cast=False); s.add(G('stones', stones), surf='void surf(inout Surf s){ float f=fbm(vP.xy*7.+vP.z*5.); s.alb*=.65+.7*f; s.alb=mix(s.alb,vec3(.17,.175,.10),smoothstep(.55,.7,fbm(vP.xy*4.+vP.z*9.))*.6); s.ao*=.4+.6*smoothstep(0.,.3,vP.y); }')
    if people:
        c = G('mourn', lambda: Mourners(s)); [c.add(i, x, z, y + 2 * math.sin(t * .4 + i), None, sc=(1., 1.03, .98, 1.01, .96, 1.02)[i]) for i, (x, z, y) in enumerate(SIX)]
    return s.finish(exp=ex * expo, bloom=.12, dof=dof, seed=seed)
@shot(G1, P(65) - .7, fi=.5, fo=.8)
def burial(t, d, T):
    h = path([(0, 8.5), (d, 17.)], t)[0]; a = math.radians(-26 + 26 * sss(-2, d + 2, t)); return cemetery(t, 17.2, 1., (-.80, .30, .34), True, (0, 0, 0), (math.sin(a) * h * .22, h, math.cos(a) * h * .22), 40, seed=int(T * 24), expo=.80)
@shot(P(65) - .7, P(66) - 3.9, fi=.9, fo=1.6)
def unmarked(t, d, T):
    k = sss(-1, d + 1, t); e = (mix(-3.8, 1.1, k), mix(.95, 1.35, k), mix(4.6, 4.1, k)); return cemetery(t + 30, 20.6, 0., (-.70, .20, -.35), False, (mix(-1.6, .1, k), .32, mix(-.6, -.4, k)), e, 34, seed=int(T * 24), expo=.95, dof=(4.6, 1.5, 11))
