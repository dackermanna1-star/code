"""Tuesday: what was left on the sand, and what was not."""
from base import *
from act2 import CARDS, sheet, stamp_tex, crowd
from act3 import note_tex, feet
from act4 import beachlight, specs, zipbag, clocktag
# ---------------------------------------------------------------- fog
T0 = P(48) - 4.
@shot(T0, P(49) - .45, fi=2., fo=.8)
def fog(t, d, T):
    """Two people running, who stop."""
    s = G.st; g = lambda x: x - T0; L, ex = light(6.75, .75); stop = g(at(48, 'see')) + .1; v = 1.75; lift = sss(g(at(48, 'fog', 1)) - .5, d, t); fd = mix(.080, .045, lift); hz = np.array(L['sky']['hor']) * .92; L['sky'] = dict(zen=tuple(hz * .96), hor=tuple(hz), glow=(0, 0, 0), p=(3, 6, 0, 4)); s.begin((mix(3.6, 2.6, t / d), 1.62, 9.4), (-12, 1.25, mix(3.6, 4.4, t / d)), fov=34, near=.2, far=9000, shadow=None, fog=(fd, 3., 0, 1), time=t + 9, **L); G.beach.add(tide=-.16, chop=.6, ridges=False); c = crowd()
    for i, (dx, z, sc, dl) in enumerate(((0, 4.6, 1.02, 0.), (-1.5, 5.7, .93, .35))):
        q = stop + dl - .9; u = t if t < q else q + (1.1 * (1 - math.exp(-(t - q) / .75))); x = -5.2 + dx + v * (u - (q + 1.1)); y = float(sandh(x, z)); st = float(ss(q + .2, q + 1.7, t)); c.add(1 if i == 0 else 3, x, z, 90 + 78 * ss(q + .5, q + 2.6, t), x * sc + 60, rest=st, y=y, sc=sc, cast=False)
    im = s.finish(exp=ex * .90, bloom=.35, th=.75, seed=int(T * 24)); return day(im, 'TUESDAY', '16 June 2009', t, .6, 4.8)

# ---------------------------------------------------------------- cold stone
def blob(sx, sy, sz, seed=0, rough=.18, n=96, flat=None):
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 2 * n + 1), np.linspace(0, np.pi, n)); x, y, z = np.cos(a) * np.sin(b), np.cos(b), np.sin(a) * np.sin(b); r = np.ones_like(x)
    for k, am in ((1.3, 1.), (2.9, .5), (6.1, .22), (13., .09), (27., .04)): r += rough * am * ((_v3(x * k + seed, y * k + seed * 2.1, z * k)) - .5) * 2
    P_ = np.stack([x * r * sx, y * r * sy, z * r * sz], -1); P_[:, -1] = P_[:, 0]
    if flat is not None: P_[..., 1] = np.where(P_[..., 1] > flat, flat + (P_[..., 1] - flat) * .16, P_[..., 1])
    i = np.arange(P_.shape[0] * P_.shape[1]).reshape(P_.shape[:2]); A, B, C, D_ = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); return Mesh(P_.reshape(-1, 3), np.r_[np.c_[A, B, C], np.c_[A, C, D_]])
def _v3(x, y, z):
    h = lambda a, b, c: np.modf(np.abs(np.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453))[0]; ix, iy, iz = np.floor(x), np.floor(y), np.floor(z); fx, fy, fz = [(lambda f: f * f * (3 - 2 * f))(q - np.floor(q)) for q in (x, y, z)]; o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + h(ix + a, iy + b, iz + c) * (fx if a else 1 - fx) * (fy if b else 1 - fy) * (fz if c else 1 - fz)
    return o
MARB = 'void surf(inout Surf s){ vec2 q=vL.xy*13.+vL.z*9.; float f=fbm(q); float v=1.-smoothstep(0.,.055,abs(fbm(q*.7+f*1.6)-.5)); float v2=1.-smoothstep(0.,.02,abs(fbm(q*1.9+f*2.)-.52)); s.alb=mix(vec3(.060,.070,.078),vec3(.58,.59,.58),clamp(v*.85+v2*.45,0.,1.))*(.88+.2*f); float wet=1.-smoothstep(.05,.16,vP.y); vec3 V=normalize(uEye-vP); s.n=normalize(s.n+(vec3(fbm(vL.xy*50.),fbm(vL.yz*50.),fbm(vL.zx*50.))-.5)*.10); vec3 r=reflect(-V,s.n); float F=.05+.75*pow(1.-clamp(dot(V,s.n),0.,1.),4.); s.alb*=mix(1.,.62,wet); s.emi+=sky(vec3(r.x,abs(r.y),r.z))*F*(.10+.34*wet); s.ao*=.45+.55*smoothstep(0.,.14,vP.y); }'
@shot(P(49) - .45, P(50) - 1.4, fi=.8, fo=.9)
def marble(t, d, T):
    s = G.st; L, ex = light(6.9, .8); a = math.radians(-24 + 5 * t); r = mix(.80, .56, t / d); y0 = float(sandh(0, 1.2)); c = np.array([0, y0 + .09, 1.2]); e = c + np.array([math.sin(a) * r, .30, math.cos(a) * r]); s.begin(e, c, fov=34, near=.03, far=9000, shadow=None, fog=(.045, 3., 0, 1), time=t * .8 + 31, **L); td = .035 + .020 * math.sin(t * .8 - .6); G.beach.add(tide=td, surge=.55, chop=.5, ridges=False)
    for i, (x, z, k, y) in enumerate(((0, 1.2, 1., 0), (-.34, .98, .42, .01), (.38, 1.42, .33, .0), (.24, .80, .25, 0), (-.52, 1.5, .30, 0))): s.add(G(f'mb{i}', lambda: blob(.21, .125, .17, 3 + i * 2, .10)), Tr(x, float(sandh(x, z)) + .045 * k, z) @ R('y', 40 * i) @ S(k), surf=MARB)
    return s.finish(exp=ex * .62, bloom=.15, dof=(r, .55, 14), seed=int(T * 24))

# ---------------------------------------------------------------- folded
CLOTH = 'uniform float uWv; void surf(inout Surf s){ vec3 q=vL*uWv; vec3 a=abs(vN); vec2 p=a.y>.6?q.xz:a.x>.6?q.zy:q.xy; float w=sin(p.x*6.283)*sin(p.y*6.283); float n=fbm(p*.05); s.alb*=(.82+.10*w*exp(-length(uEye-vP)*.9)+.30*n); s.n=normalize(s.n+(vec3(fbm(vL.xz*22.),fbm(vL.zy*22.),fbm(vL.xy*22.))-.5)*.40); s.ao*=vC.a; }'
def soft(w, h, d, col, seed, ao=1., n=54):
    """A cushion of cloth: a rounded slab that sags a little."""
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 2 * n + 1), np.linspace(0, np.pi, n)); p = lambda v, e: np.sign(v) * np.abs(v) ** e; x, y, z = p(np.cos(a), .20) * p(np.sin(b), .16), p(np.cos(b), .75), p(np.sin(a), .20) * p(np.sin(b), .16); X_, Z_ = x * w / 2, z * d / 2; sag = (_v3(X_ * 11 + seed, Z_ * 11, X_ * 0 + 2.) - .5) * h * .8 + (_v3(X_ * 30 + seed, Z_ * 9, X_ * 0 + 5.) - .5) * h * .35; X_ = X_ + (_v3(Z_ * 14, y + seed, X_ * 0) - .5) * .010 * np.abs(x) ** 4; Z_ = Z_ + (_v3(X_ * 14, y + seed, X_ * 0 + 3) - .5) * .010 * np.abs(z) ** 4; P_ = np.stack([X_, y * h / 2 + sag, Z_], -1); P_[:, -1] = P_[:, 0]; i = np.arange(P_.shape[0] * P_.shape[1]).reshape(P_.shape[:2]); A, B, C, D_ = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); return Mesh(P_.reshape(-1, 3), np.r_[np.c_[A, B, C], np.c_[A, C, D_]], col=col, ao=ao)
def fold(w, d, n, col, h=.016, seed=0):
    r = np.random.default_rng(seed); g = [moved(soft(w * r.uniform(.955, 1.), h * r.uniform(1.1, 1.5), d * r.uniform(.955, 1.), tuple(np.array(col) * r.uniform(.88, 1.08)), seed * 9 + i, .55 + .45 * (i == n - 1)), Tr(r.normal(0, .003), (i + .5) * h, r.normal(0, .003)) @ R('y', r.normal(0, .8))) for i in range(n)]; return join(*g), n * h
def shoe():
    n, m = 60, 28; V_ = []; t = np.linspace(0, 1, n); L_ = .30; w = np.interp(t, [0, .04, .12, .30, .48, .68, .84, .95, 1.], [.004, .022, .033, .031, .036, .049, .046, .028, .004]); w = np.convolve(np.r_[[w[0]] * 2, w, [w[-1]] * 2], np.ones(5) / 5, 'valid'); h = np.interp(t, [0, .05, .14, .30, .42, .55, .75, .92, 1.], [.045, .078, .086, .082, .083, .066, .046, .034, .012]); h = np.convolve(np.r_[[h[0]] * 3, h, [h[-1]] * 3], np.ones(7) / 7, 'valid'); cx = .006 * np.sin(t * np.pi * 1.2 + .4); a = np.linspace(0, np.pi, m)
    for i in range(n): c, si = np.cos(a), np.sin(a); V_.append(np.stack([cx[i] + w[i] * np.sign(c) * np.abs(c) ** .62, .014 + (h[i]) * si ** .72, np.full(m, (t[i] - .5) * L_)], -1))
    V_ = np.array(V_); i = np.arange(n * m).reshape(n, m); A, B, C, D_ = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); up = Mesh(V_.reshape(-1, 3), np.r_[np.c_[A, C, B], np.c_[A, D_, C]], col=(.032, .026, .023)); a2 = np.linspace(0, 2 * np.pi, 90)
    out = lambda y, k: np.array([[cx[int(q * (n - 1))] + (w[int(q * (n - 1))] * k + .003) * sg, y, (q - .5) * L_ * 1.015] for sg, q in [(1, v) for v in np.linspace(0, 1, 45)] + [(-1, v) for v in np.linspace(1, 0, 45)]]); lo, hi = out(0, 1.0), out(.017, 1.03); N = 90; side = Mesh(np.r_[lo, hi], [[j, (j + 1) % N, N + (j + 1) % N] for j in range(N)] + [[j, N + (j + 1) % N, N + j] for j in range(N)], col=(.012, .012, .012)); cap = Mesh(np.r_[hi, [hi.mean(0)]], [[j, (j + 1) % N, N] for j in range(N)], col=(.02, .018, .017)); op = moved(lathe([(0, 0), (.022, 0), (.026, .004), (.022, .006)], 30, col=(.004, .004, .004)), Tr(cx[14], .092, -.088) @ R('x', 5) @ S(.95, 1, 2.1)); lc = [moved(tube([[-.017, 0, 0], [0, .005, .001], [.017, 0, 0]], .0018, 6, col=(.015, .013, .012)), Tr(.002, .094 - j * .0052, -.018 + j * .013)) for j in range(5)]; return join(up, side, cap, op, *lc)
def belt():
    P_ = []; r0 = .031
    for a in np.linspace(0, 2 * math.pi * 3.6, 230): r = r0 + a * .0013; P_.append((math.cos(a) * r, math.sin(a) * r))
    P_ = np.array(P_); v = P_[-1] - P_[-2]; v /= np.linalg.norm(v); P_ = np.r_[P_, [P_[-1] + v * .006 * k + np.array([-v[1], v[0]]) * .00012 * k * k for k in range(1, 22)]]; n = len(P_); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P_, axis=0).T))]; V_ = np.r_[np.c_[P_[:, 0], np.zeros(n), P_[:, 1]], np.c_[P_[:, 0], np.full(n, .034), P_[:, 1]]]; uv = np.r_[np.c_[d, np.zeros(n)], np.c_[d, np.ones(n)]]; i = np.arange(n - 1); return Mesh(V_, np.r_[np.c_[i, i + 1, n + i + 1], np.c_[i, n + i + 1, n + i]], uv=uv, col=(.10, .055, .028)), P_[-1]
ROCK = 'void surf(inout Surf s){ float n=fbm(vL.xz*5.+vL.y*3.), b=fbm(vL.xy*21.+vL.z*17.); s.alb=mix(vec3(.13,.135,.14),vec3(.25,.24,.225),n)*(.75+.5*b); float l=smoothstep(.60,.66,fbm(vL.xz*8.+9.)); s.alb=mix(s.alb,vec3(.34,.33,.26),l*.5); s.n=normalize(s.n+(vec3(fbm(vL.xy*30.),fbm(vL.yz*30.),fbm(vL.zx*30.))-.5)*.7); s.spec=.12; s.gloss=18.; s.ao*=.4+.6*smoothstep(-.1,.45,vP.y); }'
def pile(s, M, sh=True):
    a, h1 = G('f1', lambda: fold(.36, .30, 3, (.060, .058, .050), .021, 1)); b, h2 = G('f2', lambda: fold(.35, .29, 2, (.035, .042, .062), .024, 2)); c, h3 = G('f3', lambda: fold(.36, .30, 2, (.018, .018, .019), .034, 3)); s.add(a, M, surf=CLOTH, uWv=420.); s.add(b, M @ Tr(0, h1, 0) @ R('y', 1.5), surf=CLOTH, uWv=260.); s.add(c, M @ Tr(0, h1 + h2, .0) @ R('y', -2), surf='void surf(inout Surf s){ s.n=normalize(s.n+(vec3(fbm(vL.xz*40.),fbm(vL.zy*40.),fbm(vL.xy*40.))-.5)*.55); s.spec=.5; s.gloss=26.; s.alb*=.8+.5*fbm(vL.xz*30.); }'); h = h1 + h2 + h3
    if sh: [s.add(G('shoe', shoe), M @ Tr(.33 + .115 * i, .0, .02 + .012 * i) @ R('y', 4 + 5 * i) @ S(1 - 2 * i, 1, 1), surf='void surf(inout Surf s){ s.spec=.45; s.gloss=34.; s.n=normalize(s.n+(vec3(fbm(vL.xz*70.),fbm(vL.zy*70.),fbm(vL.xy*70.))-.5)*.22); }') for i in (0, 1)]
    return h
@shot(P(50) - 1.4, P(51) - .45, fi=.9, fo=.6)
def folded(t, d, T):
    s = G.st; L, ex = light(7.1, .75); a = math.radians(mix(-36, 26, sss(-2, d + 2, t))); r = mix(2.2, 1.45, t / d); y0 = float(sandh(0, 12.)); c = np.array([.10, y0 + .72, 12.]); e = c + np.array([math.sin(a) * r, .46, math.cos(a) * r]); s.begin(e, c, fov=34, near=.05, far=9000, shadow=((0, y0 + .6, 12), 1.5), bias=.005, soft=5, fog=(.062, 3, 0, 1), time=t + 40, **{**L, 'sun': norm(np.array([-.5, .7, .3])), 'sunc': (.62, .62, .64)}); G.beach.add(tide=-.1, chop=.5, ridges=False)
    for i, (x, z, sx, sy, sz, sd) in enumerate(((.05, 12., .85, .60, .62, 5), (1.15, 11.2, .6, .34, .5, 8), (-1.3, 11.4, .7, .30, .55, 11), (-.75, 12.9, .30, .16, .24, 14))): s.add(G(f'rk{i}', lambda: blob(sx, sy, sz, sd, .15, flat=sy * .86 if i == 0 else None)), Tr(x, float(sandh(x, z)) + .05, z), surf=ROCK)
    pile(s, Tr(-.12, y0 + .05 + .60 * .86 + .035, 12.02) @ R('y', 14)); return s.finish(exp=ex * .66, bloom=.12, dof=(r, .85, 13), seed=int(T * 24))

# ---------------------------------------------------------------- they point everywhere
EARTH = 'uniform vec3 uSunL; void surf(inout Surf s){ float land=vC.g; float h=vC.r; float n=fbm(vUV*vec2(400.,200.)); vec3 c=mix(vec3(.010,.014,.019),mix(vec3(.055,.058,.060),vec3(.20,.20,.195),clamp(h*2.2,0.,1.)),step(.5,land)); s.alb=c*(.9+.2*n); s.emi=vec3(.16,.21,.26)*vC.b*.40; vec3 V=normalize(uEye-vP); float F=pow(1.-clamp(dot(V,normalize(vP)),0.,1.),3.); s.emi+=vec3(.10,.16,.24)*F*.55; s.spec=0.; }'
def ll(lon, lat, r=1.): a, b = np.radians(lon), np.radians(lat); return np.stack([np.cos(b) * np.sin(a) * r, np.sin(b) * np.asarray(r) * np.ones_like(a), np.cos(b) * np.cos(a) * r], -1)
def globe():
    d = np.load('/opt/m/geo/world.npz'); h = d['h']; ny, nx = 820, 1640; lat = np.linspace(83.5, -83.5, ny); lon = np.linspace(-180, 180, nx); px = (lon + 180) / 360 * h.shape[1] - d['x'] % 1; py = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * 2048 - d['y']; X_, Y_ = np.meshgrid(np.clip(px, 0, h.shape[1] - 1), np.clip(py, 0, h.shape[0] - 1)); H_ = cv2.remap(cv2.GaussianBlur(h, (0, 0), .8), np.float32(X_), np.float32(Y_), cv2.INTER_LINEAR); H_ = np.where((H_ > 0) , H_, 0); land = (H_ > 2).astype(np.float32); e = cv2.GaussianBlur(land, (0, 0), 1.6); edge = np.clip(1 - np.abs(e - .5) * 2.2, 0, 1); Lo, La = np.meshgrid(lon, lat); V_ = ll(Lo, La, 1 + H_ / 6371000 * 9); i = np.arange(nx * ny).reshape(ny, nx); a, b, c, q = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); m = Mesh(V_.reshape(-1, 3), np.r_[np.c_[a, q, c], np.c_[a, c, b]], uv=np.stack([(Lo + 180) / 360, (La + 90) / 180], -1).reshape(-1, 2)); m.a[:, 6] = np.clip(H_ / 4000, 0, 1).ravel(); m.a[:, 7] = land.ravel(); m.a[:, 8] = edge.ravel(); return m
HOME = (-8.57, 54.31)
def arc3(A_, B_, lift=.35, n=90):
    a, b = ll(*A_), ll(*B_); w = math.acos(float(np.clip(a @ b, -1, 1))); k = np.linspace(0, 1, n)[:, None]; p = (np.sin((1 - k) * w) * a + np.sin(k * w) * b) / math.sin(w); return p * (1.002 + lift * w * 4 * k * (1 - k) * .55)
ARC = 'uniform float uUpto, uK, uTail; uniform vec3 uCol; void surf(inout Surf s){ float q=vUV.x; if(q>uUpto||q<uUpto-uTail) discard; s.alb=vec3(0); s.ao=0.; s.emi=uCol*uK*(1.+3.*exp(-(uUpto-q)*30.)); }'
def ribbon3(P_, w):
    P_ = np.asarray(P_); t = np.gradient(P_, axis=0); n = np.cross(t, P_); n /= np.linalg.norm(n, axis=1, keepdims=True); up = np.cross(n, t); up /= np.linalg.norm(up, axis=1, keepdims=True); V_ = np.empty((2 * len(P_), 3)); V_[::2] = P_ - n * w / 2; V_[1::2] = P_ + n * w / 2; i = np.arange(len(P_) - 1) * 2; k = np.linspace(0, 1, len(P_)); return Mesh(V_, np.r_[np.c_[i, i + 1, i + 3], np.c_[i, i + 3, i + 2]], n=np.repeat(up, 2, 0), uv=np.stack([np.repeat(k, 2), np.tile([0, 1], len(P_))], -1))
def cam_on(lon, lat, dist, tilt=0.): return ll(lon, lat - tilt, dist)
PLACES = [('Shoes', 'made in Germany', (8.4, 49.2), 'Shoes', 0), ('Belt', 'Key West, USA', (-81.8, 24.56), 'Key', 0), ('Belt', 'made in Italy', (11.25, 43.77), 'Italy', 0)]
@shot(P(51) - .45, P(52) - .5, fi=.7, fo=.6)
def everywhere(t, d, T):
    s = G.st; g = lambda x: x - (P(51) - .45); k = path([(0, 4, 40, 2.25), (g(at(51, 'Shoes')) + 1.8, 0, 42, 2.2), (g(at(51, 'Key')) + .6, -44, 36, 2.75), (g(at(51, 'Italy')) + 1.2, -20, 40, 2.75), (d, -4, 36, 3.6)], t); e = ll(k[0], k[1], k[2]); s.begin(e, ll(-3, 54, .9 * ss(2.75, 2.25, k[2])), fov=34, near=.02, far=30, sun=norm(e + np.cross(e, (0, 1, 0)) * -1.1 + np.array([0, 1.4, 0])), sunc=(1.5, 1.5, 1.55), amb=((.07, .085, .105), (.03, .04, .05)), fogc=(.003, .004, .006)); s.add(G('globe', globe), surf=EARTH); K = []
    for i, (a, b, ll_, w, o) in enumerate(PLACES): t0 = g(at(51, w)) - .2 + (.0 if w != 'Shoes' else .5); q = sss(t0, t0 + 1.5, t); s.add(G(f'arc{i}', lambda: ribbon3(arc3(HOME, ll_, .20), .0045)), surf=ARC, cast=False, uUpto=float(q), uTail=2., uK=1.3, uCol=(1., .93, .8), show=q > 0); K.append((a, b, ll_, ss(t0 + 1.0, t0 + 1.7, t) * (1 - ss(g(at(51, 'Key')) + .1, g(at(51, 'Key')) + .8, t) if i == 0 else 1)))
    ev = g(at(51, 'point')) - .3; r = np.random.default_rng(4)
    for i in range(30): B_ = (r.uniform(-125, 150), r.uniform(-38, 66)); q = sss(ev + i * .05, ev + 1.7 + i * .05, t); s.add(G(f'arr{i}', lambda: ribbon3(arc3(HOME, B_, .20), .0030)), surf=ARC, cast=False, uUpto=float(q), uTail=2., uK=.55, uCol=(.75, .85, 1.), show=q > 0)
    im = s.finish(exp=1.25, bloom=.45, th=.6, vig=.5, seed=int(T * 24)); q = Ink(); fd = 1 - .75 * ss(ev, ev + 1.2, t)
    for a, b, ll_, o in K + [('Rosses Point', '', HOME, ss(.4, 1.2, t))]:
        w = ll(*ll_)
        if w @ (e / np.linalg.norm(e)) > .20: pin(q, s, w * 1.004, a, b, o * fd, 74, al='r' if ll_ is HOME else 'l')
    return q.over(im, .4)

# ---------------------------------------------------------------- the label that is not there
COLLAR = '''uniform float uAmp; float wv(vec2 p){ vec2 q=p*230.; float r=mod(floor(q.y),2.); vec2 f=fract(q+vec2(r*.5,0))-.5; return 1.-dot(f,f)*2.6; }
void disp(inout vec3 p, inout vec3 n){}'''
FABRIC = '''float th(vec2 p){ vec2 q=p*vec2(210.,230.); float a=sin(q.x*3.1416*2.)*.5+.5; float b=sin(q.y*3.1416*2.)*.5+.5; float c=step(.5,fract((floor(q.x)+floor(q.y))*.5)); return mix(a,b,c)*.8+.2*fbm(p*900.); }
void surf(inout Surf s){ vec2 p=vL.xy; float e=.0006; float h=th(p); vec2 g=vec2(th(p+vec2(e,0))-h,th(p+vec2(0,e))-h); s.n=normalize(s.n+vec3(-g,0.)*.55+vec3(fbm(p*9.)-.5,fbm(p*9.+4.)-.5,0)*.5); vec3 c=vec3(.050,.058,.075)*(.55+.9*h)*(.85+.3*fbm(p*5.)); vec2 q=abs(p-vec2(0,.004))-vec2(.115,.045); float in_=1.-smoothstep(-.0015,.0015,max(q.x,q.y)); c=mix(c,vec3(.115,.128,.155)*(.55+.9*h),in_*.85); float ed=1.-smoothstep(.0,.003,abs(max(q.x,q.y))); c*=1.-.35*ed; vec2 pr=abs(p-vec2(0,.004)); float al=pr.x/.115>pr.y/.045?p.y:p.x; float hole=(1.-smoothstep(.0009,.0016,length(vec2(abs(max(q.x,q.y))-.001,(fract(al/.0095)-.5)*.0095)))); s.alb=mix(c,vec3(.003),hole); s.ao=1.-.3*hole; }'''
def threads():
    r = np.random.default_rng(8); g = []
    for sd, n in ((0, 24), (1, 24), (2, 9), (3, 9)):
        for i in range(n):
            if r.random() < .52: continue
            u = (i + .5) / n * 2 - 1; x, y = (u * .115, .049) if sd == 0 else (u * .115, -.041) if sd == 1 else (-.115, .004 + u * .045) if sd == 2 else (.115, .004 + u * .045); L_ = r.uniform(.006, .026); a = r.uniform(0, 6.28); b = a + r.uniform(-1.6, 1.6); P_ = [[x, y, 0]]; z = 0
            for k in range(9): q = a + (b - a) * k / 8; P_.append([P_[-1][0] + math.cos(q) * L_ / 9, P_[-1][1] + math.sin(q) * L_ / 9, .0035 * math.sin(math.pi * (k + 1) / 9) + .0012])
            g.append(tube(np.array(P_), .00042, 6, col=(.62, .60, .55)))
    return join(*g)
@shot(P(52) - .5, P(53) - .6, fi=.6, fo=.6)
def label(t, d, T):
    """Where a name would have been sewn."""
    s = G.st; e = path([(0, -.17, -.11, .16), (d * .55, .02, -.075, .175), (d, .11, -.05, .25)], t); l = path([(0, -.085, .012, 0), (d * .55, .01, .006, 0), (d, .012, .004, 0)], t); s.begin(e, l, fov=36, near=.01, far=5, roll=3 - 6 * t / d, sun=(-.80 + .25 * t / d, .35, .42), sunc=(3.4, 3.1, 2.7), shadow=((0, 0, 0), .16), bias=.0003, soft=2., amb=((.13, .15, .18), (.05, .05, .055)), fogc=(.01, .01, .01)); s.add(G('fab', lambda: moved(plane(1.4, 1., 1, 1), R('x', 90))), surf=FABRIC); s.add(G('thr', threads), surf='uniform float uW; void surf(inout Surf s){ s.trans=.4; }', disp='uniform float uW; void disp(inout vec3 p, inout vec3 n){ p.xy+=.0016*vec2(sin(uTime*1.3+p.x*60.),cos(uTime*1.1+p.y*70.))*smoothstep(.0005,.004,p.z); }'); return s.finish(exp=1.15, bloom=.1, dof=(float(np.linalg.norm(e - l)), .16, 13), seed=int(T * 24))

# ---------------------------------------------------------------- on the forensic paper
GRIDP = 'void surf(inout Surf s){ vec2 p=vP.xz; vec2 q=p/.05; vec2 f=abs(fract(q-.5)-.5); vec2 w=fwidth(q); float l=1.-smoothstep(.0,1.3,min(f.x/w.x,f.y/w.y)); vec2 q2=p/.25; vec2 f2=abs(fract(q2-.5)-.5); vec2 w2=fwidth(q2); float l2=1.-smoothstep(0.,1.6,min(f2.x/w2.x,f2.y/w2.y)); float ok=1.-smoothstep(.2,.5,max(w.x,w.y)); s.alb=vec3(.50,.50,.485)*(.97+.05*fbm(p*7.)); s.alb*=1.-.13*l*ok-.20*l2; }'
def cash_tex():
    k = Ink(1400, 760); k.rect(0, 0, 1400, 760, (.78, .74, .66)); b = (.42, .24, .10)
    for i in range(90): f = i / 90; k.line([(x, 760 * f + 26 * math.sin(x * .0062 + f * 8) + 12 * math.sin(x * .017 - f * 19)) for x in range(-10, 1412, 12)], 1.4, b, .32)
    for j in range(44): ph = j / 44 * 2 * math.pi; k.line([(430 + (230 * (.62 + .36 * math.cos(6 * a + ph))) * math.cos(a), 380 + (230 * (.62 + .36 * math.cos(6 * a + ph))) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 160)], 1.3, b, .42)
    k.text('50', 900, 540, 'sansl', 430, (.32, .17, .06), .95, 'c'); k.text('50', 80, 140, 'sansb', 110, b, .95); return k.a
def pads(txt, w=600, h=340, bg=(.78, .77, .72), z=80, c=(.25, .27, .30), sub=''):
    k = Ink(w, h); k.rect(0, 0, w, h, bg); k.text(txt, w / 2, h / 2 + z * .33 - (24 if sub else 0), 'sansm', z, c, .95, 'c', tr=.08); k.text(sub, w / 2, h / 2 + z * .33 + 48, 'sans', z * .52, c, .9, 'c', tr=.05); return k.a
def coins():
    r = np.random.default_rng(2); g = []
    for i, (x, z, R_, two) in enumerate(((.03, .10, .0129, 1), (.062, .115, .0116, 1), (.045, .135, .0129, 1), (.085, .098, .0121, 0), (.092, .128, .0111, 0), (.012, .128, .0099, 0))):
        o, n = ((.55, .53, .48), (.55, .42, .18)) if two else ((.55, .42, .18), (.55, .42, .18)); g += [moved(lathe([(0, 0), (R_, 0), (R_, .0022), (R_ * .93, .0024), (R_ * .90, .0020), (R_ * .72, .0020)], 60, col=o), Tr(x, 0, z)), moved(lathe([(R_ * .72, .0020), (R_ * .70, .0023), (0, .0023)], 60, col=n), Tr(x, 0, z))]
    return join(*g)
def blister():
    g = [rbox(.098, .0014, .060, r=.0006, n=1, col=(.56, .57, .58))]
    for i in range(5):
        for j in range(2): g += [moved(lathe([(.0088, 0), (.0084, .0030), (.0066, .0046), (0, .0050)], 30, col=(.70, .71, .72)), Tr(-.038 + i * .019, .0006, -.0145 + j * .029))]
    return join(*g)
def soap(): return moved(lathe([(0, 0), (.0205, 0), (.0235, .0022), (.0245, .006), (.0235, .0098), (.0205, .012), (0, .0122)], 72, col=(.80, .77, .68)), np.eye(4))
def outline(P_, w=.0016, dash=None): return ribbon(np.asarray(P_, float), w, .0012)
def rrect(w, h, r=.01, n=10): return [(sx * (w / 2 - r) + r * math.cos(a), sy * (h / 2 - r) + r * math.sin(a)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, math.pi / 2), (-1, -1, math.pi), (1, -1, 1.5 * math.pi)) for a in np.linspace(a0, a0 + math.pi / 2, n)] + [(w / 2, h / 2 - r)]
DASH = 'uniform float uUpto, uDs; void surf(inout Surf s){ if(vUV.x>uUpto) discard; if(fract(vUV.x/uDs)>.62) discard; s.alb=vec3(.05,.05,.055); }'
SOLV = 'uniform float uG; void surf(inout Surf s){ float n=h31(floor(vP*900.)); if(n<uG) discard; s.spec=.3; s.gloss=30.; }'
XI = dict(money=0., tissues=.26, plasters=.45, aspirin=.62, soap=.79, wallet=1.18, glasses=1.45, stamps=1.70, shoulder=2.10, purple=2.72)
R0_, R1_ = P(53) - .6, P(55) - .7
@shot(R0_, R1_, fi=.6, fo=.8)
def inventory(t, d, T):
    """What was in the pockets; then, on the same paper, the outlines of what was not."""
    s = G.st; g = lambda x: x - R0_; w = lambda n, o=0: g(at(53, n)) + o; v = lambda n, k=0: g(at(54, n, k)); cue = [(0, -.20, .34), (w('hundred'), .02, .34), (w('tissues') + .5, .26, .33), (w('Plasters') + .4, .45, .31), (w('aspirin') + .4, .62, .28), (w('soap') + .4, .79, .22), (g(E(53)), .80, .18), (v('wallet') + .3, 1.18, .42), (v('glasses') + .4, 1.45, .40), (v('stamps') + .5, 1.70, .42), (v('bag') + .4, 2.12, .72), (v('purple') + .5, 2.70, .86), (d, 2.05, 1.65)]; cue = [c for i, c in enumerate(cue) if i == 0 or c[0] > cue[i - 1][0] + .02]; x, h = path(cue, t); e = (x - h * .30, h, h * .62); s.begin(e, (x, 0, -.015 if h < 1 else .05), fov=36, near=.01, far=20, sun=(-.72, .62, -.35), sunc=(2.5, 2.4, 2.25), shadow=((x, 0, 0), max(.42, h * 1.15)), bias=.0006, soft=1.8, amb=((.30, .33, .37), (.12, .12, .12)), fogc=(.4, .4, .4)); s.add(G('grd', lambda: plane(9, 5)), surf=GRIDP); near = lambda n, r=.9: abs(XI[n] - x) < r + h * .8
    def lying(m, M, **k): s.add(m, M @ R('x', -90), **k)
    if near('money'):
        tx = s.texture('cash', G('cat', cash_tex)); [lying(G('csm', lambda: sheet(.140, .077, .02, 10)), Tr(-.06 + .012 * i, .0012 + .0012 * i, -.02 + .015 * i) @ R('y', -12 + 13 * i), surf=CARDS, tex={'tPap': tx}, uGhost=0.) for i in range(3)]; s.add(G('coins', coins), Tr(-.05, 0, -.03), surf='void surf(inout Surf s){ s.spec=.8; s.gloss=50.; vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,s.n); s.emi=s.alb*(.12+.5*smoothstep(.2,1.,r.y+.3*r.x)); s.alb*=.5; }')
    if near('tissues'): tx = s.texture('tis', G('tit', lambda: pads('TISSUES', 660, 330, (.70, .74, .77), 74, (.92, .93, .93)))); s.add(G('tim', lambda: rbox(.108, .026, .054, r=.011, col=(.62, .66, .70))), Tr(XI['tissues'], .013, 0) @ R('y', 16)); lying(G('tis_', lambda: sheet(.088, .034, 0, 2)), Tr(XI['tissues'], .0263, 0) @ R('y', 16), surf=CARDS, tex={'tPap': tx}, uGhost=0., cast=False)
    if near('plasters'):
        for i in range(3): M = Tr(XI['plasters'] - .012 + .017 * i, .0008 + .001 * i, -.008 + .013 * i) @ R('y', -24 + 21 * i); s.add(G('pl1', lambda: join(rbox(.072, .0010, .019, r=.0004, n=1, col=(.55, .37, .24)), moved(rbox(.022, .0014, .0165, r=.0004, n=1, col=(.62, .44, .30)), Tr(0, .0003, 0)))), M, surf='void surf(inout Surf s){ vec2 q=fract(vL.xz*420.)-.5; s.alb*=1.-.55*(1.-smoothstep(.16,.26,length(q)))*step(.011,abs(vL.x)); }')
    if near('aspirin'): s.add(G('bls', blister), Tr(XI['aspirin'], 0, 0) @ R('y', -20), surf='void surf(inout Surf s){ s.spec=.7; s.gloss=40.; vec3 V=normalize(uEye-vP); s.n=normalize(s.n+(vec3(vn(vL.xz*900.),1.,vn(vL.xz*900.+7.))-.5)*.12); vec3 r=reflect(-V,s.n); s.emi=vec3(.20,.21,.22)*smoothstep(.1,.95,r.y+.35*r.x); s.alb*=.6; }')
    if near('soap'): tx = s.texture('soa', G('sot', lambda: pads('MILD SOAP', 640, 640, (.80, .77, .68), 84, (.45, .42, .34), 'HOTEL CARE'))); s.add(G('soap', soap), Tr(XI['soap'], 0, 0)); s.add(G('soq', lambda: moved(lathe([(.0195, 0), (0, 0)], 60), np.eye(4))), Tr(XI['soap'], .01235, 0) @ R('y', -8), surf='uniform sampler2D tPap; void surf(inout Surf s){ vec2 u=vL.xz/.041+.5; vec3 c=pow(texture(tPap,u).rgb,vec3(2.2)); s.alb=c; s.spec=.1; }', tex={'tPap': tx}, cast=False)
    def ol(n, P_, t0, dz=0., p=.012, ww=.0018): m = G('ol_' + n, lambda: ribbon(smooth(np.asarray(P_, float), .002, 0), ww, .0012)); L_ = float(m.a[:, 10].max()); s.add(m, Tr(XI[n.split('_')[0]], 0, dz), surf=DASH, cast=False, uUpto=float(L_ * sss(t0, t0 + 1.1, t)), uDs=float(p))
    ol('wallet', rrect(.115, .092, .008), v('wallet') - .5); ol('wallet_b', [(0, -.046), (0, .046)], v('wallet') + .2)
    a = v('glasses'); f, l = G('specs', specs); q = ss(a - .1, a + 1.0, t); M = Tr(XI['glasses'], .024, .02) @ R('x', 0); s.add(f, M, surf=SOLV, uG=float(q * 1.02), cast=q < .6, show=q < 1); el = lambda cx: [(cx + .025 * math.copysign(abs(math.cos(b)) ** .8, math.cos(b)), .0) for b in np.linspace(0, 2 * math.pi, 48)]; ol('glasses', [(-.062, .02), (.062, .02), (.068, -.10)] , a + .1, 0, .009, .0015); ol('glasses_b', [(-.062, .02), (-.068, -.10)], a + .3, 0, .009, .0015)
    a = v('stamps'); q = ss(a - .1, a + 1.0, t); tx = s.texture('stamp', G('stt', stamp_tex)); [lying(G('stq', lambda: sheet(.034, .041, .03, 8)), Tr(XI['stamps'] + (i - 1.5) * .0345, .001, .0415 * j - .02), surf=CARDS, tex={'tPap': tx}, uGhost=float(q * 1.02), cast=q < .5, show=q < 1) for i in range(4) for j in range(2)]; ol('stamps', rrect(.142, .088, .002), a + .1, .0, .010)
    a = v('bag', 0) + .2; q = ss(a - .1, a + 1.1, t); s.add(G('zip', zipbag), Tr(XI['shoulder'], .13, 0) @ R('x', -84) @ S(.80), surf=SOLV, uG=float(q * 1.02), cast=q < .5, show=q < 1); ol('shoulder', rrect(.45, .26, .05), a + .2, .03, .024, .0032); ol('shoulder_b', [(-.12, -.10), (-.105, -.21), (0, -.26), (.105, -.21), (.12, -.10)], a + .5, .03, .024, .0032)
    a = v('purple'); q = ss(a + .1, a + 1.4, t); b = G.man.full; bm = b.at(128); V_ = bm.a[:, :3]; c = (V_.min(0) + V_.max(0)) / 2; s.add(bm, Tr(XI['purple'], .11, .02) @ R('x', -86) @ Tr(*(-c)), surf=PLASTIC.replace('uniform vec3 uBag;', 'uniform vec3 uBag; uniform float uG;').replace('float g=vn', 'if(h31(floor(vP*700.))<uG) discard; float g=vn'), uBag=(.13, .03, .26), uSheer=.35, uG=float(q * 1.02), cast=q < .5, show=q < 1); ol('purple', [(-.16, .24), (-.17, .0), (-.14, -.12), (-.07, -.16), (-.06, -.26), (0, -.30), (.06, -.26), (.07, -.16), (.14, -.12), (.17, .0), (.16, .24), (-.16, .24)], a + .4, .0, .026, .0034)
    im = s.finish(exp=.78, bloom=.06, vig=.3, dof=(float(np.hypot(h, h * .7)), 1.4 * h, 7), seed=int(T * 24)); k = Ink(); dk = (.12, .13, .15)
    for i, (n, lab) in enumerate((('money', '€149'), ('tissues', 'tissues'), ('plasters', 'plasters'), ('aspirin', 'aspirin'), ('soap', 'hotel soap'), ('wallet', 'wallet'), ('glasses', 'glasses'), ('stamps', 'stamps'), ('shoulder', 'shoulder bag'), ('purple', 'purple bag'))):
        off = dict(shoulder=.23, purple=.31).get(n, .155 if n == 'money' else .075); p = proj(s, (XI[n], 0, off)); a = clamp(1.6 - abs(XI[n] - x) / (h * .62)) if t < d - 3.2 else 1.; k.text(lab, p[0], p[1] + 10, 'mono', 27 if h < 1.1 else 23, dk, .9 * a, 'c')
        if i >= 5: k.text('not found', p[0], p[1] + 42, 'mono', 21, (.55, .18, .14), .9 * a * ss(0, .6, t - v(dict(shoulder='bag').get(n, n)) - .9), 'c')
    return k.over(im)

# ---------------------------------------------------------------- somewhere under the bay
WBAG = 'uniform vec3 uBag; void surf(inout Surf s){ vec3 V=normalize(uEye-vP); float c=0.; vec2 q=vP.xz*2.6+vP.y*.7; for(int i=0;i<2;i++){ q+=vec2(sin(uTime*.5+q.y*1.6),cos(uTime*.43+q.x*1.4))*.45; } c=pow(1.-abs(sin(q.x*1.7)*sin(q.y*1.5)),5.); float up=smoothstep(-.7,.9,s.n.y); s.alb=uBag*1.1; s.trans=.8; s.emi=uBag*(vec3(.34,.36,.40)*1.5*up+vec3(.8,.9,1.)*c*up*1.5); float F=pow(1.-min(abs(dot(V,s.n)),1.),3.); s.emi+=vec3(.10,.24,.28)*F*.55; s.spec=.25; s.gloss=40.; s.ao=0.; }'
@shot(R1_, P(56) - 3.1, fi=.9, fo=1.8)
def drift(t, d, T):
    """The bag was never found."""
    s = G.st; b = G('drb', lambda: Bag('drift')); deep = (.0030, .016, .022); f = 60 + t * 15; mm = b.at(f % 418); a = math.radians(-40 + 4.6 * t); r = path([(0, .95), (d * .5, 1.3), (d, 2.7)], t)[0]; y = mix(.25, -.42, t / d); V_ = mm.a[:, :3]; ct = np.array([0, .3, 0]); e = np.array([math.sin(a) * r, y + mix(-.15, .20, t / d), math.cos(a) * r]); s.begin(e, (0, y * .75 + .04, 0), fov=40, near=.05, far=40, sun=(.12, .95, .2), sunc=(.25, .62, .68), amb=((.035, .11, .13), (.004, .014, .018)), fogc=deep, fog=(.30, .5, 0, 0), time=t)
    s.add(G('surfc', lambda: plane(60, 60)), Tr(0, 3.6, 0), surf='void surf(inout Surf s){ vec2 q=vP.xz*.9; for(int i=0;i<3;i++){ q+=vec2(sin(uTime*.6+q.y*1.3),cos(uTime*.5+q.x*1.2))*.5; } float c=pow(1.-abs(sin(q.x)*sin(q.y*1.1)),3.); s.alb=vec3(0); s.ao=0.; s.emi=vec3(.08,.27,.32)*(1.+4.*c)*exp(-length(vP.xz)*.13)*3.; }', cast=False)
    for i in range(9): q = i * 40 + 11 * math.sin(t * .1 + i); s.add(G('shaft', lambda: moved(plane(.8, 7.), R('x', 90))), Tr(math.sin(i * 2.1) * 1.9, .8, -1.0 - .5 * i) @ R('z', 8 + 3 * math.sin(t * .13 + i)), surf='uniform float uK; void surf(inout Surf s){ vec2 e=smoothstep(vec2(0),vec2(.5,.3),vUV)*smoothstep(vec2(0),vec2(.5,.02),1.-vUV); s.alb=vec3(0); s.ao=0.; s.emi=vec3(.06,.26,.30)*uK*e.x*e.y; }', blend='add', cast=False, uK=float(.42 + .30 * math.sin(t * .5 + i * 1.9)))
    s.add(mm, Tr(.10 * math.sin(t * .23), y - .1, .1 * math.cos(t * .19)) @ R('y', 9 * t) @ R('z', 14 * math.sin(t * .21)) @ Tr(*(-V_.mean(0))), surf=WBAG, uBag=(.27, .05, .46)); r_ = np.random.default_rng(6); P_ = r_.uniform(-1, 1, (260, 3)) * (2.2, 1.6, 2.2); P_[:, 1] = (P_[:, 1] + 1.6 + t * .03) % 3.2 - 1.6; P_[:, 0] += .12 * np.sin(t * .2 + P_[:, 2] * 3); M = np.tile(np.eye(4), (260, 1, 1)); sc = r_.uniform(.0014, .0042, 260); M[:, 0, 0] = M[:, 1, 1] = M[:, 2, 2] = sc; M[:, :3, 3] = P_; k = G('ball', lambda: lathe([(math.sin(q), -math.cos(q)) for q in np.linspace(0, math.pi, 7)], 8, col=(1, 1, 1))); k.va = {}; k.ivb = None; s.add(k.instances(M, np.c_[np.tile((.20, .42, .46), (260, 1)), np.ones(260)]), surf='void surf(inout Surf s){ s.emi=vI.rgb*.35; s.alb=vec3(0); s.ao=0.; }', cast=False); return s.finish(exp=1.5, bloom=.45, th=.5, vig=.55, dof=(r, 1.2, 12), seed=int(T * 24))
