"""Shot framework: registry, camera with procedural shake, per-frame metadata for the compositor, render driver."""
import bpy, sys, os, json, math, time, numpy as np
from core import *
SHOTS = {}
def shot(name, dur, **opt):
    def d(fn): SHOTS[name] = dict(name=name, dur=dur, fn=fn, opt=opt, frames=int(round(dur * FPS))); return fn
    return d
def smooth(t, a, b): x = min(1.0, max(0.0, (t - a) / (b - a + 1e-9))); return x * x * (3 - 2 * x)
def lerp(a, b, k): return np.asarray(a, float) * (1 - k) + np.asarray(b, float) * k
def key(t, *ks):
    """Catmull-style smooth interpolation of (time, value) keys."""
    T = [k[0] for k in ks]; V = [np.asarray(k[1], float) for k in ks]
    if t <= T[0]: return V[0]
    if t >= T[-1]: return V[-1]
    i = max(j for j in range(len(T)) if T[j] <= t); u = (t - T[i]) / (T[i + 1] - T[i]); m = lambda j: (V[min(j + 1, len(T) - 1)] - V[max(j - 1, 0)]) / (T[min(j + 1, len(T) - 1)] - T[max(j - 1, 0)]) * (0 if j in (0, len(T) - 1) else 1); h = T[i + 1] - T[i]
    return (2 * u ** 3 - 3 * u * u + 1) * V[i] + (u ** 3 - 2 * u * u + u) * h * m(i) + (-2 * u ** 3 + 3 * u * u) * V[i + 1] + (u ** 3 - u * u) * h * m(i + 1)
def wob(t, s, f=1.0): return math.sin(t * 2.1 * f + s) * .5 + math.sin(t * 3.7 * f + s * 1.7) * .3 + math.sin(t * 7.9 * f + s * 2.3) * .2
class Ctx:
    def __init__(s, scene, W, H): s.s = scene; s.W, s.H = W, H; s.m = {}; s.hits = []; s.hand = .35; s.camlast = None
    def hit(s, t0, amp=1.0, dec=3.0): s.hits.append((t0, amp, dec))
    def cam(s, t, pos, tgt, lens=35, roll=0.0, steady=1.0):
        d = np.linalg.norm(np.asarray(tgt, float) - pos); a = sum(A * math.exp(-(t - t0) * k) for t0, A, k in s.hits if t >= t0); q = s.hand * steady; tgt = np.asarray(tgt, float) + np.array([wob(t, 1), wob(t, 2), wob(t, 3)]) * d * .0045 * q + np.array([wob(t, 4, 6), wob(t, 5, 6), wob(t, 6, 6.5)]) * d * .022 * a
        look_at(s.s.camera, tuple(np.asarray(pos, float) + np.array([wob(t, 7, 5), wob(t, 8, 5), wob(t, 9, 5)]) * .03 * a), tuple(tgt), roll + wob(t, 10, 5) * .012 * a); s.s.camera.data.lens = lens; bpy.context.view_layer.update()
def file_output(sc):
    """Beauty + depth through a compositor file-output node (single-frame multilayer saves drop extra passes)."""
    nt = bpy.data.node_groups.new('CMP', 'CompositorNodeTree'); sc.compositing_node_group = nt; rl = nt.nodes.new('CompositorNodeRLayers'); fo = nt.nodes.new('CompositorNodeOutputFile'); fo.format.media_type = 'MULTI_LAYER_IMAGE'; fo.format.file_format = 'OPEN_EXR_MULTILAYER'; fo.format.color_depth = '16'; fo.format.exr_codec = 'ZIP'; fo.file_output_items.clear(); fo.file_output_items.new('RGBA', 'Combined'); fo.file_output_items.new('FLOAT', 'Depth')
    for n, s in (('Image', 'Combined'), ('Depth', 'Depth')): nt.links.new(rl.outputs[n], fo.inputs[s])
    sc.render.use_compositing = True; sc.render.compositor_device = 'CPU'; return fo
def render_shot(name, W=1152, H=480, spp=4, frames=None, outdir=None, threads=0, skip=True, step=1):
    S_ = SHOTS[name]; sc = reset(W, H, spp, threads); X = Ctx(sc, W, H); t0 = time.time()
    if 'spp' in S_['opt'] and spp >= 4: sc.cycles.samples = S_['opt']['spp']
    bpy.context.view_layer.use_pass_z = True; fo = file_output(sc)
    upd = S_['fn'](X); out = outdir or f'{WORK}/frames/{name}'; os.makedirs(out, exist_ok=True); fr = list(range(S_['frames'])) if frames is None else list(frames); last = max(fr); fr = set(fr); print(name, 'setup', round(time.time() - t0, 1), flush=True); n = 0; t1 = time.time()
    for f in range(last + 1):
        t = f / FPS; X.m = {}; fn = f'{out}/{f:04d}'; need = f in fr and not (skip and os.path.exists(fn + '.json') and os.path.exists(fn + '.exr'))
        X.need = need; upd(t, f)
        if not need: continue
        c = sc.camera; X.m.update(cam=np.array(c.matrix_world).tolist(), lens=c.data.lens, t=t, frame=f); fo.directory = out + '/'; fo.file_name = f'tmp{f:04d}_'; bpy.ops.render.render(); g = [x for x in os.listdir(out) if x.startswith(f'tmp{f:04d}_')]; os.replace(f'{out}/{g[0]}', fn + '.exr'); json.dump(X.m, open(fn + '.json', 'w'), default=lambda o: o.tolist() if hasattr(o, 'tolist') else float(o)); n += 1
    print(name, 'frames', n, 'avg', round((time.time() - t1) / max(n, 1), 2), 's', flush=True)
