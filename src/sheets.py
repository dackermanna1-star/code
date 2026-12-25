"""Contact sheets of a stretch of the film: sheets.py OUT_PREFIX T0 T1 STEP [cols] [width]"""
import sys; from engine import *; import scenes
scenes.load(); cv = Canvas(1280, 720); o, a, b, st = sys.argv[1], *map(float, sys.argv[2:5]); cols = int(sys.argv[5]) if len(sys.argv) > 5 else 6; w = int(sys.argv[6]) if len(sys.argv) > 6 else 400
ims = []; t = a
while t < b:
    c = cv.begin(); scenes.draw(c, t); im = cv2.resize(finish(cv.arr, int(t * 30)), (w, w * 9 // 16), interpolation=cv2.INTER_AREA); nm = "/".join(s["name"] for s in scenes.SCENES if s["a"] <= t < s["b"]); cv2.putText(im, f"{t:.1f} {nm}", (5, 12), 0, .36, (170, 170, 170), 1, cv2.LINE_AA); ims.append(im); t += st
while len(ims) % cols: ims.append(np.zeros_like(ims[0]))
cv2.imwrite(o + ".png", np.vstack([np.hstack(ims[i:i + cols]) for i in range(0, len(ims), cols)])[..., ::-1])
