"""Parallel renderer. Frames depend only on time, so the film is cut into ten-second pieces that can be made in any order (as in the first film).

usage: DOC_WORK=... JOBS=4 python render.py [start_s end_s]     finished pieces are kept, so an interrupted render resumes
       DOC_WORK=... python render.py --join                     checks that every piece is there, for finish.py
"""
import glob, os, subprocess, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../documentary/video")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from engine import W, H, FPS, WORK
CH = 240; SEG = f"{WORK}/seg"

def piece(k):
    import film
    out = f"{SEG}/{k:05d}.mkv"
    if os.path.exists(out): return k, 0.0
    a, b = k * CH, min((k + 1) * CH, int(film.TOTAL * FPS)); t = time.time()
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-threads", "1", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", out + ".part.mkv"], stdin=subprocess.PIPE)
    for i in range(a, b): p.stdin.write(film.frame(i).tobytes())
    p.stdin.close(); assert p.wait() == 0; os.replace(out + ".part.mkv", out); return k, time.time() - t

if __name__ == "__main__":
    os.makedirs(SEG, exist_ok=True)
    if "--join" in sys.argv:
        L = sorted(glob.glob(f"{SEG}/[0-9]*.mkv")); L = [x for x in L if ".part" not in x]; assert [int(os.path.basename(x)[:5]) for x in L] == list(range(len(L))), "pieces missing"
        open(f"{SEG}/list.txt", "w").write("".join(f"file '{x}'\n" for x in L)); print("listed", len(L), "pieces"); sys.exit()
    import json; from multiprocessing import get_context
    total = json.load(open(f"{WORK}/timeline.json"))["total"]; a, b = (float(sys.argv[1]), float(sys.argv[2])) if len(sys.argv) > 2 else (0, total); ks = list(range(int(a * FPS) // CH, -(-int(min(b, total) * FPS) // CH))); J = int(os.environ.get("JOBS", 4)); t0 = time.time(); n = 0
    with get_context("spawn").Pool(J, maxtasksperchild=12) as p:
        for k, dt in p.imap_unordered(piece, ks, chunksize=1):
            n += 1; el = time.time() - t0; print(f"piece {k} {dt:.0f}s  {n}/{len(ks)}  eta {el / n * (len(ks) - n) / 60:.1f} min", flush=True)
    print("RENDER DONE", round((time.time() - t0) / 60, 1), "min", flush=True)
