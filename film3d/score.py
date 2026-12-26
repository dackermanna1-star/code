"""The film's sound, laid from the game's own recordings and music: every step where a foot comes down, and big silences.
python3 score.py recdir out.wav      prints how loud each moment is"""
import json, os, re, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SND, MUS = HERE + '/../assets/snd/', HERE + '/../assets/mus/'; R = 48000; FPS = 24; REC, OUT = sys.argv[1] + '/', sys.argv[2]; rnd = np.random.default_rng(7); db = lambda x: 10 ** (x / 20)
AT, t = {}, 0.; BLACK = []; CUTS = []
for s in json.load(open(HERE + '/edit.json'))['shots']:
    n = round(s[-1] * FPS) / FPS
    if len(s) == 1: BLACK.append((t, t + n))
    else: AT[s[0]] = (t, n)
    CUTS.append((s[0] if len(s) > 1 else 'black', t, n)); t += n
T = t; L = int((T + 12) * R); BUS = {k: np.zeros((L, 2)) for k in ('fx', 'amb', 'mus', 'sub', 'rev', 'dry')}; C = {}
def load(f, rate=1.):
    if f not in C: p = SND + f + '.mp3' if os.path.exists(SND + f + '.mp3') else MUS + f + '.mp3'; C[f] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '2', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
    x = C[f]
    if rate == 1: return x
    i = np.arange(0, len(x) - 1, rate); return np.column_stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)])
def band(x, lp=None, hp=None):
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / R)[:, None]
    if lp: X *= 1 / np.sqrt(1 + (f / lp) ** 6)
    if hp: X *= 1 / np.sqrt(1 + (hp / np.maximum(f, 1)) ** 6)
    return np.fft.irfft(X, len(x), axis=0)
def put(f, t, g=0, rate=1., frm=0., dur=None, fi=.004, fo=.06, pan=0., lp=None, hp=None, rev=0., drive=0., back=False, bus='fx', sw=None):
    """f at t seconds; rate below 1 is slower and deeper; back plays it reversed, ending at t"""
    x = load(f, rate); x = x[int(frm * R):][:int(dur * R) if dur else None].copy(); n = len(x)
    if n < 50: return
    if lp or hp: x = band(x, lp, hp)
    if drive: k = db(drive) / max(1e-6, abs(x).max()); x = np.tanh(x * k); g = g - 4
    if back: x = x[::-1]; t -= n / R
    e = np.minimum(1, np.arange(n) / R / fi) * np.minimum(1, (n - np.arange(n)) / R / fo); q = np.arange(n) / n; e = e * sw(q) if sw else e; x = x * e[:, None] * db(g) * [min(1, 1 - pan), min(1, 1 + pan)]; i = int(t * R); x = x[max(0, -i):]; i = max(i, 0); x = x[:L - i]; BUS[bus][i:i + len(x)] += x
    if rev: BUS['rev'][i:i + len(x)] += x * rev
pick = lambda k, n: f'{k}{rnd.integers(n)}'
# ---- feet: the lowest moment of each foot, from the recording
src = open(HERE + '/film.py').read(); TAKE = {m[0]: (m[1], float(m[2]), float(m[3])) for m in re.findall(r"@shot\('(\w+)'.*?Set\('(\w+)', ([\d.]+), ([\d.]+)", src, re.S)}; BONES = {w: {b['n']: (i, np.array(b['h'])) for i, b in enumerate(json.load(open(f'{HERE}/../assets/char/{n}.json'))['bones'])} for w, n in ((0, 'girl'), (1, 'man'), (2, 'dog'))}; J = {}
def steps(shot, who, bones, rec=None, speed=1.2):
    r, t0, st = TAKE[shot]; r = rec or r; f = REC + (r + '/scene.json' if os.path.isdir(REC + r) else r + '.json'); J[f] = J.get(f) or json.load(open(f)); F = J[f]['frames']; out = []
    for b in bones:
        i, h = BONES[who[0]][b]; y = []
        for fr in F: m = [np.array(s[4]).reshape(-1, 3, 4)[i] for s in fr['s'] if s[0] == who[0] and s[1] == who[1]]; y.append(m[0][:, :3] @ h + m[0][:, 3] if m else [np.nan] * 3)
        y = np.array(y); v = np.gradient(y[:, 1]) * 60
        for k in range(3, len(y) - 3): # it was coming down, and now it is not
            if v[k - 1] < -.25 and v[k] >= -.25 and y[k, 1] < np.nanmin(y[max(0, k - 25):k + 25, 1]) + .06: out.append((k / 60 - t0) * st if rec is None else (k / 60) * st)
    d = AT[shot][1]; return sorted(x for x in out if -.02 <= x < d - .02)
def walk(shot, kind='r_conc', n=8, g=-4, who=(0, 0), bones=('footL', 'footR'), rec=None, **k):
    a = AT[shot][0]; s = steps(shot, who, bones, rec)
    for x in s: put(pick(kind, n), a + max(0, x), g + rnd.uniform(-1.5, 1.5), rate=k.get('rate', 1) * rnd.uniform(.94, 1.06), pan=k.get('pan', 0) + rnd.uniform(-.1, .1), rev=k.get('rev', .15), lp=k.get('lp'))
    return len(s)
a = lambda n, o=0.: AT[n][0] + o; z = lambda n: AT[n][0] + AT[n][1]
def hit(t, g=0., big=1.): put('boom', t, g + 1, rate=.62, drive=8, rev=.5 * big, bus='sub', fo=.4); put('slam2', t, g - 5, rate=.55, rev=.6 * big, lp=2600, fo=.5); put('collapse0', t, g - 12, rate=.6, dur=2.2, fo=1.6, lp=900, rev=.4, bus='sub')
def braam(t, g=0., d=2.6, p=.36): # a ship's horn, far too slow
    for r, h, q in ((p, 0, -.35), (p * 1.007, 0, .35), (p * .5, 2, 0), (p * 1.5, -8, 0)): put('horn', t, g + h - 3, rate=r, frm=.25, dur=d, fi=.03, fo=d * .6, pan=q, drive=14, lp=1500 if r > .3 else 500, rev=.45, bus='sub')
def rise(t, d=1.6, g=-6): put('crash', t, g, rate=.8, dur=d, back=True, hp=250, fi=.01, fo=.02, sw=lambda q: q ** 2, rev=.1); put('fall', t - d, g - 4, dur=d, fi=d * .98, fo=.01, hp=700, sw=lambda q: q ** 2)
if __name__ == '__main__':
    m = lambda *A, **k: put(*A, bus='mus', **k); am = lambda *A, **k: put(*A, bus='amb', **k)
    # ---- dread: her breath in the dark, a room far too large
    put('bi_c1', .35, -10, rate=.9, rev=.3); put('bo_c1', 1.0, -11, rate=.86, rev=.3)
    m('hole', 0, -13, rate=.8, frm=4, dur=z('04turn') + .02, fi=2.5, fo=.01); m('dread', a('02crawl') - .3, -15, frm=20, dur=z('04turn') - a('02crawl') + .3, fi=3, fo=.01)
    am('hall', a('01queue'), -10, dur=5.6, fi=.4, fo=.5); am('hall1', a('03dog') - .4, -10, dur=4.8, fi=.4, fo=.02); am('crowd', a('02crawl'), -21, rate=.7, dur=2.5, fi=.2, fo=.3, lp=700); put('shuffle1', a('01queue', .3), -9, rate=.8, rev=.4); put('shuffle2', a('01queue', 1.5), -9, rate=.75, rev=.4); put('cough1', a('01queue', 1.0), -14, rate=.85, pan=-.5, rev=.7, lp=2200); put('torch1', a('01queue', 1.2), -9, pan=.3, rev=.5)
    for x in (a('01queue'), a('02crawl'), a('03dog')): put('heart0', x, -4, rate=.72, bus='sub', drive=6); hit(x, -15, .8)
    put('tannoy0', a('02crawl', -.3), -13, rate=.72, dur=3.2, fi=.3, fo=.8, rev=.8, lp=1800, pan=-.3); put('bi_f3', a('02crawl', .5), -11, rev=.15); put('bo_f3', a('02crawl', 1.2), -11, rev=.15); put('drag2', a('02crawl', .7), -13, rate=.9); put('drag4', a('02crawl', 1.6), -13, rate=.9)
    put('growl1', a('03dog', .1), -4, rate=.62, rev=.35, lp=3200); put('chainrun0', a('03dog', .8), -15, rate=.8, dur=1.0, rev=.3)
    put('hush', a('04turn', -.3), -12, dur=2.9, fi=.6, fo=.02)
    for i in range(7): put(pick('clo', 8), a('04turn', .55 + i * .11), -9, rate=.7, pan=rnd.uniform(-.7, .7), rev=.5)
    put('gasp1', z('04turn') - .55, -4, rev=.2); rise(z('04turn'), 1.9, -5)
    put('bi_f2', a('05squad') - .42, -5, bus='dry')
    # ---- hunted
    t0, t1 = a('05squad'), z('23leap'); braam(t0, 0, 3.2); hit(t0, 0); m('run_long', t0, -3, frm=8, dur=t1 - t0, fi=.01, fo=.01); m('run_dog', a('30near'), -6, frm=10, dur=t1 - a('30near'), fi=1.5, fo=.01); put('airraid', t0 - .1, -14, rate=.8, frm=3, dur=8.8, fi=.5, fo=1.5, rev=.5, lp=1800, bus='amb', pan=-.2); put('howl', a('12man'), -15, rate=.8, dur=t1 - a('12man'), fi=1.5, fo=.02, bus='amb')
    n = [walk('05squad', 'r_wet', 6, -3), walk('06feet', 'r_wet', 6, 2, rev=.1), walk('30near', 'r_wet', 6, -1), walk('10gate', 'r_wet', 6, -3), walk('08face', 'r_wet', 6, -6), walk('11above', 'r_wet', 6, -8, rev=.5), walk('09crowd', 'r_conc', 8, -1), walk('27train', 'r_metal', 7, 0, rev=.3), walk('13bridge', 'r_metal', 7, -1, rev=.4), walk('16leap', 'r_metal', 7, -3), walk('14glass', 'r_conc', 8, -1)]
    for k in range(6):
        for sh, g in (('05squad', -6), ('06feet', -4), ('12man', -2), ('11above', -9)): n.append(walk(sh, 'r_boot', 7, g - k, (1, k), rec='squad_run', pan=(k % 3 - 1) * .5, rev=.3))
    paw = ('fpawL', 'fpawR', 'hpawL', 'hpawR')
    for sh, g in (('07dog', 2), ('30near', -3), ('10gate', -4), ('23leap', 2)): n.append(walk(sh, 'paw', 8, g, (2, 1), paw, rate=.8, rev=.15))
    print('steps', n)
    for sh, k in (('05squad', (0, 3, 1)), ('30near', (2, 5, 0)), ('08face', (1, 4, 2)), ('09crowd', (3, 0, 4)), ('13bridge', (5, 1, 3))): # her breath, ragged
        for i, b in enumerate(k): x = .12 + i * .62; x < AT[sh][1] - .2 and (put(f'bi_f{b}', a(sh, x), -7 + (sh == '08face') * 4, rev=.08), put(f'bo_f{b}', a(sh, x + .3), -7 + (sh == '08face') * 4, rev=.08))
    put('shout1', a('05squad', .5), -9, rate=.86, rev=.6, pan=-.4, lp=2600); put('radio1', a('12man', .05), -8, rate=.9, dur=1.1, rev=.2); put('shout3', a('12man', .3), -6, rate=.84, rev=.5, pan=.3); put('beastbreath', a('12man'), -8, rate=1.1, dur=1.0, lp=1500); put('helicopter', a('11above', -.4), -7, frm=4, dur=2.7, fi=.5, fo=.5, lp=2500, rev=.2); put('shout0', a('11above', .8), -12, rate=.86, rev=.9, pan=-.5)
    put('bark3', a('30near', .35), -8, rate=.82, rev=.5, pan=-.3); put('bark0', a('30near', .85), -7, rate=.8, rev=.4, pan=-.2); put('growl2', a('07dog'), 0, rate=.70, rev=.2, drive=6); put('bark6', a('07dog', .45), -2, rate=.76, rev=.25); put('growl0', a('07dog', .5), -3, rate=.6); hit(a('07dog'), -7, .5); put('pant', a('07dog'), -8, rate=.8, dur=1.0)
    put('bark5', a('10gate', .3), -5, rate=.8, rev=.4); gs = a('10gate', .86); put('slam1', gs, 2, rate=.8, rev=.8, drive=6); put('gate1', gs, -4, rate=.8, dur=1.3, fo=.8, rev=.6); hit(gs, 0); put('bark2', gs + .22, -11, rate=.76, lp=900, rev=.4); put('chainrun1', gs + .1, -10, rate=.8, dur=.8, rev=.4)
    braam(a('12man'), -2, 2.6, .40); hit(a('12man'), -2); hit(a('09crowd'), -5); put('murmur', a('09crowd'), -8, dur=1.7, fo=.05, fi=.02, rate=.8); put('crash', a('09crowd', .72), -9, rate=1.1, dur=1.2, fo=.8, rev=.3)
    put('trainroll', a('27train', -.2), -3, frm=3, dur=1.65, fi=.2, fo=.05); put('trainwhistle', a('27train', .1), -8, rate=.62, dur=2.2, fi=.02, fo=1.2, rev=.6); hit(a('27train'), -4); put('squeal1', a('13bridge'), -13, rate=.7, rev=.5); put('siren0', a('13bridge'), -13, rate=.8, dur=3.2, fi=.1, fo=.4, rev=.5, pan=.4); put('bark4', a('13bridge', .3), -9, rate=.85, rev=.8, pan=-.4); put('bark7', a('13bridge', .95), -8, rate=.82, rev=.8, pan=-.4)
    put('creak2', a('16leap'), -6, rate=.7, rev=.4); put('gust', a('16leap'), -6, frm=2, dur=1.5, fi=.1, fo=.1); put('huh1', a('16leap', .25), -6, rev=.3); put('metalhit', a('16leap', .95), -2, rate=.7, rev=.6); put('glassbreak', a('14glass'), 2, rate=.8, rev=.4); put('glassrain0', a('14glass', .02), -3, dur=1.6, fo=.3, rev=.3); hit(a('14glass'), -2); put('gasp2', a('14glass', .25), -6, rev=.3); hit(a('14glass', .95), -6)
    rise(z('23leap'), 2.1, -3); put('growl3', a('23leap'), 2, rate=.72, drive=8, rev=.1); put('bark1', a('23leap', .22), 3, rate=.72, drive=8, rev=.0); put('bark6', a('23leap', .45), 3, rate=.66, drive=8)
    # ---- the first dark: nothing at all, then her heart
    for i in range(2): put('heart0', z('23leap') + .75 + i * .62, 1 - i * 3, rate=.7, bus='dry', drive=5)
    # ---- falling, water
    t = a('17drop'); put('gust', t, -1, frm=4, dur=1.5, fi=.05, fo=.02, sw=lambda q: .3 + q); put('fall', t, -8, dur=1.5, fi=1.2, fo=.01); rise(z('17drop'), 1.4, -6); put('huh2', t + .05, -7, rev=.6); put('flap1', t, -9, rate=1.2, dur=1.5, fo=.02); w = z('17drop'); put('plunge0', w, 3, rate=.75, rev=.2, lp=2400, dur=3.2, fo=1.5); hit(w, -1); m('under', w, -3, dur=a('20edge') - w - .1, fi=.3, fo=.7, rate=.8)
    m('cistern', w + .2, -13, frm=30, dur=a('20edge') - w, fi=1.2, fo=.5, lp=900)
    for i in range(4): put(pick('bub', 5), a('18water', .1 + i * .45), -8, rate=.7, lp=1500, rev=.3, pan=rnd.uniform(-.4, .4))
    for i in range(3): put('heart0', a('18water', .15 + i * .72), -1, rate=.66, bus='sub', drive=5)
    # ---- what stands in the wood
    e0, e1 = a('20edge'), z('22aim'); m('hollow', e0, -10, frm=12, dur=e1 - e0, fi=1.2, fo=.01); m('hole', e0, -9, rate=.7, frm=20, dur=e1 - e0, fi=.8, fo=.01); am('howl', e0, -17, rate=.7, dur=6.8, fi=1, fo=.3); am('leaves', e0, -18, dur=6.8, fi=.5, fo=.3)
    hit(e0, -5, 1.2); put('crow1', e0 + 1.1, -15, rate=.7, rev=1., pan=.6); put('stonegrind1', e0 + 1.4, -13, rate=.45, dur=3., fi=.8, fo=1.2, lp=500, rev=.6)
    l = a('21lean'); put('creak1', l + .3, -6, rate=.42, rev=.6, pan=-.3); put('creak3', l + 1.5, -5, rate=.38, rev=.6, pan=-.2); put('beastbreath', l + .4, -6, rate=.62, frm=1, dur=3.1, fi=1.4, fo=.02, lp=1300, rev=.4); put('twig2', l + .9, -9, rate=.8, rev=.5); put('groan2', l + 1.9, -10, rate=.40, rev=.8, fo=.4); put('bi_f6', l + 2.7, -9, rev=.15)
    for i in range(3): put('heart0', l + .5 + i * .95, -4, rate=.7, bus='sub', drive=5)
    q = a('22aim'); hit(q, -3); m('cordon', q, -10, frm=25, dur=z('22aim') - q, fi=.4, fo=.005)
    for i in range(9): put(pick('latch', 6), q + .55 + ((i * 5) % 9) * .07 + .15, -6, rate=.8, pan=(i - 4) * .2, rev=.35); put('torch1', q + .5 + ((i * 5) % 9) * .07, -12, pan=(i - 4) * .2, rev=.3)
    put('groan1', q + .9, -9, rate=.7, rev=.6, pan=.1); put('swell', z('22aim') - 2.0, 2, rate=2.2, dur=2.0, fi=.5, fo=.005, bus='sub'); rise(z('22aim'), 1.6, -5)
    # nothing is heard. it stops. then the fall
    f = a('24fall'); m('hole', f - .25, -3, rate=.62, frm=40, dur=z('25bow') - f + .27, fi=1.4, fo=.01); m('climb', f + 1, -7, frm=48, dur=z('25bow') - f - 1, fi=2.2, fo=.01); am('gust', f, -13, rate=.6, dur=3.4, fi=.8, fo=.6, lp=900); put('bo_c2', f + .5, -11, rate=.8, rev=.9)
    b = a('25bow'); braam(b, -4, 3.6, .30); hit(b, -3, 1.2)
    for i in range(6): put(pick('creak', 5), b + .3 + i * .5, -12, rate=.45, rev=.7, pan=rnd.uniform(-.8, .8), lp=1500)
    rise(z('25bow'), 2.4, -4); hit(z('25bow'), 0, 1.4)
    # her
    h = a('26end'); m('hole', h, -20, rate=.6, frm=70, dur=3.3, fi=1.5, fo=.01); put('bi_c2', h + .4, -5, rate=.88, rev=.08); put('bo_c2', h + 1.3, -6, rate=.86, rev=.08); put('bi_c3', h + 2.35, -4, rate=.9, rev=.05); braam(z('26end'), 1, 2.4, .30); hit(z('26end'), 3, 1.6)
    # ---- mix
    for x0, x1 in ((z('04turn'), a('05squad')), (z('23leap'), a('17drop')), (z('22aim'), a('24fall') - .25)): # the hard silences: room and music stop dead
        i, j = int(x0 * R), int(x1 * R)
        for k in ('amb', 'mus', 'fx', 'sub'): BUS[k][i:j] *= np.exp(-np.arange(j - i) / R * 60)[:, None]
        BUS['rev'][i:j] = 0
    ir = rnd.normal(0, 1, (int(3.2 * R), 2)) * np.exp(-np.arange(int(3.2 * R)) / R * 2.3)[:, None]; ir = band(ir, 3200, 130); ir /= np.sqrt((ir ** 2).sum(0)); n2 = 1 << int(np.ceil(np.log2(L + len(ir)))); wet = np.fft.irfft(np.fft.rfft(BUS['rev'], n2, axis=0) * np.fft.rfft(ir, n2, axis=0), n2, axis=0)[:L]
    for x0, x1 in ((z('04turn'), a('05squad')), (z('23leap'), a('17drop')), (z('22aim'), a('24fall') - .25)): i, j = int(x0 * R), int(x1 * R); wet[i:j] *= np.exp(-np.arange(j - i) / R * 7)[:, None]
    hits = np.convolve(abs(BUS['sub']).max(1)[::48], np.exp(-np.arange(400) / 160) / 160, 'full'); duck = 1 / (1 + 1.6 * np.repeat(hits, 48)[:L]); duck = np.pad(duck, (0, max(0, L - len(duck))), constant_values=1)[:, None]
    X = BUS['dry'] + BUS['fx'] + BUS['amb'] + (BUS['mus']) * duck + band(BUS['sub'], None, 28) + wet * .8; X = X[:int(T * R)]; X[-int(.8 * R):] *= np.linspace(1, 0, int(.8 * R))[:, None]; X = np.tanh(X * .8) / .8
    raw = OUT + '.f32'; X.astype(np.float32).tofile(raw); inp = ['-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', raw]; e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *inp, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr; I = float(e[e.rindex('I:'):].split()[1]); G = -14.5 - I
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *inp, '-af', f'volume={G}dB,alimiter=limit={db(-1.4)}:attack=3:release=90:level=0,aresample={R}', '-c:a', 'pcm_s24le', OUT], check=True); os.unlink(raw); Y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', OUT, '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2)
    F = np.fft.rfftfreq(4800, 1 / R); print(f'{T:.2f} s, mix was {I:.1f} LUFS')
    for n, s0, d in CUTS:
        y = Y[int(s0 * R):int((s0 + d) * R)].mean(1); P = np.mean([abs(np.fft.rfft(y[i:i + 4800] * np.hanning(4800))) ** 2 for i in range(0, max(1, len(y) - 4800), 2400)], 0); lv = lambda p, q: 10 * np.log10(P[(F >= p) & (F < q)].sum() / 4800 / 900 + 1e-9); print(f'{s0:6.2f} {n:8} peak {20 * np.log10(abs(y).max() + 1e-6):5.1f}  sub {lv(20, 90):5.0f} low {lv(90, 350):5.0f} mid {lv(350, 2500):5.0f} high {lv(2500, 12000):5.0f}')
