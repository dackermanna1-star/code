"""Friday: out of nowhere, into a hotel."""
from base import *
# ---------------------------------------------------------------- Derry, the first picture of him
class Hall:
    def __init__(s, st):
        s.st = st; g = []; add = lambda x, y, z, w, h, d, c, r=0: g.append(moved(rbox(w, h, d, r=r, col=c) if r else box(w, h, d, col=c), Tr(x, y, z)))
        for z in (-3, 3.6, 10.2): add(-4.6, 1.8, z, .34, 3.6, .34, (.5, .5, .48))
        for z in np.arange(-6, 16, 2.4): add(6.2, 1.8, z, .08, 3.6, .10, (.10, .10, .11))
        for y in (.05, 1.1, 3.4): add(6.2, y, 5, .08, .08, 24, (.10, .10, .11))
        for bz in (-1.6, 2.2, 6.0):
            for k in range(5): add(-1.6 + k * .56, .46, bz, .48, .05, .46, (.13, .15, .18), .02); add(-1.6 + k * .56, .78, bz - .24, .48, .52, .05, (.13, .15, .18), .02)
            add(-.48, .22, bz, 2.9, .05, .06, (.2, .2, .2)); add(-1.7, .11, bz, .05, .22, .4, (.2, .2, .2)); add(.74, .11, bz, .05, .22, .4, (.2, .2, .2))
        add(-7, 1.8, 5, .2, 3.6, 30, (.46, .46, .44)); add(0, 1.8, 15, 16, 3.6, .2, (.44, .44, .43)); add(-6.6, 1.0, 5.2, .5, 2., 1.0, (.12, .13, .16), .04); add(-6.3, 1.25, 5.2, .02, .8, .7, (.6, .62, .6)); add(5.3, .45, -3.4, .44, .9, .44, (.14, .15, .15), .05)
        for z in (0, 5, 10): add(3.4, 2.75, z, 1.3, .34, .08, (.05, .05, .06))
        s.g = join(*g); s.fl = moved(plane(30, 40, col=(.40, .40, .385)), Tr(0, 0, 5)); b = []
        for z in (-1, 9): b += [moved(rbox(2.5, 2.9, 7.6, r=.18, col=(.5, .5, .48)), Tr(11, 1.75, z)), moved(box(.05, 1., 7., col=(.05, .06, .07)), Tr(9.72, 2.2, z))]
        s.bus = join(*b); s.out = moved(plane(30, 60, col=(.30, .30, .30)), Tr(21.4, -.02, 5))
    def add(s): s.st.add(s.g); s.st.add(s.fl, surf=TILE, uTile=.6, uGrout=(.6, .6, .6)); s.st.add(s.bus); s.st.add(s.out)
def hall_frame(q):
    s = G.st; h = G('hall', lambda: Hall(s)); d = q * 1.16; P_ = smooth([[4.6, -7.], [3.2, -2.5], [2.2, 1.5], [1.9, 5.5], [2.6, 9.5], [4.4, 13.]], .05, 14); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P_, axis=0).T))]; p = lambda v: np.array([np.interp(v, L, P_[:, 0]), np.interp(v, L, P_[:, 1])]); a, b = p(d), p(d + .1); yaw = math.degrees(math.atan2(*(b - a)))
    s.begin((-5.6, 3.35, 13.4), (2.2, .55, 3.0), fov=58, near=.1, far=90, sun=(.75, .55, .1), sunc=(1.5, 1.45, 1.35), shadow=((1.5, 0, 4), 11), bias=.03, soft=2.4, amb=((.42, .46, .52), (.17, .17, .17)), fogc=(.62, .64, .66)); h.add(); G.free.add(a[0], a[1], yaw, d, holdall=True, shoulder=True); return s.finish(exp=.70, seed=int(q * 24), grain=0.), proj(s, (a[0], 1.58, a[1]))
@shot(P(8) - .9, P(9) - .1, fi=1.2, fo=.7)
def derry(t, d, T):
    fz = at(8, 'camera') - (P(8) - .9) + 2.4; q = math.floor(max(0., 14.1 - fz + min(t, fz)) * 8) / 8; im, p = hall_frame(q); c = cctv(im, '', '', t if t < fz else fz, seed=2, keep=False)
    k = [1, 2.1, 4.6, 11, 26][min(4, int(max(0, (t - fz + .001) / ((d - fz) / 4.6)) + (t > fz)))] if t > fz else 1.
    if k > 1:
        cx, cy = .5 + (p[0] / W - .5) * .955, .5 + (p[1] + (150 if k < 3 else 40 if k < 6 else 0) - H / 2) / H * .955; cx += .0185 * (k > 2); cy -= .012 * (k > 6); w = W / k; x0 = clamp(cx * W - w / 2, 0, W - w); y0 = clamp(cy * H - w * .5625 / 2, 0, H - w * .5625); r = c[int(y0):int(y0 + w * .5625), int(x0):int(x0 + w)]; n = max(14, int(640 / k)); c = cv2.resize(cv2.resize(r, (n, int(n * .5625)), interpolation=cv2.INTER_AREA), (W, H), interpolation=cv2.INTER_NEAREST if k > 4 else cv2.INTER_CUBIC); g = np.random.default_rng(int(T * 24)).normal(0, 3, (270, 480, 1)); c = np.clip(c + cv2.resize(g, (W, H))[..., None], 0, 255).astype(np.uint8); st_ = (d - fz) / 4.6; u = (t - fz) % st_ if t - fz < 4 * st_ else t - fz - 4 * st_; c = zoom(c, 1. + .035 * u, .5 + (p[0] > W / 2) * .1, .5)
    c = stamp(c, 'CAM 04  CONCOURSE', 'FRI 12-06-2009  ' + clk(14, 45, 6 + q)); return place(c, 'Derry', 'Friday, 12 June 2009', t, fz + 1.6, y=H - 150)

# ---------------------------------------------------------------- no flight, no ferry, no list
def merc(lon, lat, z=5): n = 2 ** z * 256; return (lon + 180) / 360 * n, (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n
CITY = dict(LHR=(-.45, 51.47), CDG=(2.55, 49.0), FRA=(8.57, 50.03), AMS=(4.76, 52.3), MAD=(-3.56, 40.47), MUC=(11.78, 48.35), VIE=(16.57, 48.11), ZRH=(8.55, 47.46), BCN=(2.07, 41.29), FCO=(12.25, 41.8), CPH=(12.65, 55.6), ARN=(17.9, 59.65), OSL=(11.1, 60.2), HEL=(24.96, 60.3), WAW=(20.96, 52.16), PRG=(14.26, 50.1), BUD=(19.25, 47.43), ATH=(23.9, 37.9), LIS=(-9.13, 38.77), DUB=(-6.27, 53.42), SNN=(-8.92, 52.7), ORK=(-8.49, 51.84), BFS=(-6.2, 54.65), EDI=(-3.37, 55.95), MAN=(-2.27, 53.35), BRU=(4.48, 50.9), HAM=(9.99, 53.63), BER=(13.5, 52.4), MXP=(8.72, 45.63), KEF=(-22.6, 63.98), NOC=(-8.82, 53.9), LDY=(-7.16, 55.04), GLA=(-4.43, 55.87), BHX=(-1.75, 52.45), STN=(.23, 51.88), NCE=(7.2, 43.66), PMI=(2.74, 39.55), OTP=(26.1, 44.57), SOF=(23.4, 42.7), RIX=(23.97, 56.92))
FERRY = [[(-4.63, 53.31), (-6.1, 53.33)], [(-4.98, 51.99), (-6.33, 52.25)], [(-5.03, 54.9), (-5.75, 54.75)], [(-1.62, 49.65), (-4.5, 49.9), (-6.33, 52.2)], [(-3.98, 48.73), (-6.5, 50.0), (-8.3, 51.82)], [(-3.0, 53.45), (-4.6, 54.0), (-5.85, 54.65)], [(1.35, 51.12), (1.85, 50.97)], [(4.1, 51.98), (1.3, 51.93)], [(-1.1, 50.8), (-1.5, 49.7)], [(8.6, 53.6), (5, 54.6), (-.2, 53.7)]]
LANDF = 'uniform float uSea; void surf(inout Surf s){ float l=smoothstep(.0,.6,vL.y*40.); float h=clamp(vC.r,0.,1.); s.alb=mix(vec3(.006,.0075,.0095),mix(vec3(.036,.039,.043),vec3(.10,.10,.10),h),step(.02,vC.g)); s.ao=1.; if(vC.g<.02) s.n=vec3(0,1,0); s.emi=vec3(.10,.14,.18)*.35*smoothstep(.02,.5,vC.b); }'
def europe():
    d = np.load('/opt/m/geo/europe.npz'); h = cv2.GaussianBlur(d['h'], (0, 0), .8); h = h[:1200:1, 60:1700:1]; x0, y0 = d['x'] + 60, d['y']; ny, nx = h.shape; X_, Z_ = np.meshgrid(np.arange(nx), np.arange(ny)); land = (h > 1).astype(np.float32); e = cv2.GaussianBlur(land, (0, 0), 2.); edge = np.clip(1 - np.abs(e - .5) * 2, 0, 1) * (1 - land); v = np.stack([X_ / 100, np.maximum(h, 0) / 100 * .012, Z_ / 100], -1).reshape(-1, 3); i = np.arange(nx * ny).reshape(ny, nx); a, b, c, q = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); m = Mesh(v, np.r_[np.c_[a, q, c], np.c_[a, c, b]]); m.a[:, 6] = np.clip(h / 1800, 0, 1).ravel(); m.a[:, 7] = land.ravel(); m.a[:, 8] = edge.ravel(); f = lambda lon, lat: np.array([(merc(lon, lat)[0] - x0) / 100, (merc(lon, lat)[1] - y0) / 100]); return m, f
GLOWB = 'void surf(inout Surf s){ s.alb=vec3(0); s.emi=vC.rgb*vI.rgb*vI.a; s.ao=0.; }'
@shot(P(9) - .1, P(10) - .6, fi=.7, fo=.8)
def nothing(t, d, T):
    s = G.st; m, f = G('eu', europe); rng = np.random.default_rng(5); K = list(CITY); w = np.array([6 if k in ('LHR', 'CDG', 'FRA', 'AMS') else 4 if k in ('DUB', 'MAD', 'MUC', 'STN') else 2 if k in ('SNN', 'BFS', 'ORK', 'MAN', 'NOC', 'LDY', 'GLA', 'EDI') else 1.2 for k in K]); w /= w.sum(); Ar = [(K[a], K[b], rng.random(), rng.uniform(.028, .06)) for a, b in (rng.choice(len(K), 2, False, w) for _ in range(330))]; g = lambda x: x - (P(9) - .1)
    sl = f(-7.33, 55.0); q = path([(0, sl[0] + 1.9, sl[1] + 1.35, 8.4), (d * .5, sl[0] + .9, sl[1] + .7, 6.0), (d, sl[0], sl[1], 2.6)], t); s.begin((q[0] - .3, q[2] * .88, q[1] + q[2] * .52), (q[0], 0, q[1]), fov=36, near=.1, far=60, sun=(-.6, .5, -.4), sunc=(1.1, 1.15, 1.3), amb=((.35, .38, .45), (.1, .1, .1)), fog=(.03, 6, 0, 0), fogc=(.004, .005, .008)); s.add(m, surf=LANDF, cast=False)
    k1, k2, k3 = 1 - ss(g(at(9, 'flight')) - .1, g(at(9, 'flight')) + 1.1, t), 1 - ss(g(at(9, 'ferry')) - .1, g(at(9, 'ferry')) + .9, t), 1 - ss(g(at(9, 'passenger')), g(at(9, 'match')) + .4, t); dots, cols = [], []; arcs = []
    if k1 > 0:
        for a, b, ph, sp in Ar:
            A_, B_ = f(*CITY[a]), f(*CITY[b]); L = np.linalg.norm(B_ - A_); u = (ph + t * sp / max(L, .6) * 1.6) % 1.; pt = lambda v: (*(A_ + (B_ - A_) * v), .16 * L * 4 * v * (1 - v) * .55)
            for j in range(9): v = u - j * .012 / max(L, .5); (dots.append(pt(v) + (.0062 * (1 - j * .07) * (.45 + .55 * q[2] / 8),)), cols.append((1., .93, .80, 4.2 * k1 * (1 - j / 9) ** 2 * ss(0, .06, u) * (1 - ss(.94, 1, u))))) if v > 0 else None
    if k2 > 0:
        for n, r in enumerate(FERRY):
            r = smooth(np.array([f(*c) for c in r]), .02, 3); [(dots.append((*r[j], .004, .0036)), cols.append((.45, .7, 1., 2. * k2))) for j in range(0, len(r), 2)]; u = (n * .31 + t * .035) % 1; c = r[int(u * (len(r) - 1))]; dots.append((*c, .008, .011)); cols.append((.6, .85, 1., 3.2 * k2))
    if k3 > 0:
        def people():      # on land only
            r = np.random.default_rng(2); e = np.load('/opt/m/geo/europe.npz'); c = np.stack([r.uniform(-10.6, 2, 9000), r.uniform(49.9, 58.7, 9000)], -1); x, y = fpx(e, c[:, 0], c[:, 1]); return c[e['h'][y.astype(int), x.astype(int)] > 4][:900]
        r = np.random.default_rng(2)
        for c in G('eup', people): c = f(*c); dots.append((*c,   .012, .0034)); cols.append((.75, .78, .8, 1.1 * k3 * r.random()))
    a = ss(g(at(9, 'just', 0)) - .3, g(at(9, 'just', 0)) + .9, t); dots.append((*sl, .012, .0085)); cols.append((1., .97, .9, 6 * a))
    M = np.zeros((len(dots), 4, 4)); M[:, 3, 3] = 1; D_ = np.array(dots); [M.__setitem__((slice(None), i, i), D_[:, 3]) for i in range(3)]; M[:, 0, 3] = D_[:, 0]; M[:, 1, 3] = D_[:, 2] + .01; M[:, 2, 3] = D_[:, 1]; ball = G('ball', lambda: lathe([(math.sin(a_) , -math.cos(a_)) for a_ in np.linspace(0, math.pi, 7)], 8, col=(1, 1, 1))); ball.va = {}; ball.ivb = None; s.add(ball.instances(M, cols), surf=GLOWB, cast=False)
    im = s.finish(exp=1.35, bloom=.9, th=.35, vig=.55, seed=int(T * 24)); k = Ink()
    for wd, lab, kk in (('flight', 'AIR PASSENGERS', k1), ('ferry', 'FERRIES', k2), ('passenger', 'PASSENGER LISTS', k3)): i = ('flight', 'ferry', 'passenger').index(wd); on = ss(1.2 + i * .5, 2.2 + i * .5, t); y = H - 190 + i * 42; k.circle(118, y - 7, 5, INK, on * (.25 + .6 * kk), 1.6 if kk < .5 else None); k.text(lab, 140, y, 'sansm', 19, INK, on * (.35 + .6 * kk), tr=.14); q_ = 1 - kk; k.text('no match', 400, y, 'mono', 19, (.85, .6, .55), on * ss(.5, 1, q_)) if q_ > .5 else None
    return k.over(im)

# ---------------------------------------------------------------- the bus, over the real ground
def fpx(d, lon, lat): z = int(d['z']); x, y = merc(np.asarray(lon, float), np.asarray(lat, float), z); return x - d['x'], y - d['y']
def ground(name, step, lon0, lat0, box_=None, ex=1.5):
    """A piece of the elevation map as a mesh, in kilometres around a point."""
    d = np.load(f'/opt/m/geo/{name}.npz'); h = d['h']; km = 40075.016 * math.cos(math.radians(lat0)) / (2 ** int(d['z']) * 256); cx, cy = fpx(d, lon0, lat0); a, b, c, e = box_ or (0, h.shape[1], 0, h.shape[0]); h = cv2.GaussianBlur(h, (0, 0), step * .45)[c:e:step, a:b:step]; ny, nx = h.shape; X_ = (np.arange(nx) * step + a - cx) * km; Z_ = (np.arange(ny) * step + c - cy) * km; X_, Z_ = np.meshgrid(X_, Z_); y = (h if name == 'bay2' else np.where(h > .5, h, -4)) / 1000 * ex; i = np.arange(nx * ny).reshape(ny, nx); q, r, u, v = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); m = Mesh(np.stack([X_, y, Z_], -1).reshape(-1, 3), np.r_[np.c_[q, v, u], np.c_[q, u, r]]); m.a[:, 6] = h.ravel() / 1000; full = d['h']; f = lambda lon, lat: (lambda p: np.array([(p[0] - cx) * km, (p[1] - cy) * km]))(fpx(d, lon, lat)); H_ = lambda x, z: np.maximum(cv2.remap(full, np.float32(np.atleast_1d(x) / km + cx).reshape(1, -1), np.float32(np.atleast_1d(z) / km + cy).reshape(1, -1), cv2.INTER_LINEAR)[0], 0) / 1000 * ex; return m, f, H_
FIELDS = '''uniform float uWarm, uField; vec2 vor(vec2 p, out float id){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(h21(i+g),h21(i+g+31.7)); float d=length(g+o-f); if(d<a){b=a;a=d;id=h21(i+g+3.3);} else if(d<b) b=d; } return vec2(a,b); }
void surf(inout Surf s){ float h=vC.r; vec2 p=vP.xz; float sl=1.-s.n.y; float n=fbm(p*1.3); vec3 grass=mix(vec3(.075,.092,.052),vec3(.115,.122,.072),n); vec3 moor=mix(vec3(.105,.088,.064),vec3(.078,.078,.060),fbm(p*2.+5.)); vec3 rock=vec3(.15,.15,.147); float id; vec2 v=vor(p*uField*vec2(1.,1.35),id); float edge=1.-smoothstep(.0,.055,v.y-v.x); float low=1.-smoothstep(.09,.19,h+.05*(n-.5)); grass*=.78+.5*id; grass=mix(grass,vec3(.028,.036,.021),edge*.85*step(.01,uField)); s.alb=mix(moor,grass,low); s.alb=mix(s.alb,rock,smoothstep(.10,.32,sl)*smoothstep(.05,.15,h)); }'''
WATER = 'uniform float uSc; void surf(inout Surf s){ vec2 q=vP.xz*uSc; float e=.2; float t=uTime*.1; float d=length(uEye-vP); vec2 g=vec2(fbm(q+vec2(e,t))-fbm(q+vec2(-e,t)),fbm(q+vec2(t,e))-fbm(q+vec2(t,-e))); vec3 n=normalize(vec3(-g.x*.22,1.,-g.y*.22)); vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,n); r.y=abs(r.y); float F=.02+.98*pow(1.-clamp(dot(V,n),0.,1.),5.); s.alb=vec3(.012,.022,.028); s.emi=sky(normalize(r))*min(F,.85); s.emi+=uSunC*pow(max(dot(normalize(V+uSun),n),0.),180.)*.9; s.n=vec3(0,1,0); }'
@functools.lru_cache(None)
def busline():
    c = np.array(json.load(open(OSM + 'bus.json'))['routes'][0]['geometry']['coordinates']); p = np.stack([(c[:, 0] + 7.9) * 64.4, c[:, 1] * 111.2], -1); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; keep = []; i = 0
    while i < len(c):      # leave out the turns into town and back
        keep.append(i); j = np.where((np.hypot(*(p - p[i]).T) < .22) & (np.arange(len(c)) > i) & (L - L[i] > .9) & (L - L[i] < 9))[0]; i = j[-1] if len(j) else i + 1
    return c[keep]
STOPS = [('Derry', -7.318, 54.998), ('Letterkenny', -7.7345, 54.95), ('Donegal Town', -8.1105, 54.654), ('Bundoran', -8.279, 54.478), ('Sligo', -8.4825, 54.2717)]
@shot(P(10) - .6, P(11) - .5, fi=1., fo=.8)
def bus(t, d, T):
    s = G.st; m, f, hh = G('ulster', lambda: ground('route', 1, -7.9, 54.62, (150, 1950, 60, 1700), 2.2)); sea = G('seap', lambda: plane(900, 900)); c = busline(); R_ = G('bl', lambda: smooth(f(c[:, 0], c[:, 1]).T, .25, 4)); L = G('bll', lambda: np.r_[0, np.cumsum(np.hypot(*np.diff(R_, axis=0).T))]); u = ss(.6, d - .6, t) * .35 + .65 * clamp((t - .6) / (d - 1.2)); q = u * L[-1]; p = lambda v: np.array([np.interp(v, L, R_[:, 0]), np.interp(v, L, R_[:, 1])])
    cam_ = np.mean([p(min(max(q + o, 0), L[-1])) for o in np.linspace(-26, 22, 9)], 0); a = math.radians(mix(28, 62, u)); r = mix(36, 27, u); e = cam_ + np.array([math.sin(a), math.cos(a)]) * r * .9; s.begin((e[0], mix(21, 13, u), e[1]), (cam_[0] - 1, 0, cam_[1] - 1), fov=38, near=.5, far=400, sun=(-.72, .36, .42), sunc=(2.5, 2.1, 1.65), shadow=((cam_[0], 0, cam_[1]), 34), bias=.03, soft=1.2, amb=((.30, .36, .46), (.10, .10, .10)), sky=dict(zen=(.24, .31, .40), hor=(.62, .62, .60), glow=(.35, .24, .12), p=(3, 6, .4, 3)), fog=(.013, 26, .15, 1), time=t)
    s.add(m, surf=FIELDS, uField=0., uWarm=0.); s.add(sea, Tr(0, -.002, 0), surf=WATER, cast=False, uSc=1.6); y = G('bly', lambda: hh(R_[:, 0], R_[:, 1])); rb = G('blr', lambda: ribbon(np.c_[R_[:, 0], np.convolve(np.r_[[y[0]] * 4, y, [y[-1]] * 4], np.ones(9) / 9, 'valid') + .10, R_[:, 1]], .13)); s.add(rb, surf=LINE, cast=False, uUpto=float(q), uFrom=0., uGlow2=1.5, uCol=(1., .90, .72)); hd = p(q); s.add(G('ball1', lambda: lathe([(math.sin(a_), -math.cos(a_)) for a_ in np.linspace(0, math.pi, 9)], 12, col=(6, 5.4, 4.6))), Tr(hd[0], float(np.interp(q, L, y)) + .16, hd[1]) @ S(.16), surf=GLOWB, cast=False)
    im = s.finish(exp=.95, bloom=.35, th=1., seed=int(T * 24)); k = Ink(); A_ = ss(.2, 1., t) * (1 - ss(d - 1.2, d - .3, t))
    for n, lo, la in STOPS: z = f(lo, la); i = int(np.argmin(np.hypot(*(R_ - z).T))); pin(k, s, (z[0], float(hh(z[0], z[1])[0]) + .1, z[1]), n, '', ss(L[i] - 9, L[i] - 1, q) * A_ if i > 3 else A_, 70)
    k.text(clk(16, 0, 0 + 148 * 60 * u)[:5], W - 110, 128, 'mono', 40, INK, A_, 'r'); return k.over(im, .45)

# ---------------------------------------------------------------- Sligo, six o'clock in the evening
def daylight(h): L, ex = light(h); return L, ex
@shot(P(11) - .5, P(12) - .3, fi=.8, fo=.4)
def arrive(t, d, T):
    s = G.st; tw = G.town; g = lambda x: x - (P(11) - .5); B, H_ = tw.P['bus'], tw.P['hotel']; L, ex = light(18.7); th = g(at(11, 'So')); e = path([(0, B[0] + 250, 330, B[1] + 420), (g(at(11, 'full')), -180, 170, 330), (d, 74, 40, 98)], t); l = path([(0, B[0] + 40, 0, B[1] - 30), (g(at(11, 'full')), -150, 0, 40), (d, -3, 5, 0)], t); s.begin(e, l, fov=36, near=2, far=6000, shadow=((l[0], 0, l[2]), 430 if t < th else 300), soft=1.1, bias=.5, fog=(.00045, 200, 0, 1), time=t, **L); tw.add(); im = s.finish(exp=ex * .74, bloom=.15, seed=int(T * 24)); k = Ink(); o = ss(.2, 1, t)
    pin(k, s, (B[0], 6, B[1]), 'Bus station', '18:28', o * (1 - ss(g(at(11, 'full')) + 1.5, g(at(11, 'full')) + 2.6, t)), 120); pin(k, s, (0, 11, 0), 'Sligo City Hotel', '18:52', ss(g(at(11, 'eight')) - .5, g(at(11, 'eight')) + .6, t), 150); a = ss(g(at(11, 'full')) - 1.8, g(at(11, 'full')) - .8, t) * (1 - ss(th + .6, th + 1.6, t)); k.text('Guest house', 110, 128, 'sansm', 26, INK, a, tr=.05); k.text('full', 110, 164, 'mono', 22, (.9, .7, .65), a * ss(g(at(11, 'full')) - .1, g(at(11, 'full')) + .5, t)); return k.over(im, .5)

# ---------------------------------------------------------------- the key
def keys_():
    ring = lambda r, w, c: tube([[math.cos(a) * r, math.sin(a) * r, 0] for a in np.linspace(0, 2 * math.pi, 28)], w, 8, col=c); br, st_ = (.48, .34, .13), (.42, .42, .43)
    key = join(moved(ring(.016, .0011, st_), Tr(0, -.016, 0)), moved(ring(.012, .003, st_), Tr(.021, -.040, .002) @ R('y', 35)), moved(rbox(.006, .040, .0028, r=.001, col=st_), Tr(.024, -.071, .002) @ R('y', 35) @ R('z', 4)), *[moved(box(.008, .004, .0026, col=st_), Tr(.021, -.082 - i * .007, .004) @ R('y', 35)) for i in range(2)], moved(rbox(.036, .072, .006, r=.0025, col=br), Tr(.0, -.066, -.004) @ R('z', 3)))
    hook = join(moved(tube([[0, 0, -.03], [0, 0, 0], [0, -.004, .012], [0, .002, .021], [0, .012, .022]], .0022, 8, col=(.5, .4, .2)), np.eye(4)), moved(lathe([(0, 0), (.009, 0), (.008, .004), (0, .005)], 16, col=(.5, .4, .2)), Tr(0, 0, -.03) @ R('x', 90))); return key, hook
WOOD = 'uniform vec3 uWood; void surf(inout Surf s){ vec2 p=vL.xy; float g=fbm(vec2(p.x*2.2+fbm(p*3.)*.6,p.y*46.)); float g2=fbm(vec2(p.x*9.,p.y*190.)); s.alb=uWood*(.55+.75*g)*(.86+.28*g2); float gr=min(abs(fract(p.y/.21+.5)-.5)*.21,1.); s.alb*=.35+.65*smoothstep(.0012,.004,gr); s.spec=.10; s.gloss=26.; }'
BRASS = 'uniform sampler2D tNum; void surf(inout Surf s){ vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,s.n); s.spec=.9; s.gloss=70.; float e=.35+.65*smoothstep(-.4,.9,r.y+.4*r.x); s.emi=s.alb*mix(vec3(.03),vec3(.55,.5,.44),e)*.55; s.alb*=.5; }'
NUMS = 'uniform sampler2D tNum; void surf(inout Surf s){ vec2 u=vec2(vUV.x,1.-vUV.y); vec4 t=texture(tNum,(u+vI.xy)/vec2(16.,8.)); if(t.a<.02) discard; s.alb=vec3(.035,.028,.02); if(t.a<.5) discard; }'
@shot(P(12) - .3, P(13) - .5, fi=.4, fo=.5)
def key(t, d, T):
    """A hotel key rack. The room was 705."""
    s = G.st; ky, hk = G('keys', keys_); g = lambda x: x - (P(12) - .3); rows, cols = 5, 13; rng = np.random.default_rng(7); I, M, HK, NM, NC = [], [], [], [], []; tk = g(at(12, 'cash')) - .1; lift = sss(tk, tk + 1.7, t)
    def tex():
        a = np.zeros((8 * 64, 16 * 96, 4), np.uint8); k = Ink(16 * 96, 8 * 64)
        for r in range(rows):
            for c in range(cols): k.text(f'{3 + r + (0 if r < 4 else 0)}{c + 1:02d}' if True else '', c * 96 + 48, r * 64 + 48, 'sansb', 42, (1, 1, 1), 1, 'c')
        return k.a
    tx = s.texture('nums', G('numt', tex)); 
    for r in range(rows):
        for c in range(cols):
            x, y = (c - 4) * .115, (r - 4) * -.21 * -1; y = (r - 2) * .21; HK.append(Tr(x, y + .06, 0)); n = (3 + r, c + 1)
            if n != (7, 5) and rng.random() < .24: continue
            sw = 1.2 * math.sin(t * 1.3 + c * 2 + r); q = np.eye(4)
            if n == (7, 5): q = Tr(.05 * lift, .012 * ss(0, .3, lift) + .30 * lift ** 2, .13 * lift) @ R('y', 25 * lift); sw = 9 * math.sin(t * 7) * lift * (1 - lift) * 2
            m = Tr(x, y + .058, .016) @ q @ R('z', sw + rng.normal(0, 2)); M.append(m); NM.append(m @ Tr(0, -.074, -.0005) @ R('z', 3) @ S(.030, .020, 1)); NC.append((c, r, 0, 0))
    e = path([(0, -.52, .02, .62), (tk, -.02, .47, .56), (tk + 2.4, .06, .50, .60), (d, .46, .20, .72)], t); l = path([(0, -.36, .10, 0), (tk, .0, .43, 0), (tk + 2.4, .05, .46, 0), (d, .38, .22, 0)], t)
    s.begin(e, l, fov=33, near=.02, far=20, sun=(-.55, .65, .75), sunc=(1.5, 1.3, 1.05), shadow=((l[0], l[1], 0), .62), bias=.0012, soft=2.2, amb=((.16, .16, .17), (.05, .045, .04)), fogc=(.02, .02, .02)); s.add(G('wd', lambda: moved(plane(5, 4, 1, 1), Tr(0, 0, -.03) @ R('x', 90))), surf=WOOD, uWood=(.105, .058, .034))
    for mm in (ky, hk): mm.ivb = None; mm.va = {}
    s.add(hk.instances(HK), surf=BRASS); s.add(ky.instances(M), surf=BRASS); qd = G('qd', lambda: Mesh([[-.5, -.5, 0], [.5, -.5, 0], [.5, .5, 0], [-.5, .5, 0]], [[0, 1, 2], [0, 2, 3]], uv=[[0, 0], [1, 0], [1, 1], [0, 1]])); qd.ivb = None; qd.va = {}; s.add(qd.instances(NM, NC), surf=NUMS, tex={'tNum': tx}, cast=False); return s.finish(exp=1.35, bloom=.25, th=1., dof=(float(np.linalg.norm(e - l)), 5.5, 15), seed=int(T * 24))

# ---------------------------------------------------------------- the registration card
CARD = (1500, 1000)      # texture of the card; 21 x 14 cm
FIELD = dict(name=(330, 372, 'Peter Bergmann'), addr=(330, 512, 'Ainstettersn 15'), town=(330, 602, '4472  Wien, Austria'))
def cardtex(kn=1., ka=1., kt=1., cut=0):
    k = Ink(CARD[0] * 2, CARD[1] * 2); k.c.scale(2, 2); k.c.clear(skia.Color4f(.86, .84, .78, 1)); b = (.33, .36, .42)
    k.text('REGISTRATION', 96, 150, 'sansm', 46, b, 1, tr=.22); k.line([(96, 190), (1404, 190)], 2.5, b)
    for y, l in ((390, 'Name'), (530, 'Address'), (620, ''), (740, 'Nights'), (850, 'Signature')): k.text(l, 96, y - 12, 'sans', 27, b, .9); k.line([(320, y), (1404, y)], 1.3, b, .6)
    ink = (.06, .08, .22); pos = None
    for f, q in (('name', kn), ('addr', ka), ('town', kt)):
        x, y, s_ = FIELD[f]; fo = font('hand2', 84); w = fo.measureText(s_)
        if q > 0: k.c.save(); k.c.clipRect(skia.Rect.MakeLTRB(x - 20, y - 110, x + w * q, y + 60)); k.text(s_, x, y + 4, 'hand2', 84, ink, .92); k.c.restore()
        if 0 < q < 1: pos = (x + w * q, y - 18 + 20 * math.sin(q * w * .16))
    if kt >= 1: k.text('3', 340, 734, 'hand2', 78, ink, .92)
    return k.a, pos
PAPER = 'uniform sampler2D tPap; void surf(inout Surf s){ vec2 u=vUV; vec3 c=texture(tPap,u).rgb; c=pow(c,vec3(2.2)); float f=fbm(vUV*vec2(900.,600.)); float f2=fbm(vUV*vec2(60.,40.)); s.alb=c*(.93+.10*f)*(.96+.06*f2); s.n=normalize(s.n+vec3(f-.5,0,vn(vUV*vec2(700.,480.))-.5)*.10); }'
def pen_():
    b = lathe([(0, 0), (.0006, .0006), (.0016, .010), (.0034, .020), (.0042, .024), (.0050, .040), (.0054, .080), (.0052, .122), (.0036, .138), (0, .140)], 36, col=(.018, .018, .022)); g = lathe([(.0035, .0205), (.0045, .0242), (.0045, .0262), (.0040, .0264)], 36, col=(.5, .42, .2)); c = moved(rbox(.0022, .045, .0018, r=.0008, col=(.5, .42, .2)), Tr(0, .112, .0062)); return b, join(g, c)
def desk(t, T, kn, ka, kt, e, l, fov=30, pen=True, ap=9, exp=1.05, roll=0.):
    s = G.st; key_ = (round(kn, 4), round(ka, 4), round(kt, 4)); old = G.d.get('ckey') == key_; a, pos = G.d['cval'] if old else cardtex(kn, ka, kt); G.d['ckey'], G.d['cval'] = key_, (a, pos); tx = s.texture('card', a[..., :3], new=not old); q = lambda x, y: np.array([(x / CARD[0] - .5) * .21, .0008, (y / CARD[1] - .5) * .14]); s.begin(e, l, fov=fov, near=.004, far=6, roll=roll, sun=(-.62, .50, -.42), sunc=(2.3, 1.95, 1.5), shadow=((l[0], 0, l[2]), .17), bias=.0004, soft=2.6, amb=((.13, .15, .19), (.05, .05, .05)), fogc=(.01, .01, .01)); s.add(G('leather', lambda: plane(3, 3, col=(.020, .026, .024))), Tr(0, -.0012, 0), surf='void surf(inout Surf s){ float f=fbm(vP.xz*420.); s.n=normalize(s.n+vec3(f-.5,0,vn(vP.xz*600.)-.5)*.35); s.spec=.10; s.gloss=16.; }'); s.add(G('cardm', lambda: join(plane(.21, .14))), surf=PAPER, tex={'tPap': tx}); s.add(G('cardb', lambda: box(.21, .0012, .14, col=(.7, .68, .6))), Tr(0, -.0008, 0))
    if pen:
        b, g = G('pen', pen_); f = lambda n: q(FIELD[n][0], FIELD[n][1]); 
        if pos: p = q(*pos); up = .0
        else: k = 0 if ka <= 0 else 1; p = q(FIELD['name'][0] + 700, FIELD['name'][1] + 40) if kn >= 1 and ka <= 0 else q(FIELD['name'][0], FIELD['name'][1]) if kn <= 0 else q(FIELD['town'][0] + 800, FIELD['town'][1]) if kt >= 1 else q(FIELD['town'][0], FIELD['town'][1]); up = .010 + .002 * math.sin(t * 2.2)
        G.d['pup'] = up; M = Tr(p[0], p[1] + up, p[2]) @ R('y', -38) @ R('z', -36 + 1.5 * math.sin(T * 5.3) * (up == 0)); s.add(b, M, surf='void surf(inout Surf s){ s.spec=.8; s.gloss=120.; vec3 V=normalize(uEye-vP); vec3 r=reflect(-V,s.n); s.emi=vec3(.16,.18,.2)*smoothstep(.2,.9,r.y)*.5; }'); s.add(g, M, surf=BRASS)
    return s.finish(exp=exp, bloom=.15, th=1.2, dof=(float(np.linalg.norm(np.asarray(e) - l)), ap * .06, 16), seed=int(T * 24))
qx = lambda f, u: np.array([((FIELD[f][0] + u) / CARD[0] - .5) * .21, 0, (FIELD[f][1] / CARD[1] - .5) * .14])
@shot(P(13) - .5, P(15) - .8, fi=.5, fo=.6)
def register(t, d, T):
    """He signs in. The second n comes late."""
    n0 = P(13) - .1; n1 = E(13) - .1; two = at(13, 'two'); kn = clamp((T - n0) / (two - .5 - n0)) * .925 + .075 * ss(two + .1, two + .75, T); a0 = P(14) + .6; ka = clamp((T - a0) / 2.3); kt = clamp((T - a0 - 2.7) / 2.2); g = lambda x: x - (P(13) - .5)
    x = lambda f, k: FIELD[f][0] and qx(f, 620 * k)[0]; c = path([(0, qx('name', 120)[0], qx('name', 0)[2]), (g(two), qx('name', 480)[0], qx('name', 0)[2]), (g(E(13)) + .8, qx('name', 470)[0], qx('name', 0)[2] + .002), (g(a0) + .3, qx('addr', 150)[0], qx('addr', 0)[2]), (g(a0) + 2.6, qx('addr', 460)[0], qx('addr', 0)[2]), (d, qx('town', 380)[0], qx('town', 0)[2])], t); r = path([(0, .115), (g(two), .098), (d, .15)], t)[0]
    return desk(t, T, kn, ka, kt, (c[0] - .030 + .012 * t / d, r * .80, c[1] + r * .72), (c[0], 0, c[1] - .004))

# ---------------------------------------------------------------- looking for the street
@shot(P(15) - .8, at(15, 'And', 2) - .25, fi=.6, fo=.3)
def directory(t, d, T):
    """Every street name in Vienna, and his is not among them."""
    N_ = G('vn', lambda: json.load(open(OSM + 'vienna_streets.json'))); k = Ink(); g = lambda x: x - (P(15) - .8); c0 = g(at(15, 'But')); sp = path([(0, 0.), (c0 - .5, 260.), (c0 + 1.6, 1380.), (d, 1500.)], t)[0]; cols = 5; rh = 46; z = 27; r0 = int(sp); fr = sp - r0; vel = abs(path([(0, 0.), (c0 - .5, 260.), (c0 + 1.6, 1380.), (d, 1500.)], t + .04)[0] - sp) * 25
    for j in range(-1, 26):
        y = 60 + (j - fr) * rh
        for c in range(cols):
            i = (r0 + j) + c * 1240
            if 0 <= i < len(N_): n = N_[i]; near = n[:2] in ('Ai', 'An', 'Ab') or 'stett' in n.lower(); e = abs(y - H / 2) / (H / 2); k.text(n[:27], 90 + c * 372, y, 'serifm', z, INK if not near else (.95, .85, .7), (.42 - .30 * e ** 2) * (1 if vel < 60 else .7))
    im = k.over(black(6)); 
    if vel > 30: b = int(min(61, vel * .35)) | 1; im = cv2.blur(im, (1, b))
    k = Ink(); a = ss(.2, 1.2, t); w = 980; k.rect(W / 2 - w / 2, H / 2 - 78, w, 156, (.03, .03, .032), .94 * a, r=3); k.rect(W / 2 - w / 2, H / 2 - 78, w, 156, INK, .35 * a, 1.3, r=3); k.text('Ainstettersn 15', W / 2 - w / 2 + 48, H / 2 + 20, 'hand2', 70, INK, a); q = ss(c0 + 1.4, c0 + 1.9, t); k.text('no such street', W / 2 + w / 2 - 44, H / 2 + 12, 'mono', 27, (.95, .62, .56), q, 'r'); k.text(f'{min(len(N_), int(sp * 5)):,} of {len(N_):,} streets' if q < 1 else f'{len(N_):,} street names searched', W / 2 + w / 2 - 44, H / 2 + 124, 'mono', 20, (.7, .7, .7), a * .8, 'r'); k.text('VIENNA', W / 2 - w / 2, H / 2 - 100, 'sansm', 22, INK, a * .8, tr=.2)
    return k.over(im)
def rings(ms):
    """Join the outer ways of a boundary into closed rings."""
    seg = [np.array([(g['lon'], g['lat']) for g in m['geometry']]) for m in ms if m.get('geometry') and m['type'] == 'way' and m['role'] in ('outer', '')]; out = []
    while seg:
        r = seg.pop(0); ch = True
        while ch and np.abs(r[0] - r[-1]).max() > 1e-7:
            ch = False
            for i, q in enumerate(seg):
                if np.abs(q[0] - r[-1]).max() < 1e-7: r = np.vstack([r, q[1:]]); seg.pop(i); ch = True; break
                if np.abs(q[-1] - r[-1]).max() < 1e-7: r = np.vstack([r, q[::-1][1:]]); seg.pop(i); ch = True; break
        out.append(r)
    return out
def slab(P_, h):
    """Extrude a ring into a slab."""
    from town import ears, area
    p = P_[:-1] if np.abs(P_[0] - P_[-1]).max() < 1e-9 else P_; p = p if area(p) > 0 else p[::-1]; n = len(p); F = ears(p); v = [[x, h, y] for x, y in p]; f = [[a, c, b] for a, b, c in F]; m = n
    for i in range(n): a, b = p[i], p[(i + 1) % n]; v += [[a[0], 0, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [b[0], 0, b[1]]]; f += [[m, m + 2, m + 1], [m, m + 3, m + 2]]; m += 4
    return np.array(v, float), np.array(f)
PLZ = dict(Wien='1', Niederösterreich='2 · 3', Oberösterreich='4', Salzburg='5', Tirol='6', Vorarlberg='6', Burgenland='7', Steiermark='8', Kärnten='9')
def austria():
    o = {}
    for e in json.load(open(OSM + 'austria.json'))['elements']:
        n = e['tags']['name']; L = []
        for r in sorted(rings(e['members']), key=lambda r: -np.ptp(r[:, 0]))[:2 if n in ('Tirol', 'Salzburg') else 1]: q = np.stack([(r[:, 0] - 16.37) * 74.2, -(r[:, 1] - 48.21) * 111.2], -1); q = cv2.approxPolyDP(np.float32(q)[:, None], .55, True)[:, 0].astype(float); v, f = slab(q, 1.); L.append(Mesh(v, f, flat=True))
        big = np.concatenate([m.v for m in L]); o[n] = (join(*L), np.array([(big[:, 0].min() + big[:, 0].max()) / 2, (big[:, 2].min() + big[:, 2].max()) / 2]))
    return o
@shot(at(15, 'And', 2) - .25, P(16) - .8, fi=.3, fo=.6)
def postcodes(t, d, T):
    """In Austria the first figure of a postcode names a region. Vienna is 1."""
    s = G.st; A_ = G('at', austria); g = lambda x: x - (at(15, 'And', 2) - .25); f4 = g(at(15, 'four')) - .1; c = path([(0, -12, 4, 190, 120), (f4 - 1.2, -16, 4, 205, 130), (f4 + 1., -95, 10, 255, 205), (d, -105, 14, 250, 190)], t); s.begin((c[0] + 20, c[2], c[1] + c[3]), (c[0], 0, c[1]), fov=36, near=2, far=1500, sun=(-.5, .55, -.45), sunc=(1.5, 1.5, 1.55), shadow=((c[0], 0, c[1]), 260), bias=.6, soft=1.6, amb=((.22, .24, .28), (.07, .07, .07)), fogc=(.004, .004, .005)); w = ss(.0, .9, t); fo = ss(f4, f4 + .9, t)
    for n, (m, ce) in A_.items(): h = 3 + (13 * w if n == 'Wien' else 13 * fo if n == 'Oberösterreich' else 0); cc = np.array([.10, .105, .112]); cc = cc * (1 - w) + np.array([.62, .60, .55]) * w if n == 'Wien' else cc * (1 - fo) + np.array([.20, .055, .36]) * fo if n == 'Oberösterreich' else cc; s.add(m, S(.994, h, .994), surf='uniform vec3 uC; void surf(inout Surf s){ s.alb=uC; }', uC=tuple(cc))
    s.add(G('atf', lambda: plane(3000, 3000, col=(.012, .012, .013))), Tr(0, -.1, 0)); im = s.finish(exp=1.25, bloom=.1, seed=int(T * 24)); k = Ink()
    for n, (m, ce) in A_.items():
        p = proj(s, (ce[0] if n != 'Niederösterreich' else -30, 18 if n in ('Wien', 'Oberösterreich') else 5, ce[1] if n != 'Niederösterreich' else -38)); a = ss(f4 - .8, f4 + .3, t) * .55 if n not in ('Wien', 'Oberösterreich') else w if n == 'Wien' else fo; big = n in ('Wien', 'Oberösterreich'); k.text(PLZ[n], p[0], p[1] + (14 if n != 'Wien' else -74), 'sansl' if big else 'sans', 92 if big else 40, INK, a, 'c')
    p = proj(s, (17, 16, 0)); a = w * (1 - .0 * fo); k.text('1010 – 1230', p[0] + 16, p[1] + 24, 'mono', 25, INK, a * (1 - ss(f4 - .6, f4, t))); p = proj(s, (*A_['Oberösterreich'][1], 0)); q = proj(s, (A_['Oberösterreich'][1][0], 16, A_['Oberösterreich'][1][1])); k.text('4472', q[0] + 46, q[1] + 6, 'mono', 30, (.86, .72, 1.), fo); p = proj(s, (17, 16, 0)); k.text('Vienna', p[0] + 16, p[1] - 8, 'sansm', 26, INK, a * .95); return k.over(im, .3)
@shot(P(16) - .8, P(17) - .5, fi=.6, fo=.7)
def four(t, d, T):
    """Very close to the ink."""
    c = path([(0, qx('town', 30)[0], .006), (d * .5, qx('town', 62)[0], 0.), (d, qx('town', 18)[0], -.002)], t); r = path([(0, .062), (d * .55, .036), (d, .046)], t)[0]; a = math.radians(path([(0, -34), (d, 30)], t)[0]); z = qx('town', 0)[2] - .003; return desk(t, T, 1, 1, 1, (c[0] + math.sin(a) * r, r * .62, z + math.cos(a) * r), (c[0], 0, z + c[1] * .3), fov=31, pen=False, ap=5, exp=1.15)
def filecard():
    k = Ink(700, 460); k.c.clear(skia.Color4f(.80, .77, .69, 1)); [k.line([(40, 130 + i * 52), (660, 130 + i * 52)], 1.4, (.35, .42, .5), .5) for i in range(6)]; k.line([(40, 92), (660, 92)], 2, (.6, .25, .22), .7); return k.a[..., :3].copy()
@shot(P(17) - .5, P(18) - 3.4, fi=.7, fo=1.2)
def drawer(t, d, T):
    """The card goes into a drawer with all the others."""
    s = G.st; g = lambda x: x - (P(17) - .5); n = 150; rng = np.random.default_rng(3); drop = g(at(17, 'perhaps')) + .3; k = sss(drop, drop + 1.4, t); sh = sss(g(E(17)) + .3, d - .2, t); I, C_ = [], []; me = 74; wave = path([(0, 20), (drop, me), (d, me)], t)[0]
    for i in range(n):
        z = (i - n / 2) * .0052; o = math.exp(-((i - wave) / 6.) ** 2); lean = -13 + 20 * math.tanh((i - wave) / 5.) * o * 1. + rng.normal(0, .5); 
        if i == me: y = .22 * (1 - k); lean = -13 * k; cc = (1.12, 1.12, 1.1, 1)
        else: y = 0; v = rng.uniform(.62, 1.); cc = (v, v * rng.uniform(.96, 1.), v * rng.uniform(.88, 1.), 1)
        I.append(Tr(rng.normal(0, .0006), y, z) @ R('x', lean)); C_.append(cc)
    m = G('fc', lambda: moved(rbox(.150, .100, .0009, r=.0004, n=1), Tr(0, .05, 0))); m.a[:, 10] = m.a[:, 0] / .15 + .5; m.a[:, 11] = m.a[:, 1] / .10; m.ivb = None; m.va = {}; m.dirty = m.vbo is not None; z = path([(0, -.18), (drop, .03), (d, .10)], t)[0]; e = (.20 - .06 * t / d, .27 - .02 * sh, z + .33); s.begin(e, (0, .055, z - .02), fov=34, near=.02, far=6, lights=[dict(p=(-.35, .62, .15 + z), c=(1., .86, .66), k=.30 * (1 - .97 * sh)), dict(p=(.5, .5, -.5 + z), c=(.6, .72, .9), k=.10 * (1 - .9 * sh))], **{**VOID, 'amb': ((.035 * (1 - sh), .036 * (1 - sh), .04 * (1 - sh)), (.01, .01, .01))})
    s.add(m.instances(I, C_), surf='uniform sampler2D tPap; void surf(inout Surf s){ vec3 c=pow(texture(tPap,vec2(vUV.x,1.-vUV.y)).rgb,vec3(2.2)); s.alb=c*vI.rgb*(.94+.1*fbm(vUV*200.)); s.ao=.25+.75*smoothstep(.02,.10,vP.y); s.alb*=.30+.70*smoothstep(.0,.095,vP.y); }', tex={'tPap': s.texture('fcard', G('fct', filecard))})
    w = G('drw', lambda: join(*[moved(rbox(a, b, c, r=.003, col=(.10, .062, .036)), Tr(x, y, z_)) for a, b, c, x, y, z_ in ((.012, .085, .95, -.088, .035, 0), (.012, .085, .95, .088, .035, 0), (.19, .012, .95, 0, -.008, 0), (.20, .11, .016, 0, .045, .47))])); s.add(w); return s.finish(exp=1.5, bloom=.15, dof=(float(np.linalg.norm(np.array(e) - (0, .08, z))), 1.6, 14), seed=int(T * 24))
