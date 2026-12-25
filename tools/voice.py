"""Builds the narration track: picks the best take of each line, eases the pacing, polishes the sound,
and writes build/narration.flac (and a compact audio/narration.m4a) plus audio/timeline.json (word times that every scene follows).
usage: voice.py TAKES_DIR   (expects takes/ID_tN.wav, score_tN.json, align_tN.json)
The script is recorded in passages, so takes are chosen passage by passage: the melody of a sentence then follows from the one before it.
The voice itself is left alone: no time-stretching (it sounds metallic) and no silence spliced into sentences. A rushed or flat line needs a new take, not an edit."""
import sys, os, json, glob, subprocess, tempfile, numpy as np, soundfile as sf, pyloudnorm as pyln
from concurrent.futures import ThreadPoolExecutor
from scipy import signal
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, ROOT + "/src")
from narration import LINES, PASSAGES; from timeline import LEAD
D = sys.argv[1]; SR = 48000; GAP = 1.18
takes = sorted(int(f.split("_t")[1][:-5]) for f in glob.glob(f"{D}/align_t*.json")); SC = {k: json.load(open(f"{D}/score_t{k}.json")) for k in takes}; AL = {k: json.load(open(f"{D}/align_t{k}.json")) for k in takes}
PICK = json.load(open(f"{D}/pick.json")) if os.path.exists(f"{D}/pick.json") else {}      # manual overrides
F0 = 206; BREATH = .50      # median pitch of the voice (Hz), room for a breath
rate = lambda W: len(W) / ([w for w in W if w[1] is not None][-1][2] - [w for w in W if w[1] is not None][0][1]) * 60
NUM = set("0123456789")
def badness(m):
    """Real word errors only: numbers and spelling variants are not errors."""
    a, b = m; j = lambda s: s.replace(" ", ""); a, b = j(a), j(b)
    if not a and not b or (set(b) & NUM) or (a, b) == ("and", ""): return 0      # the recogniser often swallows a soft "and"
    if a[:2] == b[:2] and abs(len(a) - len(b)) < 3: return 0
    return 1
def quality(i, k):
    s, W = SC[k].get(i), AL[k].get(i)
    if not s or not W: return -99
    ok = [w[3] for w in W if w[1] is not None]; r = rate(W); err = sum(badness(m) for m in s["miss"])
    return s["p808"] + .5 * s["ovr"] + .12 * min(s["sd"], 4.5) - .5 * max(0, 3.0 - s["sd"]) * (len(W) > 3) - .014 * max(0, r - 190) - .02 * max(0, r - 210) - .01 * max(0, 125 - r) - 1.2 * err - 1.5 * sum(q < .30 for q in ok) + .8 * float(np.mean(ok)) - .05 * abs(12 * np.log2(s["f0"] / F0))
CH = {}
for P in PASSAGES:                                             # one take per passage; a line with a real fault may borrow from another take
    best = max(takes, key=lambda k: np.mean([quality(i, k) for i in P]) + .5 * min(quality(i, k) for i in P))
    for i in P: alt = max(takes, key=lambda k: quality(i, k)); CH[i] = PICK.get(i) or (alt if quality(i, alt) - quality(i, best) > 1.0 else best)
def run(cmd): subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def build(line):
    i, txt, gap = line; k = CH[i]; W = [list(w) for w in AL[k][i]]; f = f"{D}/takes/{i}_t{k}.wav"
    for n, w in enumerate(W):                                  # numerals the aligner skipped: fill the space between neighbours
        if w[1] is None: a = W[n - 1][2] if n else 0; b = next((q[1] for q in W[n + 1:] if q[1] is not None), a + .8); w[1], w[2] = a + .04, max(a + .1, b - .04)
    r = rate(W); y, sr = sf.read(f, dtype="float32"); y = y if y.ndim == 1 else y.mean(1); y = signal.resample_poly(y, SR // np.gcd(SR, sr), sr // np.gcd(SR, sr)).astype(np.float32)
    a = max(0, W[0][1] - BREATH); lead = W[0][1] - .09 - a; z = min(len(y) / SR, W[-1][2] + .42)
    NW = [[w[0], w[1] - a - lead, w[2] - a - lead] for w in W]; y = y[int(a * SR):int(z * SR)].copy()
    fi, fo = int(.03 * SR), int(.14 * SR); y[:fi] *= np.linspace(0, 1, fi); y[-fo:] *= np.cos(np.linspace(0, np.pi / 2, fo)) ** 2
    act = y[np.abs(y) > .02]; lv = np.sqrt((act ** 2).mean()) if len(act) else .1; g = (.105 / lv) ** .6; y *= g       # even out the lines, but keep some of the natural loud and soft
    return dict(id=i, take=k, wpm=r, q=quality(i, k), y=y, lead=lead, words=NW, end=NW[-1][2], gap=gap)

def polish(y):
    """High-pass, gentle warmth and presence, slow compression, de-ess, tiny room."""
    a, b = tempfile.mktemp(suffix=".wav"), tempfile.mktemp(suffix=".wav"); sf.write(a, y, SR, subtype="FLOAT")
    run(["ffmpeg", "-y", "-i", a, "-af", "highpass=f=80:p=2,equalizer=f=210:t=q:w=0.9:g=1.0,equalizer=f=420:t=q:w=1.1:g=-1.2,equalizer=f=3000:t=q:w=0.9:g=0.8,highshelf=f=10000:g=1.4,deesser=i=0.4:m=0.5:f=0.5,acompressor=threshold=-22dB:ratio=2.0:attack=14:release=180:knee=6:makeup=1.25", "-c:a", "pcm_f32le", b])
    y = sf.read(b, dtype="float32")[0]; os.remove(a); os.remove(b); y = y if y.ndim == 1 else y.mean(1); L = pyln.Meter(SR).integrated_loudness(y.astype(float)); y = y * 10 ** ((-17.5 - L) / 20)
    sf.write(a, y, SR, subtype="FLOAT"); over = float((np.abs(y) > .85).mean()); run(["ffmpeg", "-y", "-i", a, "-af", "aresample=192000,alimiter=limit=0.85:attack=3:release=70:level=0,aresample=48000", "-c:a", "pcm_f32le", b]); y = sf.read(b, dtype="float32")[0]; os.remove(a); os.remove(b); y = y if y.ndim == 1 else y.mean(1); print(f"limited {over*100:.4f} % of samples")      # catch stray peaks
    r = np.random.default_rng(1); n = int(.32 * SR); t = np.arange(n) / SR; ir = r.normal(0, 1, (n, 2)) * np.exp(-t / .055)[:, None]; bq, aq = signal.butter(2, [280 / 24000, 5200 / 24000], "band"); ir = signal.lfilter(bq, aq, ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0)); room = np.stack([signal.oaconvolve(y, ir[:, c])[:len(y)] for c in (0, 1)], 1); room = np.vstack([np.zeros((int(.009 * SR), 2)), room])[:len(y)]
    return y[:, None] + room * .055

if __name__ == "__main__":
    with ThreadPoolExecutor(int(os.environ.get("J", "3"))) as ex: R = list(ex.map(build, LINES))
    t = LEAD; TL = {}; place = []
    for r in R: TL[r["id"]] = dict(start=round(t, 3), end=round(t + r["end"], 3), words=[[w, round(t + a, 3), round(t + b, 3)] for w, a, b in r["words"]]); place.append((t - r["lead"], r["y"])); t += r["end"] + r["gap"] * GAP
    TL["_dur"] = round(t, 3); y = np.zeros(int((t + 1) * SR), np.float32)
    for a, x in place: i = max(0, int(a * SR)); y[i:i + len(x)] += x[:len(y) - i]
    [os.makedirs(ROOT + q, exist_ok=True) for q in ("/audio", "/build")]; y = polish(y); print("peak", abs(y).max()); sf.write(ROOT + "/build/narration.flac", np.clip(y, -1, 1), SR, subtype="PCM_24"); run(["ffmpeg", "-y", "-i", ROOT + "/build/narration.flac", "-c:a", "aac", "-b:a", "128k", ROOT + "/audio/narration.m4a"]); json.dump(TL, open(ROOT + "/audio/timeline.json", "w"), ensure_ascii=False)
    from collections import Counter; print(f"{t/60:.2f} min; takes used", dict(Counter(r["take"] for r in R))); print("weakest", [(r["id"], r["take"], round(r["q"], 2), round(r["wpm"])) for r in sorted(R, key=lambda r: r["q"])[:16]])
