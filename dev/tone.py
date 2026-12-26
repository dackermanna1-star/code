"""Mean colour of each part, reference against engine render, inside the traced outlines. usage: tone.py <fit_dir>"""
import sys, re, json, numpy as np, cv2; sys.path.insert(0, 'dev'); import ref_trace as T
O = sys.argv[1]; D = '/tmp/claude-0/-home-user-code/4dc5711c-8c1c-58e7-a966-4cc6f00cae34/images/'; J = json.loads(re.search(r'REF = (.*);', open('src/poses.js').read()).group(1))
for n, R, W, H, k, e in ((1, T.R1, 400, 620, 2, 'e1.png'), (2, T.R2, 168, 250, 5, 'x/e2.png')):
    c = J[f'r{n}']['cam']; ref = cv2.imread(D + R['img'])[..., ::-1]; en = cv2.imread(f'{O}/{e}')[..., ::-1]; o = np.array([c['px'] - W / 2, c['py'] - H / 2]); M = np.zeros(ref.shape[:2], np.uint8)
    for i, (nm, p) in enumerate(R['parts']): cv2.fillPoly(M, [np.round(np.array(p)).astype(np.int32)], i + 1)
    row = []
    for i, (nm, p) in enumerate(R['parts']):
        m = cv2.erode((M == i + 1).astype(np.uint8), np.ones((3, 3), np.uint8)); ys, xs = np.where(m > 0)
        if len(ys) < 12: continue
        ex, ey = ((xs + .5 - o[0]) * k).astype(int), ((ys + .5 - o[1]) * k).astype(int); g = (ex >= 0) & (ey >= 0) & (ex < en.shape[1]) & (ey < en.shape[0]); a, b = ref[ys[g], xs[g]].astype(float), en[ey[g], ex[g]].astype(float); hi = lambda q: q[q.sum(1) >= np.percentile(q.sum(1), 60)].mean(0).round().astype(int); lo = lambda q: q[q.sum(1) <= np.percentile(q.sum(1), 30)].mean(0).round().astype(int); row.append(f"{nm:8s} lit ref {hi(a)} got {hi(b)}   dark ref {lo(a)} got {lo(b)}")
    fl = ref[1000:1060, 300:420] if n == 1 else ref[800:830, 575:605]; print(f'ref{n} floor ref', fl.reshape(-1, 3).mean(0).round(), 'got', en[int(1010 - o[1]) * k if n == 1 else int(815 - o[1]) * k, 60:200].mean(0).round()); print('\n'.join(row))
