"""Voice acting. Reads lines.json ({id:{who,text}}) dumped from src/data/dialogue.js, speaks each with Kokoro, applies a per-role chain
and packs mp3s into voice.bin + voice.json {id:[offset,length,duration]}.
usage: build_voices.py lines.json kokoro.onnx voices.npz outdir"""
import sys, json, io, subprocess, numpy as np, soundfile as sf
from concurrent.futures import ProcessPoolExecutor
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
SR = 24000
# voice blend, speed, pitch factor (<1 lower/older), treatment
ROLES = {
 'frank': ({'am_onyx': .6, 'am_fenrir': .4}, .86, .93, 'dry'), 'dale': ({'am_santa': .55, 'am_fenrir': .45}, .92, .95, 'dry'),
 'emily': ({'af_nicole': .35, 'af_heart': .65}, .88, 1.02, 'dry'), 'boy': ({'af_sky': .6, 'am_puck': .4}, .84, 1.27, 'dry'),
 'hale': ({'am_santa': .4, 'am_michael': .6}, .8, .9, 'dry'), 'kyle': ({'am_puck': 1}, 1.0, 1.04, 'dry'),
 'denise': ({'af_aoede': .5, 'af_kore': .5}, .95, .94, 'dry'), 'marisol': ({'af_bella': .7, 'af_river': .3}, 1.05, 1.02, 'dry'),
 'lang': ({'am_echo': .6, 'bm_george': .4}, 1.08, .99, 'dry'), 'kessler': ({'am_michael': .6, 'am_eric': .4}, .94, .95, 'dry'),
 'pike': ({'am_adam': .7, 'am_onyx': .3}, .78, .93, 'flat'), 'whitcomb': ({'bm_lewis': .35, 'am_santa': .65}, .82, .99, 'dry'),
 'tess': ({'af_sarah': .6, 'af_jessica': .4}, 1.1, 1.05, 'dry'), 'earl': ({'am_fenrir': .7, 'am_santa': .3}, .98, .9, 'dry'),
 'ruth': ({'af_river': .5, 'bf_emma': .5}, .82, .9, 'phone'), 'dj': ({'am_liam': .5, 'am_michael': .5}, .93, .95, 'radio'),
 'news': ({'af_sarah': .5, 'af_kore': .5}, 1.02, .98, 'radio'), 'road': ({'am_onyx': .34, 'af_nicole': .33, 'am_santa': .33}, .7, .82, 'road'),
}
def band(x, lo, hi, n=4): return sosfilt(butter(n, [lo, hi], 'band', fs=SR, output='sos'), x)
def treat(x, kind, seed):
    rng = np.random.default_rng(seed)
    if kind == 'phone':
        x = band(x, 320, 3100); x = np.tanh(x * 5) / 3.4 + rng.normal(0, .0035, len(x))
    elif kind == 'radio':
        x = band(x, 180, 5200, 2); x = np.tanh(x * 3.2) / 2.4
    elif kind == 'flat':
        x = sosfilt(butter(2, 4200, 'low', fs=SR, output='sos'), x)
    elif kind == 'road':
        ir = rng.normal(0, 1, int(SR * 2.2)) * np.exp(-np.arange(int(SR * 2.2)) / SR * 2.6)
        low = resample_poly(x, 5, 4)[:len(x) + SR]; low = np.pad(low, (0, max(0, len(x) + SR - len(low))))
        x = np.pad(x, (0, SR)); wet = fftconvolve(np.pad(x + low, (SR // 2, SR)), ir)[:len(x) + SR]
        wet /= np.abs(wet).max() + 1e-9; x = .55 * wet + .5 * np.pad(x, (0, SR)); x = sosfilt(butter(2, 3600, 'low', fs=SR, output='sos'), x)
    return x
K = None
def init(model, voices):
    global K
    import onnxruntime as rt; from kokoro_onnx import Kokoro
    o = rt.SessionOptions(); o.intra_op_num_threads = 1; o.inter_op_num_threads = 1
    K = Kokoro.from_session(rt.InferenceSession(model, o, providers=['CPUExecutionProvider']), voices)
def speak(job):
    i, (lid, who, text) = job
    mix, speed, pitch, kind = ROLES[who]
    if lid.startswith('frank/call'): kind = 'phone'
    if lid.startswith('boy/phone') or lid.startswith('ruth/old'): kind = 'phone'
    if lid.startswith('dj/bad'): speed *= .82; pitch *= .86
    style = sum(K.get_voice_style(v) * w for v, w in mix.items())
    a, sr = K.create(text, voice=style.astype(np.float32), speed=max(.5, speed / pitch), lang='en-us', trim=True)
    a = np.asarray(a, np.float64)
    if abs(pitch - 1) > .005: a = resample_poly(a, 200, int(round(200 * pitch)))
    a = treat(a, kind, i)
    e = np.sqrt(np.mean(a[np.abs(a) > .01] ** 2)) if (np.abs(a) > .01).any() else 1
    a = np.tanh(a * (.13 / e) * 1.1) / 1.05
    f = int(.012 * SR); a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    b = io.BytesIO(); sf.write(b, a.astype(np.float32), SR, format='WAV', subtype='PCM_16')
    try:
        mp3 = io.BytesIO(); sf.write(mp3, a.astype(np.float32), SR, format='MP3', bitrate_mode='CONSTANT', compression_level=.82)
    except TypeError:
        mp3 = io.BytesIO(); sf.write(mp3, a.astype(np.float32), SR, format='MP3')
    return lid, mp3.getvalue(), len(a) / SR
if __name__ == '__main__':
    lines, model, voices, out = sys.argv[1:5]
    L = json.load(open(lines)); jobs = list(enumerate((k, v['who'], v['text']) for k, v in L.items()))
    pack, idx = bytearray(), {}
    with ProcessPoolExecutor(3, initializer=init, initargs=(model, voices)) as ex:
        for n, (lid, data, dur) in enumerate(ex.map(speak, jobs, chunksize=4)):
            idx[lid] = [len(pack), len(data), round(dur, 3)]; pack += data
            if n % 40 == 0: print(n, lid, round(dur, 2), flush=True)
    open(f'{out}/voice.bin', 'wb').write(pack); json.dump(idx, open(f'{out}/voice.json', 'w'), separators=(',', ':'))
    print(len(idx), 'lines', round(len(pack) / 1e6, 2), 'MB', round(sum(v[2] for v in idx.values()) / 60, 1), 'min')
