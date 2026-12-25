"""Turns raw narration takes into the paced, mastered voice track and timeline.json."""
import sys, os, json, re, subprocess, numpy as np, soundfile as sf, librosa
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..")); from script import SCRIPT
WORK = os.environ.get("FILM_WORK", "/home/user/work"); T = f"{WORK}/tts"; SR = 48000
LEAD = 5.2                                    # seconds of picture and wind before the first word
_n = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
def words(model, path):
    y, _ = librosa.load(path, sr=16000); seg, _ = model.transcribe(y, language="en", word_timestamps=True, beam_size=5, condition_on_previous_text=False); return [[w.word.strip(), w.start, w.end, w.probability] for s in seg for w in s.words]
def trim(y, sr):
    r = librosa.feature.rms(y=y, frame_length=1024, hop_length=256)[0]; on = np.where(r > r.max() * .018)[0]; return y[max(0, on[0] * 256 - int(.14 * sr)):min(len(y), on[-1] * 256 + int(.22 * sr))]
def quiet_gaps(y, sr, mn=.10):
    h = 240; r = librosa.feature.rms(y=y, frame_length=960, hop_length=h)[0]; q = r < np.percentile(r, 95) * .055; out = []; i = 0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]: j += 1
            if (j - i) * h / sr >= mn: out.append((i * h, j * h))
            i = j
        else: i += 1
    return out
def pace(y, sr, ws, txt, rng):
    """Let sentences land: stretch the silences that follow full stops and commas."""
    toks = txt.split(); gaps = quiet_gaps(y, sr); ins = []; k = 0
    for w, nx in zip(ws, ws[1:]):
        for g in range(k, min(k + 4, len(toks))):
            if _n(toks[g])[:3] == _n(w[0])[:3]: k = g + 1; tok = toks[g]; break
        else: tok = w[0]
        want = 0
        if tok.endswith("..."): want = 1.15
        elif tok[-1] in ".?!": want = rng.uniform(.62, .95)
        elif tok[-1] in ":": want = .50
        elif tok[-1] in ",": want = rng.uniform(.24, .36)
        if not want: continue
        c = [g for g in gaps if g[0] / sr < nx[1] + .16 and g[1] / sr > w[2] - .22]
        if c:
            g = max(c, key=lambda g: g[1] - g[0]); have = (g[1] - g[0]) / sr
            if have < want: ins.append(((g[0] + g[1]) // 2, int((want - have) * sr)))
        elif want > .5: ins.append((int((w[2] + nx[1]) / 2 * sr), int(want * .7 * sr)))
    # Longer pauses are made from the recording's own quiet, cut at its quietest point. The speech itself is never stretched.
    if not ins: return y
    G = sorted(gaps, key=lambda g: g[0] - g[1])[:4]; tone = np.concatenate([y[a + int(.03 * sr):b - int(.03 * sr)] for a, b in G]) if G else np.zeros(sr, np.float32); tone = np.concatenate([tone, tone[::-1]]); out = []; p = 0; x = int(.012 * sr)
    for at, n in sorted(ins):
        h = int(.01 * sr); r = [float(np.mean(y[q:q + h] ** 2)) for q in range(max(p, at - 8 * h), at + 8 * h, h)]; at = max(p, at - 8 * h) + int(np.argmin(r)) * h + h // 2
        k = int(rng.integers(0, max(1, len(tone) - 1))); t = np.resize(np.roll(tone, -k), n + 2 * x).copy(); w = np.linspace(0, 1, x, dtype=np.float32); a = y[p:at].copy(); t[:x] *= w; t[-x:] *= w[::-1]
        if len(a) > x: t[:x] += a[-x:] * w[::-1]; a = a[:-x]
        z = y[at:at + x] * w; t[-x:] += z; out += [a, t]; p = at + x
    return np.concatenate(out + [y[p:]])
CHAIN = "highpass=f=60,equalizer=f=120:t=q:w=0.8:g=1.5,equalizer=f=320:t=q:w=1.0:g=-1.2,equalizer=f=7200:t=q:w=1.6:g=-1.5,acompressor=threshold=-22dB:ratio=1.8:attack=25:release=260:makeup=1.6,alimiter=limit=0.89:level=false"
def master(src, dst): subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af", f"aresample={SR}," + CHAIN, "-ar", str(SR), "-ac", "1", dst], check=True)
import difflib
GROUPS = [g.split() for g in ("a06 a07", "b06 b07", "d02 d03", "e01 e02", "e03 e04", "e11 e12", "f07 f08", "g11 g12", "h06 h07", "h08 h09")]     # recorded in one breath, cut apart here
def alike(ws, txt): a = [_n(w[0]) for w in ws]; b = [_n(w) for w in txt.split()]; return difflib.SequenceMatcher(None, [w for w in a if w], [w for w in b if w]).ratio()
def cut(y, sr, ws, ta, tb):
    a, b = [_n(w) for w in ta.split() if _n(w)], [_n(w) for w in tb.split() if _n(w)]; best = max(range(1, len(ws)), key=lambda k: sum(_n(ws[k + j][0]) == b[j] for j in range(min(3, len(b), len(ws) - k))) - .04 * abs(k - len(a)))
    lo, hi = int((ws[best - 1][2] - .05) * sr), int((ws[best][1] + .06) * sr); hi = max(hi, lo + int(.1 * sr)); h = int(.02 * sr); q = min(range(lo, hi, h), key=lambda p: float(np.mean(y[p:p + h * 2] ** 2))); return y[:q + h], y[q + h:]
def check(files):
    """Does each recording say what the script says?"""
    from faster_whisper import WhisperModel
    M = WhisperModel(f"{WORK}/models/whisper", device="cpu", compute_type="int8", cpu_threads=2); T = {i: t for i, t, _ in SCRIPT}; bad = []
    for f in files:
        k = os.path.basename(f)[:-4]; txt = " ".join(T[q] for q in k.split("+")); ws = words(M, f); r = alike(ws, txt); d = sf.info(f).duration; wpm = len(txt.split()) / d * 60; flag = r < .9 or wpm > 210 or wpm < 85
        if flag: bad.append(k)
        print("%-9s %.2f %5.1fs %3.0fwpm%s" % (k, r, d, wpm, "  <<< " + " ".join(w[0] for w in ws) if flag else ""), flush=True)
    print("CHECK", ",".join(bad) or "all good"); return bad
def build(take_dir):
    from faster_whisper import WhisperModel
    M = WhisperModel(f"{WORK}/models/whisper", device="cpu", compute_type="int8", cpu_threads=4); os.makedirs(f"{WORK}/voice", exist_ok=True); rng = np.random.default_rng(2); cur = LEAD; TL = {}; clips = []; T = {i: t for i, t, _ in SCRIPT}; raw = {}
    for g in GROUPS:
        p = f"{take_dir}/{'+'.join(g)}.wav"
        if os.path.exists(p): y, sr = sf.read(p, dtype="float32"); tmp = f"{WORK}/voice/_g.wav"; sf.write(tmp, y, sr); raw[g[0]], raw[g[1]] = [(z, sr) for z in cut(y, sr, words(M, tmp), T[g[0]], T[g[1]])]
    for sid, txt, pause in SCRIPT:
        if sid not in raw and not os.path.exists(f"{take_dir}/{sid}.wav"): print("missing", sid); continue
        y, sr = raw[sid] if sid in raw else sf.read(f"{take_dir}/{sid}.wav", dtype="float32"); y = trim(y, sr); tmp = f"{WORK}/voice/{sid}_a.wav"; sf.write(tmp, y, sr); ws = words(M, tmp); y = pace(y, sr, ws, txt, rng); sf.write(tmp, y, sr); out = f"{WORK}/voice/{sid}.wav"; master(tmp, out); z, _ = sf.read(out)
        rms = np.sqrt(np.mean(z[np.abs(z) > .01] ** 2)); z = z * min(2.0, .105 / rms); z = np.clip(z, -.95, .95); sf.write(out, z, SR); ws = words(M, out); d = len(z) / SR; r = alike(ws, txt)
        if r < .85: print("differs", sid, "%.2f" % r, " ".join(w[0] for w in ws))
        TL[sid] = dict(start=round(cur, 3), end=round(cur + d, 3), text=txt, words=[[w[0], round(w[1] + cur, 3), round(w[2] + cur, 3), round(w[3], 2)] for w in ws]); clips.append((cur, out)); cur += d + pause
    json.dump(dict(seg=TL, end=cur, clips=clips), open(f"{WORK}/timeline.json", "w"), indent=0); print("runtime to last word %.1f min" % (cur / 60)); return TL
if __name__ == "__main__":
    if sys.argv[1] == "check": check(sys.argv[2:])
    else: build(sys.argv[1])
