"""Printed matter: fictional stickers, drink cans, notices. Type is real (OFL) type, as on real print; the pens on top are real tags."""
import os, io, glob, math, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
N = 512; rng = np.random.default_rng(21); FD = None; _f = {}
def F(n, s):
    p = _f.get(n)
    if p is None:
        from fontTools.ttLib import TTFont
        f = TTFont(glob.glob(f"{FD}/**/{n}-normal.woff", recursive=True)[0]); f.flavor = None; b = io.BytesIO(); f.save(b); p = _f[n] = b.getvalue()
    return ImageFont.truetype(io.BytesIO(p), int(s))
AN, AR, OS, SE, PM, RM, BC, BB, UF, IN, INB = "anton-latin-400", "archivo-black-latin-400", "oswald-latin-600", "special-elite-latin-400", "permanent-marker-latin-400", "rubik-mono-one-latin-400", "libre-barcode-39-latin-400", "bebas-neue-latin-400", "unifrakturcook-latin-700", "inter-latin-500", "inter-latin-900"
class Card:
    def __init__(s, bg, w=N, h=N): s.i = Image.new("RGBA", (w, h), bg + (255,)); s.d = ImageDraw.Draw(s.i); s.w, s.h = w, h
    def t(s, txt, x, y, size, font=AN, c=(0, 0, 0), fit=None, a="mm", ro=0):
        f = F(font, size)
        if fit:
            while f.getlength(txt) > fit and size > 6: size *= .95; f = F(font, size)
        if ro: L = Image.new("RGBA", s.i.size, (0, 0, 0, 0)); ImageDraw.Draw(L).text((x, y), txt, c, f, a); s.i.alpha_composite(L.rotate(ro, Image.BICUBIC, center=(x, y)))
        else: s.d.text((x, y), txt, c, f, a)
        return s
    def tag(s, name, x, y, h, c=None, ro=0., wmax=None):
        import walls_helper as wh; q = np.asarray(s.i).astype(np.float32) / 255; rgb, al = q[..., :3].copy(), np.ones(q.shape[:2], np.float32); wh.paste(rgb, al, name, x, y, h, None if c is None else np.array(c) / 255, ro, 1., wmax or s.w * .92); s.i = Image.fromarray((np.dstack([rgb, q[..., 3]]).clip(0, 1) * 255).astype(np.uint8)); s.d = ImageDraw.Draw(s.i); return s
    def r(s, *b, c, **k): s.d.rectangle(b, c, **k); return s
    def e(s, x, y, r, c, **k): s.d.ellipse((x - r, y - r, x + r, y + r), c, **k); return s
def hello(c1, tag, col=(20, 20, 26), wd="HELLO"): c = Card((236, 234, 226)); c.r(0, 0, N, 176, c=c1); c.r(0, 440, N, N, c=c1); c.t(wd, N/2, 74, 108, AR, (244, 244, 240), 460); c.t("my name is", N/2, 146, 40, INB, (244, 244, 240)); return c.tag(tag, N/2, 312, 215, col, float(rng.uniform(-.08, .08)), 440)
def ship(tag, col=(18, 18, 22)): c = Card((238, 236, 228)); c.r(14, 14, N-14, N-14, c=None, outline=(40, 60, 130), width=5); c.r(14, 14, N-14, 100, c=(40, 60, 130)); c.t("PARCEL  TO", 34, 58, 48, OS, (240, 240, 236), a="lm"); [c.r(34, y, N-34, y + 3, c=(150, 160, 190)) for y in (190, 270, 350, 430)]; c.t("FROM", 34, 124, 22, IN, (60, 70, 110), a="lm"); return c.tag(tag, N/2, 300, 260, col, float(rng.uniform(-.1, .1)), 450)
def grid3(ls, bg, fg): c = Card(bg); n = len(ls); [c.t(l, N/2, N * (.5 + (i - (n-1)/2) * .27), 170, AR, fg, 400) for i, l in enumerate(ls)]; return c
def halft(im, c0, c1, step=11, ang=.4):   # cheap printed screen
    y, x = np.mgrid[0:N, 0:N]; u, v = (x * math.cos(ang) + y * math.sin(ang)) / step, (y * math.cos(ang) - x * math.sin(ang)) / step; s = (np.cos(u * 6.283) + np.cos(v * 6.283)) / 4 + .5; m = np.clip((s - (1 - im)) * 6 + .5, 0, 1)[..., None]; q = np.array(c0) * (1 - m) + np.array(c1) * m; return Image.fromarray(np.dstack([q, np.full((N, N), 255)]).astype(np.uint8)).convert("RGBA")
def eye():
    y, x = np.mgrid[0:N, 0:N].astype(np.float32); x = (x - 256) / 200; y = (y - 256) / 200; lid = np.clip((.62 - np.abs(y) - .55 * x**2) * 9, 0, 1); r = np.hypot(x, y); ir = np.clip((r - .13) * 12, 0, 1) * np.clip(.35 + .5 * np.sin(np.arctan2(y, x) * 26) * .3 + r, 0, 1); ir[(np.hypot(x + .12, y + .13) < .07)] = 1; im = lid * np.where(r < .40, ir * .75, .95) + (1 - lid) * np.clip(.35 + .5 * np.hypot(x, y) * .3, 0, 1) * .5; c = Card((0, 0, 0)); c.i = halft(im, (16, 16, 18), (236, 232, 220)); c.d = ImageDraw.Draw(c.i); return c.t("SEEN", N/2, 452, 78, AR, (236, 232, 220))
def skull():
    c = Card((232, 226, 205)); K = (18, 17, 20); c.d.ellipse((96, 60, 416, 350), K); c.d.rounded_rectangle((164, 290, 348, 430), 26, K); [c.d.ellipse((x - 52, 176, x + 46, 280), (232, 226, 205)) for x in (190, 326)]; c.d.polygon([(256, 268), (234, 322), (278, 322)], (232, 226, 205)); [c.r(x, 362, x + 7, 432, c=(232, 226, 205)) for x in (196, 226, 256, 286, 316)]; return c.t("NO REFUNDS", N/2, 474, 58, AN, K)
def qr(sub): c = Card((240, 240, 236)); g = rng.random((25, 25)) < .5; s = 14; x0 = 80; 
def qr(sub):
    c = Card((240, 240, 236)); g = rng.random((25, 25)) < .5; s, x0, y0 = 14, 81, 44
    for i in range(25):
        for j in range(25):
            if g[i, j]: c.r(x0 + j*s, y0 + i*s, x0 + j*s + s - 1, y0 + i*s + s - 1, c=(14, 14, 16))
    for a, b in ((0, 0), (18, 0), (0, 18)): c.r(x0 + a*s, y0 + b*s, x0 + (a+7)*s, y0 + (b+7)*s, c=(14, 14, 16)); c.r(x0 + (a+1)*s, y0 + (b+1)*s, x0 + (a+6)*s, y0 + (b+6)*s, c=(240, 240, 236)); c.r(x0 + (a+2)*s, y0 + (b+2)*s, x0 + (a+5)*s, y0 + (b+5)*s, c=(14, 14, 16))
    return c.t(sub, N/2, 454, 52, OS, (14, 14, 16), 420)
def rays(c0, c1, l1, l2):
    c = Card(c0); [c.d.polygon([(256, 256)] + [(256 + 420 * math.cos(a), 256 + 420 * math.sin(a)) for a in (k * math.pi / 9, (k + .5) * math.pi / 9)], c1) for k in range(18)]; c.e(256, 256, 168, c0); return c.t(l1, 256, 222, 92, AN, c1, 300).t(l2, 256, 312, 62, AN, c1, 270)
def check(l): c = Card((236, 234, 226)); [c.r(i*64, j*64, i*64 + 63, j*64 + 63, c=(16, 16, 18)) for i in range(8) for j in range(8) if (i + j) % 2]; c.r(0, 176, N, 336, c=(196, 30, 26)); return c.t(l, N/2, 254, 130, AN, (240, 236, 224), 470)
def rnd(bg, ring, l, font=AR, fg=(240, 238, 230)): c = Card(bg); c.e(256, 256, 238, None, outline=ring, width=14); y = 256 - (len(l) - 1) * 56; [c.t(q, 256, y + i * 112, 118, font, fg, 350) for i, q in enumerate(l)]; return c
def stickers(k):
    K, W = (18, 18, 20), (238, 236, 228)
    D = [lambda: hello((190, 26, 28), "cts"), lambda: grid3(["LOUD", "SAND", "DIRT"], K, W), lambda: rnd((196, 30, 28), W, ["DOOM", "DISCO"]), lambda: ship("guak"), lambda: rnd(K, W, ["RATS", "CLUB"], UF), lambda: Card((244, 196, 20)).r(24, 24, 488, 488, c=None, outline=K, width=16).t("CAUTION", 256, 130, 130, AN, K, 420).t("floor may", 256, 256, 82, OS, K).t("be a mirror", 256, 352, 82, OS, K, 420).t("mgmt.", 256, 440, 38, IN, K), eye, lambda: qr("SCAN 4 NOTHING"),
         lambda: hello((26, 60, 150), "bsy"), lambda: Card(K).t("Mildew", 256, 215, 190, UF, W, 470).t("LIVE IN THE BASEMENT", 256, 370, 44, OS, W, 440), lambda: check("SKANKERS"), lambda: Card((226, 92, 148)).t("SUPER", 256, 170, 170, AR, W, 450).t("TIRED", 256, 330, 170, AR, W, 450), lambda: rays((214, 88, 22), (250, 226, 170), "LAST", "ORDERS"), lambda: Card(W).t("*8841-0937*", 256, 210, 230, BC, K, 470).t("0 8841 0937 NOT FOR SALE", 256, 380, 36, IN, K), lambda: grid3(["MILD", "DREAD", "EVENT"], (22, 22, 26), (230, 230, 226)), skull,
         lambda: ship("ale", (20, 60, 150)), lambda: hello((20, 120, 60), "kremz"), lambda: rnd((240, 206, 30), K, ["BZZT", "BZZT"], RM, K), lambda: Card(W).t("THIS", 256, 90, 84, AN, K).t("MACHINE", 256, 190, 130, AN, (196, 30, 28), 460).t("EATS", 256, 305, 130, AN, K).t("COINS", 256, 420, 130, AN, K), lambda: Card((28, 96, 88)).t("slow", 256, 180, 170, INB, (242, 226, 180), 420).t("tides", 256, 340, 170, INB, (242, 226, 180), 420), lambda: hello(K, "once", (200, 30, 30)), lambda: check("OI! PARKING"), lambda: Card((236, 234, 226)).t("NIGHTBUS", 256, 200, 150, BB, (40, 60, 150), 460).r(40, 290, 472, 300, c=(40, 60, 150)).t("N38  03:12  LATE", 256, 360, 62, BB, (40, 60, 150)),
         lambda: rays(K, (222, 40, 36), "RED", "ANT"), lambda: rnd(W, (28, 60, 140), ["WASTE", "TAPES"], AN, (28, 60, 140)), lambda: ship("chez"), lambda: Card((198, 60, 38)).tag("sig1", 256, 256, 330, (240, 236, 226)), lambda: grid3(["VOID", "WHERE", "PROHIB."], W, K), lambda: rnd((40, 40, 44), (230, 120, 30), ["BASS", "BIN"], RM, (230, 120, 30)), lambda: Card((122, 46, 128)).t("poetry", 256, 200, 150, SE, W, 440).t("(cancelled)", 256, 320, 70, SE, W), lambda: hello((190, 26, 28), "hobo")]
    return D[k]()
def age(a, k, amt=1.):
    """sun fade, scuffs to white paper, grime, torn bits"""
    r = np.random.default_rng(100 + k); h, w = a.shape[:2]; n = lambda c: cv2.resize(r.random((max(2, h//c), max(2, w//c))).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); f = r.uniform(.04, .30) * amt; g = a[..., :3]; g = g * (1 - f) + (g.mean(-1, keepdims=True) * .4 + np.array([.62, .60, .52]) * .6) * f; s = n(70) * .5 + n(18) * .32 + n(5) * .24; m = np.clip((s - .73) * 9, 0, 1)[..., None] * amt; g = g * (1 - m) + np.array([.80, .78, .70]) * m; d = np.clip((n(48) * .6 + n(9) * .5 - .58) * 2.0, 0, 1)[..., None] * .5; g = g * (1 - d * .30)
    al = a[..., 3].copy()
    for _ in range(int(r.integers(1, 5) * amt)):   # scratches with a fingernail
        p = np.cumsum(np.vstack([r.uniform(0, w, 2), r.normal(0, 14, (14, 2)) + r.normal(0, 16, 2)]), 0); q = np.zeros((h, w), np.float32); cv2.polylines(q, [np.round(p * 16).astype(np.int32)], False, 1., int(r.integers(1, 4)), cv2.LINE_AA, 4); g = g * (1 - .8 * q[..., None]) + .74 * .8 * q[..., None]
    if r.random() < .45 and amt >= 1: c = r.integers(0, 2, 2); y, x = np.mgrid[0:h, 0:w]; e = (x if c[0] else w - x) * r.uniform(.6, 1.4) + (y if c[1] else h - y) + (n(24) - .5) * 60; t = r.uniform(60, 230); al = al * np.clip((e - t) / 2, 0, 1); b = np.clip(1 - np.abs(e - t - 7) / 7, 0, 1)[..., None]; g = g * (1 - b) + .82 * b
    return np.dstack([g, al])
def labels():
    W, H = 1024, 512; K = (18, 18, 20); w = (240, 238, 230); out = np.zeros((4 * H, 2 * W, 4), np.float32); out[..., 3] = 1
    def put(i, c, amt=.6, tilt=None): a = np.asarray(c.i.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255; out[(i//2)*H:(i//2+1)*H, (i%2)*W:(i%2+1)*W] = age(a, 60 + i, amt)
    def wrap(bg, fg, a, b, sub, band):
        c = Card(bg, W, H); c.d.polygon([(0, 330), (W, 190), (W, 300), (0, 440)], band)
        for x in (W * .25, W * .75): c.t(a, x, 190, 150, AN, fg, 380, ro=6); c.t(b, x, 350, 74, OS, fg, 300, ro=6)
        c.r(W/2 - 74, 40, W/2 + 74, 470, c=w); c.t("*50817*", W/2, 120, 74, BC, K, 130); [c.t(q, W/2, 190 + 26 * i, 16, IN, K, 136) for i, q in enumerate(sub)]; c.r(0, 0, W, 16, c=(150, 150, 152)); c.r(0, H - 16, W, H, c=(150, 150, 152)); return c
    put(0, wrap((168, 22, 30), w, "FIZZARD", "COLA", ["330 ml", "carbonated", "water, sugar,", "colour, acid,", "regret", "serve cold"], (236, 234, 228)), .4); put(1, wrap((24, 78, 48), (232, 206, 120), "HARBOUR", "PALE LAGER", ["500 ml", "4.8% vol", "barley malt,", "hops, water", "", "drink sensibly"], (232, 206, 120)), .4); put(2, wrap((20, 20, 24), (90, 220, 60), "VOLTAGE", "ENERGY", ["473 ml", "caffeine 32mg", "per 100 ml", "taurine", "not for", "children"], (90, 220, 60)), .4)
    c = Card((112, 72, 40), W, H); [c.d.arc((x - 90, 120, x + 90, 300), 200, 520, (232, 218, 190), 12) for x in range(60, W, 150)]; c.t("hot. careful.", W/2, 390, 80, SE, (232, 218, 190)); put(3, c, .5)
    import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from graffiti import Canvas
    def hand(c, lines, size, col, y0, lead=1.55, th=.085):
        cv = Canvas(2, 1, 512, np.random.default_rng(8))
        for i, l in enumerate(lines): cv.tag(l, .16 + rng.uniform(-.02, .03), y0 - i * size * lead, size, col, "mop", size * th, drip=0, lower=True, wild=.045, slant=.08, gap=.16)
        a = cv.a[..., None]; q = np.asarray(c.i).astype(np.float32) / 255; q[..., :3] = q[..., :3] * (1 - a) + np.sqrt(np.maximum(cv.rgb, 0)) * a; c.i = Image.fromarray((q.clip(0, 1) * 255).astype(np.uint8)); c.d = ImageDraw.Draw(c.i); return c
    c = Card((228, 224, 208), W, H); hand(c, ["dryer broken", "since march.", "use trousers."], .19, (.02, .03, .16), .72); [c.r(*b, c=(206, 196, 150)) for b in ((0, 0, 120, 54), (W - 130, 0, W, 60), (0, H - 50, 110, H))]; put(4, c, .8)
    c = Card((234, 236, 232), 1050, 1500); c.r(0, 0, 1050, 330, c=(22, 74, 140)); c.t("NOW WASH", 525, 120, 180, AR, w, 960); c.t("YOUR HANDS", 525, 250, 130, AR, w, 960); c.d.rounded_rectangle((330, 560, 720, 820), 90, (22, 74, 140)); [c.d.rounded_rectangle((345 + 92*i, 440 - 30 * (i in (1, 2)), 420 + 92*i, 640), 36, (22, 74, 140)) for i in range(4)]; c.d.polygon([(330, 640), (250, 700), (330, 780)], (22, 74, 140)); [c.d.ellipse((x - 20, 900 - 26, x + 20, 900 + 34), (60, 130, 200)) for x in (420, 525, 630)]; [c.t(q, 525, y, 62, IN, K, 900) for q, y in (("Soap where available.", 1060), ("Report faults to a member of staff.", 1150))]; c.t("Cleaned every:", 90, 1300, 56, INB, K, a="lm"); c.r(530, 1330, 960, 1336, c=K); c.i = c.i.convert("RGBA"); c.tag("chez", 720, 1290, 110, (30, 30, 60)); c.tag("piko", 520, 860, 420, (18, 18, 20), .2, 900); put(5, c, .9)
    c = Card((236, 232, 214), W, H); hand(c, ["out of order", "(still)"], .27, (.30, .012, .012), .56, 1.45, .10); put(6, c, .9); put(7, Card((200, 196, 180), W, H), 1); return out
def run(fonts, cut, out):
    global FD; FD = fonts; os.environ["CUTOUTS"] = cut; sv = lambda n, x: cv2.imwrite(f"{out}/{n}.png", (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)[..., [2, 1, 0, 3]]); sv("lab_00", labels())
    for s in range(2):
        A = np.zeros((2048, 2048, 4), np.float32)
        for k in range(16): a = np.asarray(stickers(s * 16 + k).i).astype(np.float32) / 255; r, c = k // 4, k % 4; A[r*N:(r+1)*N, c*N:(c+1)*N] = age(a, s * 16 + k)
        sv(f"lab_{s+1:02d}", A)
