"""Renders the film in parallel. usage: render.py [--fps 30] [--h 1080] [--workers 4] [--a T0 --b T1] [--crf 16]
The timeline is cut into short chunks; finished chunks are kept in build/v_*/ so an interrupted render resumes."""
import sys, os, time, argparse, subprocess, multiprocessing as mp
ap = argparse.ArgumentParser(); ap.add_argument("--fps", type=int, default=30); ap.add_argument("--h", type=int, default=1080); ap.add_argument("--workers", type=int, default=4); ap.add_argument("--a", type=float, default=0); ap.add_argument("--b", type=float, default=None); ap.add_argument("--crf", type=int, default=15); ap.add_argument("--preset", default="medium"); ap.add_argument("--chunk", type=int, default=240)
O = ap.parse_args(); ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from timeline import T
W_, H_ = O.h * 16 // 9, O.h; D = f"{ROOT}/build/v_{O.h}p{O.fps}"; os.makedirs(D, exist_ok=True); F0, F1 = int(O.a * O.fps), int((O.b or T.dur) * O.fps)
def work(q, wid):
    os.environ["NUMBA_NUM_THREADS"] = "1"; os.environ["OMP_NUM_THREADS"] = "1"; import cv2; cv2.setNumThreads(1); from engine import Canvas, finish; import scenes; scenes.load(); cv = Canvas(W_, H_)
    while True:
        k = q.get()
        if k is None: return
        out = f"{D}/{k:05d}.mp4"; tmp = out + ".part.mp4"; t0 = time.time(); n = min(O.chunk, F1 - k)
        p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W_}x{H_}", "-r", str(O.fps), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", O.preset, "-crf", str(O.crf), "-threads", "1", "-tune", "film", "-x264-params", f"keyint={O.fps*4}:aq-mode=3:aq-strength=1.0:deblock=0,0", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", tmp], stdin=subprocess.PIPE)
        for f in range(k, k + n): c = cv.begin(); scenes.draw(c, f / O.fps); p.stdin.write(finish(cv.arr, f).tobytes())
        p.stdin.close()
        if p.wait(): raise SystemExit(f"encoder failed on {k}")
        os.replace(tmp, out); print(f"w{wid} {k/O.fps:7.1f}s {n} frames {(time.time()-t0)/n*1000:.0f} ms/frame", flush=True)
if __name__ == "__main__":
    t0 = time.time(); ks = list(range(F0, F1, O.chunk)); todo = [k for k in ks if not os.path.exists(f"{D}/{k:05d}.mp4")]; print(len(todo), "of", len(ks), "chunks to do", flush=True); q = mp.Queue()
    for k in todo: q.put(k)
    for _ in range(O.workers): q.put(None)
    ps = [mp.get_context("spawn").Process(target=work, args=(q, i)) for i in range(O.workers)] if False else [mp.Process(target=work, args=(q, i)) for i in range(O.workers)]
    [p.start() for p in ps]; [p.join() for p in ps]
    if any(p.exitcode for p in ps): raise SystemExit("a worker failed")
    open(f"{D}/list.txt", "w").write("".join(f"file '{k:05d}.mp4'\n" for k in ks)); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-i", f"{D}/list.txt", "-c", "copy", f"{ROOT}/build/video_{O.h}p{O.fps}.mp4"], check=True); print(f"video done in {(time.time()-t0)/60:.1f} min", flush=True)
