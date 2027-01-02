"""The cast. python figures.py <name> [--check]"""
import sys, time, numpy as np
import core, garments as G, anim as A, paint as PT, rig as RG
from core import Figure, Layer
import dress as DR
from rig import BI, BONES, Pose, rx, ry, rz, rot, unit
D = np.pi / 180


def walk(rig, dur_keys=28, **k):
    pk = {a: k.pop(a) for a in ('arms', 'swing', 'elbow', 'abd', 'head', 'bend', 'tilt', 'post') if a in k}; post = pk.pop('post', None); g = A.Gait(rig, **k)
    fn = lambda u: (lambda p: post(p, u) or p if post else p)(g.pose(u, **pk)); return dict(fn=fn, dur=g.T, keys=dur_keys, loops=4, v=g.v)
def idle(rig, dur=8., keys=44, **k): return dict(fn=lambda u: A.idle(rig, u, **k), dur=dur, keys=keys, loops=1, enter=45)


def crop_hair(F, t=.003, **k):
    return dict(mask=F.hairmask(**k), thick=lambda P, m, n, s: -.0006 + (t + .0006) * PT.ss(-.6, .8, m))


def amarna_labourer():
    F = Figure('amarna_labourer', dict(sex='male', age=31, muscle=.66, weight=.36, african=.42, caucasian=.58, height=.42), lids=.22, extra={'nose/nose-scale-horiz-incr': .2})
    H = F.hang; w = .965; top = lambda k: w + .012 * np.cos(np.pi + (-60 * D + k * 465 * D)); bot = lambda k: .505 + .02 * k
    s = G.wrap(H, -60 * D, 405 * D, top, bot, ds=.0125, off=.007, per_turn=.008, full=1.13, yref=.9); c = s.cloth(thick=.004, bend=2e-5)
    pin = s.ids[:3].ravel(); tg = F.snug(s.x[pin], .004 + .004 * (s.x[pin, 0] * 0 + np.tile(s.u, 3))); F.settle(c, 110, pins=pin, pintgt=tg, grow=15)
    lin_ = PT.cloth('#cbbd9e', dirt='#8a6c48', dirt_amt=.5, hem=(.5, .8), seed=2)
    k = F.add_cloth('kilt', s, c, lin_, 1500, pins=pin, open=np.r_[s.ids[-1], s.ids[0]])
    F.belt('sash', [k], w - .012, .034, PT.cloth('#bfb08e', seed=5), off=.001, prof=.005, budget=180, tilt=lambda p: -.012 * np.cos(p))
    F.skin_layer(PT.skin(F, '#8f6547', hair='#15100d', stubble=.25, brow=.9, dust=.5, sole='#7a5f45', curl=1), budget=4000, hair=crop_hair(F), margin=.09)
    return F, dict(idle=idle(F.rig), walk=walk(F.rig))


def amarna_official():
    F = Figure('amarna_official', dict(sex='male', age=46, muscle=.45, weight=.58, african=.38, caucasian=.62, height=.46), lids=.2, width=.1)
    T = F.bodies([F.tpose(1)])[0]; wy = 1.0; yb = .50
    # bag tunic (mss): one wide linen rectangle folded at the shoulders, keyhole neck, pleated
    s = DR.make_tunic(F, T, 1.16, .41, sleeve=.12, sl_root=.27, sl_cuff=.25, neck=.085, drop=(.075, .012), ds=.0135); ids = DR.belt_rows(s, yb); tg = DR.belt_targets(F, s, ids, wy); g = DR.gather_fn(F, s, yb, wy, .09)
    c = F.drape_t(s, pins=ids, pintgt=tg, pinc=1e-5, gather=g, thick=.0045, bend=1.5e-5); pl = (.011, .0016, lambda q, c: 1., 0)
    lw = PT.cloth('#e2dac4', dirt='#b39f7c', dirt_amt=.12, hem=(.3, .5), seed=3, pleat=pl); tun = F.add_cloth('tunic', s, c, lw, 1500, pins=np.r_[ids, DR.shoulder_pins(F, c, s)], pinc=1e-5)
    # long pleated kilt wrapped over it, sash and pleated apron end
    H = G.Hull(np.r_[F.bv[F.sel], tun.x[F.bodyw(tun.x)[:, G.ARM].sum(1) < .2]], np.ones(F.sel.sum() + (F.bodyw(tun.x)[:, G.ARM].sum(1) < .2).sum(), bool), hang=.25); top = lambda k: 1.0 + .012 * np.cos(np.pi - 60 * D + k * 440 * D); bot = lambda k: .40 - .10 * np.sin(np.clip(k, 0, 1) * np.pi)
    k_ = G.wrap(H, -60 * D, 380 * D, top, bot, ds=.0135, off=.008, per_turn=.008, full=1.12, yref=.85); ck = k_.cloth(thick=.005, bend=1.5e-5); pin = k_.ids[:2].ravel(); kt = H.p(np.tile(k_.phi, 2), k_.x[pin, 1], .004)
    F.settle(ck, 100, pins=pin, pintgt=kt, inner=[(tun.x, tun.t)], grow=15); kl = F.add_cloth('kilt', k_, ck, PT.cloth('#e6dec9', dirt='#b39f7c', dirt_amt=.1, seed=6, pleat=(.013, .0018, lambda q, c: 1., 0)), 1300, pins=pin, inner=[tun], open=np.r_[k_.ids[-1], k_.ids[0]])
    F.belt('sash', [kl], 1.0 - .014, .075, PT.cloth('#dcd2b8', seed=8, pleat=(.012, .002, lambda q, c: 1., 1)), off=.002, prof=.009, budget=260, tilt=lambda p: -.02 * np.cos(p))
    ap = DR.strip(F, 0., .985, .13, .24, .46, zoff=.055); ca = ap.cloth(thick=.006, bend=4e-6); pa = ap.ids[:2].ravel(); F.settle(ca, 70, pins=pa, pintgt=ap.x[pa], inner=[(kl.x, kl.t)], grow=0)
    F.add_cloth('apron', ap, ca, PT.cloth('#ebe4d2', dirt_amt=.05, seed=9, pleat=(.014, .0022, lambda q, c: 1., 0)), 260, pins=pa, inner=[kl])
    F.trim(tun, [kl], .05)
    # short rounded wig of stacked curls
    ye = lambda a: np.interp(abs(a), [0, 40, 52, 62, 90, 140, 180], [.052, .050, .030, -.085, -.105, -.120, -.122]); th = lambda a, s: .016 + .018 * np.sin(np.clip(s, 0, 1) * np.pi * .62) * np.interp(abs(a), [0, 40, 70], [.45, .6, 1.])
    x, t, u = DR.fall(F, ye, th, nc=110, nr=40); F.shell('wig', x, t, u, DR.hair_paint('#14100e', tiers=(.014, .012, .0045), tint='#2c1e16', rough=.75), 1000)
    F.skin_layer(PT.skin(F, '#98704f', hair='#15100d', stubble=.0, brow=1.1, liner=.8, sole='#8a6c50', age=.5), budget=2200, margin=.05)
    arm = dict(L=dict(elbow=20, abd=12), R=dict(elbow=20, abd=12)); return F, dict(idle=idle(F.rig, arm=arm), walk=walk(F.rig, stride=1.12, T=1.16, swing=11, abd=12), talk=dict(fn=lambda u: A.talk(F.rig, u), dur=7., keys=56, loops=1, enter=45))


def amarna_jar(F):
    top = F.lm['top'] + .004; at = np.array([0, top, F.lm['hc'][2] - .012]); pr = [(0., .012), (.045, .016), (.085, .05), (.115, .11), (.125, .17), (.115, .235), (.085, .29), (.058, .315), (.05, .335), (.052, .365), (.064, .385), (.058, .388), (.045, .375), (.042, .33), (0, .31)]
    jar = DR.lathe(pr, 22, at); a = np.linspace(0, 2 * np.pi, 21); ring = DR.tube(np.stack([.055 * np.sin(a), np.full(21, top - .004), at[2] + .055 * np.cos(a)], 1), .018, 7, .8); x, t, u = DR.sidestack([jar, ring]); nj = len(jar[0])
    def paint(c):
        r = c.P[:, 1] < top + .016; n = PT.fbm(c.P, 18, 4, 2); col = PT.lin('#a87250') * (.8 + .4 * n[:, None]); rings = PT.noise(np.stack([0 * n, c.P[:, 1] * 160], 1), 1., 4); col = col * (.93 + .14 * rings[:, None]); col = PT.mix(col, PT.lin('#c9a981'), .5 * PT.ss(.5, .75, PT.fbm(c.P, 9, 3, 6))); near = np.hypot(c.P[:, 0], c.P[:, 2] - at[2]); rg = r & (near > .036); col = np.where(rg[:, None], PT.lin('#b8a98a') * (.7 + .6 * n[:, None]), col)
        return col, np.full(len(n), .85), lambda P, q: .0012 * PT.noise(np.stack([P[:, 0] * 0, P[:, 1] * 160], 1), 1., 4) + .0008 * PT.fbm(P, 90, 2, 3)
    F.prop('prop_jar', x, t, u, paint, 'head', at, budget=420)
    return top


def stone(F, name, L=.30, W=.085, H=.055, color='#8d8378', at=(0, .2, .4), budget=130):
    """loaf-shaped handstone lying across the quern; origin at its base centre"""
    a = np.linspace(-1, 1, 15); path = np.stack([a * L / 2, np.zeros(15), np.zeros(15)], 1); x, t, u = DR.tube(path, W / 2 * np.sqrt(np.clip(1 - a**6, .02, 1)), 10, H / W); x[:, 1] += H * .45; x = x + at; return F.prop(name, x, t, u, PT.flat(color, .9, .25, 50, .0015), 'handR', at, budget=budget)


def amarna_woman():
    F = Figure('amarna_woman', dict(sex='female', age=29, muscle=.52, weight=.46, african=.42, caucasian=.58, height=.44, cup=.45), lids=.2, width=.09)
    T = F.bodies([F.tpose(1)])[0]; wy = 1.165; yb = .315
    # full-length linen gown, gathered by a sash tied under the breasts
    s = DR.make_tunic(F, T, 1.27, lambda y: .365 + .05 * np.clip(y - .3, 0, 1), sleeve=.10, sl_root=.24, sl_cuff=.22, neck=.095, drop=(.085, .015), ds=.0135); ids = DR.belt_rows(s, yb); tg = DR.belt_targets(F, s, ids, wy, .005); g = DR.gather_fn(F, s, yb, wy, .08)
    c = F.drape_t(s, pins=ids, pintgt=tg, pinc=1e-5, gather=g, thick=.0045, bend=1.5e-5)
    gown = F.add_cloth('gown', s, c, PT.cloth('#d9cfb6', dirt='#9a7f5a', dirt_amt=.35, hem=(.08, .45), seed=4, pleat=(.019, .0012, lambda q, c: PT.ss(.3, .6, PT.noise(q * [1, .3], 5, 4)), 0)), 2500, pins=np.r_[ids, DR.shoulder_pins(F, c, s)], pinc=1e-5)
    F.belt('sash', [gown], wy, .034, PT.cloth('#c4b694', seed=5), off=.001, prof=.005, budget=180); kn = DR.strip(F, .01, wy - .005, .035, .05, .34, zoff=.012); z = gown.x[(np.abs(gown.x[:, 0]) < .03) & (np.abs(gown.x[:, 1] - wy) < .02)][:, 2].max(); kn.x[:, 2] += z + .012 - kn.x[kn.ids[0]][:, 2].mean(); ck = kn.cloth(thick=.005, bend=4e-6); pk = kn.ids[:2].ravel(); F.settle(ck, 60, pins=pk, pintgt=kn.x[pk], inner=[(gown.x, gown.t)], grow=0); F.add_cloth('sash_end', kn, ck, PT.cloth('#c9bb9a', seed=12), 90, pins=pk, inner=[gown])
    # own hair, worn loose behind the shoulders with a plain fillet
    ye = lambda a: np.interp(abs(a), [0, 30, 48, 60, 75, 110, 180], [.055, .052, .030, -.10, -.185, -.235, -.25]); th = lambda a, s: .012 + .014 * np.sin(np.clip(s, 0, 1) * np.pi * .7) * np.interp(abs(a), [0, 40, 70], [.4, .6, 1.])
    x, t, u = DR.fall(F, ye, th, nc=110, nr=44); F.shell('hair', x, t, u, DR.hair_paint('#15100d', braid=(.011, .0035), tint='#2f2017', rough=.7), 1000)
    F.skin_layer(PT.skin(F, '#9a7150', hair='#15100d', brow=.9, liner=.35, sole='#85664a', lips='#8a4f40'), budget=2100, margin=.05)
    top = amarna_jar(F); stone(F, 'prop_handstone')
    cw = dict(stride=1.06, T=1.14, width=.05); return F, dict(idle=idle(F.rig), walk=walk(F.rig, swing=11, **cw), grind=dict(fn=lambda u: A.grind(F.rig, u), dur=1.5, keys=18, loops=3, enter=60, props=dict(prop_handstone=A.handstone())), carry=walk(F.rig, stride=1.0, T=1.16, width=.05, swing=9, lean=1., tilt=2., post=A.head_carry('R', top)) | dict(props=dict(prop_jar=True)))


CAST = {n: f for n, f in list(globals().items()) if callable(f) and '_' in n and n.split('_')[0] in ('amarna', 'athens', 'pompeii', 'york', 'catal')}
if __name__ == '__main__':
    for n in sys.argv[1:]:
        t = time.time(); print('==', n); F, clips = CAST[n](); core.build(F, clips); print(f'   total {time.time() - t:.0f}s')
