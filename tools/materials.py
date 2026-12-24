"""Convert scans + generate procedural surfaces. Runtime format per material:
   <name>_d (sRGB albedo, AO multiplied in; alpha=metal for props)  <name>_n (R,G=normal xy  B=roughness)"""
import sys, glob
from concurrent.futures import ProcessPoolExecutor
from scipy import ndimage
from texlib import *
import layout as L
T = f'{RAW}/tex'
def L8(p, size=None):
    im = Image.open(p); im = im.convert('L') if im.mode not in ('I;16', 'I') else Image.fromarray((np.asarray(im, np.float32)/257).astype(np.uint8)); return np.asarray(im.resize((size, size), Image.LANCZOS) if size else im, np.float32)/255
def R3(p, size): return np.asarray(Image.open(p).convert('RGB').resize((size, size), Image.LANCZOS), np.float32)/255
def out(name, d, n, r, q=84):
    img(d).save(f'{OUT}/{name}_d.jpg', quality=q, subsampling=1); img(np.dstack([n[..., 0], n[..., 1], r])).save(f'{OUT}/{name}_n.jpg', quality=q+2, subsampling=0)
def nfromh(h, k):  # tileable height -> normal (GL)
    gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*k; gy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*k; z = np.ones_like(h); l = np.sqrt(gx*gx+gy*gy+1); return np.dstack([-gx/l*.5+.5, gy/l*.5+.5, z/l])
def nblend(a, b): return np.dstack([np.clip(a[..., 0]+b[..., 0]-.5, 0, 1), np.clip(a[..., 1]+b[..., 1]-.5, 0, 1), a[..., 2]])

def ph(name, src, size=1024, gain=1, sat=1, rmul=1, radd=0, aok=.7):
    d = R3(f'{T}/{src}/diff.jpg', size); arm = R3(f'{T}/{src}/arm.jpg', size); n = R3(f'{T}/{src}/nor.jpg', size)
    g = d.mean(2, keepdims=True); d = np.clip((g+(d-g)*sat)*gain, 0, 1)*(1-aok*(1-arm[..., :1])); out(name, d, n, np.clip(arm[..., 1]*rmul+radd, .04, 1))
def ac(name, src, size=1024, gain=1, sat=1, rmul=1, radd=0):
    g = lambda s: glob.glob(f'{RAW}/acg/{src}/*_{s}.*')[0]; d = R3(g('Color'), size); n = R3(g('NormalGL'), size); r = L8(g('Roughness'), size)
    try: d = d*(1-.6*(1-L8(g('AmbientOcclusion'), size)[..., None]))
    except IndexError: pass
    m = d.mean(2, keepdims=True); out(name, np.clip((m+(d-m)*sat)*gain, 0, 1), n, np.clip(r*rmul+radd, .04, 1))

def grid(S, nx, ny, joint, stagger=False, jitter=0, seed=0):
    """returns (inside distance 0..1 ramp, cell id) for a running-bond / stack grid"""
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)/S; row = np.floor(y*ny); xs = x*nx+(row % 2)*.5*stagger; cx = np.floor(xs) % nx; fx = xs-np.floor(xs); fy = y*ny-row
    e = np.minimum(np.minimum(fx, 1-fx)/nx, np.minimum(fy, 1-fy)/ny)*S; return np.clip(e/joint, 0, 1), (row*97+cx).astype(int)
def gen_cmu(_):
    S = 1024; e, c = grid(S, 4, 8, 9, True); n1 = noise(S, S, 1.0, 1, 20); n2 = noise(S, S, 2.4, 2); r = np.random.default_rng(1).uniform(-1, 1, 5000)[c % 5000]
    h = smooth(.15, 1, e)*.9+n1*.35+ndimage.gaussian_filter(r, 1, mode='wrap')*.02; pores = smooth(.63, .72, noise(S, S, .7, 5, 60)); h -= pores*.5; n = nfromh(ndimage.gaussian_filter(h, .8, mode='wrap'), 3.2)
    chip = smooth(.76, .79, noise(S, S, 1.8, 9)+(1-e)*.05); base = np.dstack([.80+0*n1, .76+0*n1, .65+0*n1])*(1+(n2-.5)*.22+r*.018)[..., None]; block = np.dstack([.43+0*n1, .41+0*n1, .38+0*n1])*(.8+.4*n1)[..., None]
    d = base*(1-chip[..., None])+block*chip[..., None]; d *= (1-.28*(1-smooth(0, .9, e)))[..., None]*(1-pores*.35)[..., None]; d *= (1-.25*smooth(.55, .8, noise(S, S, 2.0, 14)))[..., None]; out('cmu', d, n, np.clip(.62+chip*.3+(n2-.5)*.25, .3, 1))
def gen_vct(_):  # 12in vinyl composition tile, 8x8 tiles = 2.44 m, checker w/ mottling, scuffs, missing glue lines
    S = 1024; e, c = grid(S, 8, 8, 1.6); y, x = np.mgrid[0:S, 0:S]; chk = ((x*8//S)+(y*8//S)) % 2; rnd = np.random.default_rng(3).uniform(-1, 1, 8000)[c % 8000]; m = noise(S, S, 1.2, 4, 12); st = smooth(.6, .66, noise(S, S, 1.0, 6, 24)); big = noise(S, S, 2.6, 8)
    a = np.where(chk[..., None] == 1, np.array([.70, .66, .55]), np.array([.36, .44, .42])); d = a*(1+(m-.5)*.25+rnd*.05)[..., None]; d = d*(1-st[..., None]*.18)
    y2, sc = 0, Image.new('L', (S, S)); q = ImageDraw.Draw(sc); r = random.Random(5)
    for _ in range(260): X, Y, t, l = r.uniform(0, S), r.uniform(0, S), r.uniform(0, 6.3), r.expovariate(1/70); [q.line((X+ox, Y+oy, X+math.cos(t)*l+ox, Y+math.sin(t)*l+oy), fill=r.randint(30, 170), width=r.choice([1, 1, 2, 4])) for ox in (-S, 0, S) for oy in (-S, 0, S)]
    sc = ndimage.gaussian_filter(np.asarray(sc, np.float32)/255, .7); d *= (1-.55*sc)[..., None]; grime = smooth(.5, .85, big*.6+m*.4); d = d*(1-.42*grime)[..., None]+np.array([.13, .10, .06])*(.42*grime*.5)[..., None]; j = 1-e; d *= (1-.7*j)[..., None]
    h = e*.6+m*.05+rnd*.12-sc*.05; out('vct', d, nfromh(ndimage.gaussian_filter(h, .7, mode='wrap'), 1.4), np.clip(.26+grime*.42+sc*.3+(m-.5)*.18+j*.3, .1, 1))
def gen_rtile(_):  # 4in glazed wall tile, 8x8 = .82 m, stained grout
    S = 1024; e, c = grid(S, 8, 8, 5); rnd = np.random.default_rng(6).uniform(-1, 1, 8000)[c % 8000]; n = noise(S, S, 2.2, 7); m = noise(S, S, 1.3, 8, 8); t = smooth(.4, 1, e)
    d = np.array([.80, .81, .74])*(1+rnd*.035+(m-.5)*.06)[..., None]; g = np.array([.30, .26, .20])*(.7+.8*m)[..., None]; d = d*t[..., None]+g*(1-t[..., None]); d *= (1-.34*smooth(.42, .95, n*.8+m*.2))[..., None]*np.array([1, .97, .9]); y, x = np.mgrid[0:S, 0:S]/S*8 % 1; pil = 1-((x*2-1)**4+(y*2-1)**4)*.35
    r2 = np.random.default_rng(8); tx = r2.uniform(-1, 1, 8000)[c % 8000]*.012; h = t*.8+pil*.5; nn = nfromh(ndimage.gaussian_filter(h, 1.2, mode='wrap'), 2.2); nn[..., 0] += tx*t; out('rtile', d, nn, np.clip(.12+(1-t)*.7+smooth(.45, .8, n)*.4, .06, 1))
def gen_neutral(_):  # tintable worn paint-on-metal, plastic, steel
    S = 1024; op = lambda f: L8(glob.glob(f'{RAW}/acg/{f}/*Opacity*')[0], S); sc, s2, im, fp = op('Scratches004'), op('Scratches002'), op('SurfaceImperfections003'), op('Fingerprints007')
    nz = lambda a: (a-a.min())/(np.ptp(a)+1e-6); sc, s2, im, fp = map(nz, (sc, s2, im, fp)); n = noise(S, S, 2.1, 21); m = noise(S, S, 1.2, 22, 6); streak = ndimage.gaussian_filter1d(noise(S, S, .9, 23, 10), 60, axis=0, mode='wrap'); streak = nz(streak)
    chip = smooth(.765, .785, noise(S, S, 1.6, 25)); rim = np.clip(ndimage.gaussian_filter(chip, 5, mode='wrap')*1.6-chip, 0, 1); sx = np.clip(sc*1.4-.4, 0, 1)
    d = np.ones((S, S, 3))*.80*(1+(n-.5)*.16)[..., None]; dirt = smooth(.45, .95, streak*.6+m*.5); d *= (1-.34*dirt)[..., None]*np.where(dirt[..., None] > 0, np.array([1, .97, .9]), 1); d = d*(1-sx*.25)[..., None]
    rust = np.array([.30, .13, .05])*(.6+.9*m)[..., None]; d = d*(1-rim*.35)[..., None]+np.array([.42, .2, .08])*(rim*.12)[..., None]; d = d*(1-chip[..., None])+rust*chip[..., None]; h = (1-chip)*.35+m*.03-sx*.06
    out('paintmetal', d, nfromh(ndimage.gaussian_filter(h, 1, mode='wrap'), 2.6), np.clip(.38+dirt*.3+chip*.5+sx*.15+(im-.5)*.12, .12, 1))
    d = np.ones((S, S, 3))*.82*(1+(n-.5)*.08)[..., None]; g = smooth(.55, .95, m*.6+n*.5); d *= (1-.22*g-.12*s2)[..., None]; h = -s2*.05+m*.02; out('plastic', d, nfromh(h, 1.2), np.clip(.42+g*.25+s2*.2-fp*.1, .1, 1))
    br = ndimage.gaussian_filter1d(noise(S, S, .3, 27), 40, axis=1, mode='wrap'); br = nz(br); d = np.ones((S, S, 3))*np.array([.62, .62, .60])*(.86+.2*br-.18*smooth(.5, .9, n))[..., None]; out('steel', d, nfromh(br*.06-s2*.05, 1.0), np.clip(.3+br*.14+fp*.22+smooth(.5, .9, n)*.2, .12, 1))
    w = noise(S, S, 2.0, 31); d = np.ones((S, S, 3))*np.array([.82, .79, .70])*(1+(w-.5)*.12)[..., None]; scf = np.clip(s2*1.3-.35, 0, 1); d *= (1-.3*scf)[..., None]; drip = nz(ndimage.gaussian_filter1d(noise(S, S, .8, 33, 14), 90, axis=0, mode='wrap')); d = d*(1-.2*smooth(.62, .95, drip))[..., None]; h = noise(S, S, .9, 34, 40)*.12+w*.05; out('intwall', d, nfromh(ndimage.gaussian_filter(h, .8, mode='wrap'), 2.0), np.clip(.55+(w-.5)*.2+scf*.1, .2, 1))
    f = noise(S, S, 1.5, 41, 3); nzv = noise(S, S, 2.3, 42); st = nz(ndimage.gaussian_filter1d(noise(S, S, 1.0, 43, 6), 45, axis=0, mode='wrap')); img(np.dstack([f, nzv, st])).save(f'{OUT}/grunge.jpg', quality=90, subsampling=0)
def gen_glass(_):  # R smudge/dirt film, G fingerprints, B dried drips/specks
    S = 1024; op = lambda f, k='Opacity': L8(glob.glob(f'{RAW}/acg/{f}/*{k}*')[0], S); nz = lambda a: (a-a.min())/(np.ptp(a)+1e-6); n = noise(S, S, 2.2, 91); sm = nz(op('Smear003', 'Roughness'))
    img(np.dstack([np.clip(sm*.55+n*.5-.1, 0, 1), np.maximum(op('Fingerprints007')*.8, op('Fingerprints004')*.6), np.maximum(op('SurfaceImperfections010'), nz(op('SurfaceImperfections014'))*.3)])).save(f'{OUT}/glassdirt.jpg', quality=88, subsampling=0)
    from scipy import ndimage as nd   # gum + graffiti alpha sheets
    for src, nm in (('ChewingGum001', 'gum'), ('GraffitiSet001', 'graffiti')):
        c = Image.open(glob.glob(f'{RAW}/acg/{src}/*Color*')[0]).convert('RGB').resize((S, S)); o = Image.open(glob.glob(f'{RAW}/acg/{src}/*Opacity*')[0]).convert('L').resize((S, S)); c.putalpha(o); c.save(f'{OUT}/{nm}.webp', quality=85, exact=True)
def gen_curtains(_):
    A = Image.new('RGB', (1024, 1024)); 
    for i, (c, k) in enumerate((((.86, .80, .66), 0), ((.55, .20, .16), 0), ((.80, .82, .80), 1), ((.36, .42, .50), 2))):
        S = 512; y, x = np.mgrid[0:S, 0:S]/S
        if k == 1: s = (y*26) % 1; a = np.ones((S, S))*(.45+.55*s)*np.where(s < .1, .35, 1); a *= 1-.5*((np.abs(x-.22) < .004) | (np.abs(x-.78) < .004)); a = np.where((x > .6) & (x < .72) & (np.abs(y-.62) < .02), .1, a)
        else:
            f = np.cumsum(noise(1, S, 1.5, 50+i)[0]-.2)*.12; a = .55+.4*np.sin(f*9)[None, :]*np.ones((S, 1)); gap = np.abs(x-.5-.02*np.sin(y*5)) < (.03+.03*y if k == 0 else .1); a = np.where(gap, .12 if k == 0 else .06, a); a *= .8+.2*(1-y)
        A.paste(img(a[..., None]*np.array(c)), ((i % 2)*512, (i//2)*512))
    A.save(f'{OUT}/curtains_d.jpg', quality=85)
def gen_cracks(_):  # R long cracks, G alligator cracking, B pebbles/aggregate pop-outs ; tile = 6 m
    S = 2048; im = Image.new('L', (S, S)); d = ImageDraw.Draw(im); r = random.Random(8)
    def walk(x, y, a, L_, w, lvl=0):
        while L_ > 0:
            s = r.uniform(6, 16); a += r.gauss(0, .28); nx, ny = x+math.cos(a)*s, y+math.sin(a)*s; ww = max(1, int(w*r.uniform(.6, 1.5)))
            for ox in (-S, 0, S):
                for oy in (-S, 0, S): d.line((x+ox, y+oy, nx+ox, ny+oy), fill=255, width=ww)
            x, y = nx % S if 0 else nx, ny; L_ -= s
            if lvl < 2 and r.random() < .025: walk(x, y, a+r.choice([-1, 1])*r.uniform(.6, 1.4), L_*r.uniform(.2, .5), w*.65, lvl+1)
    for _ in range(9): walk(r.uniform(0, S), r.uniform(0, S), r.uniform(0, 6.3), r.uniform(900, 2300), r.uniform(1.5, 5))
    long = ndimage.gaussian_filter(np.asarray(im, np.float32)/255, 1.0, mode='wrap')
    pts = np.random.default_rng(9).uniform(0, S, (900, 2)); P = np.concatenate([pts+np.array([a, b])*S for a in (-1, 0, 1) for b in (-1, 0, 1)]); from scipy.spatial import cKDTree
    yy, xx = np.mgrid[0:S, 0:S]; wx = (noise(S, S, 2.7, 61)-.5)*70; wy = (noise(S, S, 2.7, 62)-.5)*70; dd, _ = cKDTree(P).query(np.stack([(yy+wy).ravel(), (xx+wx).ravel()], 1), k=2, workers=2); g = (dd[:, 1]-dd[:, 0]).reshape(S, S); al = smooth(7, 1.5, g)
    peb = smooth(.70, .78, noise(S, S, .4, 63, 200)); img(np.dstack([long, al, peb])).resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/cracks.jpg', quality=90, subsampling=0)

def gen_ground(which):
    X0, Y0, X1, Y1 = L.NEAR if which == 'near' else L.FAR; W = 2048; sc = W/(X1-X0); H = int(round((Y1-Y0)*sc/4)*4); px = lambda x: (x-X0)*sc; py = lambda y: (Y1-y)*sc
    def mask(rects, blur):
        im = Image.new('L', (W, H)); d = ImageDraw.Draw(im); [d.rectangle((px(a), py(d_), px(c), py(b)), fill=255) for a, b, c, d_ in rects]; return ndimage.gaussian_filter(np.asarray(im, np.float32)/255, blur*sc)
    yy, xx = np.mgrid[0:H, 0:W]; x = xx/sc+X0; y = Y1-yy/sc
    def wn(beta, seed, lo=0, S=2048): n = noise(S, S, beta, seed, lo); k = S/64.0; ix = ((x*k) % S).astype(int); iy = ((-y*k) % S).astype(int); return n[iy, ix]   # world-locked noise (64 m period)
    n1, n2, n3, n4 = wn(2.2, 71), wn(1.5, 72, 4), wn(2.6, 73), wn(1.1, 74, 16)
    R, Sd = L.ROAD, L.SIDE; road = mask([(X0-5, R['y0'], X1+5, R['y1']), (Sd['x0'], R['y1']-.5, Sd['x1'], Y1+5)], .05); lots = mask(L.LOTS+[(a, R['y1']-.1, b, -11) for a, b in L.DRIVES]+[(19, L.SDRIVE[0], Sd['x0']+.1, L.SDRIVE[1])], .35)
    lot = smooth(.32, .62, lots+(n2-.5)*.75+(n4-.5)*.35); hard = np.maximum(road > .5, lot); yard = 1-hard
    grass = smooth(.42, .62, n1*.6+n2*.4+.03)*yard; dirt = np.clip(yard*(1-grass), 0, 1); gut = np.exp(-((y-R['y1']+.25)/.35)**2)+np.exp(-((y-R['y0']-.25)/.35)**2); gut *= (road > .5); inlot = lot*(road < .5)
    edge = np.clip(ndimage.gaussian_filter(yard, .5*sc)*1.6, 0, 1); dirt = np.maximum(dirt, hard*np.clip(edge*smooth(.35, .7, n2*.6+n4*.4)*1.3+gut*.65*smooth(.3, .7, n2), 0, .92)); dirt = np.maximum(dirt, inlot*smooth(.66, .82, n1*.5+n4*.5)*.5)
    # asphalt age: 0 road, .5 lot, 1 fresh patch
    r = random.Random(17); pat = [(-40, -18.6, -33, -16.9), (-3.2, -20.2, 2.6, -18.3), (14.6, -16.6, 17.2, -13.6), (22, 6, 25, 9.5), (30, -19.8, 41, -17.6), (-15, -4, -12.4, -.4), (8.8, -9, 12.4, -7.6), (-1.6, -1.8, 1.5, -.3)]; patch = mask(pat, .02) > .5
    age_ = np.where(road > .5, 0.0, .5); age_ = np.where(patch, 1.0, age_)
    img(np.dstack([dirt, grass, age_])).save(f'{OUT}/splat_{which}.jpg', quality=93, subsampling=0)
    st = Image.new('L', (W, H)); d = ImageDraw.Draw(st); r = random.Random(23)
    def spot(cx, cy, s, n, v):
        for _ in range(n): a, q = r.uniform(0, 6.3), abs(r.gauss(0, s)); X, Y, z = cx+math.cos(a)*q, cy+math.sin(a)*q*1.4, r.uniform(.03, .22)*(1.6-min(1, q/s/2)); d.ellipse((px(X-z), py(Y+z), px(X+z), py(Y-z)), fill=int(min(255, v*r.uniform(.5, 1.1))))
    for sx in (-7.3, -4.6, -1.9): spot(sx, -.4, .34, 34, 190); spot(sx, .9, .2, 9, 140)
    for sx in (12.6, 15.4, 18): spot(sx, 7.5, .4, 26, 180)
    for p, _ in L.PUMPS: spot(p, -7.8, .55, 46, 150); spot(p, -3.7, .55, 46, 150)
    spot(-36, -27, .5, 30, 170); spot(-31, -26.5, .5, 30, 170); spot(35, -7, .5, 30, 160); spot(24, -10, .4, 20, 120); spot(-5, -25.5, .4, 24, 150); spot(2, -25.8, .4, 24, 150); spot(7.4, 2, .5, 40, 170)
    for k in range(26):   # tyre arcs
        a = r.uniform(0, 6.3); cx, cy, rad = r.uniform(-15, 17), r.uniform(-11, 1.5), r.uniform(4, 11); b = r.uniform(20, 90); 
        for o in (0, 1.45): q = rad+o; d.arc((px(cx-q), py(cy+q), px(cx+q), py(cy-q)), math.degrees(a), math.degrees(a)+b, fill=r.randint(26, 74), width=max(1, int(.17*sc)))
    for x0 in (-10.2, 9.2):
        for o in (-.75, .75): d.line((px(x0+o), py(-20), px(x0+o*1.02), py(-10.5)), fill=60, width=max(2, int(.24*sc)))
    st = ndimage.gaussian_filter(np.asarray(st, np.float32)/255, max(.6, .03*sc)); st = np.clip(st*(.55+.9*n2), 0, 1); track = sum(np.exp(-((y-c)/.33)**2) for c in (-14.4, -15.95, -18.05, -19.6))*(road > .5)*(x > X0); st = np.clip(st+track*.16*(.5+n1), 0, 1)
    under = np.exp(-((y-L.ISL['y'])/3.4)**2)*((x > -10) & (x < 8)); st = np.clip(st+under*.18*smooth(.4, .8, n2), 0, 1)
    wet = np.clip((n3-.5)*2.1+.28+(n1-.5)*.7, 0, 1)*hard; wet = np.maximum(wet, gut*smooth(.35, .62, n1)*1.05); holes = [(-9.8, -16.1, .42), (6.3, -18.9, .5), (3.6, -11.9, .36), (-16.2, -9.2, .7), (12.2, -3.2, .9), (23.0, -6.4, .6), (-12.6, 3.2, .8), (17.2, -8.6, .55), (-2.4, 1.2, .45), (9.9, .4, .5), (-13.2, 9.6, 1.0), (25.6, 11, .6)]
    hole = np.zeros((H, W)); 
    for hx, hy, hr in holes: hole = np.maximum(hole, smooth(1.0, .55, np.hypot(x-hx, (y-hy)*1.25)/hr+(n2-.5)*.7))
    dry = ((x > L.CANOPY['x0']+.4) & (x < L.CANOPY['x1']-.4) & (y > L.CANOPY['y0']+.4) & (y < L.CANOPY['y1']-.4)); cov = ndimage.gaussian_filter(dry.astype(np.float32), .35*sc); wet = wet*(1-cov*.75); wet = np.maximum(wet, hole)
    crack = np.clip(smooth(.40, .75, n1*.55+n4*.2+.12*lot)+.25*track+hole*.5, 0, 1)*hard*(1-.85*patch); img(np.dstack([st, wet, crack])).save(f'{OUT}/macro_{which}.jpg', quality=92, subsampling=0)
    sg = lambda c: np.array(c, np.float32)[None, None]; ap = np.where(age_[..., None] > .75, sg((.055, .055, .056)), np.where(age_[..., None] > .25, sg((.115, .11, .10)), sg((.10, .097, .092)))); col = ap*(1-dirt[..., None])+sg((.22, .175, .12))*dirt[..., None]; col = col*(1-grass[..., None])+sg((.085, .10, .04))*grass[..., None]; col *= (1-.6*st-.25*wet)[..., None]; img(np.power(col, 1/2.2)).resize((1024, H//2)).save(f'{BUILD}/ground_{which}.png')
    np.save(f'{BUILD}/hole_{which}.npy', hole[::4, ::4].astype(np.float32)); json.dump(holes, open(f'{BUILD}/holes.json', 'w'))
def gen_layers(_):
    for i, (s, g, sat) in enumerate((('worn_asphalt', 1.25, .5), ('asphalt_01', .82, .45), ('asphalt_pit_lane', .62, .4), ('park_dirt', .92, .7), ('sparse_grass', 1.35, .8), ('dirt', 1.1, .7))): ph(f'g{i}', s, 1024, g, sat)
def gen_decals(_):  # greyscale multiply decals, 4x4 atlas
    S = 512; A = Image.new('L', (S*4, S*2), 255)
    def op(folder, inv=False): f = glob.glob(f'{RAW}/acg/{folder}/*Opacity*'); return np.asarray(Image.open(f[0]).convert('L').resize((S, S)), np.float32)/255
    for i, f in enumerate(('Leaking001', 'Leaking003', 'Leaking005', 'Leaking007')): a = op(f); a = a if i < 3 else a; A.paste(img(1-.72*a), (i*S, 0))
    y, x = np.mgrid[0:S, 0:S]/S; q = np.hypot(x-.5, y-.5)*2; n = noise(S, S, 2.2, 81); m = noise(S, S, 1.2, 82, 6)
    A.paste(img(1-.7*smooth(.9, .3, q+(n-.5)*1.3)*(.6+.6*m)), (0, S)); ring = np.exp(-((q-.72+(n-.5)*.12)/.035)**2)*.7+smooth(.74, .66, q+(n-.5)*.12)*.22; A.paste(img(1-.7*ring), (S, S))
    fp = Image.new('L', (S, S)); d = ImageDraw.Draw(fp); d.ellipse((190, 40, 330, 270), fill=255); d.ellipse((205, 330, 315, 470), fill=255); [d.line((180, 60+k*22, 340, 64+k*22), fill=0, width=7) for k in range(20)]; fp = ndimage.gaussian_filter(np.asarray(fp, np.float32)/255, 3)*smooth(.35, .6, m*.6+n*.4); A.paste(img(1-.6*fp), (2*S, S))
    sp = np.zeros((S, S)); r = np.random.default_rng(83)
    for _ in range(60): a, b, c = r.uniform(.1, .9), r.uniform(.1, .9), abs(r.normal(0, .016))+.003; sp = np.maximum(sp, smooth(c*1.25, c, np.hypot(x-a, y-b)))
    A.paste(img(1-.8*ndimage.gaussian_filter(sp, .8)), (3*S, S)); A.save(f'{OUT}/decals.png')

JOBS = [(ph, ('walk', 'cracked_concrete_02', 1024, 1.5, .6)), (ph, ('slab', 'brushed_concrete', 1024, 1.35, .6)), (ph, ('bayfloor', 'concrete_floor_worn_001', 1024, .9, .8, .8)), (ph, ('dconc', 'dirty_concrete', 1024, .85, .8)), (ph, ('canal', 'concrete_wall_006', 1024, 1.1, .7)),
 (ph, ('stucco', 'white_stucco_02', 1024)), (ph, ('plasterold', 'worn_plaster_wall', 1024, 1.1)), (ph, ('corr', 'corrugated_iron', 512, 1.1)), (ph, ('corrust', 'worn_corrugated_iron', 1024)), (ph, ('rust', 'rusty_metal_04', 512)), (ph, ('rustpaint', 'rusty_metal_02', 512)), (ph, ('shutter', 'painted_metal_shutter', 1024, 1.0, .5)),
 (ph, ('sidingw', 'weathered_plank_siding', 1024, 1.3)), (ph, ('roofgravel', 'tarred_gravel', 512)), (ph, ('ply', 'plywood', 512)), (ph, ('woodpeel', 'wood_peeling_paint_weathered', 1024, 1.4)), (ph, ('rfloor', 'square_tiles_03', 512)), (ph, ('brick', 'red_brick_03', 1024)), (ph, ('wood', 'synthetic_wood', 512)),
 (ac, ('ceil', 'OfficeCeiling001', 1024, .96)), (ac, ('siding', 'WoodSiding009', 1024)), (ac, ('siding2', 'WoodSiding010', 1024, 1.2)), (ac, ('shingle', 'RoofingTiles013A', 1024)), (ac, ('shingle2', 'RoofingTiles012A', 512)), (ac, ('pmint', 'PaintedMetal010', 512)), (ac, ('pwhite', 'PaintedMetal012', 512)), (ac, ('bark', 'Bark014', 512)), (ac, ('bark2', 'Bark004', 512)), (ac, ('cardboard', 'Cardboard004', 512)),
 (gen_cmu, (0,)), (gen_vct, (0,)), (gen_rtile, (0,)), (gen_neutral, (0,)), (gen_glass, (0,)), (gen_curtains, (0,)), (gen_cracks, (0,)), (gen_ground, ('near',)), (gen_ground, ('far',)), (gen_layers, (0,)), (gen_decals, (0,))]
def run(j):
    try: j[0](*j[1]); return ''
    except Exception as e: import traceback; return f'{j[1]} {traceback.format_exc()[-400:]}'
if __name__ == '__main__':
    pick = sys.argv[1:]; J = [j for j in JOBS if not pick or j[0].__name__ in pick or str(j[1][0]) in pick]
    with ProcessPoolExecutor(4) as ex:
        for e in ex.map(run, J):
            if e: print(e)
    print(len(J), 'jobs', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))//1024//1024, 'MB')
