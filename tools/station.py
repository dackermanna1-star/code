"""Exterior of Kinlaw's: ground, building shell, canopy, pumps, sign, service yard."""
from geom import *
import layout as L
R = random.Random(41)
_h = None
def hole(x, y):
    global _h
    if _h is None: _h = json.load(open(f'{BUILD}/holes.json'))
    d = 0
    for hx, hy, hr in _h: q = math.hypot(x-hx, (y-hy)*1.25)/hr; d = max(d, min(1, max(0, (1.05-q)/.5)))
    return d*d*(3-2*d)
def wob(x, y): return .5*(math.sin(x*.31+1.3)*math.cos(y*.27-.6)+.6*math.sin(x*.73-y*.41+2)+.3*math.sin(x*1.9+y*1.4))
def ground(x, y):
    z = .012*wob(x, y); rd = L.ROAD; c = (rd['y0']+rd['y1'])/2; hw = (rd['y1']-rd['y0'])/2; d = abs(y-c)/hw; sd = abs(x-24)/3.2
    if d < 1.0: z = .055*(1-d*d)-.035+.006*wob(x*1.7, y*1.3)
    elif y > rd['y1'] and sd < 1: k = min(1, (y-rd['y1'])/3); z = (.05*(1-sd*sd)-.03)*k-.035*(1-k)+.006*wob(x, y)
    elif y < rd['y0'] or y > 14 or x < -18.5 or x > 28 or (x > 19.8): k = min(1, max(0, min(abs(d-1)*hw, 9))/.8); z = .05*k*(1+wob(x*.6, y*.6))+.03
    if -20 < x < 19.6 and -11.6 < y < 18.6: z = .012*wob(x, y)-.018*math.exp(-((y+11)/1.5)**2)
    return z-.055*hole(x, y)
def in_canal(y): return L.CANAL['y0'] < y < L.CANAL['y1']

def build_ground(S):
    def grid(win, step, atlas, mat, skip):
        x0, y0, x1, y1 = win; nx, ny = round((x1-x0)/step), round((y1-y0)/step); xs = np.linspace(x0, x1, nx+1); ys = np.linspace(y0, y1, ny+1); Z = np.array([[ground(x, y) for x in xs] for y in ys]); gy, gx = np.gradient(Z, step); P, N, U, M = [], [], [], []
        for j, y in enumerate(ys):
            for i, x in enumerate(xs): P.append((x, y, Z[j, i])); N.append((-gx[j, i], -gy[j, i], 1)); U.append(((x-x0)/(x1-x0), (y-y0)/(y1-y0))); M.append((x-x0, y-y0))
        N = np.array(N); N /= np.linalg.norm(N, axis=1)[:, None]; m = nx+1; T = []
        for j in range(ny):
            for i in range(nx):
                if skip((xs[i]+xs[i+1])/2, (ys[j]+ys[j+1])/2): continue
                o = j*m+i; T += [(o, o+1, o+m+1), (o, o+m+1, o+m)]
        with S.at('ground', atlas): S.patch(mat, P, N, U, T, M)
    st = L.STORE; n = L.NEAR; brid = lambda x: 20.2 < x < 27.8
    grid(L.NEAR, .5, 'gnear', 'ground_near', lambda x, y: (st['x0']+.3 < x < 9.7 and 4.3 < y < 13.7) or (in_canal(y) and not brid(x)))
    grid(L.FAR, 2.0, 'gfar', 'ground_far', lambda x, y: (n[0] < x < n[2] and n[1] < y < n[3]) or (20 < y < 26 and not brid(x)))
    with S.at('street', 'ext', .45):
        # curbs + sidewalks, broken by drives and the side street
        def curb_run(y, x0, x1, side):
            a = x0
            while a < x1-.01:
                b = min(x1, a+3.0); dz = R.uniform(-.012, .008); lo, hi = (y, y+.16) if side > 0 else (y-.16, y); S.box('curb', (a+.006, lo, -.25), (b-.006, hi, .13+dz), bev=.022, skip='d', uvo=(R.random(), R.random())); a = b
        def walk_run(y0, y1, x0, x1, z=.125, brk=.12):
            a = x0
            while a < x1-.01:
                b = min(x1, a+1.52); t = (R.gauss(0, .5), R.gauss(0, .45), 0) if R.random() < brk*2.2 else (R.gauss(0, .12), R.gauss(0, .1), 0); dz = R.uniform(-.01, .006)-(.03 if R.random() < brk else 0); S.box('walk', (a+.009, y0, z-.12+dz), (b-.009, y1, z+dz), bev=.012, skip='d', rot=t, uvo=(R.random(), R.random())); a = b
        cuts = [(-72, L.DRIVES[0][0]), (L.DRIVES[0][1], L.DRIVES[1][0]), (L.DRIVES[1][1], L.SIDE['x0']-3.0), (L.SIDE['x1']+3.0, 72)]
        for a, b in cuts: curb_run(L.ROAD['y1'], a, b, 1); walk_run(L.ROAD['y1']+.17, L.ROAD['y1']+1.67, a, b)
        for a, b in ((-72, -44), (-39, -13), (-9, 3), (7, 11.5), (15, 72)): curb_run(L.ROAD['y0'], a, b, -1); walk_run(L.ROAD['y0']-1.67, L.ROAD['y0']-.17, a, b)
        for a, b in L.DRIVES+[(-44, -39), (-13, -9), (3, 7), (11.5, 15)]:   # sloped aprons
            n_ = b > -40 and (a, b) in L.DRIVES; y0, y1 = (L.ROAD['y1'], L.ROAD['y1']+1.75) if n_ else (L.ROAD['y0'], L.ROAD['y0']-1.75); k = max(1, round((b-a)/2.4))
            for i in range(k):
                u, v = a+(b-a)*i/k+.008, a+(b-a)*(i+1)/k-.008; z0, z1 = -.012, .03; q = [(u, y0, z0), (v, y0, z0), (v, y1, z1), (u, y1, z1)]; S.quad('walk', *(q if n_ else q[::-1])); 
        for sx, sg in ((L.SIDE['x0'], -1), (L.SIDE['x1'], 1)):
            pts = [(sx+sg*(3.0-3.0*math.cos(t)), L.ROAD['y1']+3.0-3.0*math.sin(t)) for t in np.linspace(0, math.pi/2, 8)]   # corner radius
            for p, q in zip(pts, pts[1:]): d = np.array(q)-p; ln = np.hypot(*d); yaw = math.degrees(math.atan2(d[1], d[0])); c = (np.array(p)+q)/2; S.box('curb', (c[0]-ln/2, c[1]-.08, -.25), (c[0]+ln/2, c[1]+.08, .13), rot=(0, 0, yaw), bev=.02, skip='d')
            fan = [(sx+sg*3.05, L.ROAD['y1']+1.67), (sx+sg*3.05, L.ROAD['y1']+.17)]+[(sx+sg*(3.0-2.86*math.cos(t)), L.ROAD['y1']+3.0-2.86*math.sin(t)) for t in np.linspace(math.pi/2, 0, 8)]+[(sx+sg*1.6, L.ROAD['y1']+3.0)]; S.poly('walk', fan if sg < 0 else fan[::-1], 0, .122) if sg < 0 else S.poly('walk', fan[::-1], 0, .122)
            runs = [(L.ROAD['y1']+3.0, L.SDRIVE[0]), (L.SDRIVE[1], 40)] if sg < 0 else [(L.ROAD['y1']+3.0, -7.5), (-1.5, 40)]
            for a, b in runs:
                y = a
                while y < b-.01: e = min(b, y+3); S.box('curb', (sx-(.16 if sg < 0 else 0), y+.006, -.25), (sx+(0 if sg < 0 else .16), e-.006, .13+R.uniform(-.012, .008)), bev=.022, skip='d', uvo=(R.random(), R.random())); y = e
                if sg < 0:
                    y = a
                    while y < min(b, 20)-.01: e = min(b, y+1.52); S.box('walk', (sx-1.5, y+.009, 0), (sx-.17, e-.009, .122+R.uniform(-.012, .006)), bev=.012, skip='d', rot=(R.gauss(0, .3), R.gauss(0, .3), 0), uvo=(R.random(), R.random())); y = e
        # storm drains: curb inlets with cast grates
        for x, y, s in ((-4.6, L.ROAD['y1'], 1), (17.0, L.ROAD['y1'], 1), (-22, L.ROAD['y0'], -1), (32, L.ROAD['y1'], 1)):
            S.box('dconc', (x-.9, y-(.02 if s > 0 else .5), .02), (x+.9, y+(.5 if s > 0 else .02), .15), bev=.02, skip='d'); S.box('metal_dark', (x-.7, y-(.03 if s > 0 else -.005), -.06), (x+.7, y+(-.005 if s > 0 else .03), .075), skip='d')
            for i in range(9): S.box('rust', (x-.42+i*.1, y-(.52 if s > 0 else -.06), -.045), (x-.36+i*.1, y+(-.06 if s > 0 else .52), -.02), bev=.006)
            S.box('plastic_black', (x-.46, y-(.56 if s > 0 else -.03), -.062), (x+.46, y+(-.03 if s > 0 else .56), -.05), skip='d')
        S.put('manhole', (-8.5, -18.2, ground(-8.5, -18.2)-.052)); S.put('manhole', (24.6, -4, ground(24.6, -4)-.052), 40)
    with S.at('street', 'ext', .3):   # canal: battered concrete channel with a trickle of water
        c = L.CANAL; b0, b1, d = c['y0']-.1+.0, c['y1']+.1, -c['d']
        for a, b in ((-72, 20.2), (27.8, 72)):
            x = a
            while x < b-.01:
                e = min(b, x+4.0); g = .012; S.quad('canal', (x+g, b0+1.5, d), (e-g, b0+1.5, d), (e-g, b0, .06), (x+g, b0, .06), dens=1); S.quad('canal', (e-g, b1-1.5, d), (x+g, b1-1.5, d), (x+g, b1, .06), (e-g, b1, .06)); S.quad('canal', (x, b0+1.5, d), (x, b1-1.5, d), (e, b1-1.5, d), (e, b0+1.5, d)) if 0 else S.quad('canal', (x, b0+1.5, d), (e, b0+1.5, d), (e, b1-1.5, d), (x, b1-1.5, d)); S.box('canal', (x+g, b0-.3, -.1), (e-g, b0, .1), bev=.03, skip='d'); S.box('canal', (x+g, b1, -.1), (e-g, b1+.3, .1), bev=.03, skip='d'); x = e
            with S.at(lm=None): S.quad('water', (a, b0+1.38, d+.1), (b, b0+1.38, d+.1), (b, b1-1.38, d+.1), (a, b1-1.38, d+.1), uv=((a)/4, 0, b/4, 1))
        for x, f in ((20.2, 'w'), (27.8, 'e')): S.box('canal', (x-.12, b0-.2, -c['d']-.2), (x+.12, b1+.2, .55), bev=.02); S.box('plastic_black', (x+(-.14 if f == 'w' else .121), b0+1.6, d), (x+(-.121 if f == 'w' else .14), b1-1.6, d+1.0))
        for x in (20.35, 27.65):
            for y in np.arange(20.4, 26, 1.0): S.cyl('galv', (x, y, .5), (x, y, 1.35), .025, 8)
            S.tube('galv', [(x, 20.4, 1.35), (x, 25.4, 1.35)], .025, 8); S.tube('galv', [(x, 20.4, .95), (x, 25.4, .95)], .02, 8)
    with S.at('street', None):     # worn paint: centre lines, stop bar, stalls (unlit mesh decals, shaded by ground lightmap at runtime)
        def stripe(pts, w, mat='paint_white'):
            p = [np.array(q, float) for q in pts]; d = (p[-1]-p[0]); ln = np.hypot(*d); d /= ln; n = np.array([-d[1], d[0]]); k = max(1, int(ln/1.0)); P, U = [], []
            for i in range(k+1):
                c = p[0]+d*ln*i/k
                for s_ in (-1, 1): q = c+n*w/2*s_; P.append((q[0], q[1], ground(*q)+.004)); U.append((q[0], q[1]))
            T = [t for i in range(k) for t in ((2*i, 2*i+2, 2*i+3), (2*i, 2*i+3, 2*i+1))]; T = [t[::-1] for t in T]; g = np.cross(np.subtract(P[T[0][1]], P[T[0][0]]), np.subtract(P[T[0][2]], P[T[0][0]])); T = T if g[2] > 0 else [t[::-1] for t in T]; S.patch(mat, P, (0, 0, 1), U, T, U)
        yc = -17.0
        for a, b in ((-72, 18.6), (29.4, 72)): stripe([(a, yc+.13), (b, yc+.13)], .11, 'paint_yellow'); stripe([(a, yc-.13), (b, yc-.13)], .11, 'paint_yellow')
        stripe([(24.1, -12.2), (27.0, -12.2)], 0.45); stripe([(21.0, -12.2), (23.9, -12.2)], .45); stripe([(24.0, -9), (24.0, 12)], .1, 'paint_yellow')
        for x in (-8.7, -6.0, -3.2, -.5): stripe([(x, 2.2), (x, -1.9)], .1)
        for y in (4.4, 7.1, 9.8, 12.5): stripe([(10.7, y), (15.6, y)], .1)
        for x in np.arange(-12, 8.1, 2.8): stripe([(x, -27.6), (x, -23.4)], .1)
        for x in np.arange(-43.5, -26, 2.8): stripe([(x, -30.2), (x, -25.8)], .1)
        for y in np.arange(-5.5, 6.1, 2.8): stripe([(30, y), (34.4, y)], .1)

def wall(S, mat, x0, x1, y0, y1, z0, z1, holes=(), skip='', axis='x', **k):
    """straight wall with rectangular holes (a,b,za,zb) along its axis"""
    hs = sorted(h for h in holes if h[2] < z1 and h[3] > z0); a = x0
    def put(p, q, u, v):
        if q-p < .004 or v-u < .004: return
        S.box(mat, (p, y0, u), (q, y1, v), skip=skip, **k) if axis == 'x' else S.box(mat, (y0, p, u), (y1, q, v), skip=skip, **k)
    for h0, h1, za, zb in hs: put(a, h0, z0, z1); put(h0, h1, z0, max(z0, za)); put(h0, h1, min(z1, zb), z1); a = h1
    put(a, x1, z0, z1)

WIN = [(-8.3, -5.0, .75, 2.6), (-4.8, -1.45, .75, 2.6), (1.0, 3.5, .75, 2.6)]; DOOR = (-1.3, .56, .15, 2.45)
def build_shell(S):
    st, by = L.STORE, L.BAY; T = .2
    with S.at('station', 'ext', 1.0):
        front = WIN+[DOOR]; bayh = [(4.9, 9.1, .06, 3.05)]
        for m, a, b in (('cmu_teal', 0, .75), ('cmu_cream', .75, 3.0), ('cmu_cream', 3.0, st['par'])):
            wall(S, m, st['x0'], 4.0, 4.0, 4.0+T, a, b, front); wall(S, m, 4.0, 10.0, 4.0, 4.0+T, a, b, bayh)
            wall(S, m, st['x0'], 10.0, 14-T, 14, a, b, [(.18, 1.12, .15, 2.25)]); wall(S, m, 4+T, 14-T, st['x0'], st['x0']+T, a, b, axis='y'); wall(S, m, 4+T, 14-T, 10-T, 10, a, b, [(7.6, 8.9, 1.9, 2.6)], axis='y')
        S.collide((-9, 4.0, 0), (-1.3, 4.2, 4)); S.collide((.56, 4.0, 0), (10, 4.2, 4)); S.collide((-9, 13.8, 0), (.18, 14, 4)); S.collide((1.12, 13.8, 0), (10, 14, 4)); S.collide((-9, 4, 0), (-8.8, 14, 4)); S.collide((9.8, 4, 0), (10, 14, 4))
        for i in range(14): S.box('metal_gray', (-9.06+i*1.365, 3.94, 4.25), (-9.06+(i+1)*1.365-.01, 4.26, 4.31), bev=.008, skip='d')
        for y0, y1 in ((13.74, 14.06),): S.box('metal_gray', (-9.06, y0, 4.25), (10.06, y1, 4.31), bev=.008)
        for x0, x1 in ((-9.06, -8.74), (9.74, 10.06)): S.box('metal_gray', (x0, 4.2, 4.25), (x1, 13.8, 4.31), bev=.008)
        S.box('roofgravel', (-8.8, 4.2, 3.55), (9.8, 13.8, 3.7), skip='d', dens=.35); S.box('metal_dark', (-8.8, 4.2, 3.5), (9.8, 13.8, 3.55), skip='u', dens=.05)
        # roof plant
        S.box('galv', (-3.4, 8.6, 3.72), (-1.2, 10.6, 4.9), bev=.02); [S.box('metal_dark', (-3.42, 8.8+i*.12, 4.0), (-3.4, 8.88+i*.12, 4.7), dens=.2) for i in range(14)]; S.lathe('metal_dark', [(0, 0), (.42, 0), (.42, .06), (0, .06)], (-2.3, 9.6, 4.9), 18); S.cyl('galv', (3.0, 12, 3.7), (3.0, 12, 4.8), .06, 10); S.cyl('galv', (-6.5, 12.6, 3.7), (-6.5, 12.6, 4.7), .05, 10); S.lathe('galv', [(.05, 0), (.14, .05), (.13, .2), (0, .27)], (-6.5, 12.6, 4.68), 12)
        # store sign band, ghost lettering on the old service bay
        S.box('metal_dark', (-8.72, 3.93, 2.98), (-.38, 4.0, 4.02), bev=.01); S.panel('store_sign', (-4.55, 3.93, 3.5), 8.3, .99, 's', .002, dens=1.6)
        S.panel('ghost_service', (7.0, 4.0, 3.72), 3.2, .62, 's', .003); S.panel('ghost_tires', (7.0, 4.0, 3.24), 3.4, .36, 's', .003)
        # walk + thresholds
        x = -9.6
        while x < 10.55: e = min(10.6, x+1.55); S.box('walk', (x+.007, 2.4, -.15), (e-.007, 3.995, .15+R.uniform(-.008, .004)), bev=.018, skip='dn', uvo=(R.random(), R.random()), rot=(R.gauss(0, .15), R.gauss(0, .1), 0)); x = e
        S.collide((-9.6, 2.4, -.2), (10.6, 4.0, .15), surf='concrete'); S.box('walk', (-1.3, 3.96, .02), (.56, 4.24, .152), skip='d'); S.box('alu', (-1.28, 4.05, .15), (.54, 4.17, .165), bev=.004)
        S.collide((-9, 4, -.2), (10, 14, .15), surf='tile')
        # storefront glazing
        for x0, x1, z0, z1 in WIN:
            f = .05; y = 4.08
            for a, b in (((x0, z0), (x1, z0+f)), ((x0, z1-f), (x1, z1)), ((x0, z0), (x0+f, z1)), ((x1-f, z0), (x1, z1)), (((x0+x1)/2-f/2, z0), ((x0+x1)/2+f/2, z1))): S.box('alu', (a[0], y-.035, a[1]), (b[0], y+.035, b[1]), bev=.004)
            S.box('walk', (x0-.04, 3.955, z0-.07), (x1+.04, 4.05, z0), bev=.012)
            with S.at(lm=None): S.quad('glass', (x0+f, y, z0+f), (x1-f, y, z0+f), (x1-f, y, z1-f), (x0+f, y, z1-f), uv=(x0/2, 0, x1/2, 1))
        for a, b in ((-1.3, -1.25), (-.5, -.45), (.51, .56)): S.box('alu', (a, 4.04, .15), (b, 4.14, 2.45), bev=.004)
        S.box('alu', (-1.3, 4.04, 2.39), (.56, 4.14, 2.45), bev=.004); S.box('alu', (-1.25, 4.05, .15), (-.5, 4.13, .32), bev=.004)
        with S.at(lm=None): S.quad('glass', (-1.25, 4.09, .32), (-.5, 4.09, .32), (-.5, 4.09, 2.39), (-1.25, 4.09, 2.39), uv=(0, 0, .4, 1))
        S.collide((-1.3, 4.02, 0), (-.48, 4.16, 2.5))
        # security bars on the side window behind the counter
        for i in range(9): S.cyl('metal_dark', (1.12+i*.28, 3.97, .82), (1.12+i*.28, 3.97, 2.52), .009, 6, dens=.3)
        for z in (.95, 2.4): S.box('metal_dark', (1.0, 3.96, z), (3.5, 3.98, z+.03), dens=.4)
        # window adverts (taped inside, readable outside), yellowed tape
        for k, x, z, w, r in (('ad_beer1', -7.75, 1.72, .72, 1), ('ad_beer2', -6.0, 1.55, .72, -1.5), ('ad_cola', -4.25, 1.25, .62, 0), ('ad_lotto', -2.5, 2.2, .95, .5), ('ad_cigs', 1.55, 2.15, .62, -1), ('ebt', 2.9, 1.05, .38, 0), ('peanuts', -3.55, 2.2, .72, -2.5), ('shrimp', -2.3, 1.22, .6, 2), ('ad_energy', 3.05, 1.72, .46, 1.5), ('fly_cat', -5.35, 1.05, .23, 2), ('fly_fish', -7.05, 1.0, .23, -2), ('fly_room', -4.95+.4, 1.9, .2, 3)):
            S.panel(k, (x, 4.062, z), w, face='s', off=0, roll=r)
            a, r4 = rect(k); S.plain('cardboard', (x, 4.066, z), w, w/r4[4], 'n', off=0, roll=-r)   # paper backs seen from inside
        for k, x, z, w in (('noloiter', -8.65, 1.75, .42), ('camera', .78, 1.95, .34), ('u21', .78, 1.62, .3), ('towaway', -9+.35, 1.15, .32)): S.panel(k, (x, 4.0, z), w, face='s', t=.004)
        # flat awning with two strip fittings
        S.box('metal_teal', (-9.2, 2.75, 2.72), (4.1, 4.0, 2.84), bev=.01); S.box('metal_orange', (-9.22, 2.73, 2.78), (4.12, 2.75, 2.88), bev=.004)
        for x in (-8.6, -5.0, -1.4, 3.6): S.tube('metal_dark', [(x, 2.9, 2.84), (x, 3.98, 3.5)], .012, 6)
        for x in (-6.4, 1.9): S.box('metal_white', (x-.65, 3.2, 2.655), (x+.65, 3.36, 2.72), bev=.006); S.box('tube' if x < 0 else 'tubef', (x-.61, 3.225, 2.63), (x+.61, 3.335, 2.656), bev=.01, dens=.2); S.light('C' if x < 0 else 'F', 'AREA', (x, 3.28, 2.615), 30, (1, .97, .86), (1.2, .12))
        # roll-up door, frame, plywood patch, chain
        S.box('metal_gray', (4.85, 3.97, .06), (4.93, 4.12, 3.08), bev=.004); S.box('metal_gray', (9.07, 3.97, .06), (9.15, 4.12, 3.08), bev=.004); S.box('metal_gray', (4.85, 3.9, 3.02), (9.15, 4.12, 3.2), bev=.01); S.box('shutter', (4.93, 4.06, .15), (9.07, 4.1, 3.05), dens=1.2); S.box('rubber', (4.93, 4.04, .15), (9.07, 4.11, .2)); S.collide((4.8, 4, 0), (9.2, 4.2, 3.2)); S.box('ply', (7.65, 4.02, .2), (8.85, 4.06, 1.25), rot=(0, 1.5, 0), bev=.002); S.box('metal_dark', (6.9, 4.0, .5), (7.15, 4.06, .56), bev=.01)
        S.panel('notrespass', (5.7, 4.06, 1.6), .5, face='s', t=.003, roll=2); S.panel('fly_cat', (4.45, 4.0, 1.5), .24, face='s', roll=-3); S.panel('fly_fish', (4.72, 4.0, 1.42), .24, face='s', roll=4)
        # bollards
        for x, tl in ((-1.9, 0), (-.05, 7), (1.75, 0)): 
            with S.xf((x, 2.62, .15), M=euler((tl, 0, 0))): S.cyl('metal_yellow', (0, 0, -.1), (0, 0, .92), .075, 16); S.lathe('dconc', [(.075, 0), (.05, .05), (0, .065)], (0, 0, .92), 16)
            S.collide((x-.08, 2.54, 0), (x+.08, 2.7, 1.1))
        # east wall: transom, vents, meter, conduits, spigot ; west: AC sleeve
        for i in range(4): S.box('metal_gray', (10.0, 7.6+i*.325, 1.9), (10.03, 7.65+i*.325, 2.6)) 
        S.box('glassd', (9.94, 7.6, 1.9), (9.96, 8.9, 2.6)); S.put('powerbox', (10.0, 11.4, 1.15), 90); S.put('utilbox1', (10.45, 12.7, 0), 90, col=(.45, .55, 1.12))
        for y, z in ((11.3, 1.62), (11.5, 1.62)): S.tube('galv', [(10.05, y, z), (10.05, y, 3.4), (10.05, y, 4.6)], .025, 8)
        S.tube('galv', [(10.04, 11.6, 1.4), (10.04, 12.4, 1.4), (10.04, 12.4, .3), (10.3, 12.4, .3)], .018, 8); S.tube('rubber', [(10.03, 5.2, 3.0), (10.03, 7, 2.92), (10.03, 9.3, 3.02), (10.03, 11.2, 2.9)], .008, 5)
        S.cyl('metal_dark', (10.0, 5.1, .55), (10.12, 5.1, .55), .015, 8); S.lathe('metal_red', [(0, 0), (.035, 0), (.035, .012), (0, .012)], (10.12, 5.1, .6), 12)
        S.box('galv', (-9.45, 6.3, 1.9), (-8.95, 7.05, 2.36), bev=.015); [S.box('metal_dark', (-9.462, 6.34, 1.94+i*.05), (-9.448, 7.01, 1.965+i*.05), dens=.3) for i in range(8)]; S.box('metal_dark', (-9.4, 6.35, 1.8), (-9.0, 6.4, 1.9)); S.box('metal_dark', (-9.4, 6.95, 1.8), (-9.0, 7.0, 1.9))
        for x, y in ((-8.9, 14.06), (9.9, 14.06), (-9.06, 13.6)): S.tube('metal_cream', [(x, y+.02, 3.6), (x, y+.02, .35), (x, y+.16, .16)], .045, 8); S.box('metal_cream', (x-.09, y-.06, 3.5), (x+.09, y+.11, 3.75), bev=.01)
        S.put('camera1', (-8.7, 3.92, 2.95+.3), 160); S.put('camera2', (3.9, 3.9, 3.05), 200); S.put('camera1', (.0, 14.05, 3.0), 20)
        S.box('metal_red', (3.55, 3.96, 1.35), (3.95, 4.0, 1.75), bev=.004) if 0 else None
        # rear door (inside handled by hall), step, light, grille
        S.box('metal_gray', (.12, 13.95, .15), (.18, 14.05, 2.31), bev=.004); S.box('metal_gray', (1.12, 13.95, .15), (1.18, 14.05, 2.31), bev=.004); S.box('metal_gray', (.12, 13.95, 2.25), (1.18, 14.05, 2.31), bev=.004); S.box('dconc', (-.5, 14, -.1), (1.8, 15.1, .13), bev=.02, skip='d'); S.collide((-.5, 14, -.2), (1.8, 15.1, .13), surf='concrete')
        S.put('walllamp', (.65, 14.0, 2.62), 180); S.light('S', 'SPOT', (.65, 14.35, 2.62), 34, (1.0, .74, .42), (.12, .12), (0, .35, -1), 150); S.panel('employees', (1.6, 14.0, 1.7), .32, .16, 'n'); S.panel('danger_hv', (-3.3, 14.0, 1.7), .3, face='n', t=.003); S.panel('notrespass', (-6.2, 14.0, 1.8), .5, face='n', t=.003)
        S.box('metal_gray', (-4.0, 14.0, .6), (-3.0, 14.22, 1.55), bev=.01); S.box('metal_dark', (-3.52, 14.22, .7), (-3.48, 14.235, 1.45)); S.box('metal_gray', (-2.6, 14.0, .9), (-2.3, 14.16, 1.5), bev=.01); S.tube('galv', [(-3.5, 14.08, 1.55), (-3.5, 14.08, 3.2), (-2.45, 14.08, 3.2), (-2.45, 14.08, 1.5)], .025, 8); S.tube('galv', [(-3.7, 14.08, 1.55), (-3.7, 14.08, 4.9), (-3.7, 14.3, 5.0)], .03, 8)
        # condenser on a pad behind a bent cage
        S.box('dconc', (-7.9, 14.4, -.05), (-6.5, 15.8, .1), bev=.02, skip='d'); S.box('galv', (-7.7, 14.6, .1), (-6.7, 15.6, .95), bev=.03, col=True); 
        for i in range(12):
            for f in (14.59, 15.61): S.box('metal_dark', (-7.62+i*.075, f-.004, .2), (-7.59+i*.075, f+.004, .85), dens=.2)
        S.lathe('metal_dark', [(0, 0), (.4, 0), (.4, .04), (.36, .05), (0, .05)], (-7.2, 15.1, .95), 20); S.tube('rubber', [(-7.2, 14.6, .5), (-7.2, 14.2, .5), (-7.2, 14.05, .9), (-7.2, 14.03, 3.0)], .02, 6)
        # propane cage
        with S.xf((9.55, 2.95, .15)):
            for x in (-.62, .62):
                for y in (-.4, .4): S.box('metal_gray', (x-.02, y-.02, 0), (x+.02, y+.02, 1.7))
            for z in (.02, .82, 1.68): S.box('metal_gray', (-.64, -.42, z), (.64, .42, z+.03))
            for i in range(17): S.box('metal_gray', (-.62+i*.0775, -.415, 0), (-.612+i*.0775, -.405, 1.7), dens=.2)
            for i in range(11): S.box('metal_gray', (-.635, -.4+i*.08, 0), (-.625, -.392+i*.08, 1.7), dens=.2); S.box('metal_gray', (.625, -.4+i*.08, 0), (.635, -.392+i*.08, 1.7), dens=.2)
            S.panel('propane', (0, -.42, 1.35), .75, face='s', t=.003)
            for x in (-.4, 0, .4):
                for z in (.05, .85):
                    if (x, z) != (.4, .85): S.put('propane', (x, .02, z), R.uniform(0, 360))
        S.collide((8.9, 2.5, 0), (10.2, 3.4, 1.9))

def build_canopy(S):
    c = L.CANOPY; z = c['z']; X0, X1, Y0, Y1 = c['x0'], c['x1'], c['y0'], c['y1']
    with S.at('canopy', 'ext', 1.0):
        S.box('metal_dark', (X0+.1, Y0+.1, z+.12), (X1-.1, Y1-.1, z+.75), skip='d', dens=.15); n = 38; w = (Y1-Y0-.16)/19
        for i in range(19):   # soffit pans with reveal gaps, a few sagging
            y = Y0+.08+i*w; sag_ = -.012 if i in (4, 12) else 0
            for a, b in ((X0+.08, -1.0), (-1.0, X1-.08)): S.box('pwhite' if i in (7, 13) else 'metal_white', (a+.004, y+.006, z+sag_), (b-.004, y+w-.006, z+.05), bev=.005, skip='u', uvo=(R.random(), R.random()), dens=1.1)
        S.box('metal_dark', (X0+.08, Y0+.08, z+.05), (X1-.08, Y1-.08, z+.06), skip='u', dens=.2)
        F = c['h']; r = rect('fascia')[1]
        def fas(a, b, face):   # aluminium composite fascia, seams every 2.6 m
            Ln = b-a; k = round(Ln/2.6); s_ = Ln/k
            for i in range(k):
                q = a+s_*(i+.5); g = i/k; uv = (r[0]+(r[2]-r[0])*g, r[1], r[0]+(r[2]-r[0])*(g+1/k), r[3]); m = {'s': (q, Y0, z+F/2-.06), 'n': (q, Y1, z+F/2-.06), 'w': (X0, q, z+F/2-.06), 'e': (X1, q, z+F/2-.06)}[face]; S.plain('print', m, s_-.012, F, face, uv, off=.0, dens=1.2)
        for f, a, b in (('s', X0, X1), ('n', X0, X1), ('w', Y0, Y1), ('e', Y0, Y1)): fas(a, b, f)
        for lo, hi in (((X0, Y0, z-.06), (X1, Y0+.05, z-.045)), ((X0, Y1-.05, z-.06), (X1, Y1, z-.045)), ((X0, Y0, z-.06), (X0+.05, Y1, z-.045)), ((X1-.05, Y0, z-.06), (X1, Y1, z-.045)), ((X0, Y0, z+F-.06), (X1, Y0+.12, z+F-.03)), ((X0, Y1-.12, z+F-.06), (X1, Y1, z+F-.03)), ((X0, Y0, z+F-.06), (X0+.12, Y1, z+F-.03)), ((X1-.12, Y0, z+F-.06), (X1, Y1, z+F-.03))): S.box('metal_gray', lo, hi, dens=.5)
        S.panel('fascia_logo', (-1, Y0, z+.52), 1.9, face='s', off=.02, t=.03); S.panel('fascia_logo', (X1, -5.8, z+.52), 1.9, face='e', off=.02, t=.03); S.panel('fascia_logo', (X0, -5.8, z+.52), 1.9, face='w', off=.02, t=.03)
        for i, (x, y) in enumerate((x, y) for x in (-7.4, -1.0, 5.4) for y in (-7.7, -3.9)):   # six recessed boxes: one dead, one failing
            m = 'dead' if i == 1 else ('tubef' if i == 4 else 'tube'); S.box('metal_cream', (x-.68, y-.36, z-.05), (x+.68, y+.36, z+.02), bev=.012, skip='u'); S.box(m, (x-.6, y-.28, z-.062), (x+.6, y+.28, z-.05), skip='u', dens=.3); S.box('metal_dark', (x-.004, y-.28, z-.064), (x+.004, y+.28, z-.061), dens=.2)
            if m != 'dead': S.light('F' if i == 4 else 'C', 'AREA', (x, y, z-.075), 92 if i != 4 else 80, (1, .97, .86) if i != 3 else (.93, 1.0, .88), (1.2, .56))
        S.tube('galv', [(-7.4, -7.35, z-.02), (-7.4, -4.3, z-.02)], .014, 6); S.box('galv', (-7.5, -5.9, z-.07), (-7.38, -5.78, z), bev=.005)
        for x in (-5.5, 3.5):   # columns
            y = L.ISL['y']; S.box('metal_cream', (x-.17, y-.17, .15), (x+.17, y+.17, z), bev=.02, col=True, dens=1.3); S.box('metal_teal', (x-.185, y-.185, .15), (x+.185, y+.185, 1.05), bev=.012, dens=1.3); S.box('metal_orange', (x-.187, y-.187, 1.05), (x+.187, y+.187, 1.12), bev=.004); S.box('rust', (x-.21, y-.21, .15), (x+.21, y+.21, .19), bev=.01)
            for a, b in ((-.16, -.16), (.16, -.16), (-.16, .16), (.16, .16)): S.lathe('rust', [(0, 0), (.018, 0), (.018, .018), (0, .018)], (x+a*1.1, y+b*1.1, .19), 6, dens=.2)
            S.panel('nosmoke', (x, y-.17, 1.75), .26, face='s', off=.002, roll=1.5); S.panel('payinside', (x, y+.17, 1.7), .3, face='n', off=.002, roll=-2); S.panel('alarm', (x+.17, y, 1.95), .18, face='e', off=.002); S.panel('num'+('12' if x < 0 else '34')[0], (x-.17, y, 2.5), .26, face='w', off=.002)
            S.tube('galv', [(x+.17, y+.1, .3), (x+.19, y+.1, .4), (x+.19, y+.1, z)], .014, 6); S.box('galv', (x+.165, y+.04, 1.25), (x+.23, y+.16, 1.45), bev=.006)
    with S.at('canopy', 'ext', 1.0):
        for a, b in (L.ISL['a'], L.ISL['b']):
            y, w = L.ISL['y'], L.ISL['w']/2; e = [(a+w+math.cos(t)*w, y+math.sin(t)*w) for t in np.linspace(math.pi/2, 3*math.pi/2, 9)]+[(b-w+math.cos(t)*w, y+math.sin(t)*w) for t in np.linspace(-math.pi/2, math.pi/2, 9)]
            S.poly('slab', e, -.1, .15, dens=1.4, sides=False)
            for p, q in zip(e, e[1:]+e[:1]): S.quad('metal_yellow', (*p, -.12), (*q, -.12), (*q, .152), (*p, .152), dens=1.0)
            S.collide((a+.15, y-w, -.2), (b-.15, y+w, .15), surf='concrete')
            for x in (a+.33, b-.33):   # hoop guards
                S.tube('metal_yellow', [(x, y-.42, .1), (x, y-.42, .72), (x, y-.37, .84), (x, y-.25, .9), (x, y+.25, .9), (x, y+.37, .84), (x, y+.42, .72), (x, y+.42, .1)], .045, 10, dens=1); S.collide((x-.06, y-.47, 0), (x+.06, y+.47, .95))
        # service bits between pumps
        for x, sd in ((-6.2, 1), (2.75, -1)):
            S.box('metal_dark', (x-.02, -5.82, .15), (x+.02, -5.78, 1.35)); S.box('plastic_blue', (x-.17, -5.93, .92), (x+.17, -5.67, 1.38), bev=.02); S.box('napkin' if 0 else 'plastic_white', (x-.12, -5.94, 1.02), (x+.12, -5.925, 1.1)); S.lathe('plastic_black', [(0, 0), (.13, 0), (.16, .26), (.165, .27), (.15, .27), (.12, .03), (0, .03)], (x+.32, -5.8, .15), 16); S.tube('plastic_black', [(x+.32, -5.8, .22), (x+.42, -5.74, .72)], .011, 6); S.box('plastic_yellow', (x+.33, -5.86, .7), (x+.51, -5.62, .75), rot=(0, 0, 12), bev=.01)
        S.put('trashcan', (-5.05, -5.42, .15), 20, dyn=None, col=(.5, .5, .9)); S.put('trashcan', (4.05, -6.2, .15), 200, col=(.5, .5, .9))

def pump(S, x, num, oos=False):
    """1990s electronic dispenser, double sided. local: front faces -y and +y"""
    W, D = .40, .23
    with S.at('canopy', 'ext', 1.7), S.xf((x, L.ISL['y'], .15)):
        S.box('metal_dark', (-W-.03, -D-.03, 0), (W+.03, D+.03, .07), bev=.008); S.box('metal_cream', (-W, -D, .07), (W, D, .92), bev=.018, uvo=(num*.37, num*.21)); S.box('metal_gray', (-W-.004, -D-.004, .9), (W+.004, D+.004, .935), bev=.004)
        S.box('metal_cream', (-W+.02, -D+.03, .935), (W-.02, D-.03, 1.62), bev=.012, uvo=(num*.13, .4)); S.box('metal_teal', (-W-.03, -D-.02, 1.62), (W+.03, D+.02, 1.9), bev=.02); S.box('metal_gray', (-.035, -.035, 1.9), (.035, .035, 1.96))
        for sg, f in ((-1, 's'), (1, 'n')):
            y = sg*D; yh = sg*(D-.03); mx = -sg   # mx: viewer's right in local x
            S.panel('pump_brand', (0, sg*(D+.02), 1.76), .72, .24, f, .002, dens=1.5); S.box('metal_teal', (-W+.05, y-(.006 if sg > 0 else 0), .16), (W-.05, y+(0 if sg > 0 else .006), .82)) if 0 else None
            S.panel('pump_brand', (0, y, .52), .5, .215, f, .003, roll=0); S.box('metal_gray', (-W+.03, y-.004, .1), (W-.03, y+.004, .115)); S.box('metal_gray', (-W+.03, y-.004, .86), (W-.03, y+.004, .872)); S.lathe('metal_dark', [(0, 0), (.012, 0), (.012, .006), (0, .006)], (mx*.33, y, .8), 10, axis='y') if sg > 0 else None
            S.box('plastic_black', (-.33, yh-.012, 1.27), (.33, yh+.012, 1.6), bev=.008); S.panel('pump_display', (0, yh+sg*.012, 1.435), .43, .3225, f, .002, dens=1.6)
            S.panel(f'num{num}', (mx*-.0+.0-sg*-.275 if 0 else -sg*.275, yh+sg*.012, 1.53), .08, face=f, off=.002); S.panel('nosmoke', (sg*.275, yh+sg*.012, 1.5), .085, face=f, off=.002); S.panel('stk_insp', (sg*.275, yh+sg*.012, 1.38), .08, face=f, off=.002, roll=8)
            S.panel('pump_inst', (0, y, .985-.10 if 0 else .905), .6, .03, f, .006); S.panel('pump_card', (sg*.24, yh, 1.19), .2, .08, f, .003); S.box('plastic_black', (sg*.24-.055, yh-.02, 1.1), (sg*.24+.055, yh+.02, 1.14), bev=.004); S.box('metal_dark', (sg*.24-.04, yh-.0225, 1.118), (sg*.24+.04, yh+.0225, 1.123))
            S.box('metal_dark', (sg*.24-.07, yh-.012, 1.0), (sg*.24+.07, yh+.012, 1.05), bev=.004)
            S.panel('pump_keys', (sg*.03+sg*.045, yh, 1.12), .135, face=f, off=.006, t=.004, dens=1.4)
            for i, g in enumerate((87, 89, 93)): S.panel(f'grade{g}', (-sg*(.105+i*.095), yh, 1.2), .078, face=f, off=.004)
        # nozzle boots on both ends + hose glands
        for sg in (-1, 1):
            S.box('plastic_black', (sg*W-.01, -.09, .98), (sg*(W+.055), .09, 1.26), bev=.012); S.box('metal_dark', (sg*(W+.055)-.004, -.05, 1.02), (sg*(W+.055)+.004, .05, 1.2)); S.cyl('metal_dark', (sg*W, .13, 1.55), (sg*(W+.06), .13, 1.55), .022, 10)
    for sg, side in ((-1, 'n'), (1, 's')):     # one hose per side: east end serves south, west end serves north
        px = x+sg*(W+.075)
        S.dyn_noz = None
        with S.at('canopy', None), S.xf((px, L.ISL['y'], 1.15+.11), yaw=0 if sg > 0 else 180), S.node(f'nozzle{num}{side}', (0, 0, 0), kind='nozzle', pump=num, side=side, hose=[x+sg*(W+.06), L.ISL['y']+.13, 1.70]): nozzle(S, 'plastic_green' if False else ('plastic_black' if num != 3 else 'plastic_red'))
        y = L.ISL['y']-sg*(D-.03); f = 's' if sg > 0 else 'n'
        for i, g in enumerate((87, 89, 93)):
            bx = x+sg*(.105+i*.095)*1.0; bx = x-(1 if sg > 0 else -1)*-(.105+i*.095); 
            with S.at('canopy', None), S.node(f'grade{num}{side}{g}', (bx, y, 1.115+.15), kind='grade', pump=num, side=side, grade=g): S.box('plastic_yellow' if g == 87 else ('plastic_beige' if g == 89 else 'plastic_red'), (bx-.03, y-.012, 1.24-.012), (bx+.03, y+.012, 1.24+.028), bev=.005)
        S.tags.setdefault('pumps', []).append(dict(num=num, side=side, disp=[x, L.ISL['y']-sg*(D-.03+.016), .15+1.435], face=f, oos=oos and side == 's'))
    S.collide((x-W-.06, L.ISL['y']-D-.02, 0), (x+W+.06, L.ISL['y']+D+.02, 2.1), tag=f'pump{num}')
    if oos:
        with S.at('canopy', 'ext'): S.panel('outoforder', (x, L.ISL['y']-.205, 1.62), .34, face='s', off=.016, roll=-3)
def nozzle(S, m):
    """hangs in boot: spout down into boot, body up; +x away from pump"""
    S.tube('alu', [(-.035, 0, -.12), (-.03, 0, -.03), (-.005, 0, .035), (.035, 0, .085)], .0115, 10); S.tube(m, [(-.012, 0, .01), (.02, 0, .062), (.05, 0, .1)], .021, 10); S.box(m, (.028, -.022, .07), (.075, .022, .19), bev=.012, rot=(0, 18, 0)); S.tube(m, [(.075, 0, .17), (.092, 0, .235), (.085, 0, .30)], .017, 10); S.tube('metal_dark', [(.085, 0, .28), (.08, 0, .34)], .014, 8); S.tube('alu', [(.045, 0, .09), (.095, 0, .1), (.125, 0, .16), (.118, 0, .25), (.09, 0, .275)], .006, 6); S.box('alu', (.066, -.008, .125), (.078, .008, .235), rot=(0, 14, 0), bev=.003)

def build_signs(S):
    with S.at('signs', 'ext', .9):
        x, y = 16.9, -9.7   # pole sign at the corner
        for dx in (-.95, .95): S.box('metal_teal', (x+dx-.08, y-.08, -.1), (x+dx+.08, y+.08, 6.9), bev=.01); S.collide((x+dx-.1, y-.1, 0), (x+dx+.1, y+.1, 7))
        S.box('dconc', (x-1.4, y-.45, -.1), (x+1.4, y+.45, .16), bev=.03, skip='d'); S.collide((x-1.4, y-.45, -.1), (x+1.4, y+.45, .16), surf='concrete')
        S.box('metal_dark', (x-1.45, y-.2, 4.75), (x+1.45, y+.2, 6.8), bev=.02); S.panel('pole_sign', (x, y-.2, 5.775), 2.78, 1.92, 's', .003, emis=True); S.panel('pole_sign', (x, y+.2, 5.775), 2.78, 1.92, 'n', .003, emis=True)
        S.box('metal_dark', (x-.85, y-.14, 2.45), (x+.85, y+.14, 4.65), bev=.015); S.panel('price_board', (x, y-.14, 3.55), 1.62, 2.08, 's', .003, emis=False); S.panel('price_board', (x, y+.14, 3.55), 1.62, 2.08, 'n', .003, emis=False)
        S.box('metal_white', (x-.7, y-.42, 4.66), (x+.7, y-.36, 4.72)); S.box('tube', (x-.66, y-.415, 4.64), (x+.66, y-.37, 4.66), dens=.2); S.light('C', 'AREA', (x, y-.42, 4.63), 7, (1, .97, .86), (1.2, .08), (0, .6, -1))
        for f in (-1, 1): S.light('S', 'AREA', (x, y+f*.26, 5.775), 26, (.95, .95, .82), (2.7, 1.85), (0, f, 0))
        S.panel('hotdogs', (x-.95, y-.08, 1.5), .5, face='s', off=.004, roll=3, t=.004); S.panel('bandit', (x+.95, y-.08, 2.05), .42, face='s', off=.004, roll=-6, t=.004)
    with S.at('signs', 'ext', .7):   # street furniture
        def post(px, py, h, yaw=0, tilt=0): return S.xf((px, py, ground(px, py)), M=euler((tilt, 0, yaw)))
        with post(19.2, -11.3, 0, 0, 1.5): S.box('galv', (-.03, -.015, 0), (.03, .015, 2.95)); S.panel('stop', (0, -.016, 2.35), .75, face='s', off=.002, two=False) if 0 else None
        with post(28.6, -11.0, 0, 180, 2): S.box('galv', (-.03, -.015, 0), (.03, .015, 2.75)); S.lathe('alu', [(0, 0), (.38, 0), (.38, .003), (0, .003)], (0, -.02, 2.3), 8, axis='y') if 0 else None; S.panel('stop', (0, -.018, 2.3), .76, face='s', off=.002, backmat='alu'); S.plain('alu', (0, -.012, 2.3), .76, .76, 'n', off=.0)
        S.collide((28.55, -11.05, 0), (28.65, -10.95, 2.8)); S.collide((19.15, -11.35, 0), (19.25, -11.25, 2.8))
        with post(19.2, -11.3, 0): S.panel('st_canal', (0, 0, 3.0), .95, face='s', off=.002, two=True, t=.002, backmat='alu')
        with post(19.2, -11.3, 0, 90): S.panel('st_eloise', (0, 0, 3.22), .8, face='s', off=.002, two=True, t=.002, backmat='alu')
        with post(-20.5, -11.5, 0, -90, -2): S.box('galv', (-.03, -.015, 0), (.03, .015, 2.6)); S.panel('speed', (0, -.018, 2.2), .6, face='s', off=.002); S.plain('alu', (0, -.012, 2.2), .6, .76, 'n', off=0)
        with post(28.4, 9, 0, 0, 0): S.box('galv', (-.03, -.015, 0), (.03, .015, 2.6)); S.panel('nooutlet', (0, -.018, 2.2), .7, face='s', off=.002, roll=45); S.plain('alu', (0, -.012, 2.2), .7, .7, 'n', off=0, roll=45)
    # air machine, news box, pay phone, ice
    with S.at('station', 'ext', .9):
        S.box('metal_blue', (18.0, 1.2, .1), (18.5, 1.75, 1.35), bev=.02, col=True); S.panel('air', (18.0, 1.475, 1.12), .46, .15, 'w', .003); S.panel('handicap', (18.0, 1.4, .8), .2, face='w', off=.003) if 0 else S.panel('outoforder', (18.0, 1.45, .78), .28, face='w', off=.003, roll=5); S.box('dconc', (17.8, 1.0, -.05), (18.7, 1.95, .1), bev=.02, skip='d')
        S.tube('rubber', [(18.02+.0, 1.9+math.cos(t)*.0, .7) if 0 else (17.93, 1.475+math.cos(t)*.17, .42+math.sin(t)*.17-t*.002) for t in np.linspace(0, 6*math.pi, 60)], .011, 6)
        S.put('icebox', (2.55, 3.45, .15), 0, col=(1.05, .8, 1.45)); S.put('newsbox', (4.4, 3.6, .15), 0, col=(.5, .5, 1.2)); S.put('payphone', (9.3+.0, 3.98, 1.0), 0) if 0 else S.put('payphone', (4.45+.0, 3.99, 1.02), 0) if 0 else None
        S.put('phonepost', (-15.8, -10.6, ground(-15.8, -10.6)), 20, col=(.4, .4, 1.6)); S.put('chair', (-8.75, 3.35, .15), -28, dyn='chair1'); S.put('utilbox2', (15.4, 15.6, ground(15.4, 15.6)), 185, col=(.92, .43, 1.12)); S.put('hydrant', (14.8, -12.35, .1), 30, col=(.35, .35, .8))
        with S.xf((-8.05, 3.75, .15)): S.lathe('plastic_brown', [(0, 0), (.075, 0), (.08, .19), (.074, .19), (.07, .12), (0, .12)], (0, 0, 0), 14); S.lathe('dconc', [(0, .13), (.072, .13)], (0, 0, 0), 14)   # sand-filled ashtray
        S.box('plastic_black', (-.75, 2.9, .15), (.55, 3.85, .162), bev=.004, dens=1.6)   # outside mat

def build_rear(S):
    with S.at('rear', 'ext', .8):
        S.box('dconc', (-16.2, 13.8, -.12), (-12.4, 17.6, .05), bev=.02, skip='d', uvo=(.2, .6)); S.collide((-16.2, 13.8, -.2), (-12.4, 17.6, .05), surf='concrete')
        for i in range(26):   # dog-eared fence enclosure, boards missing
            if i in (5, 14, 15, 21): continue
            x, y, sx, sy = (-16.35+i*.29, 17.75, .135, .012) if i < 14 else (-16.4, 17.6-(i-14)*.3, .012, .135); h = 1.75+R.uniform(-.05, .05); S.box('woodraw', (x-sx, y-sy, .02), (x+sx, y+sy, h), rot=(0 if i < 14 else R.gauss(0, 1.5), R.gauss(0, 1.8) if i < 14 else 0, 0), uvo=(R.random(), R.random()))
        for z in (.45, 1.4): S.box('woodraw', (-16.5, 17.77, z), (-12.5, 17.81, z+.09)); S.box('woodraw', (-16.46, 14.0, z), (-16.42, 17.75, z+.09))
        for x, y in ((-16.45, 17.85), (-14.4, 17.85), (-12.5, 17.85), (-16.5, 14.0)): S.box('woodraw', (x-.045, y-.045, -.1), (x+.045, y+.045, 1.8))
        S.collide((-16.6, 17.68, 0), (-12.4, 17.9, 1.9)); S.collide((-16.55, 13.9, 0), (-16.3, 17.8, 1.9))
        def pallet(x, y, z, yaw):
            with S.xf((x, y, z), yaw):
                for i in range(7): S.box('woodraw', (-.6, -.5+i*.155, .11), (.6, -.41+i*.155, .128), uvo=(R.random(), R.random()))
                for q in (-.55, 0, .55): S.box('woodraw', (q-.02, -.5, .02), (q+.02, .52, .11))
                for i in range(3): S.box('woodraw', (-.6, -.5+i*.46, 0), (.6, -.4+i*.46, .02))
        for i in range(4): pallet(4.2+R.uniform(-.04, .04), 15.2+R.uniform(-.04, .04), .0+i*.132, R.uniform(-4, 4))
        with S.xf((5.5, 14.45, .02), M=euler((74, 0, 0))): pallet(0, .5, 0, 90)
        S.collide((3.6, 14.65, 0), (4.85, 15.75, .55), surf='wood'); S.collide((4.9, 14.05, 0), (6.1, 14.6, 1.1))
        S.lathe('rust', [(0, .02), (.28, .02), (.29, 0), (.29, .28), (.3, .29), (.29, .3), (.29, .58), (.3, .59), (.29, .6), (.29, .87), (.27, .885), (.27, .86), (0, .86)], (2.6, 14.5, .0), 22); S.collide((2.32, 14.22, 0), (2.88, 14.78, .9))
        for i, (x, y, r) in enumerate(((6.9, 14.6, 10), (6.95, 14.62, 14), (6.85, 14.6, 5), (7.45, 14.6, 80))): S.put('tyre', (x, y, .09+(i if i < 3 else 0)*.165), rot=(0, 0, r)) ; 
        S.collide((6.55, 14.25, 0), (7.25, 14.95, .5)); S.put('tyre', (8.0, 14.22, .30), rot=(78, 0, 0)); S.put('crate1', (1.45, 14.35, .13), 8, dyn='crate_a'); S.put('crate1', (1.47, 14.37, .39), -5, dyn='crate_b'); S.put('crate3', (-1.0, 14.3, .0), 15, dyn='crate_c')
        for i, (w, d, r) in enumerate(((1.0, .8, 4), (1.1, .7, -3), (.9, .75, 9), (1.05, .85, -7), (.8, .8, 2))): S.box('cardboard', (-1.9-w/2, 14.3, .02+i*.0), (-1.9+w/2, 14.31, .02+d+.2), rot=(-9+i*1.6, 0, 0), uvo=(R.random(), R.random())) if 0 else S.box('cardboard', (-1.95-w/2, 14.12+i*.035, .0), (-1.95+w/2, 14.13+i*.035, d+.25), rot=(-7, 0, r*.4), uvo=(R.random(), R.random()))
        S.put('plasticbroom', (.02, 14.02, .13), rot=(-8, 4, 0)); S.put('cardbox', (-.25, 14.45, .13), 15, dyn='boxrear'); S.put('jerrycan', (3.15, 14.3, 0), 40)
        S.put('dumpster', (-14.4, 15.9, .05), 0, dyn=None, col=(2.0, 1.3, 1.25))
        for x, y, s, r in ((-12.9, 15.0, 1.0, 20), (-12.75, 15.75, .85, 130), (-12.6, 14.5, .8, 250), (-15.9, 14.2, 1.05, 70), (-13.3, 14.35, .7, 190)): S.put('trashbag', (x, y, .04), r, s, dyn=None)
        S.put('tyre', (-17.0, 12.0, ground(-17, 12)+.09), 20); S.put('wheelrim', (-17.35, 12.7, ground(-17.3, 12.7)+.08), rot=(90, 0, 40))
    with S.at('fence', None):     # chain-link: posts/rails real, mesh alpha-tested with sag & bent bays
        def chain(a, b, h=1.85, gap=None, bend=None, top=True):
            a, b = np.array(a, float), np.array(b, float); d = b-a; ln = np.hypot(*d); k = max(1, round(ln/2.6)); u = d/ln; n = np.array([-u[1], u[0]])
            for i in range(k+1):
                p = a+d*i/k; z = ground(*p); lean = (bend and bend.get(i, 0)) or 0
                with S.at(lm='ext', dens=.4): S.cyl('galv', (*p, z-.1), (*(p+n*lean), z+h+.06), .03, 8); S.lathe('galv', [(.034, 0), (.03, .03), (0, .045)], (*(p+n*lean), z+h+.06), 8)
                if i == k or (gap and i in gap): continue
                q = a+d*(i+1)/k; l2 = (bend and bend.get(i+1, 0)) or 0; P, U, T = [], [], []; X_ = np.linspace(0, 1, 7); Z_ = np.linspace(0, 1, 5); belly = R.uniform(-.06, .06)
                for zz in Z_:
                    for t in X_: b_ = belly*math.sin(math.pi*t)*math.sin(math.pi*zz)*(2.6 if lean or l2 else 1); w = (lean*(1-t)+l2*t)*zz; c = p+(q-p)*t+n*(w+b_); zg = ground(*c); curl = (.12*math.sin(t*9+i) if (i % 4 == 1 and zz == 0) else .02); P.append((*c, zg+curl+(h-curl)*zz-(0 if top else .06*math.sin(math.pi*t)*zz))); U.append((t*ln/k/.5, zz*h/.5))
                for j in range(4):
                    for m in range(6): o = j*7+m; T += [(o, o+1, o+8), (o, o+8, o+7)]
                S.patch('chain', P, (*n, 0), U, T, U)
                if top:
                    with S.at(lm='ext', dens=.4): S.tube('galv', [(*(p+n*lean), z+h+.03), (*(q+n*l2), ground(*q)+h+.03)], .02, 6)
            S.collide((min(a[0], b[0])-.04, min(a[1], b[1])-.04, 0), (max(a[0], b[0])+.04, max(a[1], b[1])+.04, h))
        chain((-19, 19.2), (19.2, 19.2), bend={4: .35, 5: .5}, gap=()); chain((-19, -10.8), (-19, 19.2), gap=(3,), bend={3: -.3, 4: -.25}); S.tags['chain'] = chain

def build(S):
    build_ground(S); build_shell(S); build_canopy(S)
    for x, n in L.PUMPS: pump(S, x, n, oos=(n == 3))
    build_signs(S); build_rear(S)
