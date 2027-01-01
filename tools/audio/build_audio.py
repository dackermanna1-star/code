#!/usr/bin/env python3
"""Build assets/audio from real field recordings.

  python3 tools/audio/build_audio.py [--cache DIR] [--only NAME ...] [--jobs N]

specs.py   what to cut from which recording, and how to clean it
sources.json  provenance of every recording used (title, author, page, licence, file URL)

Sources are downloaded once into the cache directory, decoded to 44.1 kHz WAV, cut, cleaned and
encoded to MP3.  manifest.json and CREDITS.md are regenerated from what is actually on disk.
Needs ffmpeg/ffprobe and numpy, scipy, soundfile.
"""
import argparse, concurrent.futures as cf, json, os, re, subprocess, sys, time
import numpy as np, soundfile as sf
from scipy.ndimage import uniform_filter
from scipy.signal import butter, istft, sosfiltfilt, stft

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'assets', 'audio')
SR = 44100
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
BED_LUFS, BED_PEAK, SHOT_PEAK = -26.0, -3.8, -3.0


def run(*cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(' '.join(cmd[:3]) + ': ' + r.stderr[-400:])
    return r.stderr + r.stdout


# ---------------------------------------------------------------- sources
def fetch(key, src, cache):
    d = os.path.join(cache, key.replace(':', '_'))
    wav = os.path.join(d, 'a.wav')
    if os.path.exists(wav):
        return wav
    os.makedirs(d, exist_ok=True)
    raw = os.path.join(d, 'src.' + src['file'].split('?')[0].rsplit('.', 1)[-1][:4])
    cmd = ['curl', '-sfL', '--retry', '3', '--max-time', '600', '-A', UA, '-o', raw]
    if src.get('bytes'):
        cmd += ['-r', '0-%d' % src['bytes']]
    run(*cmd, src['file'])
    run('ffmpeg', '-v', 'error', '-y', '-t', '1800', '-i', raw, '-ar', str(SR), '-c:a', 'pcm_s16le', wav)
    time.sleep(0.5)
    return wav


def load(wav, t0, t1):
    """Segment [t0, t1] clamped to the file, as float stereo/mono array."""
    n = sf.info(wav).frames
    a, b = max(0, int(t0 * SR)), min(n, int(t1 * SR))
    y, _ = sf.read(wav, start=a, stop=b, always_2d=True)
    return y, a / SR


# ---------------------------------------------------------------- dsp
def band(y, hp, lp, order=4):
    if hp:
        y = sosfiltfilt(butter(order, hp, 'high', fs=SR, output='sos'), y, axis=0)
    if lp and lp < SR * 0.48:
        y = sosfiltfilt(butter(order, lp, 'low', fs=SR, output='sos'), y, axis=0)
    return y


def denoise(y, amount, pct=25, nfft=2048):
    """Gentle Wiener-style gate.  The noise profile is a low percentile of each bin over the whole
    context, the gain is smoothed in time and frequency and floored at -amount dB, so no musical noise."""
    if not amount:
        return y
    _, _, S = stft(y, SR, nperseg=nfft, noverlap=nfft * 3 // 4)
    P = np.abs(S) ** 2
    Ps = uniform_filter(P, (3, 5))
    noise = np.percentile(Ps, pct, axis=1, keepdims=True) * 2.2
    g = np.clip(1 - noise / (Ps + 1e-20), 0, 1)
    g = uniform_filter(g, (5, 5))
    fl = 10 ** (-amount / 20)
    _, x = istft(S * (fl + (1 - fl) * g), SR, nperseg=nfft, noverlap=nfft * 3 // 4)
    return np.pad(x, (0, max(0, len(y) - len(x))))[:len(y)]


def fades(y, fi, fo):
    n, m = min(len(y) // 2, int(fi * SR)), min(len(y) // 2, int(fo * SR))
    w = np.ones(len(y))
    if n: w[:n] = np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    if m: w[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return y * (w[:, None] if y.ndim == 2 else w)


def to_mono(y):
    """Use the better channel when the two differ a lot or cancel each other, else the average."""
    if y.shape[1] == 1:
        return y[:, 0]
    l, r = y[:, 0], y[:, 1]
    el, er, em = l.std(), r.std(), ((l + r) / 2).std()
    if em < 0.8 * max(el, er):
        return l if el >= er else r
    return (l + r) / 2


def loudness(path):
    t = run('ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-')
    t = t[t.rindex('Summary:'):]
    i = float(re.search(r'I:\s+(-?[\d.]+|-inf) LUFS', t).group(1))
    p = float(re.search(r'Peak:\s+(-?[\d.]+|-inf) dBFS', t).group(1))
    return i, p


def encode(y, name, kbps, limit_db=None):
    tmp = os.path.join(OUT, '.%s.wav' % name)
    sf.write(tmp, y, SR, subtype='FLOAT')
    af = []
    if limit_db is not None:
        af = ['-af', 'alimiter=level=false:attack=2:release=60:limit=%.5f' % 10 ** (limit_db / 20)]
    run('ffmpeg', '-v', 'error', '-y', '-i', tmp, *af, '-c:a', 'libmp3lame', '-b:a', '%dk' % kbps, '-ar', str(SR),
        '-map_metadata', '-1', os.path.join(OUT, name + '.mp3'))
    os.remove(tmp)


# ---------------------------------------------------------------- builders
def build_bed(name, s, wav):
    y, _ = load(wav, s['t'][0], s['t'][1])
    if y.shape[1] == 1:
        y = np.repeat(y, 2, 1)
    y = band(y[:, :2], s.get('hp', 70), s.get('lp'), s.get('order', 2))
    if s.get('ride'):                       # slow level riding for recordings that drift
        n = int(SR * s['ride'])
        e = np.sqrt(uniform_filter((y ** 2).mean(1), n, mode='nearest'))
        y *= np.clip(np.median(e) / (e + 1e-9), 0.4, 2.5)[:, None]
    y = fades(y, 0.03, 0.03)
    y *= 0.1 / (y.std() + 1e-12)
    tmp = os.path.join(OUT, '.%s_m.wav' % name)
    gain = 0.0
    for _ in range(3):                      # converge: limiting changes loudness slightly
        sf.write(tmp, y * 10 ** (gain / 20), SR, subtype='FLOAT')
        lim = os.path.join(OUT, '.%s_l.wav' % name)
        run('ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', 'alimiter=level=false:attack=2:release=60:limit=%.5f'
            % 10 ** ((s.get('peak', BED_PEAK) - 0.8) / 20), '-c:a', 'pcm_f32le', lim)
        gain += BED_LUFS - loudness(lim)[0]
    for f in (tmp, lim):
        os.remove(f)
    encode(y * 10 ** (gain / 20), name, s.get('kbps', 128), s.get('peak', BED_PEAK) - 0.8)
    return dict(file=name + '.mp3', desc=s['desc'])


def build_shot(name, s, wav):
    t0, t1 = s['t']
    ctx = s.get('ctx', 3.0)                 # context around the cut, for the noise profile and filter edges
    y, a = load(wav, t0 - ctx, t1 + ctx)
    ch = s.get('ch')
    y = y[:, ch] if ch is not None else to_mono(y)
    y = band(y, s.get('hp', 60), s.get('lp'))
    y = denoise(y, s.get('nr', 0), s.get('pct', 25), s.get('nfft', 2048))
    y = y[int((t0 - a) * SR):int((t1 - a) * SR)]
    y = fades(y, s.get('fi', 0.01), s.get('fo', 0.06))
    y *= 10 ** ((SHOT_PEAK - 0.3) / 20) / (np.abs(y).max() + 1e-12)
    encode(y, name, s.get('kbps', 96), SHOT_PEAK - 0.3)
    o = dict(file=name + '.mp3')
    if s.get('species'): o['species'] = s['species']
    if s.get('desc'): o['desc'] = s['desc']
    return o


# ---------------------------------------------------------------- manifest, credits, validation
def probe(path):
    y, sr = sf.read(path, always_2d=True)
    return y, sr, len(y) / sr


def perceived(y):
    """Loudness proxy for evening out takes inside a group: A-ish weighted, loudest 200 ms."""
    x = band(y[:, 0], 250, 9000, 1) if len(y) > 400 else y[:, 0]
    n = int(0.2 * SR)
    e = uniform_filter(x ** 2, min(n, len(x)))
    return 10 * np.log10(np.percentile(e, 90) + 1e-12)


def finish(specs, sources):
    man, bad, credits = {'beds': {}, 'shots': {}}, [], {}
    for name, s in specs.BEDS.items():
        p = os.path.join(OUT, name + '.mp3')
        if not os.path.exists(p): continue
        y, sr, dur = probe(p); i, pk = loudness(p)
        if y.shape[1] != 2 or sr != SR or y.std() < 1e-3: bad.append((name, y.shape, sr, y.std()))
        if pk > -3 or abs(i - BED_LUFS) > 1: bad.append((name, 'lufs %.1f peak %.1f' % (i, pk)))
        man['beds'][name] = dict(file=name + '.mp3', dur=round(dur, 2), lufs=round(i, 1), desc=s['desc'])
        credits.setdefault(s['src'], []).append((name, s))
    for group, takes in specs.SHOTS.items():
        rows = []
        for k, s in enumerate(takes, 1):
            name = '%s_%d' % (group, k); p = os.path.join(OUT, name + '.mp3')
            if not os.path.exists(p): continue
            y, sr, dur = probe(p)
            if y.shape[1] != 1 or sr != SR or y.std() < 1e-4 or np.abs(y).max() < 0.3: bad.append((name, y.shape, sr, y.std()))
            r = dict(file=name + '.mp3', dur=round(dur, 2), gain=1.0)
            for f in ('species', 'desc'):
                if s.get(f): r[f] = s[f]
            rows.append((r, perceived(y), s.get('gain', 1.0)))
            credits.setdefault(s['src'], []).append((name, s))
        if rows:
            mid = np.median([l for _, l, _ in rows])
            for r, l, g in rows:
                r['gain'] = round(float(np.clip(10 ** ((mid - l) / 40), 0.5, 1.6) * g), 2)
            man['shots'][group] = [r for r, _, _ in rows]
    json.dump(man, open(os.path.join(OUT, 'manifest.json.tmp'), 'w'), indent=1, ensure_ascii=False)
    os.replace(os.path.join(OUT, 'manifest.json.tmp'), os.path.join(OUT, 'manifest.json'))

    L = ['# Audio credits', '',
         'Every sound in this folder is a real recording, used under CC0 (public domain dedication) or CC BY.',
         'All files were cut from the source, filtered, level-matched and re-encoded to MP3 (details per entry).', '']
    for key in sorted(credits, key=lambda k: (sources[k]['author'].lower(), k)):
        q = sources[key]
        L += ['## %s' % q['title'], '- Author: %s' % q['author'], '- Source: %s' % q['page'],
              '- Licence: %s (%s)' % (q['licence'], q['licence_url'])]
        if q.get('note'): L.append('- Recording: ' + q['note'])
        for name, s in credits[key]:
            d = ['cut %.1f-%.1f s' % tuple(s['t'])]
            bed = name in specs.BEDS
            hp, lp = s.get('hp', 70 if bed else 60), s.get('lp')
            d.append('high-pass %d Hz' % hp if not lp else 'band-pass %d-%d Hz' % (hp, lp))
            if s.get('nr'): d.append('noise reduction up to %d dB' % s['nr'])
            if s.get('ride'): d.append('slow level riding')
            d.append('loudness-normalised, peak-limited' if bed else 'mono, faded, peak-normalised')
            L.append('- `%s.mp3`: %s' % (name, ', '.join(d)))
        L.append('')
    open(os.path.join(OUT, 'CREDITS.md'), 'w').write('\n'.join(L))

    listed = {b['file'] for b in man['beds'].values()} | {r['file'] for g in man['shots'].values() for r in g}
    orphans = [f for f in os.listdir(OUT) if f.endswith('.mp3') and f not in listed]
    mb = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1e6
    bd = sum(b['dur'] for b in man['beds'].values()) / 60; sd = sum(r['dur'] for g in man['shots'].values() for r in g) / 60
    print('%d beds %.1f min, %d shots in %d groups %.1f min, %.1f MB' % (len(man['beds']), bd, len(listed) - len(man['beds']), len(man['shots']), sd, mb))
    for o in orphans: print('ORPHAN', o)
    for b in bad: print('PROBLEM', b)
    return not (bad or orphans)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=os.environ.get('AUDIO_CACHE', os.path.join(HERE, '.cache')))
    ap.add_argument('--only', nargs='*', help='names or groups to rebuild (default: everything missing)')
    ap.add_argument('--all', action='store_true', help='rebuild everything')
    ap.add_argument('--jobs', type=int, default=4)
    a = ap.parse_args()
    sys.path.insert(0, HERE)
    sys.dont_write_bytecode = True
    import specs
    sources = json.load(open(os.path.join(HERE, 'sources.json')))
    os.makedirs(OUT, exist_ok=True)
    jobs = [(n, s, build_bed) for n, s in specs.BEDS.items()]
    jobs += [('%s_%d' % (g, k), s, build_shot) for g, t in specs.SHOTS.items() for k, s in enumerate(t, 1)]

    def want(n):
        if a.all: return True
        if a.only: return any(n == o or re.sub(r'_\d+$', '', n) == o for o in a.only)
        return not os.path.exists(os.path.join(OUT, n + '.mp3'))

    def one(j):
        n, s, f = j
        try:
            f(n, s, fetch(s['src'], sources[s['src']], a.cache)); return n, None
        except Exception as e:
            return n, repr(e)
    with cf.ThreadPoolExecutor(a.jobs) as ex:
        for n, err in ex.map(one, [j for j in jobs if want(j[0])]):
            print(n, err or 'ok')
    sys.exit(0 if finish(specs, sources) else 1)


if __name__ == '__main__':
    main()
