"""preview.py out.png t1 t2 ...  or  preview.py out.png scene:name [n]  -> contact sheet"""
import sys; from engine import *; import scenes, time
scenes.load(); cv = Canvas(1920, 1080)
out, args = sys.argv[1], sys.argv[2:]; ts = []; names = []
n = 6
for a in args:
    if a.startswith("n="): n = int(a[2:])
for a in args:
    if a.startswith("n="): continue
    if a.startswith("@"):
        s = [q for q in scenes.SCENES if q["name"] == a[1:]][0]; d = s["b"] - s["a"]
        for k in range(n): ts.append(s["a"] + d * (k + .5) / n); names.append(a[1:])
    else: ts.append(float(a)); names.append("")
cols = 3 if len(ts) > 4 else 2 if len(ts) > 1 else 1; tw_ = {1: 1600, 2: 960, 3: 640}[cols]; ims = []
for t, nm in zip(ts, names):
    q = time.time(); c = cv.begin(); scenes.draw(c, t); d = time.time() - q; im = finish(cv.arr, int(t * 30))
    im = cv2.resize(im, (tw_, tw_ * 9 // 16), interpolation=cv2.INTER_AREA); cv2.putText(im, f"{nm} {t:.1f}s {d*1000:.0f}ms", (8, 16), 0, .42, (150, 150, 150), 1, cv2.LINE_AA); ims.append(im)
while len(ims) % cols: ims.append(np.zeros_like(ims[0]))
cv2.imwrite(out, np.vstack([np.hstack(ims[i:i + cols]) for i in range(0, len(ims), cols)])[..., ::-1])
