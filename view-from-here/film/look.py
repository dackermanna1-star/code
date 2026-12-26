"""Look at scenes on their own, before every painting and 3D shot exists. look.py OUT.jpg COLS module.scene:passage:seconds[:length] ..."""
import sys, os, time, json, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
import drawn, space
TL = json.load(open(f"{WORK}/timeline.json")); B = TL["beats"]; key = lambda s: "".join(c for c in s.lower() if c.isalnum()); out, cols, sel = sys.argv[1], int(sys.argv[2]), sys.argv[3:]; R = []
for s in sel:
    n, p, t, *l = s.split(":"); m, fn = n.split("."); t0 = B[p]["start"] - .5; d = float(l[0]) if l else B[p]["end"] - t0 + 1; cue = lambda q, w, n_=0: (B[q]["end"] if w == "end." else [x for a, x, _ in B[q]["words"] if key(a).startswith(key(w))][min(n_, len([1 for a, *_ in B[q]["words"] if key(a).startswith(key(w))]) - 1)]) - t0; a = time.time()
    try: f = getattr({"drawn": drawn, "space": space}[m], fn)(float(t), d, cue); f = f[0] if isinstance(f, tuple) else f; im = finish(np.ascontiguousarray(f, np.float32), 5, .12, .012)
    except Exception: print(s); traceback.print_exc(limit=-2); continue
    b = time.time() - a; im = cv2.resize(im, (640, 360), interpolation=cv2.INTER_AREA)[..., ::-1].copy(); cv2.putText(im, f"{fn} {t}/{d:.0f}  {b:.1f}s", (8, 16), 0, .42, (90, 220, 255), 1, cv2.LINE_AA); R.append(im)
if R: R += [R[0] * 0] * (-len(R) % cols); cv2.imwrite(out, np.vstack([np.hstack(R[i:i + cols]) for i in range(0, len(R), cols)]), [cv2.IMWRITE_JPEG_QUALITY, 88])
