"""voice.py TAKES_DIR: choose the best take of each beat, open the pauses, set the pace, write build/voice/{id}.wav + .json.
Nothing is pitched or tuned. Silence is only ever added where the reader already stopped."""
import glob, json, math, os, re, sys
import numpy as np, soundfile as sf, parselmouth as pm, librosa
from parselmouth.praat import call
from narration import BEATS
SR = 48000; SRC = sys.argv[1]; F0 = float(os.environ.get("F0", 100)); RATE = float(os.environ.get("RATE", 158)); OVER = json.load(open("takes.json")) if os.path.exists("takes.json") else {}
GAP = {"...": 1.10, ".": .74, "?": .84, ",": .22, ":": .45}

def score(m, x=None):
    """lower is better: wrong words, wandering pitch, rushed or dragged delivery, dead air"""
    n = len(m["words"]); s = 6 * sum(max(1, len(a.split())) for a, b in m["bad"]); s += 1.3 * abs(12 * math.log2(max(m["f0"], 40) / F0)) ** 1.0 / 2; s += abs(m["wpm"] - 150) / 25 if n > 5 else 0; s += max(0, m["maxgap"] - 1.6) * 2; s += max(0, 1.6 - m["sd"]) * 1.2 if n > 5 else 0; s += max(0, m["sd"] - 4.6); return s

def rms_db(x, h=240): e = np.sqrt(np.maximum(np.convolve(x ** 2, np.ones(h) / h, "same"), 1e-12)); return 20 * np.log10(e)

def cut(x, sr, m):
    """stretch if asked, then widen gaps; returns audio at 48k and word times"""
    k = 1.0
    if RATE: r = m["wpm"]; k = float(np.clip(r / RATE, 1.0, 1.10)) if len(m["words"]) > 3 else 1.05
    if k > 1.015: x = call(pm.Sound(x, sr), "Lengthen (overlap-add)", 70, 260, k).values[0]
    w = [[a, b * k, c * k] for a, b, c in m["words"]]; x = librosa.resample(x.astype("float32"), orig_sr=sr, target_sr=SR, res_type="soxr_hq"); lv = rms_db(x); top = np.percentile(lv, 95); q = lv < top - 34
    on = np.argmax(~q); off = len(x) - np.argmax(~q[::-1]); s0 = max(0, on - int(.05 * SR)); e0 = min(len(x), off + int(.18 * SR)); out, pos, shift, W = [], s0, -s0 / SR, []; W.append([w[0][0], w[0][1] + shift, w[0][2] + shift])
    for a, b in zip(w, w[1:]):
        end = re.search(r"(\.\.\.|[.?,:])[\"']?$", a[0]); add = 0
        if end:
            want = GAP[end[1]]; i0, i1 = int((a[2] - .10) * SR), int((b[1] + .10) * SR); i0, i1 = max(pos, i0), min(len(x), max(i1, i0 + 10)); seg = lv[i0:i1]; best = (0, 0)
            for floor in (48, 40, 30):          # the deepest silence available, so a breath is never cut in half
                quiet = seg < top - floor; st = None
                for j, z in enumerate(list(quiet) + [False]):
                    if z and st is None: st = j
                    if not z and st is not None:
                        if j - st > best[1] - best[0]: best = (st, j)
                        st = None
                if best[1] - best[0] > .05 * SR: break
            loud = seg > top - 24; have = (best[1] - best[0]) / SR if best[1] <= best[0] else (len(loud) - loud.sum()) / SR
            if best[1] - best[0] < .03 * SR: have = 9
            if have > .05 and have < want:
                mid = i0 + (best[0] + best[1]) // 2; add = want - have; n = int(add * SR); f = min(int(.012 * SR), (best[1] - best[0]) // 2 - 1); L, R = x[pos:mid].copy(), None; L[-f:] *= np.linspace(1, .0, f); x[mid:mid + f] *= np.linspace(0, 1, f); out += [L, np.zeros(n, "float32")]; pos = mid
        shift += add; W.append([b[0], b[1] + shift, b[2] + shift])
    out.append(x[pos:e0].copy()); y = np.concatenate(out); quiet = rms_db(y) < top - 30
    for n in range(1, len(W)):          # a word after a pause begins where the sound does, not where the transcriber guessed
        if not re.search(r"[.?,:][\"']?$", W[n - 1][0]): continue
        i0, i1 = int(max(0, W[n - 1][1] + .08) * SR), int(W[n][2] * SR); st = None; last = None
        for j in range(i0, min(i1, len(y)), 48):
            if quiet[j]: st = j if st is None else st
            else:
                if st is not None and j - st > .22 * SR: last = j
                st = None
        if last: W[n][1] = last / SR; W[n - 1][2] = min(W[n - 1][2], W[n][1])
    f = int(.01 * SR); y[:f] *= np.linspace(0, 1, f); f = int(.08 * SR); y[-f:] *= np.linspace(1, 0, f); return y, [[a, round(max(0, b), 3), round(min(c, len(y) / SR), 3)] for a, b, c in W], k

if __name__ == "__main__":
    import pyloudnorm as pyln
    os.makedirs("build/voice", exist_ok=True); M = pyln.Meter(SR, block_size=.4); rep = []; tot = 0
    for i, text, pause in BEATS:
        c = []
        for j in sorted(glob.glob(f"{SRC}/{i}_*.json")):
            m = json.load(open(j)); tk = j.split("_")[-1][:-5]
            if " ".join(q[0] for q in m["words"]) == text: c.append((score(m) - (100 if OVER.get(i) == tk else 0), tk, m))
        if not c: rep.append((99, i, "MISSING")); continue
        s, tk, m = min(c, key=lambda q: q[0]); x, sr = sf.read(f"{SRC}/{i}_{tk}.wav"); y, w, k = cut(x, sr, m); z = np.concatenate([y, np.zeros(SR // 2, "float32")]); l = M.integrated_loudness(z); y = y * 10 ** ((-20 - l) / 20) if l > -70 else y
        # short lines read quieter in a room than long ones; keep a little of that
        y *= 10 ** (-(1.0 if len(w) <= 4 else 0) / 20); sf.write(f"build/voice/{i}.wav", y.astype("float32"), SR, subtype="PCM_24"); json.dump(dict(duration=len(y) / SR, words=w, take=tk), open(f"build/voice/{i}.json", "w")); tot += len(y) / SR; rep.append((s, i, f"{tk} score {s:.1f} f0 {m['f0']:.0f} sd {m['sd']:.1f} wpm {m['wpm']:.0f} x{k:.2f} {m['bad'] or ''}"))
    for r in sorted(rep, reverse=True)[:22]: print(r[1], r[2])
    n = sum(len(t.split()) for i, t, p in BEATS if os.path.exists(f"build/voice/{i}.json")); print(f"voice {tot / 60:.2f} min, {n / tot * 60 if tot else 0:.0f} wpm inside beats")
