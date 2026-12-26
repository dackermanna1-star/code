"""Stills for checking. preview.py OUT.jpg COLS shot[:fraction] ... | @seconds ... ; or --drawn OUT.jpg COLS module.scene:seconds:length:passage ... for scenes on their own."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film; from film import *
out, cols, sel = sys.argv[1], int(sys.argv[2]), sys.argv[3:]; T = []
for s in sel:
    if s[0] == "@": T.append((s, float(s[1:]))); continue
    n, _, fr = s.partition(":"); h = [x for x in SHOTS if x["name"] == n]; assert h, n; x = h[0]; T += [(f"{n} {q:.2f}", x["start"] + (x["end"] - x["start"]) * q) for q in ([float(fr)] if fr else [.15, .5, .85])]
R = []
for n, t in T:
    a = time.time(); f = film.frame(int(t * FPS)); im = cv2.resize(f, (640, 360), interpolation=cv2.INTER_AREA)[..., ::-1].copy(); cv2.putText(im, f"{n}  {t:.0f}s  {time.time() - a:.1f}s", (8, 16), 0, .42, (90, 220, 255), 1, cv2.LINE_AA); R.append(im)
R += [R[0] * 0] * (-len(R) % cols); cv2.imwrite(out, np.vstack([np.hstack(R[i:i + cols]) for i in range(0, len(R), cols)]), [cv2.IMWRITE_JPEG_QUALITY, 88])
