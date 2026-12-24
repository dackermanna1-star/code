"""Lays the narration out on the film's timeline: cut, clean-up EQ, gentle compression."""
import json, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000; DUR = 120.0; PAD = 0.25

def read(path, sr=SR, ch=1):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'quiet', '-i', path, '-ac', str(ch), '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64); return x if ch == 1 else x.reshape(-1, ch).T
def hp(x, f, o=2): return sosfiltfilt(butter(o, f, 'hp', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfiltfilt(butter(o, f, 'lp', fs=SR, output='sos'), x)
def db(v): return 10 ** (v / 20)
def follow(x, att, rel):
    """peak follower run at 1 kHz, returned at audio rate"""
    n = SR // 1000; m = -(-len(x) // n); p = np.abs(np.pad(x, (0, m * n - len(x)))).reshape(m, n).max(1); a, r = np.exp(-1 / (att * 1000)), np.exp(-1 / (rel * 1000)); y = np.empty(m); e = 0.0
    for i, v in enumerate(p): e = (a if v > e else r) * e + (1 - (a if v > e else r)) * v; y[i] = e
    return np.interp(np.arange(len(x)) / n, np.arange(m) + 0.5, y)

def lines(): return json.load(open(os.path.join(HERE, 'narration.json')))['lines']
def voice():
    out = np.zeros(int(DUR * SR)) # each line is stored with a little air on both sides; see pack.py
    for n, l in enumerate(lines()):
        s = read(os.path.join(HERE, f'src/voice-{n + 1:02d}.flac'))[int(PAD * SR):int((PAD + l['to'] - l['from']) * SR)].copy(); a, b = int(0.012 * SR), int(l.get('fade', 0.035) * SR)
        s[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2; s[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
        i = int(l['at'] * SR); out[i:i + len(s)] += s
    out = hp(out, 75); out -= 0.22 * (hp(lp(out, 420), 160)); out += 0.22 * hp(lp(out, 6500), 2600) + 0.30 * hp(out, 8500)
    e = follow(out, 0.004, 0.12); th = db(-19); g = np.where(e > th, (th / np.maximum(e, 1e-9)) ** 0.55, 1.0); out *= g
    act = follow(out, 0.01, 0.2) > db(-34); return out * (db(-17.5) / np.sqrt((out[act] ** 2).mean()))

if __name__ == '__main__':
    from scipy.io import wavfile
    os.makedirs(os.path.join(HERE, '../build'), exist_ok=True); v = voice()
    wavfile.write(os.path.join(HERE, '../build/voice.wav'), SR, v.astype(np.float32)); print('peak dB', round(20 * np.log10(np.abs(v).max()), 1))
    L = lines(); print('speech s', round(sum(l['to'] - l['from'] for l in L), 1), 'smallest gap', min(round(b['at'] - a['at'] - a['to'] + a['from'], 2) for a, b in zip(L, L[1:])))
