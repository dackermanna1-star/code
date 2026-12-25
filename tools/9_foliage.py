"""Compose branch cards (fir bough, leaf clusters, hedge, grass, fern) from scanned CC0 twigs/leaves."""
import numpy as np, os; from PIL import Image, ImageDraw, ImageFilter; from scipy.ndimage import label, find_objects
P = os.environ.get('PH', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', 'ph'))+'/leaf/'; OUT = os.path.dirname(os.path.abspath(__file__))+'/../game/tex/'; rng = np.random.default_rng(11); C = 512
def cut(n, box=None, mn=900, mx=1e9, sq=1e9):
    d = Image.open(P+n+'_d.png').convert('RGB'); a = np.array(Image.open(P+n+'_a.png').convert('L').resize(d.size)); 
    if box: m = np.zeros_like(a); x0, y0, x1, y1 = box; m[y0:y1, x0:x1] = 255; a = np.minimum(a, m)
    l, k = label(a > 90); o = []
    for i, s in enumerate(find_objects(l)):
        ar = (l[s] == i+1).sum(); h, w = s[0].stop-s[0].start, s[1].stop-s[1].start
        if mn < ar < mx and max(h, w) < sq: im = d.crop((s[1].start, s[0].start, s[1].stop, s[0].stop)).convert('RGBA'); im.putalpha(Image.fromarray(np.where(l[s] == i+1, a[s], 0).astype(np.uint8))); o.append(im)
    return o
fir = cut('fir_tree_01', (170, 20, 1000, 860), 1500); leaf = cut('island_tree_02', None, 5000, 40000, 420); small = cut('searsia_lucida', (0, 0, 640, 480), 2500, 40000, 300); fern = cut('fern_02', None, 2500)
def ok(im, f): a = np.array(im).astype(float); m = a[..., 3] > 90; c = a[m].mean(0); return c[1] > c[0]*1.04 and m.mean() < f
fir = [i for i in fir if ok(i, .7)]; fern = [i for i in fern if ok(i, .62)]
print(len(fir), len(leaf), len(small), len(fern))
def bright(im, k, tint=(1, 1, 1)): r, g, b, a = im.split(); return Image.merge('RGBA', [c.point(lambda v, q=k*t: min(255, int(v*q))) for c, t in zip((r, g, b), tint)]+[a])
def put(dst, im, x, y, ang, sc, base=False):
    w, h = max(3, int(im.width*sc)), max(3, int(im.height*sc)); im = im.resize((w, h), Image.LANCZOS)
    if base: q = Image.new('RGBA', (w, h*2)); q.paste(im, (0, 0)); im = q     # rotate about the stem end
    im = im.rotate(ang, Image.BICUBIC, expand=True); dst.alpha_composite(im, (0, 0)) if False else dst.paste(Image.alpha_composite(dst.crop((int(x-im.width/2), int(y-im.height/2), int(x-im.width/2)+im.width, int(y-im.height/2)+im.height)), im), (int(x-im.width/2), int(y-im.height/2)))
def bough(droop):
    im = Image.new('RGBA', (C, C)); d = ImageDraw.Draw(im); d.line([(C/2, C-4), (C/2, 60)], fill=(74, 56, 40, 255), width=7)
    for t in np.linspace(.04, .97, 17):
        y = C-18-(C-60)*t; L = (1-t)**.75
        for s in (-1, 1):
            tw = fir[rng.integers(len(fir))]; sc = (.38+.95*L)*250/max(tw.size)*(.8+.35*rng.random()); put(im, bright(tw, .75+.5*rng.random(), (1, 1.02, .95)), C/2+s*6, y, s*-(38+22*L+rng.uniform(-8, 8)), sc, True)
    put(im, fir[3 % len(fir)], C/2, 95, 0, 150/max(fir[3 % len(fir)].size), True); return im
def cluster(L, n, size, rad, tint=(1, 1, 1), sq=False):
    im = Image.new('RGBA', (C, C)); d = ImageDraw.Draw(im)
    if not sq:
        for i in range(11): a = rng.uniform(0, 6.28); r = rad*C*.85; d.line([(C/2, C/2), (C/2+np.cos(a)*r, C/2+np.sin(a)*r)], fill=(70, 55, 42, 255), width=3)
    for i in range(n):
        q = i/n; a = rng.uniform(0, 6.28); r = rad*C*np.sqrt(rng.random())*(1.03-.28*q); x, y = (C/2+np.cos(a)*r*(1+.12*np.sin(a*3)), C/2+np.sin(a)*r) if not sq else rng.uniform(0, C, 2); l = L[rng.integers(len(L))]
        put(im, bright(l, .55+.6*q+.15*rng.random(), tint), x, y, rng.uniform(0, 360), size/max(l.size)*rng.uniform(.75, 1.2))
    return im
def grass():
    im = Image.new('RGBA', (C, C)); d = ImageDraw.Draw(im)
    for i in range(210):
        x = rng.uniform(40, C-40); h = rng.uniform(.35, .95)*C*(1-.5*abs(x/C-.5)); b = rng.normal(0, 55); w = rng.uniform(3, 6); k = rng.uniform(.55, 1.15); c = (int(98*k), int(122*k), int(52*k), 255); p = [(x+b*(t**2), C-h*t) for t in np.linspace(0, 1, 7)]
        d.polygon([(a-w*(1-j/6)*.5, y) for j, (a, y) in enumerate(p)]+[(a+w*(1-j/6)*.5, y) for j, (a, y) in reversed(list(enumerate(p)))], fill=c)
    return im
def ferns():
    im = Image.new('RGBA', (C, C))
    for i in range(9): f = fern[i % len(fern)]; put(im, bright(f, .75+.06*i), C/2+rng.uniform(-20, 20), C-20, np.linspace(-62, 62, 9)[(i*4) % 9], 400/max(f.size), True)
    return im
cells = [bough(0), bough(1), cluster(leaf, 230, 88, .43, (1.0, 1.12, .9)), cluster(leaf, 330, 62, .43, (.95, 1.08, .85)), cluster(small, 420, 40, .42, (1.0, 1.05, .8)), cluster(leaf, 900, 58, .5, (.72, .92, .7), True), grass(), ferns()]
A = Image.new('RGBA', (4*C, 2*C))
for i, c in enumerate(cells):
    a = np.array(c).astype(float); al = a[..., 3:]/255; rgb = a[..., :3]; fill = rgb*al; w = al.copy()      # bleed colour outwards so mips stay clean
    f, wm = fill, w
    for r in (2, 6, 18, 50):
        g = lambda q: np.asarray(Image.fromarray(np.clip(q, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(float)
        fb = g(f); wb = g(np.repeat(wm*255, 3, -1))/255; m = wm < .5; est = fb/np.maximum(wb, 1e-3); f = np.where(m & (wb > .004), np.clip(est, 0, 255), f); wm = np.where(m & (wb[..., :1] > .004), 1, wm)
    A.paste(Image.fromarray(np.dstack([np.where(al > .5, rgb, f), a[..., 3]]).clip(0, 255).astype(np.uint8), 'RGBA'), (i % 4*C, i//4*C))
A.save(OUT+'foliage.webp', quality=84, method=4, exact=True); print(os.path.getsize(OUT+'foliage.webp')//1024, 'KB'); bg = Image.new('RGBA', A.size, (150, 170, 190, 255)); bg.alpha_composite(A); bg.convert('RGB').resize((1400, 700)).save(P+'../../pv/fol.png')
