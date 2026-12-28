"""The thumbnail: your fire, and what is standing on the other side of it (a real striped hyena, photographed at night by Jan Ebr and Ivana Ebrova, CC BY 4.0). thumb.py OUT.jpg"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from film import *
out = sys.argv[1]; f = campf("mine", "", {"night": .55}, 6.1, .62, .78, .5, zoom=1.42, cx=.56, cy=1.0, dx=float(os.environ.get("DX", -120)))
h = cv2.imread(f"{ROOT}/pic/hyena_night.jpg")[..., ::-1].astype(np.float32) / 255; hh, hw = h.shape[:2]
S_ = float(os.environ.get("S", .86)); X0, Y0 = float(os.environ.get("X", 640)), float(os.environ.get("Y", -70)); M = np.float32([[S_ * 1920 / hw, 0, X0], [0, S_ * 1920 / hw, Y0]]); p = cv2.warpAffine(h, M, (W, H), flags=cv2.INTER_AREA)
l = p @ L3; ew, eh = S_ * 1920, S_ * 1920 * hh / hw; cx, cy = X0 + ew * .40, Y0 + eh * .55
v = np.exp(-(((XX - cx) / (ew * .27)) ** 2 + ((YY - cy) / (eh * .46)) ** 2) ** 2.0); body = np.clip(l, 0, 1) ** 1.5 * v; under = np.clip((Y0 + eh * .98 - YY) / 160, 0, 1)
warm = np.float32([1.0, .66, .40]); f = f * (1 - .75 * (np.clip(l * 2.2, 0, 1) * v * under)[..., None]) + (body * under * 1.0)[..., None] * warm; eye = np.clip(l - .80, 0, 1) * 5 * v; g = cv2.GaussianBlur(eye.astype(np.float32), (0, 0), 14); f += (eye[..., None] * np.float32([.8, 1.0, .85]) + g[..., None] * np.float32([.5, 1.0, .7]) * 1.6)
text(f, "don\u2019t fall", 92, 330, 206, "serif", BONE, 1, track=-2); text(f, "asleep", 92, 530, 206, "serif", BONE, 1, track=-2)
im = finish(np.ascontiguousarray(np.clip(f, 0, 4), np.float32), 7, bloom=.18, grain=.006); im = cv2.resize(im, (1280, 720), interpolation=cv2.INTER_AREA); cv2.imwrite(out, im[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 95]); print(os.path.getsize(out))
