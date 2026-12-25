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
        if tok.endswith("..."): want = 1.45
        elif tok[-1] in ".?!": want = rng.uniform(.74, 1.05)
        elif tok[-1] in ":": want = .50
        elif tok[-1] in ",": want = rng.uniform(.24, .36)
        if not want: continue
        c = [g for g in gaps if g[0] / sr < nx[1] + .16 and g[1] / sr > w[2] - .22]
        if c:
            g = max(c, key=lambda g: g[1] - g[0]); have = (g[1] - g[0]) / sr
            if have < want: ins.append(((g[0] + g[1]) // 2, int((want - have) * sr)))
        elif want > .5: ins.append((int((w[2] + nx[1]) / 2 * sr), int(want * .7 * sr)))
    out = []; p = 0; tone = np.random.default_rng(1).normal(0, 1, sr * 2); tone = np.convolve(tone, np.ones(24) / 24, "same"); lvl = np.sqrt(np.mean(np.concatenate([y[a:b] for a, b in gaps]) ** 2)) if gaps else 1e-4
    for at, n in sorted(ins):
        f = int(.008 * sr); a = y[p:at].copy(); a[-f:] *= np.linspace(1, .6, f) if len(a) > f else 1; out += [a, tone[:n] / tone.std() * lvl]; p = at
    return np.concatenate(out + [y[p:]])
CHAIN = "highpass=f=68,equalizer=f=125:t=q:w=0.9:g=2.0,equalizer=f=340:t=q:w=1.1:g=-2.2,equalizer=f=3600:t=q:w=1.0:g=1.6,highshelf=f=9500:g=1.8,deesser=i=0.25:m=0.4:f=0.5,acompressor=threshold=-24dB:ratio=2.4:attack=14:release=180:makeup=2,alimiter=limit=0.89"
def master(src, dst, tempo): subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af", f"aresample={SR},rubberband=tempo={tempo}:pitchq=quality:formant=preserved," + CHAIN, "-ar", str(SR), "-ac", "1", dst], check=True)
def build(take_dir, tempo=.95, order=None):
    from faster_whisper import WhisperModel
    M = WhisperModel(f"{WORK}/models/whisper", device="cpu", compute_type="int8", cpu_threads=4); os.makedirs(f"{WORK}/voice", exist_ok=True); rng = np.random.default_rng(2); cur = LEAD; TL = {}; clips = []; bad = []
    for sid, txt, pause in SCRIPT:
        p = f"{take_dir}/{sid}.wav"
        if not os.path.exists(p): print("missing", sid); continue
        y, sr = sf.read(p); y = trim(y.astype(np.float32), sr); tmp = f"{WORK}/voice/{sid}_a.wav"; sf.write(tmp, y, sr); ws = words(M, tmp); y = pace(y, sr, ws, txt, rng); sf.write(tmp, y, sr); out = f"{WORK}/voice/{sid}.wav"; master(tmp, out, tempo); z, _ = sf.read(out)
        rms = np.sqrt(np.mean(z[np.abs(z) > .01] ** 2)); z = z * min(1.6, .105 / rms); sf.write(out, z, SR); ws = words(M, out); d = len(z) / SR
        TL[sid] = dict(start=round(cur, 3), end=round(cur + d, 3), text=txt, words=[[w[0], round(w[1] + cur, 3), round(w[2] + cur, 3), round(w[3], 2)] for w in ws]); clips.append((cur, out)); cur += d + pause
    json.dump(dict(seg=TL, end=cur, clips=clips), open(f"{WORK}/timeline.json", "w"), indent=0); print("runtime to last word %.1f min" % (cur / 60)); return TL
if __name__ == "__main__": build(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else .95)
