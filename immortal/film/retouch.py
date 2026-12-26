"""Hand retouching of two pictures: her bird goes into the museum case; frozen snowflakes leave the house picture (the film adds its own, falling)."""
from core import *
rng = np.random.default_rng(4)
def museum():
    a = cv2.imread(f"{WORK}/old/museum.png").astype(np.float32); x0, x1, y0, y1 = 744, 812, 384, 474
    L = cv2.GaussianBlur(a, (0, 0), 1.5)[y0:y1, x0 - 9:x0 - 1].mean(1, keepdims=True); R = cv2.GaussianBlur(a, (0, 0), 1.5)[y0:y1, x1 + 1:x1 + 9].mean(1, keepdims=True); u = np.linspace(0, 1, x1 - x0)[None, :, None]
    fill = L * (1 - u) + R * u; g = a[y0:y1, x1 + 6:x1 + 6 + (x1 - x0)]; fill += (g - cv2.GaussianBlur(g, (0, 0), 3)) * .8
    m = np.zeros(a.shape[:2], np.float32); m[y0 + 3:y1 - 1, x0 + 3:x1 - 3] = 1; m = cv2.GaussianBlur(m, (0, 0), 1.6)[..., None]; b = a.copy(); b[y0:y1, x0:x1] = fill; a = a * (1 - m) + b * m
    r = cv2.imread(f"{WORK}/ren/mini.png", -1).astype(np.float32)[110:410, 90:520]; al = r[..., 3:] / 255; r = np.dstack([r[..., :3] * al, al * 255]); w = 90; h = round(300 * w / 430); r = cv2.GaussianBlur(cv2.resize(r, (w, h), interpolation=cv2.INTER_AREA), (0, 0), .9); al = r[..., 3:] / 255; col = r[..., :3] * np.array([1.05, 1.22, 1.42]) + 14 * al
    X, Y = 737, 472 - round((393 - 110) * w / 430); yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; sh = np.exp(-(((xx - X - w * .47) / 21) ** 2 + ((yy - 471.5) / 2.6) ** 2)) * .62; a *= (1 - sh)[..., None]
    a[Y:Y + h, X:X + w] = a[Y:Y + h, X:X + w] * (1 - al) + col; cv2.imwrite(f"{WORK}/img/museum.png", np.clip(a, 0, 255).astype(np.uint8))
def house():
    p = f"{WORK}/old/house.png"
    if not os.path.exists(p): cv2.imwrite(p, cv2.imread(f"{WORK}/img/house.png"))
    u8 = cv2.imread(p); a = u8.astype(np.float32); med = cv2.medianBlur(u8, 61).astype(np.float32); d = (cv2.GaussianBlur(a, (0, 0), 1.0) - med).mean(-1); k = (d > 11).astype(np.uint8)
    air = np.ones(a.shape[:2], np.uint8); H_, W_ = air.shape; f = W_ / 960; cv2.fillPoly(air, [np.int32(np.array([[322, 266 + 5], [470, 112], [486, 112], [712, 266], [700, 540], [318, 540]]) * f)], 0); air[int(326 * f):] = 0
    k = cv2.dilate(k * air, np.ones((7, 7), np.uint8)) * air; m = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 1.5)[..., None]; low = cv2.GaussianBlur(np.where(k[..., None] > 0, med, a), (0, 0), 6); n = cv2.GaussianBlur(rng.normal(0, 1, a.shape[:2]).astype(np.float32), (0, 0), .9); n *= 5.0 / n.std()
    o = a * (1 - m) + (low + n[..., None]) * m
    for x0, x1, y0, y1 in ((int(812 * f), int(868 * f), int(496 * f), int(520 * f)), (int(924 * f), int(950 * f), int(312 * f), int(333 * f))):   # a lump on the snow, a flake against the hills
        s1 = cv2.GaussianBlur(o, (0, 0), 3); L = s1[y0:y1, x0 - 4:x0].mean(1, keepdims=True); R = s1[y0:y1, x1:x1 + 4].mean(1, keepdims=True); u = np.linspace(0, 1, x1 - x0)[None, :, None]; b = o.copy(); b[y0:y1, x0:x1] = L * (1 - u) + R * u + n[y0:y1, x0:x1, None] * 1.1
        q = np.zeros(o.shape[:2], np.float32); q[y0 + 5:y1 - 5, x0 + 5:x1 - 5] = 1; q = cv2.GaussianBlur(q, (0, 0), 2.5)[..., None]; o = o * (1 - q) + b * q
    cv2.imwrite(f"{WORK}/img/house.png", np.clip(o, 0, 255).astype(np.uint8))
if __name__ == "__main__":
    museum(); house()
