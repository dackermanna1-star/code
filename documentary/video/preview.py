"""Stills for checking. preview.py OUT.jpg COLS [shot[:fraction] ... | @seconds ...]; with no names, every shot at three moments."""
import sys, time, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import film; from film import *
out, cols, sel = sys.argv[1], int(sys.argv[2]), sys.argv[3:]; J = []
names = {s["name"]: s for s in film.SHOTS}
for a in sel or [s["name"] for s in film.SHOTS]:
    if a.startswith("@"): J.append((a, float(a[1:]))); continue
    n, _, fr = a.partition(":"); s = names[n]
    for q in ([float(fr)] if fr else [.2, .55, .9]): J.append((f"{n}:{q}", s["start"] + (s["end"] - s["start"]) * q))
def one(j):
    n, t = j; t0 = time.time()
    try: im = film.frame(int(t * FPS))
    except Exception as e:
        import traceback; traceback.print_exc(); print("FAIL", n, e, flush=True); im = np.zeros((H, W, 3), np.uint8)
    dt = time.time() - t0; w = 1920 // cols; im = cv2.resize(im, (w, int(w * 9 / 16)), interpolation=cv2.INTER_AREA)[..., ::-1].copy(); cv2.putText(im, f"{n} {t:.0f}s {dt:.1f}", (5, 13), 0, .38, (90, 255, 255), 1); return im
if __name__ == "__main__":
    from multiprocessing import Pool
    with Pool(int(os.environ.get("JOBS", 3))) as p: T_ = p.map(one, J, chunksize=1)
    while len(T_) % cols: T_.append(np.zeros_like(T_[0]))
    cv2.imwrite(out, np.vstack([np.hstack(T_[i:i + cols]) for i in range(0, len(T_), cols)]), [1, 86])
