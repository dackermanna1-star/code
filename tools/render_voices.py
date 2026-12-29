"""Record the cast with Kokoro-82M (Apache-2.0). Voices are blends made for
these characters. Output: assets/voice/packN.mp3 (clips end to end) + index.json.
usage: render_voices.py MODEL VOICES [--jobs N]"""
import json, re, subprocess, sys, os, numpy as np, soundfile as sf
from concurrent.futures import ProcessPoolExecutor
MODEL, VOICES = sys.argv[1:3]
OUT = 'assets/voice'; SR = 24000
CACHE = os.environ.get('VOICE_CACHE', '/tmp/voicecache'); os.makedirs(CACHE, exist_ok=True)
BLEND = {
    'nell': [('bf_emma', .62), ('bf_isabella', .38)],
    'dez': [('bm_george', .45), ('bm_fable', .30), ('am_michael', .25)],
    'ottoline': [('bf_alice', .55), ('bf_emma', .45)],
    'pruitt': [('bm_daniel', 1.0)], 'maud': [('bf_lily', .4), ('bf_alice', .6)],
}
PITCH = {'nell': .985, 'dez': 1.0, 'ottoline': .90, 'pruitt': 1.0, 'maud': .93}
BASE = {'nell': 1.02, 'dez': 1.06, 'ottoline': .90, 'pruitt': 1.05, 'maud': .92}
# mood: pace, pitch, gain dB
MOOD = {
    'onair': (.97, .985, 0), 'whisper': (1.06, 1.0, -5), 'flat': (1.0, .985, -1), 'warm': (.99, 1.01, 0), 'bright': (1.06, 1.035, 1),
    'dry': (.98, .985, 0), 'laugh': (1.05, 1.04, 1), 'soft': (.90, .99, -2.5), 'quiet': (.90, .98, -3), 'sad': (.86, .97, -2.5),
    'tense': (1.07, 1.01, 1), 'sharp': (1.13, 1.035, 2.5), 'angry': (1.16, 1.055, 4), 'hurt': (.96, 1.015, .5), 'cold': (.94, .97, 0),
    'nervous': (1.13, 1.03, 0), 'pleading': (.97, 1.025, 0), 'tired': (.90, .965, -1.5), 'suspicious': (.95, .985, 0), 'confused': (1.0, 1.03, 0),
    'shocked': (.95, 1.03, 0), 'surprised': (1.05, 1.04, 0), 'phone': (1.0, 1.0, 0), 'tape': (1.0, 1.0, 0),
}
SAY = {'Ottoline': 'Ottaleen', 'Tarrow': 'Tarroe', 'Pruitt': 'Prewitt', 'Teague': 'Teeg', 'Dez': 'Dezz', "o'clock": "o'clock"}

k = None
def init():
    global k
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    o = ort.SessionOptions(); o.intra_op_num_threads = 1; o.inter_op_num_threads = 1
    k = Kokoro.from_session(ort.InferenceSession(MODEL, o, providers=['CPUExecutionProvider']), VOICES)

def trim(x, th=.006, pad=.03):
    i = np.where(np.abs(x) > th)[0]
    return x if len(i) == 0 else x[max(0, i[0] - int(pad * SR)): i[-1] + int((pad + .05) * SR)]

def tidy_tail(x, text):
    """The model often adds a puff of breath after a short line. Cut it where the
    voice first falls away near the end, unless the last sound is a real consonant release."""
    h = 240; e = np.array([np.sqrt(np.mean(x[i:i + h] ** 2)) for i in range(0, max(h, len(x) - h), h)]); m = e.max() + 1e-9; e = e / m
    release = text.rstrip(' .!?…"').lower()[-1:] in 'ktpdcgbxsz' or text.rstrip(' .!?…"').lower().endswith(('ch', 'sh', 'ke', 'te', 'pe', 'se', 'ce', 'de'))
    n = len(e); cut = n
    for i in range(n - 1, max(0, n - 46), -1):               # last 460 ms
        if e[i] < .07 and e[i:].max() < (.16 if release else .42) and np.sum(e[i:] ** 2) < .05 * np.sum(e ** 2): cut = i
    x = x[: min(len(x), (cut + 2) * h)].copy(); f = min(len(x), int(.035 * SR)); x[-f:] *= np.linspace(1, 0, f) ** 1.5
    return np.concatenate([x, np.zeros(int(.03 * SR), dtype=np.float32)])

def lone_syllable(text):
    """Is the last sentence a single word of one syllable? ("No." "Oh. Well.")"""
    last = [p for p in re.split(r'[.!?\u2026]+', text) if p.strip()][-1:] or ['']
    w = re.sub(r'[^a-z ]', '', last[0].lower()).split()
    return len(w) == 1 and len(re.findall(r'[aeiouy]+', re.sub(r'(?<=[^aeiouy])e$', '', w[0]))) == 1

def drop_puff(x, text):
    """One syllable has one peak. A second, shorter one after it is not speech."""
    if not lone_syllable(text) or len(x) > 1.4 * SR: return x
    h = 240; e = np.array([np.sqrt(np.mean(x[i:i + h] ** 2)) for i in range(0, max(h, len(x) - h), h)]); e = e / (e.max() + 1e-9)
    n = len(e)
    while n > 1 and e[n - 1] < .012: n -= 1
    a = max(8, n - 30); v = a + int(np.argmin(e[a:max(a + 1, n - 4)])); after = e[v:n].max()
    if n - v > 26 or e[v] > .25 or after < e[v] * 2.2 or e[max(0, v - 30):v].max() < .5: return x
    hard = re.sub(r'[^a-z]', '', text.lower())[-1:] in 'ktpdcgbxsz'
    x = x[: (v + (9 if hard else 1)) * h].copy(); f = min(len(x), int(.03 * SR)); x[-f:] *= np.linspace(1, 0, f)
    return np.concatenate([x, np.zeros(int(.03 * SR), dtype=np.float32)])

def level(x, target=.105):
    v = x[np.abs(x) > .02]; r = np.sqrt(np.mean(v ** 2)) if len(v) else 1
    return x * min(target / r, 4.0)

def render(job):
    cid, who, mood, text = job
    p = f'{CACHE}/{cid}.wav'
    pace, pitch, gain = MOOD[mood]; pitch *= PITCH[who]
    if not os.path.exists(p):
        for a, b in SAY.items(): text = text.replace(a, b)
        text = text.replace('...', '…')
        style = sum(k.get_voice_style(v) * w for v, w in BLEND[who])
        x, _ = k.create(text, voice=style, speed=BASE[who] * pace / pitch, lang='en-gb')
        x = level(drop_puff(tidy_tail(trim(np.asarray(x, dtype=np.float32)), text), text))
        raw = p + '.raw.wav'; sf.write(raw, x, SR)
        f = [f'asetrate={int(SR * pitch)}', f'aresample={SR}']   # pitch by resampling; pace already compensated
        if who == 'ottoline': f += ['highpass=f=180', 'lowpass=f=3800', 'vibrato=f=1.1:d=0.045', 'vibrato=f=5.5:d=0.03', 'acompressor=threshold=0.1:ratio=3']
        elif mood == 'phone': f += ['highpass=f=420', 'lowpass=f=3000', 'acompressor=threshold=0.08:ratio=6', 'volume=4dB']
        else:
            f += ['highpass=f=75', 'equalizer=f=220:t=q:w=1:g=' + ('3' if mood == 'onair' else '1'), 'acompressor=threshold=0.18:ratio=2.4:attack=6:release=120']
        f += [f'volume={gain + 3}dB', 'alimiter=limit=0.93']
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', ','.join(f), '-ar', str(SR), '-ac', '1', p], check=True); os.remove(raw)
    m = p[:-4] + '.mp3'
    if not os.path.exists(m):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'libmp3lame', '-b:a', '40k' if not cid.startswith('name_') else '32k', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', m], check=True)
    x, _ = sf.read(p)
    hop = SR // 25; env = np.sqrt(np.maximum(1e-9, [np.mean(x[i:i + hop] ** 2) for i in range(0, len(x), hop)])); env = np.clip(env / (np.percentile(env, 95) + 1e-6), 0, 1)
    return cid, len(x) / SR, ''.join(chr(65 + int(e * 25)) for e in env)

if __name__ == '__main__':
    lines = json.loads(subprocess.run(['node', 'tools/extract_lines.mjs'], capture_output=True, text=True, check=True).stdout)
    jobs = [(l['id'], l['who'], l['mood'], l['text']) for l in lines]
    for n in open('tools/names.txt').read().split():
        jobs += [(f'name_dez_{n.lower()}', 'dez', 'bright', n + '!'), (f'name_nell_{n.lower()}', 'nell', 'warm', n + '.')]
    os.makedirs(OUT, exist_ok=True)
    res = []
    with ProcessPoolExecutor(4, initializer=init) as ex:
        for i, r in enumerate(ex.map(render, jobs, chunksize=4)):
            res.append(r)
            if i % 100 == 0: print(i, '/', len(jobs), flush=True)
    # Names go in their own packs so one name costs one small range, not the lot.
    clips, packs, cur, size = {}, [], [], 0
    for f in os.listdir(OUT): os.remove(f'{OUT}/{f}')
    def flush():
        global cur, size
        if cur: open(f'{OUT}/pack{len(packs)}.mp3', 'wb').write(b''.join(cur)); packs.append(size); cur, size = [], 0
    named = False
    for cid, d, env in res:
        b = open(f'{CACHE}/{cid}.mp3', 'rb').read()
        if (cid.startswith('name_') and not named) or size + len(b) > 900_000: flush(); named = cid.startswith('name_')
        clips[cid] = {'p': len(packs), 'o': size, 'n': len(b), 'd': round(d, 3)}
        if not cid.startswith('name_'): clips[cid]['e'] = env
        cur.append(b); size += len(b)
    flush()
    json.dump({'packs': packs, 'clips': clips}, open(f'{OUT}/index.json', 'w'), separators=(',', ':'))
    print('clips', len(clips), 'packs', len(packs), 'bytes', sum(packs), 'speech min', sum(c['d'] for c in clips.values()) / 60)
