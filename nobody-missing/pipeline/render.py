"""usage: render.py plan | shot ID.. | still ID t [ID t ..] | all WORKER/TOTAL | sheet SCENE | join"""
import sys, os, json, subprocess, hashlib, inspect, time; sys.path.insert(0, '/tmp/claude-0/s/580219458783/scratchpad/derry/t')
from stage import *
OUT = f'{R}/out/shots'; os.makedirs(OUT, exist_ok=True)
def shots():
    import show; return show.build()
def times(S): t = 0; o = {}; 
def plan(S):
    t = 0.; o = []
    for s in S: n = max(1, round(s.length() * FPS)); o.append(dict(id=s.id, start=round(t, 4), n=n)); t += n / FPS
    json.dump(dict(shots=o, total=t), open(f'{R}/out/plan.json', 'w')); return o, t
def enc(path): return subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', '-threads', '1', path], stdin=subprocess.PIPE)
def render(s):
    n = max(1, round(s.length() * FPS)); p = enc(f'{OUT}/{s.id}.tmp.mp4'); surf = skia.Surface.MakeRaster(skia.ImageInfo.Make(W, H, skia.kBGRA_8888_ColorType, skia.kPremul_AlphaType)); t0 = time.time()
    for i in range(n): s.frame(i / FPS, surf); p.stdin.write(surf.toarray(colorType=skia.kBGRA_8888_ColorType).tobytes())
    p.stdin.close(); p.wait(); os.replace(f'{OUT}/{s.id}.tmp.mp4', f'{OUT}/{s.id}.mp4'); print(s.id, n, f'{(time.time()-t0)/n*1000:.0f}ms/f', flush=True)
def still(s, t): surf = skia.Surface.MakeRaster(skia.ImageInfo.Make(W, H, skia.kBGRA_8888_ColorType, skia.kPremul_AlphaType)); s.frame(t, surf); return surf.toarray(colorType=skia.kBGRA_8888_ColorType)[..., :3].copy()
def sheet(items, name, cols=3, w=640):
    h = w * 9 // 16; rows = -(-len(items) // cols); o = np.zeros((rows * (h + 4), cols * (w + 4), 3), np.uint8)
    for i, (s, t) in enumerate(items): im = cv2.resize(still(s, t), (w, h), interpolation=cv2.INTER_AREA); cv2.putText(im, f'{s.id} {t:.1f}/{s.length():.1f}', (8, 18), 0, .5, (0, 0, 0), 3); cv2.putText(im, f'{s.id} {t:.1f}/{s.length():.1f}', (8, 18), 0, .5, (80, 255, 255), 1); y, x = divmod(i, cols); o[y * (h + 4):y * (h + 4) + h, x * (w + 4):x * (w + 4) + w] = im
    cv2.imwrite(f'{R}/out/{name}.png', o)
if __name__ == '__main__':
    m = sys.argv[1]; S = shots(); D = {s.id: s for s in S}
    if m == 'plan': o, t = plan(S); print(len(o), 'shots', f'{int(t//60)}:{t%60:04.1f}'); g = {}; [g.__setitem__(x['id'][:2], g.get(x['id'][:2], 0) + x['n'] / FPS) for x in o]; print({k: round(v, 1) for k, v in g.items()})
    elif m == 'shot': [render(D[i]) for i in sys.argv[2:]]
    elif m == 'still': a = sys.argv[2:]; sheet([(D[a[i]], float(a[i + 1])) for i in range(0, len(a), 2)], os.environ.get('SHEET', 't'), cols=min(3, len(a) // 2), w=640 if len(a) > 4 else 960)
    elif m == 'sheet': L = [s for s in S if s.id.startswith(sys.argv[2])]; a, b = (list(map(int, sys.argv[4].split('/'))) if len(sys.argv) > 4 else (0, 1)); L = L[a::b] if b > 1 else L; fr = [float(q) for q in (sys.argv[3].split(',') if len(sys.argv) > 3 else ['.5'])]; sheet([(s, min(s.length() * f, s.length() - .05)) for s in L for f in fr], f't{a}', cols=3)
    elif m == 'all':
        k, n = map(int, sys.argv[2].split('/')); only = sys.argv[3:]; T = sorted([s for s in S if not only or any(s.id.startswith(o) for o in only)], key=lambda s: -s.length()); sel = [s for i, s in enumerate(T) if (i % (2 * n) in (k, 2 * n - 1 - k))]
        for s in sel: os.path.exists(f'{OUT}/{s.id}.mp4') or render(s)
        print('WORKER DONE', k)
    elif m == 'join': o, t = plan(S); open(f'{R}/out/list.txt', 'w').write(''.join(f"file '{OUT}/{x['id']}.mp4'\n" for x in o)); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', f'{R}/out/list.txt', '-c', 'copy', f'{R}/out/picture.mp4'], check=True); print('joined', t)
