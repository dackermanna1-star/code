"""Cut the engraved elephant skull (Falconer & Cautley, Fauna Antiqua Sivalensis, 1846, plates 12A and 12B; public domain) out of its pages. bones.py PLATE_A PLATE_B OUTDIR"""
import sys, cv2, numpy as np
a, b, out = sys.argv[1:4]
def cut(im, box, name):
    x0, y0, x1, y1 = box; g = cv2.cvtColor(im[y0:y1, x0:x1], cv2.COLOR_BGR2GRAY); paper = np.percentile(g, 92); m = (cv2.GaussianBlur(g, (0, 0), 5) < paper - 13).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)); k = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); mm = np.zeros_like(m); cv2.drawContours(mm, [k], -1, 255, -1); mm = cv2.morphologyEx(mm, cv2.MORPH_OPEN, np.ones((21, 21), np.uint8)); al = cv2.GaussianBlur(cv2.erode(mm, np.ones((5, 5), np.uint8)), (0, 0), 2); x, y, w, h = cv2.boundingRect(k); t = np.clip(g.astype(np.float32) / paper, 0, 1); np.save(f"{out}/{name}.npy", np.dstack([(t * 255).astype(np.uint8), al])[max(0, y - 20):y + h + 20, max(0, x - 20):x + w + 20]); print(name, w, h)
im = cv2.imread(a); h, w = im.shape[:2]; cut(im, (int(w * .03), int(h * .12), int(w * .97), int(h * .80)), "sk_front")
im = cv2.imread(b); h, w = im.shape[:2]; cut(im, (int(w * .05), int(h * .562), int(w * .5347), int(h * .85)), "sk_under"); cut(im, (int(w * .57), int(h * .115), int(w * .96), int(h * .445)), "sk_side")
