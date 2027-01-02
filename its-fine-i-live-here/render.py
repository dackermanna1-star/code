"""
Composite the film. Every picture change is a hard swap: no tweening, no camera moves.
The only things that move inside a held drawing are her mouth (drawn variants, on twos) and a blink.
"""
import json, os, subprocess, sys
import numpy as np, cv2, soundfile as sf

W, H, FPS = 1920, 1080, 24
ART = os.environ.get("ART", "art")
rng = np.random.default_rng(7)

def load(p):
    im = cv2.imread(p, cv2.IMREAD_UNCHANGED)
    if im is None: raise FileNotFoundError(p)
    return im

# ── paper ────────────────────────────────────────────────────────────────
def paper():
    """Tooth of the sheet: multiplied over everything so plates and figure share one surface."""
    n = rng.normal(0, 1, (H, W)).astype(np.float32)
    fine = cv2.GaussianBlur(n, (0, 0), .8); mid = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 2.2)
    fine /= fine.std(); mid /= mid.std()
    cloud = cv2.resize(rng.normal(0, 1, (9, 16)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); r = np.hypot((x-W/2)/(W/2), (y-H/2)/(H/2))
    vig = 1 - .16*np.clip(r-.55, 0, 1)**1.6
    return np.clip((1 + .011*fine + .012*mid + .006*cloud) * vig, 0, 1.08)[..., None].astype(np.float32)

# ── backdrops & plates ───────────────────────────────────────────────────
_bg = {}
def backdrop(name):
    if name not in _bg:
        im = load(f"{ART}/bg/{name}.png")[..., :3].astype(np.float32)
        im = cv2.GaussianBlur(im, (0, 0), 1.6)
        paperc = np.array([222, 232, 238], np.float32)
        _bg[name] = im*.70 + paperc*.30          # knock the set back so she reads first
    return _bg[name]

def plate(name): return load(f"{ART}/plates/{name}.png")[..., :3].astype(np.float32)

# ── figure ───────────────────────────────────────────────────────────────
class Pose:
    def __init__(s, name):
        s.meta = json.load(open(f"{ART}/poses/{name}.json"))
        s.states = {}
        for k in s.meta["states"]:
            f = load(f"{ART}/poses/{name}.{k}.png").astype(np.float32); s.states[k] = (f[..., :3], f[..., 3:]/255)
_poses = {}
def pose(n):
    if n not in _poses: _poses[n] = Pose(n)
    return _poses[n]

def compose(bgname, pname, state, side):
    p = pose(pname); rgb, a = p.states.get(state) or p.states["drawn"]
    out = backdrop(bgname).copy(); h, w = a.shape[:2]
    x = int(W*side - p.meta["cx"]); y = H - h + p.meta.get("dy", 0)
    # soft contact shadow so the cut-out sits on the page like a pasted paper figure
    sh = np.zeros((H, W), np.float32)
    def paste(dst, src, x, y):
        x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x+w), min(H, y+h)
        dst[y0:y1, x0:x1] = src[y0-y:y1-y, x0-x:x1-x]; return (slice(y0, y1), slice(x0, x1)), (slice(y0-y, y1-y), slice(x0-x, x1-x))
    paste(sh, a[..., 0], x+10, min(H-1, y+12)); sh = cv2.GaussianBlur(sh, (0, 0), 11)[..., None]*.42
    out *= 1-sh
    d, s_ = (lambda x0, y0, x1, y1: ((slice(y0, y1), slice(x0, x1)), (slice(y0-y, y1-y), slice(x0-x, x1-x))))(max(0, x), max(0, y), min(W, x+w), min(H, y+h))
    out[d] = out[d]*(1-a[s_]) + rgb[s_]*a[s_]
    return out

# ── mouth & blink tracks ─────────────────────────────────────────────────
def mouth_track(wav, nframes):
    """closed / mid / open per frame, held on twos, from the loudness of the voice."""
    a, sr = sf.read(wav, dtype="float32"); hop = sr//FPS
    a = np.pad(a, (0, max(0, nframes*hop-len(a))))
    e = np.sqrt((a[:nframes*hop].reshape(nframes, hop)**2).mean(1)); db = 20*np.log10(e+1e-6)
    ref = np.percentile(db[db > -45], 90); lv = np.zeros(nframes, int)
    lv[db > ref-22] = 1; lv[db > ref-5.5] = 2
    out = lv.copy()
    for i in range(0, nframes, 2): out[i:i+2] = lv[min(i, nframes-1):i+2].max()
    run = 0                                        # never hang on one shape through a long vowel
    for i in range(2, nframes, 2):
        run = run+1 if out[i] == out[i-1] and out[i] > 0 else 0
        if run >= 3: out[i:i+2] = 1 if out[i] == 2 else 0; run = 0
    return out

def blink_track(nframes):
    out = np.zeros(nframes, bool); t = 40
    while t < nframes: out[t:t+3] = True; t += int(rng.uniform(2.6, 5.4)*FPS)
    return out

SIDE = {"corner": .60, "apartment": .42, "platform": .58, "evening": .40, "avenue": .60, "mural": .42, "night": .40, "street_noise": .58, "rooftop": .42}

def main(timeline, wav, out, t0=0, t1=None, crf="19"):
    tl = json.load(open(timeline)); V = tl["visual"]; N = int(round(tl["duration"]*FPS))
    mouth, blink = mouth_track(wav, N), blink_track(N); grain = paper()
    starts = [int(round(v["t"]*FPS)) for v in V]
    a, b = int(t0*FPS), min(N, int((t1 or tl["duration"])*FPS))
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-ss", str(a/FPS), "-t", str((b-a)/FPS), "-i", wav, "-c:v", "libx264", "-preset", "medium", "-tune", "stillimage", "-crf", crf, "-pix_fmt", "yuv420p",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-vf", "scale=out_color_matrix=bt709:out_range=tv",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    last, buf, cache = None, None, {}
    for f in range(a, b):
        i = int(np.searchsorted(starts, f, side="right")-1); v = V[max(0, i)]
        if v["kind"] == "h":
            m = ("closed", "drawn", "open")[mouth[f]]
            st = pose(v["name"]).meta["states"]
            if blink[f] and "blink" in st and f-starts[i] > 6: m = "blink"
            elif pose(v["name"]).meta.get("still"): m = "drawn"
            key = (v["name"], v["bg"], m if m in st else "drawn")
        else: key = (v["name"], i if v["name"] in () else 0)
        if key != last:
            if key not in cache:
                if len(cache) > 90: cache.pop(next(iter(cache)))
                im = compose(v["bg"], v["name"], key[2], SIDE[v["bg"]]) if v["kind"] == "h" else plate(v["name"])
                cache[key] = np.clip(im*grain, 0, 255).astype(np.uint8).tobytes()
            buf, last = cache[key], key
        ff.stdin.write(buf)
    ff.stdin.close(); ff.wait(); print("wrote", out, (b-a)/FPS, "s")

if __name__ == "__main__":
    a = sys.argv[1:]; main(a[0], a[1], a[2], *(float(x) for x in a[3:5]))
