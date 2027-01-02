"""The cast. python figures.py <name> [--check]"""
import sys, time, numpy as np
import core, garments as G, anim as A, paint as PT, rig as RG
from core import Figure, Layer
import dress as DR
from rig import BI, BONES, Pose, rx, ry, rz, rot, unit
D = np.pi / 180


def walk(rig, dur_keys=28, **k):
    pk = {a: k.pop(a) for a in ('arms', 'swing', 'elbow', 'abd', 'head', 'bend', 'tilt', 'post') if a in k}; post = pk.pop('post', None); g = A.Gait(rig, **k)
    fn = lambda u: (lambda p: post(p, u) or p if post else p)(g.pose(u, **pk)); return dict(fn=fn, dur=g.T, keys=dur_keys, loops=3, v=g.v)
def idle(rig, dur=8., keys=44, **k): return dict(fn=lambda u: A.idle(rig, u, **k), dur=dur, keys=keys, loops=1, enter=40, speed=2.5)


def crop_hair(F, t=.003, **k):
    return dict(mask=F.hairmask(**k), thick=lambda P, m, n, s: -.0006 + (t + .0006) * PT.ss(-.6, .8, m))


def amarna_labourer():
    F = Figure('amarna_labourer', dict(sex='male', age=31, muscle=.66, weight=.36, african=.42, caucasian=.58, height=.42), lids=.22, extra={'nose/nose-scale-horiz-incr': .2})
    H = F.hang; w = .965; top = lambda k: w + .012 * np.cos(np.pi + (-60 * D + k * 465 * D)); bot = lambda k: .505 + .02 * k
    s = G.wrap(H, -60 * D, 405 * D, top, bot, ds=.0125, off=.007, per_turn=.008, full=1.13, yref=.9); c = s.cloth(thick=.004, bend=2e-5)
    pin = s.ids[:3].ravel(); tg = F.snug(s.x[pin], .004 + .004 * (s.x[pin, 0] * 0 + np.tile(s.u, 3))); F.settle(c, 110, pins=pin, pintgt=tg, grow=15)
    lin_ = PT.cloth('#cbbd9e', dirt='#8a6c48', dirt_amt=.5, hem=(.5, .8), seed=2)
    k = F.add_cloth('kilt', s, c, lin_, 1500, pins=pin, open=np.r_[s.ids[-1], s.ids[:, -1]], tack=True)
    F.belt('sash', [k], w - .012, .034, PT.cloth('#bfb08e', seed=5), off=.002, prof=.005, budget=180, tilt=lambda p: -.012 * np.cos(p), ring=[pin])
    F.skin_layer(PT.skin(F, '#8f6547', hair='#15100d', stubble=.25, brow=.9, dust=.5, sole='#7a5f45', curl=1), budget=4000, hair=crop_hair(F), margin=.09)
    return F, dict(idle=idle(F.rig), walk=walk(F.rig))


def amarna_official():
    F = Figure('amarna_official', dict(sex='male', age=46, muscle=.45, weight=.58, african=.38, caucasian=.62, height=.46), lids=.2, width=.1)
    T = F.bodies([F.tpose(1)])[0]; wy = 1.0; yb = .50
    # bag tunic (mss): one wide linen rectangle folded at the shoulders, keyhole neck, pleated
    s = DR.make_tunic(F, T, .96, .41, sleeve=.12, sl_root=.27, sl_cuff=.25, neck=.085, drop=(.075, .012), ds=.0135); ids = DR.belt_rows(s, yb); tg = DR.belt_targets(F, s, ids, wy); g = DR.gather_fn(F, s, yb, wy, .09)
    c = F.drape_t(s, pins=ids, pintgt=tg, pinc=1e-5, gather=g, thick=.0045, bend=5e-6); pl = (.011, .0016, lambda q, c: 1., 0)
    lw = PT.cloth('#e2dac4', dirt='#b39f7c', dirt_amt=.12, seed=3, pleat=pl); tun = F.add_cloth('tunic', s, c, lw, 1500, pins=np.r_[ids, DR.shoulder_pins(F, c, s)], pinc=1e-5)
    # long pleated kilt wrapped over it, sash and pleated apron end
    H = G.Hull(np.r_[F.bv[F.sel], tun.x[F.bodyw(tun.x)[:, G.ARM].sum(1) < .2]], np.ones(F.sel.sum() + (F.bodyw(tun.x)[:, G.ARM].sum(1) < .2).sum(), bool), hang=.25); top = lambda k: 1.0 + .012 * np.cos(np.pi - 60 * D + k * 440 * D); bot = lambda k: .40 - .10 * np.sin(np.clip(k, 0, 1) * np.pi)
    k_ = G.wrap(H, -60 * D, 380 * D, top, bot, ds=.0135, off=.008, per_turn=.008, full=1.12, yref=.85); ck = k_.cloth(thick=.005, bend=5e-6); pin = k_.ids[:2].ravel(); kt = H.p(np.tile(k_.phi, 2), k_.x[pin, 1], .004)
    F.settle(ck, 100, pins=pin, pintgt=kt, inner=[(tun.x, tun.t)], grow=15); kl = F.add_cloth('kilt', k_, ck, PT.cloth('#e6dec9', dirt='#b39f7c', dirt_amt=.1, seed=6, pleat=(.013, .0018, lambda q, c: 1., 0)), 1300, pins=pin, inner=[tun], open=np.r_[k_.ids[-1], k_.ids[:, -1]], tack=True)
    F.belt('sash', [kl], 1.0 - .014, .075, PT.cloth('#dcd2b8', seed=8, pleat=(.012, .002, lambda q, c: 1., 1)), off=.007, prof=.008, budget=260, tilt=lambda p: -.02 * np.cos(p), ring=[pin])
    ap = DR.strip(F, 0., .985, .13, .24, .46, zoff=.055); ca = ap.cloth(thick=.006, bend=4e-6); pa = ap.ids[:2].ravel(); F.settle(ca, 70, pins=pa, pintgt=ap.x[pa], inner=[(kl.x, kl.t)], grow=0)
    F.add_cloth('apron', ap, ca, PT.cloth('#ebe4d2', dirt_amt=.05, seed=9, pleat=(.014, .0022, lambda q, c: 1., 0)), 260, pins=pa, inner=[kl])
    F.trim(tun, [kl], .05)
    # short rounded wig of stacked curls
    ye = lambda a: np.interp(abs(a), [0, 40, 52, 62, 90, 140, 180], [.052, .050, .030, -.085, -.105, -.120, -.122]); th = lambda a, s: .016 + .018 * np.sin(np.clip(s, 0, 1) * np.pi * .62) * np.interp(abs(a), [0, 40, 70], [.45, .6, 1.])
    x, t, u = DR.fall(F, ye, th, nc=110, nr=40); F.shell('wig', x, t, u, DR.hair_paint('#14100e', tiers=(.014, .012, .0045), tint='#2c1e16', rough=.75), 1000)
    DR.sandals(F, '#b59a68'); F.skin_layer(DR.strap_paint(F, PT.skin(F, '#98704f', hair='#15100d', stubble=.0, brow=1.1, liner=.8, sole='#8a6c50', age=.5), 'thong', '#8a6a3e'), budget=2200)
    arm = dict(L=dict(elbow=20, abd=12), R=dict(elbow=20, abd=12)); return F, dict(idle=idle(F.rig, arm=arm), walk=walk(F.rig, stride=1.12, T=1.16, swing=11, abd=12), talk=dict(fn=lambda u: A.talk(F.rig, u), dur=7., keys=56, loops=1, enter=40, speed=1.6))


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
    T = F.bodies([F.tpose(1)])[0]; wy = 1.115; yb = .338
    # full-length linen gown, gathered by a sash tied under the breasts
    s = DR.make_tunic(F, T, 1.20, lambda y: .335 + .04 * np.clip(y - .3, 0, 1), sleeve=.10, sl_root=.24, sl_cuff=.22, neck=.095, drop=(.085, .015), ds=.0135); ids = DR.belt_rows(s, yb); tg = DR.belt_targets(F, s, ids, wy, .005); g = DR.gather_fn(F, s, yb, wy, .08)
    c = F.drape_t(s, pins=ids, pintgt=tg, pinc=1e-5, gather=g, thick=.0045, bend=5e-6)
    gown = F.add_cloth('gown', s, c, PT.cloth('#d9cfb6', dirt='#9a7f5a', dirt_amt=.35, hem=(.08, .45), seed=4, pleat=(.019, .0012, lambda q, c: PT.ss(.3, .6, PT.noise(q * [1, .3], 5, 4)), 0)), 2500, pins=np.r_[ids, DR.shoulder_pins(F, c, s)], pinc=1e-5)
    F.belt('sash', [gown], wy, .034, PT.cloth('#c4b694', seed=5), off=.006, prof=.006, budget=180, ring=[ids]); kn = DR.strip(F, .01, wy - .005, .035, .05, .34, zoff=.012); z = gown.x[(np.abs(gown.x[:, 0]) < .03) & (np.abs(gown.x[:, 1] - wy) < .02)][:, 2].max(); kn.x[:, 2] += z + .012 - kn.x[kn.ids[0]][:, 2].mean(); ck = kn.cloth(thick=.005, bend=4e-6); pk = kn.ids[:2].ravel(); F.settle(ck, 60, pins=pk, pintgt=kn.x[pk], inner=[(gown.x, gown.t)], grow=0); F.add_cloth('sash_end', kn, ck, PT.cloth('#c9bb9a', seed=12), 90, pins=pk, inner=[gown])
    # own hair, worn loose behind the shoulders with a plain fillet
    ye = lambda a: np.interp(abs(a), [0, 30, 48, 60, 75, 110, 180], [.055, .052, .030, -.10, -.15, -.18, -.19]); th = lambda a, s: .012 + .014 * np.sin(np.clip(s, 0, 1) * np.pi * .7) * np.interp(abs(a), [0, 40, 70], [.4, .6, 1.])
    x, t, u = DR.fall(F, ye, th, nc=110, nr=44); F.shell('hair', x, t, u, DR.hair_paint('#15100d', braid=(.011, .0035), tint='#2f2017', rough=.7), 1000, W=DR.long_hair_w(F, x))
    F.skin_layer(PT.skin(F, '#9a7150', hair='#15100d', brow=.9, liner=.35, sole='#85664a', lips='#8a4f40'), budget=2300, keep=lambda x: (F.W[:F.nb][:, G.ARM].sum(1) > .6))
    top = amarna_jar(F); stone(F, 'prop_handstone')
    cw = dict(stride=1.06, T=1.14, width=.05); return F, dict(idle=idle(F.rig), walk=walk(F.rig, swing=11, **cw), grind=dict(fn=lambda u: A.grind(F.rig, u), dur=1.5, keys=18, loops=3, enter=60, props=dict(prop_handstone=A.handstone())), carry=walk(F.rig, stride=1.0, T=1.16, width=.05, swing=9, lean=1., tilt=2., post=A.head_carry('R', top)) | dict(props=dict(prop_jar=True)))


# ================================================================================================ Athens, c. 415 BCE
def himation(F, inner, color, over=.11, drop=0., phi=(8, 478), full=1.14, hem=.30, waist=1.02, bend=5e-6, budget=2200, border=None, seed=1, name='himation', left=None, thick=.006, ds=.016, sinus=None, per_turn=.014, rough=.95, dirt=.15, yref=.95):
    """large rectangle: first end over the left shoulder in front, across the back, under the right arm, across the body and back over the left shoulder"""
    W = F.W[:F.nb]; L = W[:, [BI[b + 'L'] for b in ('clav', 'uparm', 'loarm', 'hand', 'thumb', 'fing1', 'fing2')]].sum(1) > .5; sel = F.sel | L; pts = [F.bv[sel]]
    for l in inner: a = l.W[:, [BI[b + 'R'] for b in ('uparm', 'loarm', 'hand')]].sum(1); pts.append(l.x[a < .2])
    pts = np.concatenate(pts); H = G.Hull(pts, np.ones(len(pts), bool), hang=.12, smooth=(3, 4), dy=.012, band=.014); sh = F.rig.h('uparmL')[1] + .085; w = waist
    K = ([-40, 10, 60, 90, 125, 160, 200, 235, 262, 300, 335, 372, 405, 440, 480, 520], [sh - .10, sh - .045, sh, sh + .012, sh + .005, sh - .03, sh - .12, w + .16, w + .07, w + .02, w + .055, w + .17, sh - .075, sh - .0, sh + .004, sh - .01]) if left is None else left
    top = lambda k: np.interp(phi[0] + k * (phi[1] - phi[0]), *K); bot = (lambda k: np.full_like(k, hem)) if not callable(hem) else (lambda k: hem(phi[0] + k * (phi[1] - phi[0])))
    s = G.wrap(H, phi[0] * D, phi[1] * D, top, bot, ds=ds, off=.012, per_turn=per_turn, full=full, yref=yref, over=over); c = s.cloth(thick=thick, bend=bend); pin = s.ids[s.no:s.no + 2].ravel(); tg = s.x[pin].copy()
    a = np.tile(phi[0] + s.u * (phi[1] - phi[0]), 2); F.settle(c, 130, pins=pin, pintgt=tg, pinc=2e-6, inner=[(l.x, l.t) for l in inner], grow=25, selfr=.011); bd = ()
    yy = s.q[:, 1]; lo = s.q[s.ids[-1]][:, 1]
    if border: bd = [lambda c_: (PT.ss(border[1] + .002, border[1] - .002, np.abs(c_.P[:, 1] * 0 + c_.edge - border[2])), border[0])]
    l = F.add_cloth(name, s, c, PT.cloth(color, dirt='#8c7a5e', dirt_amt=dirt, hem=(hem if not callable(hem) else .3, .5), seed=seed, rough=rough, bands=bd, fade=.1), budget, pins=pin, pinc=4e-6, inner=inner, open=s.ids[-1]); e = np.zeros(len(s.x))
    for j in range(len(s.ids)): e[s.ids[j]] = (len(s.ids) - 1 - j) * s.ds
    l.attr['edge'] = np.minimum(e, np.r_[np.arange(s.ids.shape[1])][np.argsort(np.argsort(s.ids.ravel())) % s.ids.shape[1]] * s.ds * 1. if False else e); return l


def athens_citizen():
    F = Figure('athens_citizen', dict(sex='male', age=52, muscle=.5, weight=.52, caucasian=1., height=.5), lids=.2, arms=dict(L=dict(elbow=34, abd=13, flex=4, pron=30), R=dict(abd=20)), extra={'nose/nose-hump-incr': .4})
    T = F.bodies([F.tpose(1)])[0]; wy = 1.02; yb = .47; s = DR.make_tunic(F, T, .98, .36, sleeve=.06, sl_root=.27, sl_cuff=.26, neck=.11, drop=(.05, .015), ds=.0145); ids = DR.belt_rows(s, yb); c = F.drape_t(s, pins=ids, pintgt=DR.belt_targets(F, s, ids, wy), pinc=1e-5, gather=DR.gather_fn(F, s, yb, wy, .08), thick=.0045, bend=8e-6)
    ch = F.add_cloth('chiton', s, c, PT.cloth('#e4dcc8', dirt_amt=.08, seed=3, pleat=(.02, .0012, lambda q, c: PT.ss(.3, .6, PT.noise(q * [1, .3], 5, 4)), 0)), 900, pins=np.r_[ids, DR.shoulder_pins(F, c, s)], pinc=1e-5)
    hm = himation(F, [ch], '#a88a63', border=('#5c2f2a', .011, .045)); F.trim(ch, [hm], .05)
    DR.sandals(F, '#6b4a2c'); hair = DR.grown(F, .013, DR.beard_mask(F), bt=.017, lump=.0035, lf=85, chin=.012, recede=.004)
    F.skin_layer(DR.strap_paint(F, PT.skin(F, '#b98563', hair='#2b1d14', grey=.55, brow=1.2, curl=1, age=.7, sole='#8d6c52', cheeks=.3), 'krepis', '#5d4128'), budget=2700, hair=hair)
    arm = dict(L=dict(elbow=34, abd=13, flex=4, pron=30), R=dict(elbow=20, abd=10)); wk = lambda p, u: p.arm('L', flex=4 + 2 * np.sin(6.283 * u), abd=13, elbow=34, pron=30).grip('L', 30, 40, 15)
    return F, dict(idle=idle(F.rig, arm=arm), walk=walk(F.rig, stride=1.1, T=1.18, swing=12, abd=9, post=wk), talk=dict(fn=lambda u: A.talk(F.rig, u, hold=arm), dur=7., keys=50, loops=1, enter=40, speed=1.6))


def athens_workman():
    F = Figure('athens_workman', dict(sex='male', age=34, muscle=.72, weight=.42, caucasian=1., height=.46), lids=.22, extra={'nose/nose-hump-incr': .2})
    T = F.bodies([F.tpose(1)])[0]; wy = 1.0; yb = .50; cn = np.hypot(1, .65); cut = lambda q: ((-q[:, 1] - .65 * (.075 - q[:, 0])) / cn, np.array([.65, -1.]) / cn)
    s = DR.make_tunic(F, T, .96, .37, sleeve=0., sl_root=.27, sl_cuff=.27, neck=.07, drop=(.01, .0), ds=.0145, oneshoulder=cut); s.hwf = lambda y: np.full_like(np.asarray(y, float), .37); ids = DR.belt_rows(s, yb)
    c = F.drape_t(s, pins=ids, pintgt=DR.belt_targets(F, s, ids, wy), pinc=1e-5, gather=DR.gather_fn(F, s, yb, wy, .08), thick=.0055, bend=4e-6); ex = F.add_cloth('exomis', s, c, PT.cloth('#8f6f4c', dirt='#b9ab92', dirt_amt=.45, seed=4, rough=.96), 2000, pins=np.r_[ids, DR.shoulder_pins(F, c, s)], pinc=1e-5)
    F.belt('belt', [ex], wy, .022, PT.flat('#4b3422', .8), off=.006, prof=.004, budget=170, ring=[ids]); DR.sandals(F, '#6b4a2c'); hair = DR.grown(F, .015, DR.beard_mask(F), bt=.011, lump=.0045, lf=80, chin=.004)
    F.skin_layer(DR.strap_paint(F, PT.skin(F, '#b07a57', hair='#1d130d', brow=1.2, curl=1, dust=.8, sole='#a08c72', cheeks=.35), 'krepis', '#5d4128'), budget=3300, hair=hair)
    mallet(F); chisel(F); return F, dict(idle=idle(F.rig), walk=walk(F.rig, stride=1.26, T=1.12), carve=dict(fn=lambda u: A.carve(F.rig, u), dur=1.9, keys=32, loops=2, enter=40, props=dict(prop_mallet=A.carve_tool('R'), prop_chisel=A.carve_tool('L'))))


def mallet(F, name='prop_mallet', head='#8a6a45', hafted=True):
    """round wooden mason's mallet: head centred on the origin, handle along -Y"""
    h = DR.lathe([(0, -.055), (.03, -.055), (.046, -.04), (.055, .035), (.05, .055), (0, .06)], 14); s = DR.lathe([(0, -.20), (.014, -.198), (.012, -.12), (.013, -.05), (0, -.045)], 8); x, t, u = DR.sidestack([h, s]); return F.prop(name, x, t, u, PT.flat(head, .8, .25, 30, .001), 'handR', (0, 0, 0), budget=180)


def chisel(F, name='prop_chisel'):
    x, t, u = DR.lathe([(0, -.11), (.004, -.108), (.008, -.07), (.008, .08), (.011, .10), (.010, .112), (0, .114)], 8); return F.prop(name, x, t, u, PT.flat('#4a4643', .5, .25, 60, .0006), 'handL', (0, 0, 0), budget=70)


def athens_woman():
    F = Figure('athens_woman', dict(sex='female', age=27, muscle=.5, weight=.45, caucasian=1., height=.48, cup=.45), lids=.2, width=.09)
    T = F.bodies([F.tpose(1)])[0]; wy = 1.085; yb = .40; bl = .045; kw = dict(sleeve=0., sl_root=.30, sl_cuff=.3, neck=.125, drop=(.055, .03), ds=.0145)
    # peplos: woollen tube pinned on the shoulders, girded, upper edge folded down as an overfold
    s = DR.make_tunic(F, T, 1.34, lambda y: .40 + .05 * np.clip(y - .3, 0, 1), **kw); ids = DR.belt_rows(s, yb); pl = None
    c = F.drape_t(s, pins=ids, pintgt=DR.belt_targets(F, s, ids, wy, .005), pinc=1e-5, gather=DR.gather_fn(F, s, yb, wy, .08), thick=.005, bend=4e-6); bd = [lambda c_: (PT.ss(.0022, .0008, np.abs(np.abs(c_.q[:, 1] + 1.34 - .05) - .012)) , '#e8dcc0'), lambda c_: (PT.ss(.012, .010, np.abs(c_.q[:, 1] + 1.34 - .02)), '#5a2330')]
    pe = F.add_cloth('peplos', s, c, PT.cloth('#b9843f', dirt_amt=.12, hem=(.03, .25), seed=3, rough=.95, bands=bd), 2100, pins=np.r_[ids, DR.shoulder_pins(F, c, s)], pinc=1e-5); F.belt('girdle', [pe], wy, .018, PT.flat('#5a2330', .9), off=.003, prof=.004, budget=150, ring=[ids])
    o = DR.make_tunic(F, T, .43, .415, **{**kw, 'lift': .006}); co = o.cloth(thick=.005, bend=4e-6); k0 = np.exp(-((s.q[:, 1]) / .01)**2)
    F.drape_t(co, inner=(), hold=20, lower=45, settle=10); F.settle(co, 60, inner=[(pe.x, pe.t)], grow=0); ov = F.add_cloth('overfold', o, co, PT.cloth('#bd8843', dirt_amt=.06, seed=6, rough=.95, bands=[lambda c_: (PT.ss(.010, .008, np.abs(c_.q[:, 1] + .43 - .016)), '#5a2330')]), 1000, pins=DR.shoulder_pins(F, co, o, .016), pinc=1e-5, inner=[pe]); F.trim(pe, [ov], .05)
    pn = [DR.lathe([(0, -.0), (.010, .001), (.011, .004), (.005, .008), (0, .009)], 10, at=(sg * .128, ov.x[np.hypot(ov.x[:, 0] - sg * .128, ov.x[:, 2] - .0) < .03][:, 1].max(), 0)) for sg in (1, -1)]; x, t, u = DR.sidestack(pn); F.add('pins', x, t, u, np.zeros(len(t)), PT.flat('#8d6a33', .45, .2), 90, kind='foot', W=F.bodyw(x))
    hair = DR.grown(F, .018, lump=.003, lf=60, sides=.9); m = lambda q: q; b = DR.bun(F, (0, .012, -.108)); F.shell('bun', *b, DR.hair_paint('#2a1a10', tint='#4a2f1c', strand=.8), 170); hx = F.bv[F.W[:F.nb][:, BI['head']] > .5]
    F.shell('fillet', *DR.band(F, .062, .55, .014, .021), PT.cloth('#7a2b2b', dirt_amt=.05), 120, kind='foot'); DR.sandals(F, '#7a5735')
    F.skin_layer(DR.strap_paint(F, PT.skin(F, '#cfa07e', hair='#2a1a10', brow=.85, sole='#a07c60', lips='#a8604f', cheeks=.35), 'thong'), budget=2300, hair=hair)
    top = hydria(F); cw = dict(stride=1.08, T=1.14, width=.05); return F, dict(idle=idle(F.rig), walk=walk(F.rig, swing=11, **cw), talk=dict(fn=lambda u: A.talk(F.rig, u), dur=7., keys=50, loops=1, enter=40, speed=1.6), carry=walk(F.rig, stride=1.0, T=1.16, width=.05, swing=8, lean=1., tilt=2., post=A.head_carry('R', top, hy=.10)) | dict(props=dict(prop_hydria=True)))


def hydria(F):
    """coarse red-ware water jar on a ring pad"""
    top = F.lm['top'] + .022; at = np.array([0, top, F.lm['hc'][2] - .012]); pr = [(0., .0), (.062, .0), (.064, .016), (.052, .026), (.085, .07), (.125, .135), (.145, .20), (.132, .255), (.085, .29), (.052, .31), (.047, .345), (.058, .375), (.072, .385), (.066, .388), (.044, .37), (.04, .32), (0, .30)]
    j = DR.lathe(pr, 22, at); hs = [DR.tube(np.array([[g * .125, .225, 0], [g * .165, .235, 0], [g * .172, .205, 0], [g * .14, .18, 0]]) + at, .010, 6) for g in (1, -1)]; v = DR.tube(np.array([[0, .36, -.05], [0, .37, -.085], [0, .33, -.11], [0, .27, -.118]]) + at, .010, 6, up=(1, 0, 0)); a = np.linspace(0, 2 * np.pi, 19); r = DR.tube(np.stack([.056 * np.sin(a), np.full(19, top - .006), at[2] + .056 * np.cos(a)], 1), .017, 7, .8); x, t, u = DR.sidestack([j, *hs, v, r])
    def paint(c): n = PT.fbm(c.P, 18, 4, 2); col = PT.lin('#b5673f') * (.8 + .4 * n[:, None]); rg = (c.P[:, 1] < top + .010) & (np.hypot(c.P[:, 0], c.P[:, 2] - at[2]) < .08) & (c.P[:, 1] < top - .0005); col = np.where(rg[:, None], PT.lin('#b8a98a') * (.7 + .6 * n[:, None]), col); return col, np.full(len(n), .8), lambda P, q: .0006 * PT.noise(np.stack([P[:, 0] * 0, P[:, 1] * 170], 1), 1., 4) + .0005 * PT.fbm(P, 90, 2, 3)
    F.prop('prop_hydria', x, t, u, paint, 'head', at, budget=480); return top


CAST = {n: f for n, f in list(globals().items()) if callable(f) and '_' in n and n.split('_')[0] in ('amarna', 'athens', 'pompeii', 'york', 'catal')}
if __name__ == '__main__':
    for n in sys.argv[1:]:
        t = time.time(); print('==', n); F, clips = CAST[n](); core.build(F, clips); print(f'   total {time.time() - t:.0f}s')
