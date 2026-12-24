"""assemble wall panels into atlas pages. usage: atlas_pages.py WALLS OUT"""
import sys, os, numpy as np, cv2
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import layout as L
W_, OUT = sys.argv[1:3]
def page(p):
    P = np.zeros((L.PAGE_H, L.PAGE_W, 4), np.uint8); G = np.zeros((L.PAGE_H // 2, L.PAGE_W // 2, 4), np.uint8); G[..., 2] = 128; pad = 10
    for n, a in L.ATLAS.items():
        if a["page"] != p: continue
        for T, f, s in ((P, "paint", 1.), (G, "grime", .5)):
            t = np.load(f"{W_}/{n}_{f}.npy"); t = np.rot90(t, 1) if a["rot"] else t; q = L.BY[n]; w, h = (q["h"], q["w"]) if a["rot"] else (q["w"], q["h"]); w, h = int(round(w * a["k"] * s)), int(round(h * a["k"] * s)); t = cv2.resize(t, (w, h), interpolation=cv2.INTER_AREA) if t.shape[:2] != (h, w) else t
            x, y = int(round(a["x"] * s)), T.shape[0] - int(round(a["y"] * s)) - h; e = int(pad * s); t = cv2.copyMakeBorder(t, e, e, e, e, cv2.BORDER_REPLICATE); x, y = x - e, y - e; sx, sy = max(0, -x), max(0, -y); r = T[max(0, y):y + t.shape[0], max(0, x):x + t.shape[1]]; r[:] = t[sy:sy + r.shape[0], sx:sx + r.shape[1]]
    sv = lambda n, t: cv2.imwrite(f"{OUT}/{n}.png", t[..., [2, 1, 0, 3]], [cv2.IMWRITE_PNG_COMPRESSION, 1]); sv(f"paint{p}", P); sv(f"grime{p}", G); return p, float((P[..., 3] > 8).mean())
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    with Pool(4) as q:
        for r in q.imap_unordered(page, range(4)): print(r)
