"""Narrator A2.   python narrate.py script.txt narration      ->  narration.wav, narration.mp3, narration.json (timings)

script.txt is plain text. A blank line starts a new passage (1.6 s of silence between passages).
A line such as [pause 4] sets the silence after the passage above it, in seconds.
Options: --takes 3 (recordings per passage, best one is kept)   --seed 31   --only 3,7 (record these passages again)
"""
import argparse, difflib, hashlib, json, os, re, subprocess, sys, time
import librosa, numpy as np, soundfile as sf, torch

HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000
VOICE = f"{HERE}/voice-A2.wav"
# Exactly what is said in voice-A2.wav. The model needs it word for word, dots and commas included. Do not edit.
VOICE_TEXT = ("Two women were sent out, to fetch something for him... And on the way there, they stopped. They sat down, on a stile, by the side of the road... "
              "There was no reason to hurry, they agreed. The child would be dead before they could get back. The child... was Isaac Newton. "
              "And I keep thinking about those two women. Because, they weren't being cruel. They were just being... reasonable.")
MASTER = ("highpass=f=60,equalizer=f=120:t=q:w=0.8:g=1.5,equalizer=f=320:t=q:w=1.0:g=-1.2,equalizer=f=7200:t=q:w=1.6:g=-1.5,"
          "acompressor=threshold=-22dB:ratio=1.8:attack=25:release=260:makeup=1.6,alimiter=limit=0.89:level=false")


# ---------------------------------------------------------------- downloads
VOICE_MODEL = {
    "config.json": "b4f01752d15a488abde3e1ab44723ae4f4b9e68a4037257b098b3737893cc1f9",
    "generation_config.json": "f1b90b4513f3b34c62851049e2492d7b4c5940daf1276f89c82b8ef04127f3aa",
    "merges.txt": "599bab54075088774b1733fde865d5bd747cbcc7a547c5bc12610e874e26f5e3",
    "model.safetensors": "38fc7fc51c5e776e840414b6fd443962e9411b9654888fd7913e4da643cb857c",
    "preprocessor_config.json": "efdde1022ea9d76928bf7a9cd53139138f5ba2e466e837f08f6105ab1af1c119",
    "tokenizer_config.json": "dc3c31c3bdaedd5016382bb3cbe07323026775ad51f5a4fb564505992ae4a670",
    "vocab.json": "ca10d7e9fb3ed18575dd1e277a2579c16d108e32f27439684afa0e10b1440910",
    "speech_tokenizer/config.json": "ee65bb901c876664ab8707c487157aa1a6ee57c65969b28fb5ec9dc211e68167",
    "speech_tokenizer/configuration.json": "6bc26d64eb5024b4d1dab5a52371958b429256d6c9d59787f1f5294a54e0cebd",
    "speech_tokenizer/model.safetensors": "836b7b357f5ea43e889936a3709af68dfe3751881acefe4ecf0dbd30ba571258",
    "speech_tokenizer/preprocessor_config.json": "fcb3805e597e786d4067706e602f6688524640f8d3396790e2e09b5942fcbdfb",
}
LISTENER_MODEL = {
    "config.json": "666a9605530ac1f61fa8177f3702b4dacec9966749e42610839fcc32661d5fae",
    "model.bin": "62b2a45b05ee59acb4a5341b33ee35e041395d378d418a18acfe4c9e768ee37a",
    "tokenizer.json": "929c5252409436dce1b38a75d1abbcb5e132d170d8e324e4e04ed915fa2d22df",
    "vocabulary.txt": "ff77588746d3a2595d32ab5b69ffd7b95ce2441ac57533cb66fc3eb575a115cf",
}
ACCENT_MODEL = {
    "model.safetensors": "108d51f3becd80a4eb89ec97b55c5e9847cdefccce903a139db23a4965486085",
}

def fetch(repo, files, sources):
    """Plain file downloads that resume, try a second site, and are checked. Hugging Face's own tool is often refused on shared cloud machines."""
    folder = os.path.join(os.environ.get("NARRATOR_CACHE") or os.path.expanduser("~/.cache/narrator-a2"), repo.replace("/", "--"))
    for name, sha in files.items():
        f = os.path.join(folder, name)
        if os.path.exists(f): continue
        os.makedirs(os.path.dirname(f), exist_ok=True); print("downloading", name, flush=True)
        for url in sources * 3:
            ok = subprocess.run(["curl", "-fsSL", "-C", "-", "--connect-timeout", "20", "--retry", "3", "--retry-delay", "5", "-o", f + ".part", url.format(repo=repo, name=name)]).returncode == 0
            if ok:
                h = hashlib.sha256()
                with open(f + ".part", "rb") as x:
                    while b := x.read(1 << 22): h.update(b)
                if h.hexdigest() == sha: os.rename(f + ".part", f); break
                os.remove(f + ".part")
            time.sleep(5)
        else: sys.exit(f"Could not download {name}. Is huggingface.co or modelscope.cn blocked on this machine?")
    return folder

HF = "https://huggingface.co/{repo}/resolve/main/{name}"; MS = "https://www.modelscope.cn/models/{repo}/resolve/master/{name}"


# ---------------------------------------------------------------- script
def read_script(path):
    """[(text, silence after it)], with long passages divided between sentences."""
    out = []
    for block in re.split(r"\n\s*\n", open(path, encoding="utf-8").read().replace("\r", "")):
        for line in re.split(r"(?m)^\s*(\[pause\s+[\d.]+\])\s*$", block):
            m = re.fullmatch(r"\s*\[pause\s+([\d.]+)\]\s*", line)
            if m:
                if out: out[-1][1] = float(m[1])
                continue
            text = " ".join(line.split())
            if not text: continue
            part = ""
            for s in re.split(r"(?<=[.?!])\s+", text):
                if part and len(part) + len(s) > 330: out.append([part, .8]); part = ""
                part = f"{part} {s}".strip()
            out.append([part, 1.6])
    digits = sorted({w for t, _ in out for w in t.split() if re.search(r"\d", w)})
    if digits: sys.exit("Write these the way they are spoken, for example 1642 as sixteen forty-two: " + ", ".join(digits))
    return out

def group(lines):
    """Very short passages sound rushed on their own, so each is recorded together with the one before it and cut apart later."""
    g = []
    for i, (t, _) in enumerate(lines):
        if g and len(t.split()) < 6 and len(g[-1]) == 1 and len(lines[i - 1][0]) < 260: g[-1].append(i)
        else: g.append([i])
    return g

def spoken(t):
    """Every other full stop becomes a longer rest, so the rhythm never turns regular."""
    s = re.split(r"(?<=[.?!]) ", t); o = s[0]
    for i, x in enumerate(s[1:]): o += (".. " if i % 2 and o.endswith(".") and not o.endswith("..") else " ") + x
    return o


# ---------------------------------------------------------------- recording
class Narrator:
    def __init__(self):
        from qwen_tts import Qwen3TTSModel, Qwen3TTSTokenizer
        p = fetch("Qwen/Qwen3-TTS-12Hz-1.7B-Base", VOICE_MODEL, [HF, MS])
        dev = "cuda:0" if torch.cuda.is_available() else "cpu"
        self.m = Qwen3TTSModel.from_pretrained(p, device_map=dev, dtype=torch.bfloat16, attn_implementation="sdpa")
        # The decoder must run at full precision, one recording at a time. At half precision the voice turns grainy and robotic.
        self.m.model.load_speech_tokenizer(Qwen3TTSTokenizer.from_pretrained(f"{p}/speech_tokenizer", device_map=dev, dtype=torch.float32))
        st = self.m.model.speech_tokenizer; decode = st.decode
        def one_by_one(items, *a, **k):
            got = [decode([x], *a, **k) for x in items]; return [g[0][0] for g in got], got[0][1]
        st.decode = one_by_one
        self.voice = self.m.create_voice_clone_prompt(ref_audio=VOICE, ref_text=VOICE_TEXT, x_vector_only_mode=False)[0]

    def record(self, texts, seed):
        # These are the settings the user approved this voice with. Now and then a take drifts to American or jumps in pitch, whatever the settings: judge() catches those.
        torch.manual_seed(seed); n = len(texts)
        return self.m.generate_voice_clone(text=texts, language=["English"] * n, voice_clone_prompt=[self.voice] * n,
            max_new_tokens=int(max(map(len, texts)) / 10.5 * 12.5 * 1.45) + 50,
            temperature=1.0, top_p=1.0, top_k=60, subtalker_temperature=.95, subtalker_top_p=1.0)


# ---------------------------------------------------------------- accent
ACCENTS = ["East Asia", "English", "Germanic", "Irish", "North America", "Northern Irish", "Oceania", "Other", "Romance", "Scottish", "Semitic", "Slavic", "South African", "Southeast Asia", "South Asia", "Welsh"]

class Accent(torch.nn.Module):
    """Says how American a recording sounds, from 0 to 1. Vox-Profile accent model, non-commercial licence (huggingface.co/tiantiaf/wavlm-large-narrow-accent)."""
    def __init__(self):
        super().__init__()
        from safetensors.torch import load_file
        from transformers import WavLMConfig, WavLMModel
        nn = torch.nn; conv = lambda i: nn.Conv1d(i, 256, 1)
        self.backbone_model = WavLMModel(WavLMConfig(hidden_size=1024, num_hidden_layers=24, num_attention_heads=16, intermediate_size=4096, do_stable_layer_norm=True, feat_extract_norm="layer"))
        self.model_seq = nn.Sequential(conv(1024), nn.ReLU(), nn.Identity(), conv(256), nn.ReLU(), nn.Identity(), conv(256))
        self.out_layer = nn.Sequential(nn.Linear(256, 256), nn.ReLU(), nn.Linear(256, len(ACCENTS))); self.weights = nn.Parameter(torch.zeros(25))
        missing = self.load_state_dict(load_file(fetch("tiantiaf/wavlm-large-narrow-accent", ACCENT_MODEL, [HF]) + "/model.safetensors"), strict=False).missing_keys
        assert not missing, missing[:3]
        self.eval()

    @torch.no_grad()
    def american(self, y, sr):
        y = librosa.resample(y, orig_sr=sr, target_sr=16000); parts = np.array_split(y, max(1, round(len(y) / 16000 / 9))); share = []
        for x in parts:
            x = torch.tensor(x[None]).float(); x = (x - x.mean()) / (x.std() + 1e-7)
            h = torch.stack(self.backbone_model(x, output_hidden_states=True).hidden_states)[:, 0]; h = (self.weights.softmax(-1)[:, None, None] * h).sum(0)
            share.append(float(self.out_layer(self.model_seq(h.T[None]).mean(-1)).softmax(-1)[0, ACCENTS.index("North America")]))
        return float(np.average(share, weights=[len(x) for x in parts]))

def pitch(y, sr):
    """Middle pitch of the voice, in Hz."""
    y = librosa.resample(y, orig_sr=sr, target_sr=16000); f = librosa.yin(y, fmin=50, fmax=220, sr=16000, frame_length=1024, hop_length=256); r = librosa.feature.rms(y=y, frame_length=1024, hop_length=256)[0]
    n = min(len(f), len(r)); f, r = f[:n], r[:n]; return float(np.median(f[(r > r.max() * .15) & (f > 52) & (f < 210)]))


# ---------------------------------------------------------------- listening and choosing
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())

def words(listener, y, sr):
    seg, _ = listener.transcribe(librosa.resample(y, orig_sr=sr, target_sr=16000), language="en", word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    return [[w.word.strip(), w.start, w.end] for s in seg for w in s.words]

def in_words(w):
    """The listener writes 1642 or 14th where the script says sixteen forty-two or fourteenth."""
    m = re.fullmatch(r"\W*(\d[\d,]*)(st|nd|rd|th)?\W*", w)
    if not m: return w
    from num2words import num2words
    n = int(m[1].replace(",", "")); return num2words(n, to="ordinal" if m[2] else "year" if 1100 <= n < 2100 and "," not in m[1] else "cardinal")

def match(ws, text):
    a, b = "".join(norm(in_words(w[0])) for w in ws), "".join(norm(w) for w in text.split()); return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()

HOME = 91                                                   # his usual pitch, in Hz
def judge(y, sr, ws, text, american):
    """Right words, European accent, his usual pitch, unhurried."""
    d = dict(match=match(ws, text), american=american, wpm=len(text.split()) / (len(y) / sr) * 60, hz=pitch(y, sr))
    drift = abs(12 * np.log2(d["hz"] / HOME)); d["good"] = d["match"] >= .9 and american <= .12 and drift <= 2.5
    d["score"] = d["match"] * 10 - american * 12 - drift * .5 - max(0, d["wpm"] - 158) / 8 - max(0, 112 - d["wpm"]) / 14 - (5 if d["match"] < .88 else 0); return d


# ---------------------------------------------------------------- finishing: only silence is ever lengthened, never the voice
def trim(y, sr):
    r = librosa.feature.rms(y=y, frame_length=1024, hop_length=256)[0]; on = np.where(r > r.max() * .018)[0]
    return y[max(0, on[0] * 256 - int(.14 * sr)):min(len(y), on[-1] * 256 + int(.22 * sr))]

def cut(y, sr, ws, ta, tb):
    """Divide a joint recording at the quietest point between its two passages."""
    a, b = [norm(w) for w in ta.split()], [norm(w) for w in tb.split()]
    best = max(range(1, len(ws)), key=lambda k: sum(norm(ws[k + j][0]) == b[j] for j in range(min(3, len(b), len(ws) - k))) - .04 * abs(k - len(a)))
    lo = max(0, int((ws[best - 1][2] - .05) * sr)); hi = max(int((ws[best][1] + .06) * sr), lo + int(.1 * sr)); h = int(.02 * sr)
    q = min(range(lo, hi, h), key=lambda p: float(np.mean(y[p:p + h * 2] ** 2))); return y[:q + h], y[q + h:]

def quiet_gaps(y, sr, shortest=.10):
    h = 240; r = librosa.feature.rms(y=y, frame_length=960, hop_length=h)[0]; q = r < np.percentile(r, 95) * .055; out = []; i = 0
    while i < len(q):
        j = i
        while j < len(q) and q[j]: j += 1
        if (j - i) * h / sr >= shortest: out.append((i * h, j * h))
        i = max(j, i + 1)
    return out

def pace(y, sr, ws, text, rng):
    """Let sentences land: lengthen the silence after full stops and commas, using the recording's own room tone."""
    toks = text.split(); gaps = quiet_gaps(y, sr); ins = []; k = 0
    for w, nx in zip(ws, ws[1:]):
        tok = w[0]
        for g in range(k, min(k + 4, len(toks))):
            if norm(toks[g])[:3] == norm(w[0])[:3]: k = g + 1; tok = toks[g]; break
        want = 1.15 if tok.endswith("...") else rng.uniform(.62, .95) if tok[-1] in ".?!" else .5 if tok[-1] == ":" else rng.uniform(.24, .36) if tok[-1] == "," else 0
        c = [g for g in gaps if g[0] / sr < nx[1] + .16 and g[1] / sr > w[2] - .22] if want else []
        if c:
            g = max(c, key=lambda g: g[1] - g[0]); have = (g[1] - g[0]) / sr
            if have < want: ins.append(((g[0] + g[1]) // 2, int((want - have) * sr)))
    if not ins: return y
    m = int(.03 * sr); tone = np.concatenate([y[a + m:b - m] for a, b in sorted(gaps, key=lambda g: g[0] - g[1])[:4]]); tone = np.concatenate([tone, tone[::-1]])
    if len(tone) < m: return y
    x, h, p, out = int(.012 * sr), int(.01 * sr), 0, []; fade = np.linspace(0, 1, x, dtype=np.float32)
    for at, n in sorted(ins):
        start = max(p, at - 8 * h); at = start + int(np.argmin([np.mean(y[q:q + h] ** 2) for q in range(start, at + 8 * h, h)])) * h + h // 2
        t = np.resize(np.roll(tone, -int(rng.integers(0, len(tone)))), n + 2 * x).copy(); t[:x] *= fade; t[-x:] *= fade[::-1]; a = y[p:at].copy()
        if len(a) > x: t[:x] += a[-x:] * fade[::-1]; a = a[:-x]
        t[-x:] += y[at:at + x] * fade; out += [a, t]; p = at + x
    return np.concatenate(out + [y[p:]])

def master(y, sr, tmp):
    sf.write(f"{tmp}/a.wav", y, sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{tmp}/a.wav", "-af", f"aresample={SR},{MASTER}", "-ar", str(SR), "-ac", "1", f"{tmp}/b.wav"], check=True)
    z, _ = sf.read(f"{tmp}/b.wav", dtype="float32"); return np.clip(z * min(2.0, .105 / np.sqrt(np.mean(z[np.abs(z) > .01] ** 2))), -.95, .95)

def film_finish(y, dst, tmp):
    """The sound he has in the user's film: a trace of a small room around him, quiet air under the pauses so they are never dead silent, and full loudness."""
    from scipy.signal import butter, oaconvolve, sosfilt
    rng = np.random.default_rng(9); n = int(.5 * SR); t = np.arange(n) / SR; y = np.concatenate([y, np.zeros(int(.6 * SR), np.float32)])
    room = sosfilt(butter(2, [180, 5000], "band", fs=SR, output="sos"), rng.normal(size=(2, n)) * np.exp(-6.9 * t / .5), axis=1); room[:, :int(.008 * SR)] = 0; room /= np.sqrt((room ** 2).sum(1, keepdims=True))
    air = sosfilt(butter(1, [60, 900], "band", fs=SR, output="sos"), rng.normal(size=(2, len(y))), axis=1); air *= 10 ** (-59 / 20) / air.std(); f = int(.25 * SR); air[:, :f] *= np.linspace(0, 1, f); air[:, -f:] *= np.linspace(1, 0, f)
    z = np.stack([y + .035 * oaconvolve(y, r)[:len(y)] for r in room]) + air; sf.write(f"{tmp}/c.wav", z.T.astype(np.float32), SR, subtype="FLOAT")
    squeeze = "acompressor=threshold=-20dB:ratio=2:attack=6:release=140:makeup=1"
    heard = subprocess.run(["ffmpeg", "-hide_banner", "-i", f"{tmp}/c.wav", "-af", squeeze + ",ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    gain = -16.5 - float(re.findall(r"I:\s+(-?[\d.]+) LUFS", heard)[-1])
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{tmp}/c.wav", "-af", f"{squeeze},volume={gain:.2f}dB,alimiter=limit=0.84:level=false:attack=4:release=80", "-ar", str(SR), dst], check=True)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("script"); ap.add_argument("out"); ap.add_argument("--takes", type=int, default=3); ap.add_argument("--seed", type=int, default=31); ap.add_argument("--only", default=""); a = ap.parse_args()
    lines = read_script(a.script); groups = group(lines); tmp = f"{a.out}_takes"; os.makedirs(tmp, exist_ok=True); again = {int(x) - 1 for x in a.only.split(",") if x}
    from faster_whisper import WhisperModel
    listener = WhisperModel(fetch("Systran/faster-whisper-small.en", LISTENER_MODEL, [HF]), device="cpu", compute_type="int8"); narrator = None; best = {}
    accent = Accent()
    key = lambda g: "+".join(str(i + 1) for i in g); full = lambda g: " ".join(lines[i][0] for i in g)
    def hear(g, f):
        y, sr = sf.read(f, dtype="float32"); y = trim(y, sr); ws = words(listener, y, sr); d = judge(y, sr, ws, full(g), accent.american(y, sr))
        if key(g) not in best or d["score"] > best[key(g)][0]["score"]: best[key(g)] = (d, y, sr, ws)
    for g in groups:                                        # recordings from an earlier run are kept, unless the text changed or --only asks again
        note = f"{tmp}/{key(g)}.txt"; same = os.path.exists(note) and open(note, encoding="utf-8").read() == full(g)
        for f in [f for f in os.listdir(tmp) if re.fullmatch(re.escape(key(g)) + r"_\d+\.wav", f)]:
            if same and not again & set(g): hear(g, f"{tmp}/{f}")
            else: os.remove(f"{tmp}/{f}")
        open(note, "w", encoding="utf-8").write(full(g))
    for take in range(a.takes + 4):                         # up to four extra tries for any passage that drifts to American, changes pitch or gets a word wrong
        todo = [g for g in groups if not os.path.exists(f"{tmp}/{key(g)}_{take}.wav") and (take < a.takes or not best[key(g)][0]["good"])]
        todo.sort(key=lambda g: len(full(g)))
        for k in range(0, len(todo), 8):
            narrator = narrator or Narrator(); b = todo[k:k + 8]
            wavs, sr = narrator.record(["\n\n".join(spoken(lines[i][0]) for i in g) for g in b], a.seed + 100 * take + k + (1000 if again else 0))
            for g, y in zip(b, wavs): f = f"{tmp}/{key(g)}_{take}.wav"; sf.write(f, y, sr); hear(g, f)
            print(f"take {take + 1}: passages {', '.join(map(key, b))}", flush=True)
    rng = np.random.default_rng(2); track = [np.zeros(int(.3 * SR), np.float32)]; at = .3; times = []
    for g in groups:
        d, y, sr, ws = best[key(g)]; print(f"passage {key(g):>6}  words match {d['match']:.2f}  american {d['american']:.2f}  pitch {d['hz']:.0f} Hz  {d['wpm']:.0f} words a minute{'' if d['good'] else '   <-- listen to this one'}")
        parts = [y] if len(g) == 1 else cut(y, sr, ws, *(lines[i][0] for i in g))
        for i, y in zip(g, parts):
            y = trim(y, sr); y = master(pace(y, sr, words(listener, y, sr), lines[i][0], rng), sr, tmp); d = len(y) / SR
            times.append(dict(passage=i + 1, start=round(at, 3), end=round(at + d, 3), text=lines[i][0])); track += [y, np.zeros(int(lines[i][1] * SR), np.float32)]; at += d + int(lines[i][1] * SR) / SR
    film_finish(np.concatenate(track), f"{a.out}.wav", tmp); json.dump(times, open(f"{a.out}.json", "w"), indent=1)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{a.out}.wav", "-b:a", "192k", f"{a.out}.mp3"], check=True)
    a_ = [best[key(g)][0] for g in groups]
    print(f"{a.out}.wav  {at / 60:.1f} minutes, american at most {max(d['american'] for d in a_):.2f} (0.12 is the limit), {sum(not d['good'] for d in a_)} passages to listen to")

if __name__ == "__main__": main()
