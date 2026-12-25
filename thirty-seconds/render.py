"""render.py [--from S --to S] [--jobs 4] [--fps 30]: draw every frame, ten seconds to a file, then join them.
Finished pieces are kept, so an interrupted render resumes. --redo A B throws away the pieces between two times."""
import argparse, json, math, os, subprocess, sys, time
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); SEG = os.path.join(HERE, "build", "seg"); N = 300

def piece(a):
    i, f0, f1, fps, crf = a; out = f"{SEG}/{i:04d}.mp4"
    if os.path.exists(out): return i, 0, 0
    import skia, film
    from engine import frame, W, H
    t = time.time(); tmp = out + ".part.mp4"
    p = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-an", "-threads", "1", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v", "libx264", "-preset", "fast", "-crf", str(crf), "-g", str(fps * 5), "-bf", "2", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-video_track_timescale", "30000", tmp], stdin=subprocess.PIPE)
    s = skia.Surface(W, H); c = s.getCanvas()
    for f in range(f0, f1): frame(c, f / fps, f); p.stdin.write(s.toarray(colorType=skia.kBGRA_8888_ColorType).tobytes())
    p.stdin.close(); assert p.wait() == 0; os.rename(tmp, out); return i, f1 - f0, time.time() - t

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--jobs", type=int, default=4); ap.add_argument("--fps", type=int, default=30); ap.add_argument("--crf", type=int, default=16); ap.add_argument("--redo", nargs=2, type=float, action="append", default=[]); ap.add_argument("--join", action="store_true"); a = ap.parse_args()
    os.makedirs(SEG, exist_ok=True); D = json.load(open(f"{HERE}/build/timeline.json"))["duration"]; F = round(D * a.fps); P = [(i, i * N, min(F, (i + 1) * N), a.fps, a.crf) for i in range(math.ceil(F / N))]
    for x, y in a.redo:
        for i, f0, f1, *_ in P:
            if f1 / a.fps > x and f0 / a.fps < y and os.path.exists(f"{SEG}/{i:04d}.mp4"): os.remove(f"{SEG}/{i:04d}.mp4")
    if not a.join:
        t = time.time(); done = 0
        with Pool(a.jobs, maxtasksperchild=6) as pool:
            for i, n, s in pool.imap_unordered(piece, P): done += 1; print(f"{done}/{len(P)} piece {i} {n} frames {s:.0f}s  elapsed {time.time() - t:.0f}s", flush=True)
    miss = [p[0] for p in P if not os.path.exists(f"{SEG}/{p[0]:04d}.mp4")]; assert not miss, miss
    open(f"{SEG}/list.txt", "w").write("".join(f"file '{SEG}/{p[0]:04d}.mp4'\n" for p in P)); subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"{SEG}/list.txt", "-c", "copy", f"{HERE}/build/picture.mp4"], check=True); print("joined", len(P), "pieces", F, "frames")
