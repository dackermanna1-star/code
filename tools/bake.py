"""Cycles lightmap baking.  bake.py scene.pkl outdir JOB [JOB...]
JOB = pass:page  pass in base,d0,d1,d2,flick,trE,trL ; or car:<name>:<slot>  """
import sys, os, pickle, time, math, numpy as np, bpy
from bl import *; import train
pk, out, *jobs = sys.argv[1:]; D = pickle.load(open(pk, 'rb')); g = D['g']; CH = D['CH']; os.makedirs(out, exist_ok=True)
SQ = math.sqrt; BAS = [(SQ(2 / 3), 0, 1 / SQ(3)), (-1 / SQ(6), 1 / SQ(2), 1 / SQ(3)), (-1 / SQ(6), -1 / SQ(2), 1 / SQ(3))]
def bake_mat(img_size):
    """diffuse, normal bent to a basis vector b in the frame T = up x N, B = N x T (up = world Y; X for horizontals)"""
    m = bpy.data.materials.new('bake'); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; L = nt.links; n.clear(); out_ = n.new('ShaderNodeOutputMaterial'); at = n.new('ShaderNodeAttribute'); at.attribute_name = 'alb'; d = n.new('ShaderNodeBsdfDiffuse'); L.new(at.outputs['Color'], d.inputs['Color']); L.new(d.outputs[0], out_.inputs[0])
    img = bpy.data.images.new('lm', img_size, img_size, alpha=False, float_buffer=True); t = n.new('ShaderNodeTexImage'); t.image = img; uv = n.new('ShaderNodeUVMap'); uv.uv_map = 'lm'; L.new(uv.outputs[0], t.inputs[0]); n.active = t; t.select = True
    geo = n.new('ShaderNodeNewGeometry'); sep = n.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0]); ab = n.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; L.new(sep.outputs[2], ab.inputs[0]); gt = n.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .9; L.new(ab.outputs[0], gt.inputs[0])
    mix = n.new('ShaderNodeMix'); mix.data_type = 'VECTOR'; L.new(gt.outputs[0], mix.inputs['Factor']); vi = [s for s in mix.inputs if s.type == 'VECTOR']; vo = [s for s in mix.outputs if s.type == 'VECTOR'][0]; vi[0].default_value = (0, 0, 1); vi[1].default_value = (0, 1, 0)       # up; for floors use an axis giving T=+X: cross(a,N)
    def vm(op, a, b=None): v = n.new('ShaderNodeVectorMath'); v.operation = op; L.new(a, v.inputs[0]); (L.new(b, v.inputs[1]) if b is not None else None); return v
    c = vm('CROSS_PRODUCT', vo, geo.outputs['Normal']); T = vm('NORMALIZE', c.outputs[0]); B = vm('CROSS_PRODUCT', geo.outputs['Normal'], T.outputs[0]); sc = []
    for v in (T.outputs[0], B.outputs[0], geo.outputs['Normal']): s = vm('SCALE', v); sc.append(s)
    a1 = vm('ADD', sc[0].outputs[0], sc[1].outputs[0]); a2 = vm('ADD', a1.outputs[0], sc[2].outputs[0]); nr = vm('NORMALIZE', a2.outputs[0])
    def setb(b):
        for l in list(L): 
            if l.to_node == d and l.to_socket.name == 'Normal': L.remove(l)
        if b is not None:
            for s, k in zip(sc, b): s.inputs['Scale'].default_value = k
            L.new(nr.outputs[0], d.inputs['Normal'])
    return m, img, setb
def grab(img, S): a = np.empty(S * S * 4, 'f4'); img.pixels.foreach_get(a); return a.reshape(S, S, 4)[::-1, :, :3].copy()
def do_bake(sc, ob, img, S, spp, name, margin=3):
    for o in sc.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob; ob.hide_render = False; sc.cycles.samples = spp; sc.render.bake.margin = margin; sc.render.bake.margin_type = 'EXTEND'; sc.render.bake.use_clear = True; sc.render.bake.use_pass_direct = True; sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False
    t = time.time(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); a = grab(img, S); np.save(f'{out}/{name}.npy', a.astype('f2')); print(name, a.shape, 'mean', a.mean().round(4), 'max', a.max().round(2), round(time.time() - t, 1), 's', flush=True)
def lib_station(sc, m, emit=True):
    """whole station with mirrored copies. returns page objects (primary), emitters"""
    ok = lambda p: p['layer'] < DECAL and ':d' not in p['chunk'] and p['emi'] <= 0; pages = {}; E = []; pgof = lambda p: g.patches[p['pid']][5]
    grp = lambda p: 'U' if p['chunk'][0] == 'U' else p['chunk'][0]
    T7 = [HALF + CH * k for k in range(1, 4)]; loc = lambda c, k: ((T7[k], 0, 0) if c == 'T7' else (0, 0, T7[k]))
    for page in range(4):
        ps = [p for p in g.parts if ok(p) and pgof(p) == page and p['chunk'][0] != 'T']
        if page < 3: pages[page] = place(mesh(f'pg{page}', ps, g), f'pg{page}', m, sc, [(1, 1, 1)])[0]
        else: tt = [dict(p, P=p['P'] + np.array(loc(p['chunk'], 1))) for p in g.parts if ok(p) and p['chunk'][0] == 'T']; pages[page] = place(mesh('pg3', ps + tt, g), 'pg3', m, sc, [(1, 1, 1)])[0]
    for c in 'SMFT':
        ps = [p for p in g.parts if ok(p) and grp(p) == c]
        if c != 'T': place(mesh('m' + c, ps, g, lm=False), 'm' + c, m, sc, MIR[c][1:])
        else:
            for tn in ('T7', 'TF'):
                q = [p for p in ps if p['chunk'] == tn]; me = mesh(tn, q, g, lm=False)
                for k in range(3):
                    ss_ = [(1, 1, 1), (1, 1, -1)] if tn == 'T7' else [(1, 1, 1), (-1, 1, 1)]; ss_ = ss_ if k != 1 else ss_[1:]; [place(me, tn, m if not me.materials else None, sc, [s], loc(tn, k)) for s in ss_]
                    if emit: E += emitters(g, [p for p in g.parts if p['chunk'] == tn], sc, [(1, 1, 1), ss_[-1]], tn, loc=loc(tn, k))
    if emit:
        for c in 'SMFU': E += emitters(g, [p for p in g.parts if grp(p) == c and p['chunk'][0] != 'T'], sc, MIR[c], c)
    return pages, E
from station import HALF
def add_car(sc, m, t, x, z, yaw=0, y=0, emit=True, openL=True, openR=True, lm=False, skipbody=False):
    keep = ('body', 's1u', 's2u', 'front2'); ps = [dict(p) for p in t.parts if p['chunk'] in keep and p['layer'] < DECAL and p['aux'] not in (5, 6, 7, 8)]
    ob = None; R = np.array([[math.cos(yaw), 0, math.sin(yaw)], [0, 1, 0], [-math.sin(yaw), 0, math.cos(yaw)]])
    for p in ps:
        o = {1: -.6 * openR, 2: .6 * openR, 3: -.6 * openL, 4: .6 * openL}.get(p['aux'], 0); p['P'] = (p['P'] + [o, 0, 0]) @ R.T + [x, y, z]; p['N'] = p['N'] @ R.T
    if not skipbody: ob = place(mesh('car', [p for p in ps if p['emi'] <= 0], t, lm=lm), 'car', m, sc, [(1, 1, 1)])[0]
    return ob, (emitters(t, [dict(p, aux=0) for p in ps], sc, [(1, 1, 1)], 'ce') if emit else [])
st_jobs = [j for j in jobs if not j.startswith('car')]
if st_jobs:
    S = 2048; sc = reset(64, 6); m, img, setb = bake_mat(S); pages, E = lib_station(sc, m); cars = []
    print('scene', len(sc.objects), 'objects', len(E), 'emitters', flush=True)
    for j in st_jobs:
        ps, pg, *spp = j.split(':'); pg = int(pg); seed = int(spp[1]) if len(spp) > 1 else 0; sc.cycles.seed = seed; spp = int(spp[0]) if spp else 64; b = {'d0': 0, 'd1': 1, 'd2': 2}.get(ps); setb(BAS[b] if b is not None else None)
        for o, fl in E: o.hide_render = (fl == 0) == (ps in ('flick', 'trE', 'trL')) if ps not in ('trE', 'trL') else True
        for os_ in cars: [bpy.data.objects.remove(o) for o in os_]
        cars = []
        if ps in ('trE', 'trL'):
            t = D['cars']['Bm' if ps == 'trE' or pg == 3 else 'A']; 
            for k in range(10):
                x = (k - 4.5) * 15.65
                if pg < 2: ob, e = add_car(sc, m, t, x, 1.95 if ps == 'trE' else 12.05, openR=ps == 'trE', openL=ps != 'trE')
                else: q7 = ps == 'trE'; ob, e = add_car(sc, m, t, 5.53 if q7 else -5.53, x, yaw=math.pi / 2, y=-9.10, openR=not q7, openL=q7)   # near / far track of the authored quadrant
                cars.append([ob] + [q for q, _ in e])
        do_bake(sc, pages[pg], img, S, spp, f'{ps}_{pg}' + (f'_s{seed}' if seed else ''))
for j in [j for j in jobs if j.startswith('car')]:
    _, n, slot, *spp = j.split(':'); spp = int(spp[0]) if spp else 96; S = 1024
    for which in ('st', 'in'):
        sc = reset(spp, 6); m, img, setb = bake_mat(S); pages, E = lib_station(sc, m, emit=which == 'st'); t = D['cars'][n]
        X0 = 0. if n != 'Bc' else 0.
        def pos(k): return dict(local=(k * 15.65, 0, 12.05, 0), express=(k * 15.65, 0, 1.95, 0), flush=(5.53, -9.10, 30 + k * 15.65, math.pi / 2))[slot]
        for o, fl in E: o.hide_render = fl != 0
        x, y, z, yaw = pos(0); ob, e = add_car(sc, m, t, x, z, yaw, y, emit=which == 'in', openR=False, openL=False, lm=True)
        for k in ((-1, 1) if n != 'Bc' else (-1,)): x, y, z, yaw = pos(k); add_car(sc, m, D['cars']['A' if n == 'A' else 'Bm'], x, z, yaw, y, emit=which == 'in', openR=False, openL=False)
        do_bake(sc, ob, img, S, spp, f'car_{n}_{slot}_{which}')
