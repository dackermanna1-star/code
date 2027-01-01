"""The five worlds, the room they start from, and the five passages.   scenes.py <name>|all  ->  stems/<name>.npy"""
from engine import *
def steps(name, k, dur=.5, lo=60, hi=9000):
    """cut single footfalls out of a walking take"""
    x = load(name, lo=lo, hi=hi); e = np.convolve(np.abs(x).mean(0), np.ones(n_(.03)) / n_(.03), 'same'); out = []
    while len(out) < k: i = int(e.argmax()); e[max(0, i - n_(.38)):i + n_(.38)] = 0; y = x[:, max(0, i - n_(.09)):i - n_(.09) + n_(dur)].copy() if i > n_(.09) else x[:, :n_(dur)].copy(); y *= env(y.shape[1], [(0, 0), (.02, 1), (dur * .6, 1), (dur, 0)]); out.append(y / np.abs(y).max() * .5)
    return [out[i] for i in rng(name).permutation(k)]
def walk(S, name, times, g, **k):
    for i, (u, y) in enumerate(zip(times, steps(name, len(times), **k))): S.at(y, u - .09, float(np.degrees(yaw(S.sc, u))) + (14 if i % 2 else -14), 1.7, g, ref=1.7, sg=.5)
def cut(name, t0, dur, fi=.15, fo=.3, **k): x = load(name, t0, dur, **k); return x * env(x.shape[1], [(0, 0), (fi, 1), (x.shape[1] / SR - fo, 1), (x.shape[1] / SR, 0)])
def intro():
    S = Stem('intro'); n = S.n; tone = noise(n, 'room', 40, 420, 2) * .5 + noise(n, 'room2', 400, 3000, 2) * .05; S.put(tone, 0, -25)
    win = fit(load('balt', lo=70, hi=520), n, 1).mean(0); S.at(win, 0, 38, 2.2, -19, ref=1.6, occ=.55); gv = load('retiro', 20, 20, lo=250, hi=1700).mean(0)[:n]; S.at(gv, 0, 44, 6., -17, ref=3., occ=.80)                  # the city, through old glass
    for k in range(18): c = modes(n_(.16), [620, 1480, 2210], [.014, .010, .006], [.5, .3, .2], ('tock', k % 2)) * (.9 if k % 2 else .7); S.at(c, .35 + k * 1., -75, 3.6, -20, ref=1.2, occ=.25)                                   # a wall clock behind the right shoulder
    ritual(S); return S.reverb(.55, -9, hi=5200).fades(0, 0, 17.3, 19.0)
def florida():
    S = Stem('florida'); ch = load('frogs_geese', 4, 110, lo=900, hi=6500, rms=-22); S.bed(ch, -13, 'ch', [(-2.5, 1), (8, .8), (16, .55), (30, .5)]); bd = load('fl_birds', lo=1900, rms=-22); S.bed(bd, -15, 'bd', [(-2.5, .6), (4, 1), (30, 1)], ring=(70, 160, -95, -25), sg=.5)
    wl = load('lap_gentle', 10, 80, lo=150, hi=7000); S.bed(wl, -19, 'wl', ring=(20, 75, -70, -15)); S.at(fit(load('lap_rocks', lo=200), S.n, 2), S.u0, -28, 3., -17, ref=2.); ai = noise(S.n, 'air', 180, 1500, 2) * slow(S.n, 'g', .22, .25, 1.) ** 1.5; S.bed(ai, -12, 'ai')
    lv = noise(S.n, 'lv', 2200, 8000) * slow(S.n, 'g', .22, 0, 1.) ** 2.2 * slow(S.n, 'lv2', 9, .6, 1); S.at(lv, S.u0, 30, 14, -6, ref=9.)                                                                                          # wind in the cypress crowns
    for u, t0, d, az, r, g in ((1.0, .4, 3.0, 62, 26, 0), (8.2, 6., 3.2, 58, 24, -1), (20.0, 2.4, 2.6, -80, 34, 0)): S.at(cut('pond_eve', t0, d, lo=500, hi=5000, rms=-18), u, az, r, g, ref=12)                                     # green tree frogs
    for u, t0, az in ((6.0, 22.9, 15), (17.9, 24.3, -62)): S.at(cut('pond_eve', t0, 1.5, lo=110, hi=1600, rms=-15), u, az, 20, 2, ref=12)                                                                                            # bullfrog
    for u, t0, d, az, g in ((3.2, 7., 6., 8, -3), (11.0, 14.6, 4.5, 35, -5)): S.at(cut('crane', t0, d, .4, 1., lo=400, hi=5200, rms=-18), u, az, 260, g - 3, ref=90, sg=1.6)                                                              # sandhill cranes, far off
    for u, t0 in ((12.3, 4.6), (23.2, 15.3)): S.at(cut('redwing', t0, 2.0, lo=1500, hi=9500, rms=-17), u, -55, 30, -2, ref=14)
    g_ = cut('gator', 0., 9.3, .5, .8, lo=32, hi=900, rms=-14); gb = g_[:, :n_(8.6)]; S.at(gb, 14.4, -43, 12., -1, ref=7., sg=.7); t = np.arange(n_(3.)) / SR; 
    for u in (15.3, 18.4): q = (np.sin(2 * np.pi * 19 * t) * .6 + np.sin(2 * np.pi * 38 * t) + .5 * np.sin(2 * np.pi * 57 * t)) * np.hanning(len(t)) ** 1.2 * (1 + .6 * np.sin(2 * np.pi * 19 * t)); S.at(q.astype(np.float32) * .22, u, -43, 12., -5, ref=9.); S.at(noise(len(t), ('dance', u), 900, 5200) * np.hanning(len(t)) ** 2 * (.5 + .5 * np.sign(np.sin(2 * np.pi * 19 * t))), u, -43, 12., -14, ref=9.)                # infrasonic part of the bellow makes the water dance
    for u, az, d in ((9.6, 20, 9), (19.6, -20, 7)): m = n_(.5); pl = noise(m, ('pl', u), 350, 5200) * np.exp(-np.arange(m) / SR / .07) + np.sin(2 * np.pi * np.cumsum(np.linspace(420, 950, m)) / SR) * np.exp(-np.arange(m) / SR / .035) * .5; S.at(pl, u, az, d, -11, ref=5.)
    walk(S, 'mudsteps', (3.2, 5.1, 12.5, 14.3, 16.0), -15); ritual(S); return S.reverb(1.15, -12, .02, 200, 5200).fades(-2.1, .2, 27.2, 29.0)
def devonian():
    S = Stem('devonian'); sea = load('lap_ocean', 5, 130, lo=60, hi=9000, rms=-21); S.bed(sea, -10, 'sea', ring=(18, 62, -62, -14)); near = fit(load('lap_rocks', lo=180), S.n, 5); kd = np.interp(S.u0 + np.arange(S.n) / SR, [0, 11.2, 13.4, 18.6, 20.8, 30], [3.4, 2.6, 1.0, 1.0, 2.8, 3.]); S.at(near, S.u0, -4, kd, -7, ref=1.0)
    S.at(fit(load('lap_gentle', 20, 70, lo=250), S.n, 6), S.u0, 48, 5., -9, ref=3.); w = noise(S.n, 'w', 120, 900, 2) * slow(S.n, 'gw', .2, .3, 1.) ** 1.6; S.bed(w, -9, 'w'); S.at(noise(S.n, 'cliffw', 500, 2600) * slow(S.n, 'gw', .2, 0, 1.) ** 3, S.u0, -60, 9., -8, ref=6.)
    S.at(fit(load('trickle', lo=500, hi=9000), S.n, 7), S.u0, -72, 7., -16, ref=4.); S.at(fit(load('waves_lima', 0, 90, lo=40, hi=1400), S.n, 9), S.u0, 5, 320., 3, ref=90.)                                                            # outer shore, far
    r = rng('bub')
    for k in range(38): u = r.uniform(12.6, 19.8) if k < 26 else r.uniform(0, 26); m = n_(.10); f = r.uniform(600, 1700); t = np.arange(m) / SR; S.at((np.sin(2 * np.pi * (f * t + f * 2.2 * t * t)) * np.exp(-t / .016) * .5).astype(np.float32), u, r.uniform(-30, 25), r.uniform(1., 2.), -23 + r.uniform(-4, 3), ref=1.)
    walk(S, 'gravelsteps', (3.7, 5.4, 8.3, 9.9, 20.4), -15, lo=150); S.at(cloth(1.6, 'kn'), 11.5, 0, .7, -14, ref=.7); S.at(steps('gravelsteps', 7, .6)[6], 13.0, -6, 1., -12, ref=1.); S.at(cloth(1.4, 'kn2'), 18.9, 0, .7, -15, ref=.7)
    ritual(S); return S.reverb(.9, -13, .016, 220, 6500, echoes=((.065, .35, -.7), (.19, .16, -.4))).fades(-2.0, .0, 27.3, 29.4)
def future():
    S = Stem('future'); w = load('cactus', 0, 118, lo=90, hi=3600, rms=-20); S.bed(w, -9, 'w', [(-2.5, .7), (5, 1.), (12, .55), (17, .9), (26, .8)]); lw = noise(S.n, 'lw', 28, 170, 2) * slow(S.n, 'glw', .15, .3, 1.); S.bed(lw, -4, 'lw')
    u = S.u0 + np.arange(S.n) / SR; g = slow(S.n, 'gv', .28, 0, 1)
    for f, az, d in ((212, -52, 26.), (318, 40, 30.), (471, 88, 22.)): q = np.cumsum(f * (1 + .10 * (g - .5))) / SR; to = (np.sin(2 * np.pi * q) + .3 * np.sin(4 * np.pi * q)) * slow(S.n, ('t', f), 3, .5, 1) * g ** 2.5 + noise(S.n, ('tn', f), f * .9, f * 1.1) * g ** 2 * 3; S.at(to.astype(np.float32), S.u0, az, d, -14, ref=12.)           # wind finding notes in the pinnacles
    sd = noise(S.n, 'sand', 3800, 11000) * slow(S.n, 'gv', .28, 0, 1) ** 3 * slow(S.n, 'sg', 30, .3, 1); S.at(sd, S.u0, -12, 3., -8, ref=2.); S.at(fit(load('mudpot', 5, 100, lo=70, hi=3200), S.n, 3), S.u0, -38, 9., -7, ref=5.); S.at(fit(load('hotspring', 20, 120, lo=150, hi=6000), S.n, 4), S.u0, 18, 5., -13, ref=3.)
    S.at(fit(load('fumarole', 3, 50, lo=300, hi=6500), S.n, 5), S.u0, 70, 60., -5, ref=25.); r = rng('salt')
    for k in range(46): uu = r.uniform(-.5, 25); c = modes(n_(.05), [r.uniform(1800, 3400), r.uniform(4200, 7800)], [.005, .003], [.6, .4], ('s', k)); S.at(c, uu, r.uniform(-95, 95), r.uniform(1.5, 8), -20 + r.uniform(-6, 3), ref=1.5)                                                                # salt crust ticking in the heat
    for uu, az in ((6.1, -64), (13.9, 74)): x = cut('rock4', 0, 3., .05, 1.2, lo=60, hi=2200, rms=-16); S.at(x, uu, az, 240., -3, ref=90., sg=1.6)
    walk(S, 'snowsteps', (3.5, 5.6, 7.5, 11.6, 14.2), -13, lo=220, hi=6000); ritual(S); return S.reverb(2.6, -11, .03, 140, 3800, echoes=((.42, .22, .5), (.77, .14, -.6))).fades(-2.0, .6, 23.2, 25.0)
def brooklyn():
    S = Stem('brooklyn'); wl = load('lap_gentle', 0, 120, lo=140, hi=8000, rms=-21); S.bed(wl, -11, 'bw', ring=(22, 70, -60, -18)); S.bed(load('gullvoice', 2, 38, lo=420, hi=7000, rms=-23), -14, 'gv', ring=(60, 150, -140, -50)); gr = noise(S.n, 'gr', 1700, 9000) * slow(S.n, 'gg', .3, .1, 1.) ** 1.8 * slow(S.n, 'gg2', 14, .6, 1); S.at(gr, S.u0, 8, 2.4, -7, ref=2.)
    S.bed(noise(S.n, 'br', 90, 700, 2) * slow(S.n, 'gg', .3, .3, 1.), -11, 'br'); u = S.u0 + np.arange(S.n) / SR
    for k, (u0, t0, d_, a0, a1, d) in enumerate(((.8, 6.9, 5., 40, 5, 45), (9.5, 17.6, 7., 60, 20, 60), (17.0, 15., 6.5, -20, -75, 38))): x = cut('gulls', t0, d_, .3, .8, lo=1100, hi=8000, rms=-17); m = x.shape[1]; S.at(x, u0, np.linspace(a0, a1, m), d, -3, ref=25)
    fr = load('ferry', 10, 40, lo=45, hi=1800).mean(0)[:S.n]; S.at(fr, S.u0, np.interp(u, [-2, 28], [62, 24]), np.interp(u, [-2, 12, 28], [260, 190, 320]), 3, ref=80.)                                                                     # electric ferry crossing
    for u0, a0, a1, d in ((4.6, -24, -66, 130.), (15.2, -70, -22, 120.)): x = cut('tram', .6, 6.4, 1.6, 2.2, lo=120, hi=2600, rms=-16); S.at(x, u0, np.linspace(a0, a1, x.shape[1]), d, 0, ref=55.)                                        # trams on the rebuilt deck
    S.at(cut('retiro', 62, 24, 1.5, 3, lo=260, hi=2800, rms=-20), .5, 165, 24., -2, ref=14.)                                                                                                                                          # people on the promenade, behind
    for uu in (2.2, 6.7, 11.1, 16.3, 20.6): b = bell(466.2, 2.6, br=.7) + .5 * bell(699, 2.6); S.at(b, uu, 26, 420., -4, ref=110., sg=2.)
    walk(S, 'gravelsteps', (3.4, 5.2, 7.0, 10.4, 12.3, 14.2), -19, lo=90, hi=3600); ritual(S); return S.reverb(1.5, -12, .03, 200, 5000, echoes=((.23, .18, -.6), (.51, .10, .4))).fades(-2.1, .1, 27.2, 28.9)
def iceland():
    S = Stem('iceland'); T = S.T; calm = [(-2.5, 1.2), (3, 1.), (16, .9), (21, .55), (25, .85), (29, .6), (40, .5)]; S.bed(load('tramont', 12, 120, lo=45, hi=7000, rms=-20), -6, 'tr', calm); S.bed(load('swiss', 2, 48, lo=200, hi=9000, rms=-21), -12, 'sw', calm); u = S.u0 + np.arange(S.n) / SR
    sn = noise(S.n, 'snow', 3000, 12500) * slow(S.n, 'gs', .33, 0, 1) ** 2.6 * slow(S.n, 'gs2', 24, .45, 1); S.at(sn, S.u0, 12, 2.5, -5, ref=2.); S.bed(load('singlake', 18, 105, lo=180, hi=3000, rms=-20), -15, 'sl', [(-2.5, .5), (4, 1), (40, .8)], sg=.9)                                                                     # the ice sheet sings
    for k, (uu, t0, az, d, g) in enumerate(((3.9, 24.2, 44, 90, 2), (7.6, 42.9, 20, 160, 3), (13.1, 30.6, -40, 110, 2), (19.3, 64.8, -12, 30, -2), (24.4, 24.2, 60, 200, 3), (33.0, 42.9, -50, 240, 2))): S.at(cut('refreeze', t0, 3.2, .05, .8, lo=70, hi=2600, rms=-17), uu, az, d, g - 4, ref=60., sg=1.6)
    S.at(cut('calving', 10.6, 13., .3, 6., lo=28, hi=1700, rms=-15), 9.4, 35, 1500., -3, ref=500., sg=1.3)                                                                                                                                                                             # a calving, kilometres away
    t = np.arange(n_(6.)) / SR; gm = (np.sin(2 * np.pi * np.cumsum(58 + 9 * np.sin(2 * np.pi * .31 * t) + 14 * slow(len(t), 'gm', 4)) / SR) + .5 * noise(len(t), 'gmn', 90, 320)) * np.hanning(len(t)) * slow(len(t), 'gm2', 11, .2, 1); S.at(gm.astype(np.float32), 16.9, -12, 9., -5, ref=6., sg=1.5); cv = noise(S.n, 'crev', 60, 210) * env(S.n, [(0, 0), (18., 0), (21., 1), (25., 1), (27.5, 0), (50, 0)]); S.at(cv, S.u0, -12, 4., 2, ref=3., sg=1.5)      # looking into the crevasse
    r = rng('drip')
    for k in range(9): uu = r.uniform(18.5, 25.); m = n_(.2); tt = np.arange(m) / SR; S.at((np.sin(2 * np.pi * r.uniform(900, 1500) * tt * (1 + tt)) * np.exp(-tt / .02)).astype(np.float32) * .4, uu, -12, 6., -17, ref=3., sg=3.)
    walk(S, 'snowsteps', (3.3, 5.1, 6.9, 10.4, 12.6, 14.8, 16.9), -10, lo=90); ritual(S, final=True)
    k = TL.SEGD['iceland'][1] - TL.SEGD['iceland'][0]                                                                                                                                                                                                                        # the closing: the watch keeps offering other times
    for j in range(6): uu = 34.2 + .62 * j; S.at(detent(('f', j)), uu, 2, .45, -11, ref=.45, sg=.5); S.at(detent(('f2', j)), uu + .12, 2, .45, -15, ref=.45, sg=.5); S.at(bell((587.3, 659.3, 880., 987.8, 1174.7, 880.)[j], 1.8, br=.4), uu + .30, 2, .45, -23, ref=.45, sg=1.5)
    m = n_(k - 29.5); S.put(pad(m, [73.4, 110., 146.8, 220., 293.7, 370., 440.], 'end', 1500) * env(m, [(0, 0), (4.5, .7), (k - 29.5 - 2.6, 1.), (k - 29.5, 0.)]), 29.5, -11); return S.reverb(3.4, -11, .04, 120, 4200, echoes=((.62, .24, .3), (1.15, .18, -.3), (1.9, .10, .6))).fades(-2.2, .2, k - 2.4, k - .05)
# ================================================================ the passages: stereo, no head, everything from tau = 0
def riser(n, f0, f1, seed, T, w=.55):
    """band of noise sweeping up, wide"""
    out = np.zeros((2, n), np.float32); t = np.arange(n) / SR
    for k in range(7): f = f0 * (f1 / f0) ** (k / 6.); c = (k + .5) / 7 * T; out += noise(n, (seed, k), f * .75, f * 1.35, 2) * np.exp(-((t - c) / (T * .17)) ** 2)
    return out * w
def boom(dur, f0=68, f1=30, seed=0): n = n_(dur); t = np.arange(n) / SR; x = np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 7)) / SR) * np.exp(-t * 2.4) + noise(n, ('b', seed), 40, 420) * np.exp(-t * 8) * 1.6; return np.stack([x, x]).astype(np.float32) * .6
def pan(x, p): p = np.broadcast_to(p, x.shape); return np.stack([x * np.sqrt((1 + p) / 2), x * np.sqrt((1 - p) / 2)]).astype(np.float32)
def beat(n, f0, f1, T, depth=.8):
    """same accelerating day/night count as the picture (fx.days)"""
    t = np.arange(n) / SR; ph = 2 * np.pi * (f0 * t + (f1 - f0) * t * t / 2 / T); return (1 - depth * (1 - (.5 + .5 * np.sin(ph)))).astype(np.float32)
class Mix:
    def __init__(s, T, tail=1.6): s.T = T; s.n = n_(T + tail); s.x = np.zeros((2, s.n), np.float32); s.t = np.arange(s.n) / SR
    def put(s, y, u=0., g=0.): y = np.stack([y, y]) * .7071 if y.ndim == 1 else y; o = n_(u); k = min(y.shape[1], s.n - o); s.x[:, o:o + k] += y[:, :k] * db(g)
    def done(s, rt=2.2, g=-11, seed=0): m = n_(rt * 1.2); t = np.arange(m) / SR; ir = noise(m, ('tr', seed), 180, 6500, 2) * np.exp(-6.9 * t / rt); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); s.x += np.stack([fftconvolve(s.x[e], ir[e])[:s.n] for e in (0, 1)]).astype(np.float32) * db(g); return s.x * env(s.n, [(0, 1), (s.T, 1), (s.n / SR, 0)])
def T1():
    M = Mix(5.); n, t = M.n, M.t; M.put(boom(2.2, 74, 31, 1), 0, 0); M.put(riser(n, 180, 5200, 't1', 4.2), 0, -7); e = env(n, [(0, 0), (.6, 1), (3.3, 1), (4.7, 0), (9, 0)]); g = np.zeros((2, n), np.float32)
    for k, f in enumerate((146.8, 220., 329.6, 440., 659.3, 987.8)): fr = f * 2 ** (np.clip(t / 4.4, 0, 1) ** 2 * 1.0) * (1 + .006 * np.sin(2 * np.pi * (5 + k) * t)); ph = 2 * np.pi * np.cumsum(fr) / SR; g += pan((np.sin(ph + 1.8 * np.sin(ph * 1.5) * np.exp(-t * .5)) * .25).astype(np.float32), .7 * np.sin(2 * np.pi * (.25 + .07 * k) * t + k))
    M.put(g * e * beat(n, 1.2, 15, 5., .75), 0, -9); rip = np.sin(2 * np.pi * np.cumsum(90 + 60 * np.sin(2 * np.pi * 2.7 * t)) / SR) * np.exp(-t * 1.1); M.put(rip.astype(np.float32), 0, -12); wh = noise(n, 't1w', 250, 2600, 2) * env(n, [(0, 0), (1.2, .25), (2.9, 1.), (3.7, .35), (5, 0), (9, 0)]); M.put(wh, 0, 0); M.put(boom(1.6, 50, 27, 2), 2.75, -4); return M.done(1.8, -9, 1)
def T2():
    M = Mix(5.); n, t = M.n, M.t; M.put(boom(2., 60, 26, 3), 0, 0); M.put(cut('rock3', 2, 6, .1, 1.5, lo=45, rms=-15) * env(n_(6), [(0, .3), (.7, 1), (2.2, .8), (4.5, .6), (6, 0)]), .05, 1); M.put(cut('rock1', 0, 5., .05, 1., lo=70, rms=-15), .35, -1); M.put(cut('rock4', 0, 4., .05, .8, lo=70, rms=-16), 3.1, 0)
    q = np.clip((t - .45) / 4.3, 0, 1); v = q ** 1.0 * (1 - q ** 5); rush = np.zeros((2, n), np.float32)
    for k, (a, b) in enumerate(((60, 160), (160, 420), (420, 1100), (1100, 2900))): rush += noise(n, ('r', k), a, b, 2) * (v ** (1 + .6 * k) * 1.4).astype(np.float32)
    lay = .55 + .45 * np.sin(2 * np.pi * np.cumsum(1.2 + 9 * v) / SR); M.put(rush * lay.astype(np.float32), 0, 1); dr = np.sin(2 * np.pi * np.cumsum(92 * 2 ** (-1.35 * np.clip(t / 4.2, 0, 1))) / SR); dr = dr + .5 * np.sin(2 * np.pi * np.cumsum(138 * 2 ** (-1.35 * np.clip(t / 4.2, 0, 1))) / SR); M.put((dr * env(n, [(0, 0), (.5, .8), (3.6, 1), (4.8, 0), (9, 0)])).astype(np.float32), 0, -9); r = rng('peb')
    for k in range(70): u = r.uniform(.4, 4.3); c = modes(n_(.06), [r.uniform(700, 1500), r.uniform(2000, 4200)], [.008, .004], [.6, .4], ('p', k)); M.put(pan(c, r.uniform(-.9, .9)), u, -15 + r.uniform(-6, 2))
    lt = noise(n, 't2air', 1500, 8500, 2) * env(n, [(0, 0), (2.9, 0), (4.1, 1), (5.1, 0), (9, 0)]); M.put(lt, 0, -5); return M.done(2.4, -8, 2)
def T3():
    M = Mix(6., 1.8); n, t = M.n, M.t; M.put(boom(2.4, 64, 28, 5), 0, -1); e = env(n, [(0, 0), (1.5, .8), (3.6, 1.), (5.4, 0), (9, 0)]); c = np.zeros((2, n), np.float32)
    for k, f in enumerate((110., 164.8, 220., 277.2, 329.6, 440., 554.4)): up = 2 ** (.5 * np.clip(t / 5., 0, 1) ** 1.5); ph = 2 * np.pi * np.cumsum(f * up * (1 + .004 * np.sin(2 * np.pi * (.3 + .11 * k) * t + k))) / SR; c += pan(((np.sin(ph) + .35 * np.sin(2 * ph) + .18 * np.sin(3 * ph)) * .2).astype(np.float32), .8 * np.sin(k * 1.7 + .5 * t))
    M.put(c * e * beat(n, 1., 13., 6., .6), 0, -7); hi = np.zeros((2, n), np.float32); r = rng('st')
    for k in range(26): f = r.uniform(1800, 5200); o = r.uniform(0, 3); ph = 2 * np.pi * np.cumsum(f * (1 + .12 * np.clip((t - o) / 3, 0, 1))) / SR; hi += pan((np.sin(ph) * .05 * np.exp(-((t - o - 1.2) / .9) ** 2)).astype(np.float32), r.uniform(-.95, .95))
    M.put(hi, 0, -6); st = fit(load('fumarole', 2, 50, lo=500, rms=-18), n, 3) * env(n, [(0, 0), (1., .2), (3.1, 1.), (4.2, .7), (6.2, 0), (9, 0)]); M.put(st, 0, 1); ro = noise(n, 'sunroar', 35, 380, 2) * env(n, [(0, 0), (2., .6), (3.4, 1.), (5.6, .15), (7, 0), (9, 0)]); M.put(ro, 0, 4); M.put(riser(n, 240, 7000, 't3', 3.4), 0, -9); return M.done(3.2, -8, 3)
def T4():
    M = Mix(5.); n, t = M.n, M.t; M.put(boom(1.8, 82, 36, 7), 0, -1); M.put(riser(n, 7000, 220, 't4', 3.6), 0, -9); r = rng('grid'); sc = (293.7, 440., 587.3, 659.3, 880., 1174.7, 1318.5, 1760.); u = .15
    while u < 4.3: k = int(r.integers(0, 8)); c = bell(sc[k], .22, br=.25) * .5; M.put(pan(c, r.uniform(-.95, .95)), u, -15 + 5 * math.sin(math.pi * u / 4.4)); d = detent(('g', round(u, 3))); M.put(pan(d, r.uniform(-.95, .95)), u + r.uniform(0, .04), -17 + 4 * u / 4.3); u += .11 * math.exp(-u * .55) + .012
    for k, (uu, f) in enumerate(((.9, 110), (1.55, 92), (2.1, 130), (2.6, 104), (3.1, 82), (3.5, 123))): x = modes(n_(1.), [f, f * 2.7, f * 5.2, f * 8.1], [.22, .12, .07, .04], [.8, .35, .22, .12], ('beam', k)); M.put(pan(x, (-.6, .5, -.2, .7, -.7, .2)[k]), uu, -8)                         # big members finding their place
    cy = load('gullvoice', 4, 7, lo=300, rms=-18)[:, ::-1]; M.put(cy * env(cy.shape[1], [(0, 0), (1., .2), (3.3, 1), (4.0, 0), (9, 0)]), 0, -3); M.put(pad(n, [146.8, 220., 293.7, 440., 659.3], 't4', 2600) * env(n, [(0, 0), (1.5, .8), (3.6, 1), (4.9, 0), (9, 0)]) * beat(n, .8, 7., 5., .4), 0, -2); M.put(noise(n, 't4w', 200, 1900, 2) * env(n, [(0, 0), (1.9, .8), (3., .4), (4.6, 0), (9, 0)]), 0, -2); return M.done(1.6, -9, 4)
def T5():
    M = Mix(5., 2.); n, t = M.n, M.t; M.put(boom(2., 58, 25, 9), 0, 0); r = rng('ice')
    def front(u): return .10 + 2.2 * (u / 2.3)
    for k in range(520): u = min(4.6, .12 + 2.5 * r.beta(1.6, 1.5)) if k < 400 else r.uniform(2.7, 4.5); f = r.uniform(1700, 4200); c = modes(n_(.07), [f, f * 1.83, f * 2.71], [r.uniform(.003, .013), .005, .003], [.6, .45, .3], ('i', k)); M.put(pan(c, r.uniform(-1, 1)), u, -17 + r.uniform(-9, 3))
    M.put(cut('lakefrac', 10.8, 5.5, .05, 1., lo=90, rms=-16), .1, 0); M.put(cut('icefrac', 3., 2.6, .05, .6, lo=180, rms=-17), .15, -3); M.put(cut('lakefrac', 40.2, 3., .02, 1., lo=50, rms=-15), 2.45, 0); w = fit(load('tramont', 30, 60, lo=70, rms=-17), n, 5) * env(n, [(0, 0), (.8, .3), (2.4, 1.3), (3.6, 1.), (5., .5), (7, 0), (9, 0)]); M.put(w, 0, 3)
    wl = noise(n, 'wh', 500, 1100, 2); q = np.cumsum(620 + 260 * np.sin(2 * np.pi * .37 * t + 1)) / SR; M.put(((np.sin(2 * np.pi * q) * .22 + wl[0] * .5) * env(n, [(0, 0), (1.4, .4), (2.7, 1), (4.4, 0), (9, 0)])).astype(np.float32), 0, -9); gl = np.zeros((2, n), np.float32)
    for k, f in enumerate((1174.7, 1568., 2349.3, 3136., 3520.)): gl += pan((np.sin(2 * np.pi * f * (1 + .002 * np.sin(2 * np.pi * (3 + k) * t)) * t) * .12).astype(np.float32), .8 * np.cos(2 * k))
    M.put(gl * env(n, [(0, 0), (.9, 1), (2.4, .6), (4., 0), (9, 0)]), 0, -12); M.put(riser(n, 300, 9000, 't5', 2.5), 0, -9); return M.done(3.0, -8, 5)
SCN = dict(intro=intro, florida=florida, devonian=devonian, future=future, brooklyn=brooklyn, iceland=iceland); TRN = dict(T1=T1, T2=T2, T3=T3, T4=T4, T5=T5)
if __name__ == '__main__':
    import time; os.makedirs(f'{SP}/stems', exist_ok=True)
    for k in (list(SCN) + list(TRN) if sys.argv[1] == 'all' else sys.argv[1:]):
        t0 = time.time(); y = SCN[k]() if k in SCN else TRN[k](); y = y.x if k in SCN else y; np.save(f'{SP}/stems/{k}.npy', y); q = np.sqrt((y ** 2).mean()); print(f'{k}: {y.shape[1] / SR:.1f}s rms {20 * math.log10(q + 1e-9):.1f} dB peak {20 * math.log10(np.abs(y).max() + 1e-9):.1f}  ({time.time() - t0:.1f}s)', flush=True)
