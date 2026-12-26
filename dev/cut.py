"""Puts filmed shots (dev/film.cjs) one after another, their own sound under each, and a piece of music under all.
python3 -I dev/cut.py edit.json shotdir music.mp3 out.mp4    edit: {"shots": [name or [name, from second, seconds]...], "music": [[from second, seconds, gain dB]...], "sfx": dB or {name: dB}, "in": seconds, "fade": seconds}
Instead of one piece, beds: {"beds": [[file in the music folder given, at second, from second, seconds, gain dB, fade in, fade out]...]} lie over one another."""
import json, os, subprocess, sys
import numpy as np
E, D, M, OUT = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3], sys.argv[4]; R = 48000
def wav(f, *cut): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', f, '-ac', '2', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
def probe(f): return json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=nb_frames,r_frame_rate', '-of', 'json', f], capture_output=True, text=True, check=True).stdout)['streams'][0]
db = lambda x: 10 ** (x / 20); at = 0; cuts = []; fps = None
for n in E['shots']:
    n, a0, d0 = n if isinstance(n, list) else (n, 0, None); q = probe(f'{D}/{n}.mp4'); fps = eval(q['r_frame_rate']); k = int(q['nb_frames']); i0 = round(a0 * fps); kn = k - i0 if d0 is None else round(d0 * fps); assert i0 + kn <= k, f'{n} has only {k} pictures'
    cuts.append((n, at, kn / fps, i0, kn)); at += kn / fps
T = at; N = int(round(T * R)); S = np.zeros((N + 3 * R, 2)); U = np.zeros_like(S)
for n, a, d, i0, kn in cuts: # each shot's sound runs a little past its picture, so rooms do not stop dead at a cut
    g = E['sfx']; g = g.get(n, g.get('*', 0)) if isinstance(g, dict) else g; w = wav(f'{D}/{n}.wav') * db(g); w = w[int(i0 / fps * R):]; i = int(a * R); k = int(d * R); w = w[:k + int(.9 * R)]; e = np.ones(len(w)); e[:480] = np.linspace(0, 1, 480); t = np.arange(len(w) - k) / R; e[k:] = .5 * np.exp(-t * 6); r = min(1200, k); e[k - r:k] = np.linspace(1, .5, r); S[i:i + len(w)] += w * e[:, None]
t = 0
for i, (a, d, g) in enumerate(E.get('music', [])): # pieces of one recording, joined on its own beat
    pre = .03 if i else 0; m = wav(M, '-ss', str(a - pre), '-t', str(d + pre + .25)) * db(g); e = np.ones(len(m)); p = int(pre * R); e[:p] = np.linspace(0, 1, p) ** .5 if p else 1; k = p + int(d * R); e[k:] = 0; r = int(.03 * R); e[k - r:k] = np.linspace(1, 0, r) ** .5 if i < len(E['music']) - 1 else 1; j = int(t * R) - p; m = m * e[:, None]; j0 = max(j, 0); U[j0:j0 + len(m) - (j0 - j)] += m[j0 - j:]; t += d
for f, t, a, d, g, fi, fo in E.get('beds', []):
    m = wav(f'{M}/{f}.mp3', '-ss', str(a), '-t', str(d)) * db(g); k = len(m); x = np.arange(k) / R; m *= (np.clip(x / max(fi, .01), 0, 1) ** 1.5 * np.clip((k / R - x) / max(fo, .01), 0, 1))[:, None]; j = int(t * R); m = m[:len(U) - j]; U[j:j + len(m)] += m
def lu(x): X = np.fft.rfft(x, axis=0); q = np.fft.rfftfreq(len(x), 1 / R)[:, None]; y = np.fft.irfft(X * (q / 60) ** 2 / np.sqrt(1 + (q / 60) ** 4) * (1 + .58 * (q / 1500) ** 2 / (1 + (q / 1500) ** 2)), len(x), axis=0); return -.7 + 10 * np.log10((y ** 2).mean(0).sum() + 1e-9)
print('shot: game / music, loudness'); print('  '.join(f'{n} {lu(S[int(a * R):int((a + d) * R)]):.0f}/{lu(U[int(a * R):int((a + d) * R)]):.0f}' for n, a, d, *_ in cuts))
for name, x in (('game', S), ('music', U)):
    x.astype(np.float32).tofile(f'{OUT}.{name}.f32'); e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', f'{OUT}.{name}.f32', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr; v = [l.split('S:')[1].split()[0] for l in e.splitlines() if ' S:' in l][29::20]; print(f'{name:5} short-term LUFS every 2 s:', ' '.join(v)); os.unlink(f'{OUT}.{name}.f32')
X = (S + U)[:N]; f = int(E.get('fade', 1) * R); X[-f:] *= (np.linspace(1, 0, f) ** 1.5)[:, None]; X.astype(np.float32).tofile(OUT + '.f32')
raw = ['-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', OUT + '.f32']; e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *raw, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; I = float(e[e.rindex('I:'):].split()[1]); G = E.get('lufs', -14) - I
V = [y for n, *_ in cuts for y in ('-i', f'{D}/{n}.mp4')]; sc = f"scale={E['w']}:-2," if E.get('w') else ''
FC = ''.join(f'[{i}:v]trim=start_frame={c[3]}:end_frame={c[3] + c[4]},setpts=PTS-STARTPTS[v{i}];' for i, c in enumerate(cuts)) + ''.join(f'[v{i}]' for i in range(len(cuts))) + f'concat=n={len(cuts)}:v=1:a=0,{sc}' + (f'fade=t=in:st=0:d={E["in"]},' if E.get('in') else '') + f'fade=t=out:st={T - E.get("fade", 1)}:d={E.get("fade", 1)}[v]'
subprocess.run(['ffmpeg', '-v', 'error', '-y', *V, *raw, '-filter_complex', FC, '-map', '[v]', '-map', f'{len(cuts)}:a', '-r', f'{fps:g}', '-af', f'volume={G}dB,alimiter=limit={db(-1.5)}:attack=2:release=60:level=0,aresample={R}', '-c:v', 'libx264', '-preset', E.get('preset', 'slow'), '-crf', str(E.get('crf', 16)), '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-t', str(T), OUT], check=True)
os.unlink(OUT + '.f32'); print(f'{OUT}: {T:.2f} s at {fps:g}, mix was {I:.1f} LUFS, {os.path.getsize(OUT) / 1048576:.1f} MB'); print(' '.join(f'{a:.0f}:{n}' for n, a, *_ in cuts))
