"""Technical check of rendered shots or the finished film.   qa.py frames [shot...]   |   qa.py film out.mp4"""
import sys, os, json, subprocess, numpy as np, cv2; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import comp
W = comp.WORK; EV = json.load(open(f'{W}/events.json'))
def pops(L, D, hits, name):
    """A pop is one frame that differs from both neighbours while the neighbours agree - unless the script asks for a hit there."""
    out = []
    for i in range(1, len(L) - 1):
        a, b, c = L[i - 1:i + 2]
        if abs(b - (a + c) / 2) > .05 + 2.5 * abs(a - c) and not any(abs(i / 24 - h) < .15 for h in hits): out.append((i, round(float(b - (a + c) / 2), 3)))
    return out
if sys.argv[1] == 'frames':
    for s in sys.argv[2:] or [x for x in EV if os.path.isdir(f'{W}/frames/{x}')]:
        d = f'{W}/frames/{s}'; n = round(EV[s]['dur'] * 24); fs = [f for f in range(n) if os.path.exists(f'{d}/{f:04d}.json')]; L = []; bad = []; prev = None; D = []
        for f in fs:
            try: im, z = comp.read(f'{d}/{f:04d}.exr')
            except Exception as e: bad.append((f, str(e)[:40])); continue
            im = cv2.resize(comp.tone(im), (144, 60), interpolation=cv2.INTER_AREA); L.append(float(im.mean())); bad += [(f, 'nan')] if not np.isfinite(im).all() else []; D.append(0 if prev is None else float(np.abs(im - prev).mean())); prev = im
        print(f'{s:18s} {len(fs)}/{n}  lum {min(L):.3f}-{max(L):.3f}  biggest step {max(D):.3f} @ {fs[int(np.argmax(D))]}  pops {pops(np.array(L), D, [h[0] for h in EV[s]["hits"]] + [e[1] for e in EV[s]["ev"]], s)}  bad {bad}', flush=True)
else:
    f = sys.argv[2]; p = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_frames,duration,channels,sample_rate', '-show_entries', 'format=duration,size,bit_rate', '-of', 'json', f], capture_output=True, text=True).stdout); print(json.dumps(p['streams'])); print(p['format']); r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-vf', 'blackdetect=d=0.3:pix_th=0.06,freezedetect=n=0.0005:d=0.4', '-af', 'silencedetect=n=-60dB:d=0.4,ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr; print('\n'.join(x for x in r.splitlines() if any(k in x for k in ('black_start', 'freeze_start', 'freeze_dur', 'silence_', ' I: ', 'Peak:', 'rror')) and 'configuration' not in x))
