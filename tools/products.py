"""Low-poly SKUs (one shared atlas -> one BatchedMesh) and shelf stocking."""
from geom import *
R = random.Random(77)
SKU = {}     # name -> dict(h, w, d)
def solid(c): return rect('solid_'+c)[1]
def flatuv(r, k=.5): u = r[0]+(r[2]-r[0])*k; v = r[1]+(r[3]-r[1])*k; return (u-1e-4, v-1e-4, u+1e-4, v+1e-4)
def lib(S, name, w, d, h, kind='sku', **k): SKU[name] = dict(w=w, d=d, h=h); return S.node('lib_'+name, (0, 0, 0), kind='lib', lib=kind, dims=[w, d, h], **k)
def can(S, n, key, r, h, seg=14):
    u = rect(key)[1]; a = flatuv(solid('alu'))
    with lib(S, n, 2*r, 2*r, h): S.lathe('products', [(r*.86, 0), (r, .006), (r, h-.008), (r*.86, h)], seg=seg, uv=u, sharp=70); S.lathe('products', [(0, h-.004), (r*.8, h-.004), (r*.86, h)], seg=seg, uv=a, sharp=20); S.lathe('products', [(0, .003), (r*.86, 0)], seg=seg, uv=a) if 0 else S.lathe('products', [(r*.86, 0), (0, .002)][::-1], seg=seg, uv=a)
def bottle(S, n, key, liq, cap='white', r=.036, h=.235, neck=.0135, lab=(.075, .145), glass=False):
    u = rect(key)[1]; q = flatuv(solid(liq)); c = flatuv(solid(cap))
    with lib(S, n, 2*r, 2*r, h):
        S.lathe('products', [(0, .004), (r*.8, 0), (r, .012), (r*.97, lab[0])], seg=12, uv=q, sharp=60); S.lathe('products', [(r*1.0, lab[0]), (r*1.0, lab[1])], seg=14, uv=u); S.lathe('products', [(r*.97, lab[1]), (r, lab[1]+.012), (r*.72, h*.8), (neck, h*.9), (neck, h-.016)], seg=12, uv=q, sharp=70); S.lathe('products', [(neck*1.15, h-.018), (neck*1.15, h), (0, h)], seg=10, uv=c, sharp=30)
def pillow(S, mat, w, h, t, u, back=None, crimp=.012, nx=5, ny=6, wr=.004, seed=0, name=None):
    """puffed bag standing upright, front faces -y"""
    r = random.Random(seed); xs = np.linspace(-1, 1, nx*2+1); ys = np.linspace(0, 1, ny*2+1); 
    for sg in (-1, 1):
        P, U = [], []; 
        for v in ys:
            e = 1-abs(2*v-1)**3.2
            for x in xs: b = max(0, (1-abs(x)**2.6))*e; P.append((x*w/2*(1-.05*e), sg*(t/2*b**.62+.0008)+r.gauss(0, wr)*b, v*h)); k = (x+1)/2; k = k if sg < 0 else 1-k; q = u if sg < 0 else (back or u); U.append((q[0]+(q[2]-q[0])*k, q[1]+(q[3]-q[1])*v))
        P = np.array(P); m = len(xs); G = P.reshape(len(ys), m, 3); du = np.gradient(G, axis=1); dv = np.gradient(G, axis=0); N = np.cross(du, dv)*(1 if sg < 0 else -1); N /= np.linalg.norm(N, axis=2)[..., None]+1e-9; T = []
        for j in range(len(ys)-1):
            for i in range(m-1): o = j*m+i; T += [(o, o+1, o+m+1), (o, o+m+1, o+m)] if sg < 0 else [(o, o+m+1, o+1), (o, o+m, o+m+1)]
        S.patch(mat, P, N.reshape(-1, 3), U, T, np.array(U))
def bag(S, n, key, w=.17, h=.24, t=.06): 
    with lib(S, n, w, t, h): pillow(S, 'products', w, h, t, rect(key)[1], seed=len(n)*7)
def flat(S, n, key, w=.14, h=.04, t=.02):   # candy bar lying flat, face up
    with lib(S, n, w, h, t):
        with S.xf((0, h/2, t/2), M=euler((90, 0, 0))@euler((180, 0, 0))@euler((0, 180, 0))): pillow(S, 'products', w, h, t, rect(key)[1], nx=4, ny=2, seed=3, wr=.001)
def carton(S, n, key, w, d, h, side='solid_white'):
    r = rect(key)[1]; sc = rect(side)[1]
    with lib(S, n, w, d, h): S.box('products', (-w/2, -d/2, 0), (w/2, d/2, h), bev=.0012 if w < .1 else .002, uv={'s': r, 'n': r, 'e': sc, 'w': sc, 'u': sc, 'd': sc})
def make(S):
    for i in (0, 1, 2, 3, 8): can(S, f'can{i}', f'can{i}', .033, .122)
    for i in (4, 5): can(S, f'can{i}', f'can{i}', .0335, .158)
    for i in (6, 7, 9): can(S, f'can{i}', f'can{i}', .0375, .19)
    for i in range(4): can(S, f'food{i}', f'food{i}', .037, .11)
    can(S, 'tuna', 'tuna', .042, .036); can(S, 'dogfood', 'dogfood', .042, .115)
    for i, (l, c) in enumerate((('brown', 'red'), ('green', 'yellow'), ('orange', 'white'), ('clear', 'blue'), ('brown', 'white'), ('red', 'orange'), ('blue', 'orange'))): bottle(S, f'bot{i}', f'bot{i}', l, c, lab=(.095, .165) if i == 3 else (.075, .145))
    bottle(S, 'longneck', 'bot7', 'brown', 'alu', r=.031, h=.235, neck=.0125, lab=(.05, .105)); bottle(S, 'milk', 'milk', 'white', 'red', r=.055, h=.24, neck=.019, lab=(.06, .13)); bottle(S, 'washer', 'washer', 'blue', 'yellow', r=.075, h=.29, neck=.022, lab=(.08, .18)); bottle(S, 'hotsauce', 'ketchup', 'red', 'green', r=.024, h=.17, neck=.01, lab=(.035, .09))
    for i in range(8): bag(S, f'chip{i}', f'chip{i}')
    bag(S, 'nuts', 'nuts', .12, .17, .035); bag(S, 'jerky', 'jerky', .13, .19, .02); bag(S, 'candybag', 'candybag', .13, .19, .035); bag(S, 'cookies', 'cookies', .17, .2, .05); bag(S, 'bread', 'bread', .13, .27, .11); bag(S, 'icebag', 'ice', .26, .38, .14); bag(S, 'charcoal', 'charcoal', .30, .46, .15)
    for i in range(6): flat(S, f'bar{i}', f'bar{i}')
    flat(S, 'honeybun', 'honeybun', .12, .085, .03); flat(S, 'pie', 'pie', .13, .06, .028); flat(S, 'gum0', 'gum0', .074, .019, .012); flat(S, 'gum1', 'gum1', .074, .019, .012)
    for n, w, d, h, s in (('cereal', .19, .06, .27, 'solid_red'), ('cereal2', .19, .06, .27, 'solid_yellow'), ('crackers', .18, .06, .13, 'solid_blue'), ('mac', .09, .035, .17, 'solid_blue'), ('det', .2, .07, .24, 'solid_orange'), ('meds', .09, .035, .055, 'solid_red'), ('meds2', .09, .035, .055, 'solid_blue'), ('bandage', .09, .025, .055, 'solid_white'), ('batt', .085, .018, .11, 'solid_black'), ('tp', .23, .12, .2, 'solid_white'), ('coffeecan', .15, .11, .12, 'solid_red'), ('lighters', .16, .1, .09, 'solid_yellow'), ('airfresh', .075, .004, .13, 'solid_green'), ('icecream', .2, .12, .13, 'solid_blue')): carton(S, n, n, w, d, h, s)
    for n, k in (('beer12', 'solid_green'), ('beer12b', 'solid_red'), ('soda12', 'solid_red')): carton(S, n, n, .40, .13, .27, k)
    for i in range(10): carton(S, f'cig{i}', f'cig{i}', .055, .022, .087)
    u = rect('noodle')[1]; 
    with lib(S, 'noodle', .1, .1, .11): S.lathe('products', [(.034, 0), (.048, .1)], seg=12, uv=u); S.lathe('products', [(.05, .1), (.05, .106), (0, .107)], seg=12, uv=flatuv(solid('white'))); S.lathe('products', [(0, 0), (.034, 0)], seg=12, uv=flatuv(solid('white')))
    for n, k, r0, r1, h, c in (('cup_c', 'cup_coffee', .029, .042, .115, 'black'), ('cup_f', 'cup_fountain', .034, .048, .16, 'white')):
        with lib(S, n, 2*r1, 2*r1, h+.012): S.lathe('products', [(0, .002), (r0, 0), (r1, h)], seg=16, uv=rect(k)[1], sharp=40); S.lathe('products', [(r1+.002, h-.004), (r1+.002, h+.006), (r1*.85, h+.01), (0, h+.01)], seg=16, uv=flatuv(solid(c)), sharp=40)
    with lib(S, 'cupopen', .084, .084, .115): S.lathe('products', [(0, .002), (.029, 0), (.042, .115)], seg=16, uv=rect('cup_coffee')[1], sharp=40); S.lathe('products', [(.0415, .115), (.0285, .004), (0, .004)], seg=16, uv=flatuv(solid('white')), sharp=40)
    with lib(S, 'oil', .11, .065, .23):
        r = rect('oil0')[1]; s = rect('solid_blue')[1]; S.box('products', (-.055, -.0325, 0), (.055, .0325, .17), bev=.008, uv={'s': r, 'n': r, 'e': s, 'w': s, 'u': s, 'd': s}); S.lathe('products', [(.028, .17), (.016, .195), (.016, .225), (0, .226)], (-.02, 0, 0), 10, uv=flatuv(solid('yellow')), sharp=50)
    with lib(S, 'oil2', .11, .065, .23):
        r = rect('oil1')[1]; s = rect('solid_yellow')[1]; S.box('products', (-.055, -.0325, 0), (.055, .0325, .17), bev=.008, uv={'s': r, 'n': r, 'e': s, 'w': s, 'u': s, 'd': s}); S.lathe('products', [(.028, .17), (.016, .195), (.016, .225), (0, .226)], (-.02, 0, 0), 10, uv=flatuv(solid('black')), sharp=50)
ITEMS = []   # placed SKUs: name,pos,rot(deg xyz),zone
def place(n, x, y, z, yaw=0, rx=0, ry=0, zone='shop', **k): ITEMS.append(dict(n=n, p=[x, y, z], r=[rx, ry, yaw], z=zone, **k))
def shelf(skus, p0, p1, z, face, depth, rows=2, gap=.008, stock=.86, zone='shop', group=(2, 4), hmax=None, slope=0):
    """fill a straight shelf front edge p0->p1; face = unit vector toward shopper"""
    p0, p1, f = np.array(p0, float), np.array(p1, float), np.array(face, float); L = np.hypot(*(p1-p0)); d = (p1-p0)/L; yaw = math.degrees(math.atan2(f[1], f[0]))+90; x = .02
    while x < L-.03:
        n = R.choice(skus); q = SKU[n]; g = R.randint(*group)
        for _ in range(g):
            if x+q['w'] > L-.01: x = L; break
            empty = R.random() > stock; m = 0 if empty else min(rows, int(depth/(q['d']+gap))); m = R.randint(max(1, m-2), m) if m else 0
            back = R.random() < .12 and m > 0   # front item missing
            for j in range(m):
                if j == 0 and back: continue
                c = p0+d*(x+q['w']/2)-f*(q['d']/2+.012+j*(q['d']+gap)+R.uniform(0, .012)); j_ = R.gauss(0, 5) if R.random() < .85 else R.uniform(-60, 60); place(n, c[0], c[1], z, yaw+j_ if q['w'] > q['d']*1.5 else yaw+R.uniform(-50, 50), zone=zone)
            x += q['w']+gap+R.uniform(0, .006)
        x += R.uniform(.0, .03)
