"""In-scene effects: flipbook cards, trails, debris, shade field, black moons, solar flare, sundial hand, embers, ripples, collapsing buildings."""
import bpy, numpy as np, math
from core import *
from city import m_facade, m_plain
from mathutils import Vector
CAM = lambda: bpy.context.scene.camera
def cam_basis():
    m = np.array(CAM().matrix_world); return m[:3, 0], m[:3, 1], m[:3, 3]
def set_uv(me, uv): me.uv_layers[0].data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
def set_col(me, name, c): me.attributes[name].data.foreach_set('color', np.asarray(c, np.float32).ravel())
FXL = {'key': (.112, .115, .135), 'sky': (.036, .040, .052), 'fire': 1.0}
def m_card(kind, key, sky):
    fn = f'{WORK}/fx_{kind}.exr'
    def f(g):
        im = g.n('ShaderNodeTexImage', interpolation='Linear', extension='CLIP'); im.image = bpy.data.images.load(fn, check_existing=True); im.image.alpha_mode = 'CHANNEL_PACKED'; g.put(im.inputs[0], g.uv()); r, gg, b = g.sep(S(g, im.outputs[0])); a = S(g, im.outputs[1])
        c = g.attr('c'); ca = g.attr('c', 'Alpha'); heat, tone, _ = g.sep(c)     # c = (fire gain, smoke gain, fire-on-smoke spill), alpha = opacity
        fire = g.vec('ADD', g.scale((1.0, .30, .055), r * 1.6), g.scale((1.0, .62, .26), (r - 1.2).max(0.0) * 1.2)); smoke = g.vec('ADD', g.scale(key, gg * tone), g.scale(sky, b * tone)); spill = g.scale((1.0, .36, .10), b * (r * .6).min(1.0) * .25 * heat)
        col = g.vec('ADD', g.vec('ADD', g.scale(fire, heat), smoke), spill); q = glob(g); d = g.cam(); fg = 1.0 - (-(d * q['fog_density'] * .5)).exp(); col = g.mix(fg * g.path(), col, g.scale(q['fog_a'], a)); a = a * ca; al = 1.0 - a
        return g.adds(g.emit(g.scale(col, ca)), g.transp(g.xyz(al, al, al)))
    return material(f'card_{kind}_{key}', f, fog=False)
class Cards:
    """Pool of camera-facing flipbook sprites, one pool per atlas."""
    def __init__(s, kind, n, key=None, sky=None):
        s.n = n; s.kind = kind; s.me = new_mesh('cards', np.zeros((n * 4, 3)), np.arange(n * 4).reshape(-1, 4), [m_card(kind, key or FXL['key'], sky or FXL['sky'])], None, np.zeros((n * 4, 2))); a = s.me.attributes.new('c', 'FLOAT_COLOR', 'POINT'); s.o = obj('cards_' + kind, s.me); s.items = []; s.flat = False; s.o.visible_shadow = False
    def add(s, t0, pos, size, dur=2.6, vel=(0, 0, 0), roll=0.0, heat=1.0, smoke=1.0, op=1.0, loop=False, anchor=.42, grow=0.0, start=0, flip=False, hold=False):
        s.items.append(dict(t0=t0, pos=np.asarray(pos, float), size=size, dur=dur, vel=np.asarray(vel, float), roll=roll, heat=heat, smoke=smoke, op=op, loop=loop, anchor=anchor, grow=grow, start=start, flip=flip, hold=hold)); return s
    def update(s, t):
        V = np.zeros((s.n, 4, 3)); U = np.zeros((s.n, 4, 2)); C = np.zeros((s.n, 4, 4)); r, u, c = cam_basis(); k = 0
        for it in s.items:
            a = t - it['t0']
            if a < 0 or (a > it['dur'] and not it['loop'] and not it['hold']): continue
            if k >= s.n: break
            p = it['pos'] + it['vel'] * a; d = p - c; L = np.linalg.norm(d) + 1e-6; d /= L; rr = np.cross(d, [0, 0, 1.0]); rr = rr / (np.linalg.norm(rr) + 1e-9) if np.linalg.norm(rr) > .05 else r; uu = np.cross(rr, d); rr, uu = (r, u) if s.flat else (rr, uu); q = it['roll']; R = rr * math.cos(q) + uu * math.sin(q); Up = uu * math.cos(q) - rr * math.sin(q); sz = it['size'] * (1 + it['grow'] * a)
            f = (it['start'] + a * 24) % 64 if it['loop'] else min(63, a / it['dur'] * 63); f = int(f); x0, y0 = (f % 8) / 8, 1 - (f // 8 + 1) / 8; e = .0015; h = it['anchor']
            V[k] = [p - R * sz / 2 - Up * sz * h, p + R * sz / 2 - Up * sz * h, p + R * sz / 2 + Up * sz * (1 - h), p - R * sz / 2 + Up * sz * (1 - h)]; xa, xb = (x0 + e, x0 + 1 / 8 - e) if not it['flip'] else (x0 + 1 / 8 - e, x0 + e); U[k] = [[xa, y0 + e], [xb, y0 + e], [xb, y0 + 1 / 8 - e], [xa, y0 + 1 / 8 - e]]
            fade = 1.0 if it['loop'] or it['hold'] else min(1, (1 - a / it['dur']) / .3); near = min(1.0, max(0.0, (L - .15 * sz) / (.35 * sz))); C[k] = [it['heat'], it['smoke'], 0, it['op'] * fade * near]; k += 1
        set_verts(s.me, V.reshape(-1, 3)); set_uv(s.me, U); set_col(s.me, 'c', C)
class Blasts:
    """Convenience: explosion = fire card(s) + light + optional debris/dust."""
    def __init__(s, n=24, lights=4, key=None, sky=None):
        s.p = {k: Cards(k, n, key, sky) for k in ('air1', 'air5', 'ground2', 'ground6', 'dust3')}; s.pl = Cards('plume4', n, key, sky); s.L = [point((0, 0, -500), 0, (1, .50, .20), 2.0) for _ in range(lights)]; s.ev = []; s.i = 0
    def air(s, t0, pos, size, dur=2.2, light=1.0, vel=(0, 0, 0), heat=1.15, smoke=1.0, op=1.0):
        s.i += 1; s.p['air1' if s.i % 2 else 'air5'].add(t0, pos, size, dur, vel, roll=(s.i * 2.1) % 6.28, heat=heat, smoke=smoke, anchor=.5, op=op); s.ev.append((t0, np.asarray(pos, float), size, light)); return s
    def ground(s, t0, pos, size, dur=2.6, light=1.0, heat=1.2, smoke=1.0):
        s.i += 1; s.p['ground2' if s.i % 2 else 'ground6'].add(t0, pos, size, dur, heat=heat, smoke=smoke, anchor=.05, flip=s.i % 4 < 2); s.ev.append((t0, np.asarray(pos, float) + [0, 0, size * .2], size, light)); return s
    def dust(s, t0, pos, size, dur=3.0, smoke=1.0, op=1.0, vel=(0, 0, 0), grow=0.0): s.p['dust3'].add(t0, pos, size, dur, vel, smoke=smoke, op=op, anchor=.05, grow=grow, flip=bool(len(s.p['dust3'].items) % 2)); return s
    def plume(s, pos, size, t0=-9, heat=1.0, smoke=1.0, op=1.0, vel=(0, 0, 0)): s.pl.add(t0, pos, size, 1e9, vel, heat=heat, smoke=smoke, op=op, loop=True, anchor=.04, start=int(abs(pos[0] * 7 + pos[1] * 3)) % 64, flip=bool(len(s.pl.items) % 2)); return s
    def update(s, t):
        for c in s.p.values(): c.update(t)
        s.pl.update(t); act = sorted([(-(sz ** 2) * l * math.exp(-(t - t0) * 3.2) * min(1, (t - t0) * 14 + .3), p, sz) for t0, p, sz, l in s.ev if 0 <= t - t0 < 1.8], key=lambda x: x[0])
        for i, L in enumerate(s.L):
            if i < len(act): L.location = act[i][1]; L.data.energy = -act[i][0] * 260; L.data.shadow_soft_size = act[i][2] * .18
            else: L.data.energy = 0; L.location = (0, 0, -500)

class Trails:
    """Camera-facing smoke/vapour ribbons following path functions."""
    def __init__(s, paths, width=.6, grow=1.2, life=2.2, seg=40, col=(.30, .33, .40), op=.85, hot=1.5, name='tr', head_len=.0):
        s.paths = paths; s.w, s.g, s.life, s.seg = width, grow, life, seg; n = len(paths); F = []; U = []
        for i in range(n):
            b = i * seg * 2
            for j in range(seg - 1): F.append([b + 2 * j, b + 2 * j + 1, b + 2 * j + 3, b + 2 * j + 2]); U += [[j / (seg - 1), 0], [j / (seg - 1), 1], [(j + 1) / (seg - 1), 1], [(j + 1) / (seg - 1), 0]]
        def f(g):
            u, v, _ = g.sep(g.uv()); a = g.sep(g.attr('c'))[0]; p = g.geo(); e = 1.0 - ((v - .5).abs() * 2.0); nn = g.noise(p, .55 / max(width, .05) * .35, 4.0, .62); fall = (e * 1.6 - (1.0 - nn) * (.55 + u * .9)).smooth(.0, .75); al = fall * a * op * (1.0 - u) ** .8
            ht = (-(u * 42.0)).exp() * hot; lit = g.mix(nn.smooth(.3, .7), g.scale(col, .45), col); q = glob(g); fg = 1.0 - (-(g.cam() * q['fog_density'] * .5)).exp(); c = g.mix(fg, g.vec('ADD', lit, g.scale((1.0, .42, .10), ht * 7.0)), q['fog_a']); t = 1.0 - al
            return g.adds(g.emit(g.scale(c, al)), g.transp(g.xyz(t, t, t)))
        s.me = new_mesh(name, np.zeros((n * seg * 2, 3)), np.array(F), [material(f'trail_{name}_{width}_{col}', f, fog=False)], None, U); s.me.attributes.new('c', 'FLOAT_COLOR', 'POINT'); s.o = obj(name, s.me); s.o.visible_shadow = False
    def update(s, t):
        _, _, c = cam_basis(); V = []; C = []; k = np.arange(s.seg) / (s.seg - 1); age = k ** 1.25 * s.life
        for i, fn in enumerate(s.paths):
            P = np.zeros((s.seg, 3)); A = np.zeros(s.seg); last = None
            for j in range(s.seg):
                q = fn(t - age[j])
                if q is None: A[j] = 0; P[j] = last if last is not None else (0, 0, -400)
                else: P[j] = q; A[j] = 1; last = P[j]
            if last is None or A[0] == 0:
                ok = np.where(A > 0)[0]
                if len(ok): P[:ok[0]] = P[ok[0]]
            if len(ok := np.where(A > 0)[0]): P[ok[-1] + 1:] = P[ok[-1]]
            P = P + np.c_[np.sin(age * 3 + i) * age * .12 * s.g, np.cos(age * 2.3 + i * 2) * age * .12 * s.g, age * .10 * s.g]; d = np.gradient(P, axis=0); sd = np.cross(d, P - c); sd /= np.linalg.norm(sd, axis=1, keepdims=True) + 1e-9; w = (s.w * (1 + s.g * age / max(s.life, .01) * 3))[:, None]; V.append(np.stack([P - sd * w, P + sd * w], 1).reshape(-1, 3)); C.append(np.repeat(A, 2))
        C = np.concatenate(C); set_verts(s.me, np.concatenate(V)); set_col(s.me, 'c', np.c_[C, C, C, C])

BOXV = np.array([[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) * .5; BOXF = np.array([[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]])
def quat_rot(ax, a):
    c, s = np.cos(a), np.sin(a); x, y, z = ax.T; C = 1 - c; return np.stack([np.stack([c + x * x * C, x * y * C - z * s, x * z * C + y * s], -1), np.stack([y * x * C + z * s, c + y * y * C, y * z * C - x * s], -1), np.stack([z * x * C - y * s, z * y * C + x * s, c + z * z * C], -1)], -2)
class Chunks:
    """n irregular blocks; path(t)->(pos, angle, scale) vectorised."""
    def __init__(s, n, size, mat, seed=0, name='chunks', irregular=.35, mats=None, uv=None):
        rng = np.random.default_rng(seed); s.n = n; s.size = np.broadcast_to(np.asarray(size, float), (n, 3)) if np.ndim(size) else np.full((n, 3), float(size)); s.shape = BOXV[None] * (1 + rng.uniform(-irregular, irregular, (n, 8, 3))) * s.size[:, None]; s.ax = nz_rows(rng.normal(size=(n, 3))); F = (BOXF[None] + (np.arange(n) * 8)[:, None, None]).reshape(-1, 4)
        s.me = new_mesh(name, np.zeros((n * 8, 3)) - 999, F, [mat], None, uv); s.o = obj(name, s.me)
    def set(s, pos, ang, scale=None):
        R = quat_rot(s.ax, ang); v = s.shape if scale is None else s.shape * np.asarray(scale)[:, None, None]; set_verts(s.me, (np.einsum('nij,nvj->nvi', R, v) + pos[:, None]).reshape(-1, 3))
def nz_rows(a): return a / (np.linalg.norm(a, axis=1, keepdims=True) + 1e-12)
class Ballistic:
    """Debris thrown at t0 with gravity, drag and a settling ground bounce."""
    def __init__(s, origin, n, size, speed, mat, seed=0, t0=0.0, up=.6, spread=1.0, ground=0.0, spin=8.0, dirn=None, delay=0.0, g=9.8, name='deb'):
        rng = np.random.default_rng(seed); s.t0 = t0 + rng.uniform(0, delay + 1e-6, n); sz = rng.pareto(2.2, n) * .5 + .35; s.c = Chunks(n, (np.minimum(sz, 4)[:, None] * rng.uniform(.4, 1.2, (n, 3))) * size, mat, seed, name); o = np.asarray(origin, float); s.p0 = (o if o.ndim == 2 else o + rng.normal(0, spread, (n, 3)) * [1, 1, .3]); d = nz_rows(rng.normal(size=(n, 3)) * [1, 1, .6] + [0, 0, up])
        if dirn is not None: d = nz_rows(d * .55 + np.asarray(dirn, float))
        s.v = d * speed * rng.uniform(.25, 1.0, (n, 1)); s.sp = rng.normal(0, spin, n); s.gr = ground; s.g = g; s.rad = s.c.size.min(1) * .4
    def update(s, t):
        a = np.maximum(t - s.t0, 0); k = .35; e = (1 - np.exp(-k * a)) / k; p = s.p0 + s.v * e[:, None]; p[:, 2] = s.p0[:, 2] + s.v[:, 2] * a - .5 * s.g * a * a
        disc = np.sqrt(np.maximum(s.v[:, 2] ** 2 + 2 * s.g * np.maximum(s.p0[:, 2] - s.gr, 0), 0)); th = (s.v[:, 2] + disc) / max(s.g, 1e-3); hit = (a > th) & (s.g > 0); ah = np.minimum(a, th); eh = (1 - np.exp(-k * ah)) / k; q = np.maximum(a - th, 0); sl = (1 - np.exp(-3 * q)) / 3 * .35; xy = s.p0[:, :2] + s.v[:, :2] * (eh + sl)[:, None]; vb = disc * .28; zb = np.maximum(vb * q - .5 * s.g * q * q, 0); p[hit, :2] = xy[hit]; p[hit, 2] = s.gr + s.rad[hit] + zb[hit]
        sc = np.where(t < s.t0, 0.0, 1.0); s.c.set(p, s.sp * (ah + sl), sc)

class Collapse:
    """Building rebuilt from facade blocks which release in a travelling front, then fall. mode: 'fall', 'lift' (toward a moon), 'cut' (upper part slides along a plane)."""
    def __init__(s, x, y, w, d, H, kind=1, cell=4.2, seed=0, rz=0.0, delay=None, inner=.35, name='col'):
        rng = np.random.default_rng(seed); nx, ny, nz_ = max(2, round(w / cell)), max(2, round(d / cell)), max(3, round(H / cell)); cx, cy, cz = w / nx, d / ny, H / nz_; g = np.array([(i, j, k) for i in range(nx) for j in range(ny) for k in range(nz_) if i in (0, nx - 1) or j in (0, ny - 1) or k == nz_ - 1 or rng.random() < inner]); s.n = n = len(g); s.p0 = (g + .5) * [cx, cy, cz] - [w / 2, d / 2, 0]; s.dim = (w, d, H); s.xy = np.array([x, y, 0.0]); s.rz = rz; h = np.array([cx, cy, cz]) / 2 * 1.004
        s.box = BOXV * 2 * h; F = (BOXF[None] + (np.arange(n) * 8)[:, None, None]).reshape(-1, 4); P = (s.p0[:, None] + s.box[None]); U = np.zeros((n, 6, 4, 2)); u4 = [P[:, BOXF[f], a] + (w / 2 if a == 0 else d / 2) for f, a in ((0, 0), (1, 1), (2, 0), (3, 1))]; off = [0, w, w + d, 2 * w + d]
        for f in range(4): U[:, f, :, 0] = u4[f] + off[f]; U[:, f, :, 1] = P[:, BOXF[f], 2]
        surf = np.zeros((n, 6), int); surf[:, 0] = np.where(g[:, 1] == 0, 0, 1); surf[:, 1] = np.where(g[:, 0] == nx - 1, 0, 1); surf[:, 2] = np.where(g[:, 1] == ny - 1, 0, 1); surf[:, 3] = np.where(g[:, 0] == 0, 0, 1); surf[:, 4:] = 1; s.me = new_mesh(name, np.zeros((n * 8, 3)), F, [m_facade(kind), m_plain('rubble', (.20, .19, .18), .9, noise=.5)], surf.ravel(), U.reshape(-1, 2)); s.o = obj(name, s.me, (x, y, 0), (0, 0, rz)); s.ax = nz_rows(rng.normal(size=(n, 3))); s.sp = rng.normal(0, 2.2, n); s.rnd = rng.random(n); s.jit = rng.normal(size=(n, 3)); s.g = g; s.cell = cell; s.cj = rng.uniform(-.42, .22, (n, 8, 3)); s.rest()
    def rest(s): set_verts(s.me, (s.p0[:, None] + s.box[None]).reshape(-1, 3))
    def write(s, p, a, k): R = quat_rot(s.ax, a); set_verts(s.me, (np.einsum('nij,nvj->nvi', R, s.box[None] * (1 + s.cj * np.clip(k, 0, 1)[:, None, None])) + p[:, None]).reshape(-1, 3))      # blocks fracture out of true as they break free
    def fall(s, t, t0=0.0, front=60.0, lean=(1, 0), z_hit=None, push=6.0):
        """Failure front runs down from z_hit (or up from the base); mass above leans as it drops."""
        H = s.dim[2]; zh = H * .35 if z_hit is None else z_hit; z = s.p0[:, 2]; rel = t0 + np.abs(z - zh) / front + s.rnd * .35; a = np.maximum(t - rel, 0); T = max(t - t0, 0); above = np.clip((z - zh) / (H - zh + 1e-3), 0, 1); ln = np.r_[nz2(lean), 0]; th = min(.75, .055 * T ** 2.1) * above; drop = .5 * 9.8 * np.maximum(T - .25, 0) ** 2 * .45 * (above > 0); p = s.p0.copy(); lx = (z - zh); p += ln * (np.sin(th) * np.maximum(lx, 0))[:, None]; p[:, 2] -= (1 - np.cos(th)) * np.maximum(lx, 0) + drop
        p += (ln * push * .35 + s.jit * push * .5)[:] * a[:, None]; p[:, 2] -= .5 * 9.8 * a * a * .55; low = p[:, 2] < s.cell * .4; pile = s.cell * (.3 + s.rnd * 1.6); p[:, 2] = np.where(low, np.minimum(pile, np.maximum(p[:, 2], pile)), p[:, 2]); s.write(p, s.sp * np.minimum(a, 2.4), a * 5); s.front_z = p[:, 2]
    def lift(s, t, t0, moon, front=30.0, pull=16.0, from_top=True):
        """Blocks tear loose toward 'moon' (world position), spiralling in."""
        c, q = math.cos(-s.rz), math.sin(-s.rz); m = np.asarray(moon, float) - s.xy; m = np.array([m[0] * c - m[1] * q, m[0] * q + m[1] * c, m[2]]); dist = np.linalg.norm(s.p0 - m, axis=1); rel = t0 + (dist - dist.min()) / front + s.rnd * .8; a = np.maximum(t - rel, 0); k = np.clip(pull * a * a / (2 * dist + 1e-6), 0, 1) ** 1.15; d = s.p0 - m; ang = k * k * 5.0; R = 1 - k; cs, sn = np.cos(ang), np.sin(ang); p = m + np.c_[(d[:, 0] * cs - d[:, 1] * sn) * R, (d[:, 0] * sn + d[:, 1] * cs) * R, d[:, 2] * R] + s.jit * (np.sin(np.clip(k, 0, 1) * math.pi) * 5)[:, None]; s.write(p, s.sp * a * 1.3, a * 3)
def nz2(v): v = np.asarray(v, float); return v / (np.linalg.norm(v) + 1e-9)

# ---------------------------------------------------------------- Kuzuha's powers
AMBER = (1.0, .58, .16)
class Shade:
    """The eclipse shadow: a black dial that spreads over the ground; whatever it covers stops."""
    def __init__(s, dome=True):
        def f(g):
            x, y, _ = g.sep(g.coord()); r = g.math('SQRT', x * x + y * y); a = g.math('ARCTAN2', y, x) / (2 * math.pi) + .5; q = g.sep(g.obj('Color'))[0]
            rim = (-(((r - .985) / .006) ** 2.0 if False else (r - .985).abs() * 260.0)).exp(); ring = ((r - .86).abs() < .0035) + ((r - .60).abs() < .0025); tick = (((a * 12.0).fract() - .5).abs() > .488) * (r > .60) * (r < .985) + (((a * 60.0).fract() - .5).abs() > .455) * (r > .90) * (r < .985)
            n = g.noise(g.xyz(x * 3.0, y * 3.0, g.math('ADD', glob(g)['time'] * .5, 0.0)), 3.0, 4.0, .6); ln = (rim * 1.6 + ring * .5 + tick * .7) * (.45 + n) ; inside = 1.0 - r.smooth(.975, 1.0); veil = inside * (.80 + .16 * n)
            return g.adds(g.emit(g.scale(AMBER, ln * q * 3.0)), g.transp(g.xyz(1.0 - veil * q, 1.0 - veil * q, 1.0 - veil * q)))
        k = 96; a = np.arange(k) / k * 2 * math.pi; v = np.vstack([[0, 0, 0], np.c_[np.cos(a) * 1.04, np.sin(a) * 1.04, a * 0]]); s.o = obj('shade', new_mesh('shade', v, np.array([[0, i + 1, (i + 1) % k + 1] for i in range(k)]), [material('shade', f, fog=False)])); s.o.visible_shadow = False; s.d = None
        if dome:
            def h(g):
                p = g.coord(); w = S(g, g.n('ShaderNodeLayerWeight').outputs['Facing']); n = g.noise(p, 5.0, 3.0, .6); lat = g.sep(p)[2]; l = ((lat * 9.0).fract() < .035) * .5; q = g.sep(g.obj('Color'))[0]; e = (w ** 5.0 * 1.0 + l * w * .35) * (.4 + n) * q; return g.adds(g.emit(g.scale(AMBER, e * 1.3)), g.transp())
            mb = MB(); R = []
            for e in np.linspace(0, math.pi / 2 - .02, 20): R.append([[math.cos(e) * math.cos(b), math.cos(e) * math.sin(b), math.sin(e)] for b in np.arange(64) / 64 * 2 * math.pi])
            mb.loft(R, 0); s.d = obj('dome', mb.mesh('dome', [material('dome', h, fog=False)], True)); s.d.visible_shadow = False
    def update(s, c, r, a=1.0, dome=None, z=.03):
        s.o.location = (c[0], c[1], c[2] + z); s.o.scale = (max(r, 1e-3),) * 3; s.o.color = (a, a, a, 1); s.o.hide_render = bool(r <= .01 or a <= .002)
        if s.d: q = a if dome is None else dome; s.d.location = c; s.d.scale = (max(r, 1e-3),) * 3; s.d.color = (q, q, q, 1); s.d.hide_render = bool(r <= .01 or q <= .002)
def m_ripple(name='ripple', col=AMBER, gain=4.0):
    def f(g):
        x, y, _ = g.sep(g.uv()); x = x * 2.0 - 1.0; y = y * 2.0 - 1.0; r = g.math('SQRT', x * x + y * y); c = g.attr('c'); q, ph, _ = g.sep(c); w = (((r - ph * .2) * 5.0).fract() - .5).abs() * 2.0; e = (w ** 9.0) * (1.0 - r.smooth(.35, 1.0)) * q; return g.adds(g.emit(g.scale(col, e * gain)), g.transp())
    return material(name, f, fog=False)
class Quads:
    """Oriented emissive quads (ripples, muzzle rings, HUD-like glyphs)."""
    def __init__(s, n, mat): s.n = n; s.me = new_mesh('quads', np.zeros((n * 4, 3)) - 999, np.arange(n * 4).reshape(-1, 4), [mat], None, np.tile([[0, 0], [1, 0], [1, 1], [0, 1]], (n, 1))); s.me.attributes.new('c', 'FLOAT_COLOR', 'POINT'); s.o = obj('quads', s.me); s.o.visible_shadow = False
    def update(s, pos, nrm, size, c0, c1):
        n = nz_rows(np.asarray(nrm, float)); a = np.cross(n, [0, 0, 1.0]); a = np.where(np.linalg.norm(a, axis=1, keepdims=True) < 1e-3, [1.0, 0, 0], a); a = nz_rows(a); b = np.cross(a, n); q = np.asarray(size, float)[:, None]; V = np.stack([pos - a * q - b * q, pos + a * q - b * q, pos + a * q + b * q, pos - a * q + b * q], 1); C = np.zeros((s.n, 4, 4)); C[..., 0] = np.asarray(c0)[:, None]; C[..., 1] = np.asarray(c1)[:, None]; C[..., 3] = 1; set_verts(s.me, V.reshape(-1, 3)); set_col(s.me, 'c', C)
class Moon:
    """A black moon: matte void with a thin cold-gold limb and an infalling band. Lensing is added in comp."""
    def __init__(s, light=True, R=1.0):
        def f(g):
            w = S(g, g.n('ShaderNodeLayerWeight').outputs['Facing']); q = g.sep(g.obj('Color'))[0]; e = w ** 14.0 * 26.0 + w ** 4.0 * .5; return g.emit(g.scale((1.0, .80, .50), e * q))
        def band(g):
            u, v, _ = g.sep(g.uv()); q = g.sep(g.obj('Color'))[0]; T = glob(g)['time']; n = g.noise(g.xyz(u * .5 - T * 1.3 + v * 1.6, v * 5.0, 0.0), 2.4, 5.0, .65, .6); a = (n.smooth(.42, .72)) * (1.0 - (v * 2.0 - 1.0).abs()) ** .7 * q; return g.adds(g.emit(g.scale(g.mix(v, (1.0, .86, .62), (.95, .36, .08)), a * 2.6)), g.transp(g.xyz(1.0 - a * .5, 1.0 - a * .5, 1.0 - a * .5)))
        mb = MB(); R_ = [[[math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)] for b in np.arange(48) / 48 * 2 * math.pi] for a in np.linspace(.001, math.pi - .001, 32)]; mb.loft(R_, 0); s.o = obj('moon', mb.mesh('moon', [material('blackmoon', f, fog=False)], True)); s.o.visible_shadow = False
        k = 128; n = 10; V = []; F = []; U = []
        for i in range(k + 1):
            for j in range(n + 1): a = i / k * 2 * math.pi; r = 1.18 + 1.9 * (j / n); V.append([math.cos(a) * r, math.sin(a) * r, 0])
        for i in range(k):
            for j in range(n): a = i * (n + 1) + j; F.append([a, a + n + 1, a + n + 2, a + 1]); U += [[i / k * 6, j / n], [(i + 1) / k * 6, j / n], [(i + 1) / k * 6, (j + 1) / n], [i / k * 6, (j + 1) / n]]
        s.b = obj('band', new_mesh('band', V, np.array(F), [material('moonband', band, fog=False)], None, U)); s.b.visible_shadow = False; s.L = point((0, 0, -500), 0, (1, .72, .40), 1.0) if light else None
    def update(s, c, r, q=1.0, tilt=(.35, .2, 0), power=1.0):
        on = r > .005 and q > .002
        for o in (s.o, s.b): o.location = c; o.scale = (max(r, 1e-3),) * 3; o.color = (q, q, q, 1); o.hide_render = bool(not on)
        s.b.rotation_euler = tilt
        if s.L: s.L.location = np.asarray(c, float) - [0, 0, r * 1.6]; s.L.data.energy = 420 * r * r * q * power if on else 0; s.L.data.shadow_soft_size = r
class Flare:
    """Corona: an expanding crown of white-gold plasma filaments."""
    def __init__(s, n=150, seed=2):
        rng = np.random.default_rng(seed); s.n = n; s.seg = 14; s.a = rng.uniform(0, 2 * math.pi, n); s.e = rng.normal(0, .30, n); s.l = rng.uniform(.4, 1.5, n); s.w = rng.uniform(.0025, .013, n); s.cv = rng.normal(0, .20, n); F = []; U = []; m = s.seg
        for i in range(n):
            b = i * m * 2
            for j in range(m - 1): F.append([b + 2 * j, b + 2 * j + 1, b + 2 * j + 3, b + 2 * j + 2]); U += [[j / (m - 1), 0], [j / (m - 1), 1], [(j + 1) / (m - 1), 1], [(j + 1) / (m - 1), 0]]
        def f(g):
            u, v, _ = g.sep(g.uv()); q = g.sep(g.obj('Color'))[0]; e = (1.0 - (v * 2.0 - 1.0).abs()); n_ = g.noise(g.geo(), .16, 3.0, .6); a = (e ** 1.6) * (u.smooth(0.0, .25)) * (1.0 - u.smooth(.55, 1.0)) * q * (.4 + 1.3 * n_); return g.adds(g.emit(g.scale(g.mix(e ** 3.0, (1.0, .34, .06), (1.0, .86, .58)), a * 9.0)), g.transp())
        s.me = new_mesh('flare', np.zeros((n * m * 2, 3)), np.array(F), [material('flare', f, fog=False)], None, U); s.o = obj('flare', s.me); s.o.visible_shadow = False; s.L = point((0, 0, -500), 0, (1, .80, .52), 2.0)
        def sh(g):
            w = S(g, g.n('ShaderNodeLayerWeight').outputs['Facing']); q = g.sep(g.obj('Color'))[0]; n_ = g.noise(g.coord(), 3.5, 4.0, .65); return g.adds(g.emit(g.scale((1.0, .66, .30), (w ** 3.0) * q * (.3 + n_) * 2.4)), g.transp())
        mb = MB(); mb.loft([[[math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)] for b in np.arange(48) / 48 * 2 * math.pi] for a in np.linspace(.001, math.pi - .001, 28)], 0); s.s = obj('flshell', mb.mesh('flshell', [material('flshell', sh, fog=False)], True)); s.s.visible_shadow = False
    def update(s, c, r, q, basis=np.eye(3), power=1.0):
        on = q > .003 and r > .01; s.o.hide_render = s.s.hide_render = bool(not on)
        if not on: s.L.data.energy = 0; return
        cc = np.asarray(c, float); _, _, cam = cam_basis(); k = np.arange(s.seg) / (s.seg - 1); R = r * (.42 + .62 * k[None] * s.l[:, None]); A = s.a[:, None] + s.cv[:, None] * k[None] ** 2 * .55; E = s.e[:, None] * (1 + .4 * k[None]); P = np.stack([np.cos(A) * np.cos(E), np.sin(A) * np.cos(E), np.sin(E)], -1) * R[..., None] @ basis.T + cc; d = np.gradient(P, axis=1); sd = np.cross(d, P - cam); sd /= np.linalg.norm(sd, axis=2, keepdims=True) + 1e-9; w = (s.w[:, None] * r * (1 + k[None]))[..., None]
        set_verts(s.me, np.stack([P - sd * w, P + sd * w], 2).reshape(-1, 3)); s.o.color = (q, q, q, 1); s.s.location = c; s.s.scale = (r,) * 3; s.s.color = (q, q, q, 1); s.L.location = c; s.L.data.energy = q * power * r * r * 900 + q * power * 4e3; s.L.data.shadow_soft_size = max(.5, r * .1)
class Hand:
    """The sundial's hand: a blade of night with gilded edges, standing from horizon to horizon."""
    def __init__(s, length=6000, height=900, w=1.0, fat=1.0):
        def f(g):
            u, v, _ = g.sep(g.uv()); q = g.sep(g.obj('Color'))[0]; x = (v * 2.0 - 1.0).abs(); n = g.noise(g.geo(), .02, 4.0, .65); core = 1.0 - x.smooth(.30, .42); e = ((-((x - .40).abs() * (38.0 / fat))).exp() + (-((x - .40).abs() * 7.0)).exp() * (.10 if fat > 1 else 0.0)) * (.5 + 1.3 * n) + (1.0 - x) ** 2.5 * .006; q = q * (1.0 - u.smooth(.55, .98)) if fat > 1 else q; a = core * q; return g.adds(g.emit(g.scale(g.mix(n, (1.0, .60, .22), (1.0, .90, .70)), e * q * 5.0)), g.transp(g.xyz(1.0 - a, 1.0 - a, 1.0 - a)))
        s.me = new_mesh('hand', np.zeros((8, 3)), np.array([[0, 1, 2, 3], [4, 5, 6, 7]]), [material(f'dialhand{fat}', f, fog=False)], None, [[0, 0], [1, 0], [1, 1], [0, 1]] * 2); s.o = obj('hand', s.me); s.o.visible_shadow = False; s.len, s.h, s.w = length, height, w
    def update(s, c, ang, q=1.0, w=None, tilt=0.0, reach=1.0, wn=None, wf=None):
        c = np.asarray(c, float); d = np.array([math.cos(ang), math.sin(ang), tilt]); d /= np.linalg.norm(d); e = c + d * s.len * reach; _, _, cam = cam_basis(); w = (w or s.w); sd = np.cross(d, c + d * 40 - cam); sd /= np.linalg.norm(sd) + 1e-9; wn = w * .25 if wn is None else wn; wf = w * 7 if wf is None else wf; set_verts(s.me, [c - sd * wn, e - sd * wf, e + sd * wf, c + sd * wn, [0, 0, -900]] + [[0, 0, -900]] * 3); s.o.color = (q, q, q, 1); s.o.hide_render = bool(q < .003)
class Embers:
    """Drifting sparks / ash; wrap-around volume that follows a centre."""
    def __init__(s, n=500, box=(40, 40, 20), size=.05, col=(1.0, .42, .12), gain=9.0, vel=(1.5, 0, 1.6), seed=1, ash=False):
        rng = np.random.default_rng(seed); s.n = n; s.b = np.array(box, float); s.p = rng.uniform(0, 1, (n, 3)) * s.b; s.v = np.asarray(vel) + rng.normal(0, .6, (n, 3)); s.ph = rng.uniform(0, 6.28, (n, 3)); s.sz = size * rng.uniform(.4, 1.5, n)
        def f(g): k = g.sep(g.attr('c'))[0]; return (g.emit(g.scale(col, k * gain)) if not ash else g.bsdf(col, .9))
        s.me = new_mesh('emb', np.zeros((n * 4, 3)), np.arange(n * 4).reshape(-1, 4), [material(f'ember{col}{ash}', f, fog=ash)], None, np.zeros((n * 4, 2))); s.me.attributes.new('c', 'FLOAT_COLOR', 'POINT'); s.o = obj('embers', s.me); s.o.visible_shadow = False
    def update(s, t, c, q=1.0):
        r, u, cam = cam_basis(); org = np.asarray(c, float) - s.b / 2; p = (s.p + s.v * t + np.sin(s.ph + t * 1.7) * .7 - org) % s.b + org; z = s.sz[:, None]; tw = s.ph[:, :1] + t * 4; a = r * np.cos(tw) + u * np.sin(tw); b = u * np.cos(tw) - r * np.sin(tw); V = np.stack([p - a * z, p - b * z * .5, p + a * z, p + b * z * .5], 1); set_verts(s.me, V.reshape(-1, 3)); C = np.zeros((s.n, 4, 4)); C[..., 0] = (q * (.4 + .6 * np.sin(s.ph[:, 0] + t * 9) ** 2))[:, None]; set_col(s.me, 'c', C)
class Tracers:
    """Bullets / tracer rounds as short glowing streaks; pos(t)->(n,3), dir (n,3), glow (n,)."""
    def __init__(s, n, length=1.4, width=.02, col=(1.0, .62, .26), gain=22.0):
        s.n, s.l, s.w = n, length, width; s.me = new_mesh('tracers', np.zeros((n * 4, 3)), np.arange(n * 4).reshape(-1, 4), [material(f'tracer{col}', lambda g: g.adds(g.emit(g.scale(col, g.sep(g.attr('c'))[0] * gain)), g.transp()), fog=False)], None, np.zeros((n * 4, 2))); s.me.attributes.new('c', 'FLOAT_COLOR', 'POINT'); s.o = obj('tracers', s.me); s.o.visible_shadow = False
    def update(s, pos, d, glow, length=None):
        _, _, cam = cam_basis(); d = nz_rows(np.asarray(d, float)); sd = nz_rows(np.cross(d, pos - cam)); dist = np.linalg.norm(pos - cam, axis=1); w = (s.w + dist * .0006)[:, None]; L = (s.l if length is None else np.asarray(length))
        L = L[:, None] if np.ndim(L) else L; set_verts(s.me, np.stack([pos - sd * w, pos + sd * w, pos - d * L + sd * w * .3, pos - d * L - sd * w * .3], 1).reshape(-1, 3)); C = np.zeros((s.n, 4, 4)); C[..., 0] = np.asarray(glow)[:, None]; set_col(s.me, 'c', C)
class Instances:
    """Fleet of identical objects with per-item matrix."""
    def __init__(s, me, n, name='inst'): s.o = [obj(name, me) for _ in range(n)]
    def place(s, i, pos, fwd=None, up=(0, 0, 1), bank=0.0, scale=1.0, hide=False):
        """fwd = direction the model's nose (-Y) should face."""
        o = s.o[i]; o.hide_render = bool(hide)
        if hide: return
        from mathutils import Matrix
        if fwd is None: fwd = (0, -1, 0)
        f = np.asarray(fwd, float); f = f / (np.linalg.norm(f) + 1e-9); r = np.cross(f, np.asarray(up, float)); r /= np.linalg.norm(r) + 1e-9; u = np.cross(r, f); c, q = math.cos(bank), math.sin(bank); r2 = r * c + u * q; u2 = u * c - r * q; M = np.eye(4); M[:3, 0] = -r2 * scale; M[:3, 1] = -f * scale; M[:3, 2] = u2 * scale; M[:3, 3] = pos; o.matrix_world = Matrix(M.tolist())
def m_exhaust():
    def f(g):
        u, v, _ = g.sep(g.uv()); q = g.sep(g.obj('Color'))[0]; k = v; a = (1.0 - k) ** 1.6 * q; d = ((k * 7.0).fract() - .5).abs() * 2.0; return g.adds(g.emit(g.scale(g.mix(k, (.75, .80, 1.0), (1.0, .36, .10)), a * (3.0 + d * 3.0) * 2.2)), g.transp())
    return material('exhaust', f, fog=False)
def exhaust(r=.36, L=5.0):
    mb = MB(); a = np.arange(14) / 14 * 2 * math.pi; mb.loft([np.c_[np.cos(a) * r * w, np.full(14, L * k), np.sin(a) * r * w] for k, w in ((0, 1), (.25, .82), (.6, .45), (1, .05))], 0, False); me = mb.mesh('exhaust', [m_exhaust()], True); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); uv[:, 1] /= 3; set_uv(me, uv); return me
