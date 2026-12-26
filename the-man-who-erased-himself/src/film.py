"""The cut.  python film.py list | sheet <from> <to> <n> <out.jpg> | chunk <i> <frames in a chunk> <dir>"""
import sys, subprocess, time
from base import *
import act0, act1, act2, act3, act4, act5, act6, act7
SHOTS.sort(key=lambda s: s['a']); N = int(X.END * FPS)
def frame(i):
    T = i / FPS; out = None
    for s in SHOTS:
        if not s['a'] <= T < s['b']: continue
        t, d = T - s['a'], s['b'] - s['a']; im = s['f'](t, d, T); k = ss(0, s['fi'], t) if s['fi'] else 1.; q = 1 - ss(d - s['fo'], d, t) if s['fo'] else 1.
        nxt = any(o['a'] < s['b'] - .02 and o['a'] > s['a'] and o['fi'] for o in SHOTS)      # someone dissolves over us: do not fade as well
        if out is None: out = fade(im, k * (1 if nxt else q))
        else: out = lay(out, im, k)
    return black() if out is None else out
if __name__ == '__main__':
    c = sys.argv[1]
    if c == 'list':
        for s in SHOTS: print(f"{s['a']:8.2f} {s['b']:8.2f} {s['b'] - s['a']:6.1f}  {s['name']}")
        e = 0.
        for s in SHOTS:
            if s['a'] > e + .05: print('   gap', round(e, 2), round(s['a'], 2))
            e = max(e, s['b'])
        print(N, 'frames', X.END)
    elif c == 'json': import json; json.dump([[s['name'], s['a'], s['b']] for s in SHOTS], open(X.W + 'shots.json', 'w'))
    elif c == 'sheet':
        a, b, n, o = float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]), sys.argv[5]; T_ = np.linspace(a, b, n); L = []; q = time.time()
        for t in T_: im = cv2.resize(frame(int(t * FPS)), (560, 315), interpolation=cv2.INTER_AREA); cv2.putText(im, f'{t:.1f}', (8, 306), 0, .5, (255, 220, 90), 1, cv2.LINE_AA); L.append(im)
        c = 3; L += [np.zeros_like(L[0])] * (-len(L) % c); cv2.imwrite(o, np.vstack([np.hstack(L[i:i + c]) for i in range(0, len(L), c)])[..., ::-1], [1, 88]); print('%.2f s a frame' % ((time.time() - q) / n))
    elif c == 'chunk':
        i, n, o = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; a, b = n * i, min(N, n * (i + 1)); f = f'{o}/{i:03d}.mkv'; p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-threads', '1', '-g', '48', f + '.part.mkv'], stdin=subprocess.PIPE)
        for k in range(a, b): p.stdin.write(frame(k).tobytes())
        p.stdin.close(); p.wait(); subprocess.run(['mv', f + '.part.mkv', f], check=True); print(i, b - a, flush=True)
