"""Makes the score out of recordings: python3 -I tools/build_music.py <folder with the mp3s> [cues]
Dark air, not tunes: a few seconds of a recorded piece, slowed down until no struck note is left in it (every moment smeared over a second and a half), lower, and muffled.
Nothing is generated; what sounds is what was played. Sources and licence: CREDITS.md."""
import json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
SRC, OUT, R = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'mus'), 44100
B, M = 'Scott Buckley', 'Kevin MacLeod'
# cue: file, times slower, times lower, nothing above (Hz), seconds, title, by
CUES = {
 'dream': ('km/Ossuary_6___Air', 3, .84, 900, 110, 'Ossuary 6 - Air', M), 'baths': ('km/Deep_Noise', 4, .80, 800, 120, 'Deep Noise', M), 'estate': ('km/Dark_Times', 3, .84, 900, 120, 'Dark Times', M), 'block': ('km/SCP_x2x__Unseen_Presence_', 5, .75, 750, 120, 'SCP-x2x (Unseen Presence)', M),
 'queue': ('km/Oppressive_Gloom', 5, .80, 800, 120, 'Oppressive Gloom', M), 'overpass': ('sb/shadows-and-dust', 7, .67, 800, 120, 'Shadows and Dust', B), 'dread': ('km/Spider_Eyes', 6, .60, 700, 110, 'Spider Eyes', M), 'cistern': ('sb/decoherence', 7, .60, 800, 130, 'Decoherence', B),
 'lost': ('km/Gagool', 7, .71, 750, 120, 'Gagool', M), 'station': ('km/Decay', 6, .71, 800, 110, 'Decay', M), 'line': ('km/Long_Note_Three', 3, .90, 900, 120, 'Long Note Three', M), 'verge': ('km/Long_Note_Two', 3, .90, 900, 120, 'Long Note Two', M),
 'forest': ('sb/memories-of-stone', 7, .71, 800, 130, 'Memories Of Stone', B), 'camp': ('sb/eyes-in-the-void', 7, .67, 750, 120, 'Eyes In The Void', B), 'hollow': ('km/Unnatural_Situation', 6, .75, 700, 130, 'Unnatural Situation', M), 'hole': ('sb/katabasis-i', 8, .56, 700, 140, 'The Weight of Air – Katabasis I', B),
 'climb': ('sb/katabasis-ii', 7, .67, 800, 120, 'The Weight of Air – Katabasis II', B), 'cordon': ('sb/balefire', 7, .67, 800, 120, 'Balefire', B), 'city': ('sb/machina', 7, .67, 750, 140, 'Machina', B), 'home': ('sb/undertow', 8, .60, 700, 110, 'Undertow', B), 'flight': ('sb/incantation', 5, .75, 1600, 176, 'Incantation', B),
 'run_dog': ('sb/hour-of-the-witch', 4, .75, 1100, 70, 'Hour Of The Witch', B), 'run_crowd': ('sb/nightfall', 4, .75, 1100, 80, 'Nightfall', B), 'run_thing': ('km/Interloper', 4, .80, 1100, 80, 'Interloper', M), 'run_long': ('sb/juggernaut', 4, .75, 1100, 90, 'Juggernaut', B),
}
def read(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
def darkest(x, n, fast): # the passage of n samples that lies lowest and moves least; for a chase the loudest
    h = R // 2; k = len(x) // h; a = x[:k * h].mean(1).reshape(k, h); P = np.abs(np.fft.rfft(a * np.hanning(h), axis=1)) ** 2; f = np.fft.rfftfreq(h, 1 / R); e = P[:, (f > 40) & (f < 8000)].sum(1) + 1e-9; hi = P[:, (f > 450) & (f < 8000)].sum(1); w = max(1, n // h); best, at = -1e9, 0; L = np.log10(e); top = np.percentile(L, 80)
    for i in range(6, max(7, k - w - 6)): s = L[i:i + w]; q = (s.mean() * 2 if fast else -3 * hi[i:i + w].sum() / e[i:i + w].sum() - 1.2 * s.std() - 1.5 * max(0, top - s.mean() - .7)); best, at = (q, i) if q > best else (best, at)
    return at * h
def smear(x, n, slow, rng): # the magnitudes of a long window, their phases thrown: harmony and grain stay, attacks and tunes go
    W = 1 << 16; H = W // 2; w = (1 - np.linspace(-1, 1, W) ** 2) ** 1.25; o = np.zeros((n + 2 * W, 2)); p = 0.
    for i in range(0, n + W, H):
        a = int(p); s = x[a:a + W]; s = np.pad(s, ((0, W - len(s)), (0, 0))) if len(s) < W else s; X = np.abs(np.fft.rfft(s * w[:, None], axis=0)); ph = rng.uniform(0, 2 * np.pi, (len(X), 1)) + rng.uniform(-.7, .7, X.shape); o[i:i + W] += np.fft.irfft(X * np.exp(1j * ph), W, axis=0) * w[:, None]; p += H / slow
        if p + W > len(x): p = 0.
    return o[H:H + n]
def make(kv):
    n, (f, slow, low, cut, d, title, by) = kv; fast = n.startswith('run'); x = read(f'{SRC}/{f}.mp3'); m = int(d * low * R); take = int(m / slow) + (1 << 16) + 2; at = darkest(x, take, fast); y = smear(x[at:at + take], m, slow, np.random.default_rng(sum(map(ord, n))))
    y = np.stack([np.interp(np.arange(int(d * R)) * low, np.arange(m), y[:, c]) for c in (0, 1)], 1); Y = np.fft.rfft(y, axis=0); fr = np.fft.rfftfreq(len(y), 1 / R)[:, None]; Y *= (fr / 38) ** 3 / np.sqrt(1 + (fr / 38) ** 6) / np.sqrt(1 + (fr / cut) ** 6); y = np.fft.irfft(Y, len(y), axis=0); y /= np.abs(y).max() + 1e-9; y *= .5
    fi, fo = (1.2, 4) if fast else (5, 12); raw = ['-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-']; b = y.astype(np.float32).tobytes(); e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *raw, '-af', 'ebur128', '-f', 'null', '-'], input=b, capture_output=True).stderr.decode(); g = -21 - float(re.search(r'I:\s+(-?[\d.]+) LUFS', e[e.rindex('Summary'):])[1])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *raw, '-af', f'volume={g:.2f}dB,alimiter=limit=.84:level=0,afade=t=in:d={fi}:curve=qsin,afade=t=out:st={d - fo}:d={fo}:curve=qsin', '-c:a', 'libmp3lame', '-b:a', '80k', '-map_metadata', '-1', '-metadata', f'title={title}', '-metadata', f'artist={by}', f'{OUT}/{n}.mp3'], input=b, check=True)
    return n, {'d': d, 'xf': fo, 'title': title, 'by': by, 'from': round(at / R, 1)}, g
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: D = list(ex.map(make, [c for c in CUES.items() if not sys.argv[2:] or c[0] in sys.argv[2:]]))
    old = json.load(open(f'{OUT}/index.json')) if sys.argv[2:] else {}; old.update({n: i for n, i, _ in D}); json.dump(old, open(f'{OUT}/index.json', 'w'), indent=0, ensure_ascii=False)
    for n, i, g in D: print(f'{n:10} {i["d"]:4}s from {i["from"]:6} {g:+6.1f} dB  {os.path.getsize(f"{OUT}/{n}.mp3") / 1048576:.2f} MB  {i["title"]}')
