"""Puts the film together.   film.py sheet <shot|act|all> [frames per shot]   film.py render <first> <last> <out.mp4>   film.py plan"""
import sys, os, subprocess, time
from shots import *
import shots
def build():
    import act1
    for m in ("act2", "act3"):
        try: __import__(m)
        except ModuleNotFoundError as e:
            if e.name != m: raise
    finalise(getattr(shots, "TOTAL", cue.end(73) + 26)); return SHOTS
if __name__ == "__main__":
    build(); cmd = sys.argv[1]
    if cmd == "plan":
        for s in SHOTS: print(f"{s.a:7.2f} {s.b - s.a:6.2f}  {s.name:14s} {s.kind if s.x else 'cut'} {s.x}")
    if cmd == "sheet":
        want = sys.argv[2].split(","); n = int(sys.argv[3]) if len(sys.argv) > 3 else 3; ims = []; cols = int(sys.argv[4]) if len(sys.argv) > 4 else 3; tw_ = 1920 // cols
        for s in SHOTS:
            if s.name in want or want == ["all"]:
                for i in range(n):
                    T = s.a + s.x / 2 + (s.b - s.a - s.x / 2 - s.out / 2 - .1) * ((i + .5) / n if n < 6 else i / (n - 1)); t = time.time()
                    try: im = finish(frame(T), int(T * 24))
                    except FileNotFoundError as e: im = np.full((H, W, 3), 60, np.uint8); cv2.putText(im, f"{s.name}: {e}", (80, 540), 0, 2, (200, 200, 200), 3)
                    el = time.time() - t; im = cv2.resize(im, (tw_, tw_ * 9 // 16), interpolation=cv2.INTER_AREA); cv2.putText(im, f"{s.name} {T:.1f} {el:.1f}s", (6, 14), 0, .42, (120, 200, 120), 1, cv2.LINE_AA); ims.append(im)
        while len(ims) % cols: ims.append(np.zeros_like(ims[0]))
        cv2.imwrite(os.environ.get("SHEET", f"{WORK}/sheet.jpg"), np.vstack([np.hstack(ims[i:i + cols]) for i in range(0, len(ims), cols)])[..., ::-1], [1, 88])
    if cmd == "render":
        a, b, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
        p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-vf", "scale=out_color_matrix=bt709:out_range=tv", out + ".tmp.mp4"], stdin=subprocess.PIPE)
        for n in range(a, b): p.stdin.write(finish(frame(n / FPS), n).tobytes())
        p.stdin.close(); assert p.wait() == 0; os.replace(out + ".tmp.mp4", out)
