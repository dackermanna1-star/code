"""The thumbnail: one life as the end grain of an oak. The clay-coloured heart is as long as a life usually lasts."""
from rings import *
if __name__ == "__main__":
    px = .455; cx = at(N) - 640 / px; im = rings(cx, 0, px, light=(W * .42, H * .44), rmax=float(RAD[N]), ssaa=2, dim=1.0); im = grade(im, "bronze", 1.5)
    x0 = W / 2 - cx * px; y0 = H / 2; K = Ink(); Y, X = np.mgrid[0:H, 0:W].astype(np.float32); r = np.hypot(X - x0, Y - y0) / (62 * px); g = 1 - ssa(r, .86, 1.0); im = im * (1 - .72 * g[..., None]) + np.array(CLAY, np.float32) / 255 * (g * (.55 + .9 * im.mean(2) * 2))[..., None] * .95
    for s in (14, 40): im += cv2.GaussianBlur(g, (0, 0), s)[..., None] * np.array([.30, .11, .03], np.float32) * .6
    K.line(x0, y0 - 40, x0, y0 - 190, 2.6, (240, 170, 125), .95); K.text("a life", x0, y0 - 218, 76, (246, 190, 150), 1, "light", "c")
    xe = W / 2 + 640; K.line(xe + 4, y0, xe + 60, y0, 2.6, BONE, .95); K.text("2026", xe + 76, y0 + 26, 76, BONE, 1, "light"); 
    im = finish(K.over(np.clip(im, 0, 1).astype(np.float32)), 3, grain=.004); cv2.imwrite(WORK + "/thumb.jpg", cv2.resize(im, (1280, 720), interpolation=cv2.INTER_AREA)[..., ::-1], [1, 95])
