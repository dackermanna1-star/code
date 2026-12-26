"""Draws the film. Picture first in parallel chunks, then sound, then mux.
  python render.py sheet OUT.jpg [t0 t1 step | t t t ...]   contact sheet of chosen moments
  python render.py video OUT.mp4 [t0 t1] [--jobs 4] [--mix mix.wav] [--crf 17]
  python render.py inbetween                                clay key frames to 24 fps by optical flow"""
import sys, os, glob, subprocess, math, time, numpy as np, cv2
WORK = os.environ.get("FILM_WORK", "/home/user/work"); FPS = 24; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
def frame(n, fin=True):
    import scenes, engine, skia
    global _sf
    try: _sf
    except NameError: _sf = skia.Surface(engine.W, engine.H)
    scenes.draw(_sf.getCanvas(), n / FPS); a = _sf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType); return engine.finish(a, n) if fin else a[..., :3]
def chunk(a, b, dst, crf):
    cv2.setNumThreads(1); p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1920x1080", "-r", str(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-tune", "grain" if crf < 0 else "film", "-crf", str(abs(crf)), "-threads", "1", "-g", "48", "-bf", "2", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", dst + ".part.mp4"], stdin=subprocess.PIPE)
    for n in range(a, b): p.stdin.write(frame(n).tobytes())
    p.stdin.close(); assert p.wait() == 0; os.replace(dst + ".part.mp4", dst)
def video(out, t0=None, t1=None, jobs=4, mix=None, crf=17, size=240):
    import scenes; a = int((t0 or 0) * FPS); b = int((t1 or scenes.TOTAL) * FPS); d = out + ".d"; os.makedirs(d, exist_ok=True); todo = [(i, min(b, i + size), f"{d}/{i:06d}.mp4") for i in range(a, b, size)]; run = []; t = time.time(); left = [q for q in todo if not os.path.exists(q[2])]; N = len(left)
    while left or run:
        while left and len(run) < jobs: x, y, f = left.pop(0); run.append((subprocess.Popen([sys.executable, __file__, "chunk", str(x), str(y), f, str(crf)]), f))
        for q in run[:]:
            if q[0].poll() is not None:
                run.remove(q); print(os.path.basename(q[1]), "ok" if q[0].returncode == 0 else "FAILED", "%d/%d %.0fs" % (N - len(left) - len(run), N, time.time() - t), flush=True)
        time.sleep(.2)
    assert all(os.path.exists(f) for *_, f in todo), "missing chunks"; open(f"{d}/list.txt", "w").write("".join(f"file '{os.path.abspath(f)}'\n" for *_, f in todo)); cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{d}/list.txt"]
    if mix: cmd += ["-ss", str(a / FPS), "-t", str((b - a) / FPS), "-i", mix, "-af", "acompressor=threshold=-13dB:ratio=2:attack=6:release=140:makeup=1,volume=3.2dB,alimiter=limit=0.84:level=false:attack=4:release=80", "-c:a", "aac", "-b:a", "320k", "-map", "0:v", "-map", "1:a"]
    subprocess.run(cmd + ["-c:v", "copy", "-movflags", "+faststart", out], check=True); print("wrote", out, os.path.getsize(out) >> 20, "MB")
def sheet(out, ts, cols=5, w=480):
    h = w * 9 // 16; ims = []
    for t in ts: im = cv2.resize(frame(int(t * FPS)), (w, h), interpolation=cv2.INTER_AREA)[..., ::-1].copy(); cv2.putText(im, "%.1f" % t, (6, 16), 0, .45, (90, 220, 255), 1, cv2.LINE_AA); ims.append(im)
    while len(ims) % cols: ims.append(np.zeros_like(ims[0]))
    cv2.imwrite(out, np.vstack([np.hstack(ims[i:i + cols]) for i in range(0, len(ims), cols)]), [1, 88])
def inbetween(only=None):
    """Keep the hand-posed frames (numbered at 12 fps, any spacing) and synthesise the 24 fps frames between them."""
    import json
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); cv2.setNumThreads(2)
    for s in sorted(glob.glob(f"{WORK}/clay/*/")):
        F = sorted(glob.glob(s + "[0-9]*.jpg")); name = s.split("/")[-2]; done = s + "i/done.json"
        if not F or (only and name not in only) or (os.path.exists(done) and json.load(open(done)) == len(F)): continue
        os.makedirs(s + "i", exist_ok=True); p = None
        for f in F:
            n = 2 * int(os.path.basename(f)[:-4]); q = cv2.imread(f); g = cv2.cvtColor(q, cv2.COLOR_BGR2GRAY); h, w = g.shape; g = cv2.createCLAHE(3.0, (8, 8)).apply(g)
            if p is None: yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); first = n
            else:
                f1, f2 = dis.calc(p[1], g, None), dis.calc(g, p[1], None); K = n - p[2]
                for k in range(1, K): u = k / K; A = cv2.remap(p[0], xx - u * f1[..., 0], yy - u * f1[..., 1], 1, borderMode=1).astype(np.float32); B = cv2.remap(q, xx - (1 - u) * f2[..., 0], yy - (1 - u) * f2[..., 1], 1, borderMode=1).astype(np.float32); cv2.imwrite(s + "i/%05d.jpg" % (p[2] + k), (A * (1 - u) + B * u).astype(np.uint8), [1, 95])
            cv2.imwrite(s + "i/%05d.jpg" % n, q, [1, 95]); p = (q, g, n)
        json.dump(len(F), open(done, "w")); print(name, len(F), "->", p[2] + 1, flush=True)
def dissolve(shot, a, b, first, last):
    """Two renders of the same camera move, one state each, melted together over 24 fps frames a..b."""
    import scenes; d = f"{WORK}/clay/"
    for n in range(a, b + 1):
        k = scenes.ss(n, a, b); x, y = (cv2.imread(f"{d}{shot}_{q}/i/{n:05d}.jpg").astype(np.float32) for q in (first, last)); cv2.imwrite(f"{d}{shot}/i/{n:05d}.jpg", (x * (1 - k) + y * k).astype(np.uint8), [1, 95])
if __name__ == "__main__":
    k, a = sys.argv[1], sys.argv[2:]; opt = {}
    for o in ("--jobs", "--mix", "--crf"):
        if o in a: i = a.index(o); opt[o[2:]] = a[i + 1] if o == "--mix" else int(a[i + 1]); del a[i:i + 2]
    if k == "chunk": chunk(int(a[0]), int(a[1]), a[2], int(a[3]))
    elif k == "video": video(a[0], *(float(q) for q in a[1:3]), **opt)
    elif k == "sheet": v = [float(q) for q in a[1:]]; sheet(a[0], list(np.arange(v[0], v[1], v[2])) if len(v) == 3 and v[2] < v[0] + 1e9 and v[2] < v[1] - v[0] else v)
    elif k == "inbetween": inbetween(a or None)
    elif k == "dissolve": dissolve("sit", 108, 128, "stand", "seat"); dissolve("rise", 60, 84, "seat", "stand")
