"""Rebuilds a recording of the game's world (grab.cjs) in Blender. Needs the bpy module. The game is y-up; everything hangs under one empty that lays it over."""
import bpy, json, math, os, base64
import numpy as np
from mathutils import Matrix, Vector
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); FPS = 24; GRASS = False
W = lambda p: Vector((p[0], -p[2], p[1])) # game space to Blender's
def new(name, data, root): o = bpy.data.objects.new(name, data); bpy.context.scene.collection.objects.link(o); o.parent = root; return o
def img(f, colour=False, size=None):
    q = bpy.data.images.load(os.path.abspath(f), check_existing=True); q.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'; return q

class N: # a small hand for shader nodes
    def __init__(s, tree): s.t = tree; s.t.nodes.clear()
    def __call__(s, kind, *inp, **kw):
        n = s.t.nodes.new(kind); outi = kw.pop('out', None)
        for k, v in list(kw.items()):
            if k.startswith('_'): s.put(n.inputs[k[1:].replace('_', ' ')], v)
            else: setattr(n, k, v)
        for i, v in enumerate(inp):
            if v is not None: s.put(n.inputs[i], v)
        return n.outputs[outi] if outi is not None else n.outputs[0] if n.outputs else n
    def put(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        else: sock.default_value = v
    def m(s, op, a, b=None, c=None, clamp=False): return s('ShaderNodeMath', a, b, c, operation=op, use_clamp=clamp)
    def mix(s, f, a, b, blend='MIX'):
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = blend; s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return n.outputs[2]
    def fmix(s, f, a, b): n = s.t.nodes.new('ShaderNodeMix'); s.put(n.inputs[0], f); s.put(n.inputs[2], a); s.put(n.inputs[3], b); return n.outputs[0]
    def rng(s, v, a, b, c=0., d=1., k='SMOOTHSTEP'): n = s.t.nodes.new('ShaderNodeMapRange'); n.interpolation_type = k; [s.put(n.inputs[i], x) for i, x in enumerate((v, a, b, c, d))]; return n.outputs[0]

def surface(layer, wet, two):
    """One material per texture layer: tint, roughness, metal, grime and glow ride on the corners of the mesh, as they do in the game."""
    name = f'L{layer}w{wet:.2f}{"t" if two else ""}'; M = bpy.data.materials.get(name)
    if M: return M
    M = bpy.data.materials.new(name); M.use_nodes = True; n = N(M.node_tree); at = lambda a, o: n('ShaderNodeAttribute', attribute_name=a, out=o)
    col, pr, ex = at('tint', 0), n('ShaderNodeSeparateColor', at('prop', 0)), None; sep = n.t.nodes[-1]; rough, metal, grime = sep.outputs[0], sep.outputs[1], sep.outputs[2]; q = n('ShaderNodeSeparateColor', at('glow', 0)); sq = n.t.nodes[-1]; em, det = sq.outputs[0], sq.outputs[1]
    pos = n('ShaderNodeNewGeometry', out='Position'); nor = n('ShaderNodeNewGeometry', out='True Normal'); up = n('ShaderNodeSeparateXYZ', nor, out=2); uv = n('ShaderNodeUVMap', uv_map='uv'); nrm = None
    big, mid, fine = [n('ShaderNodeTexNoise', _Vector=pos, _Scale=s, _Detail=d, _Roughness=.6, out=0) for s, d in ((.16, 3.), (.9, 4.), (5., 5.))]
    if layer < 24:
        T = n('ShaderNodeTexImage', uv, image=img(f'{A}/tex/a{layer}.webp')); T2 = n.mix(1., T, T, 'MULTIPLY'); col = n.mix(det, col, n.mix(1., col, n.mix(1., T2, (4, 4, 4, 1), 'MULTIPLY'), 'MULTIPLY'))
        R = n('ShaderNodeTexImage', uv, image=img(f'{A}/tex/n{layer}.jpg')); s = n('ShaderNodeSeparateColor', R); s = n.t.nodes[-1]; rough = n.m('ADD', rough, n.m('MULTIPLY', n.m('SUBTRACT', s.outputs[2], .6), n.m('MULTIPLY', det, .8)), clamp=True)
        nrm = n('ShaderNodeNormalMap', n.m('MULTIPLY', det, 1.2), n('ShaderNodeCombineColor', s.outputs[0], n.m('SUBTRACT', 1., s.outputs[1]), 1.), uv_map='uv')
    # dirt that no two places share: soot in the large, streaks down the walls, a fine break-up of the gloss
    soot = n.rng(n.m('ADD', n.m('MULTIPLY', big, .7), n.m('MULTIPLY', mid, .35)), .42, .72); col = n.mix(n.m('MULTIPLY', grime, .75), col, n.mix(1., col, n('ShaderNodeCombineColor', *[n.m('SUBTRACT', 1., n.m('MULTIPLY', soot, k)) for k in (.62, .66, .74)]), 'MULTIPLY'))
    st = n('ShaderNodeTexNoise', n('ShaderNodeMapping', pos, _Scale=(2.4, 2.4, .10)), _Scale=1., _Detail=4., out=0); side = n.rng(n.m('ABSOLUTE', up), .8, .3); col = n.mix(n.m('MULTIPLY', n.m('MULTIPLY', side, grime), n.rng(st, .48, .70, 0., .8)), col, n.mix(1., col, (.30, .27, .23, 1), 'MULTIPLY'))
    rough = n.m('ADD', rough, n.m('MULTIPLY', n.m('SUBTRACT', fine, .5), .30), clamp=True); h = n.m('ADD', n.m('MULTIPLY', fine, .004), n.m('MULTIPLY', mid, .006)); bump = n('ShaderNodeBump', _Strength=.55, _Distance=1., _Height=h)
    if nrm: n.put(n.t.nodes[-1].inputs['Normal'], nrm)
    if wet > .01: # rain: everything darkens, flat ground carries water
        flat = n.rng(up, .93, .99); pud = n.m('MULTIPLY', flat, n.rng(n.m('ADD', n.m('MULTIPLY', big, .65), n.m('MULTIPLY', mid, .35)), .53 - wet * .04, .57 - wet * .03)); damp = n.m('MULTIPLY', n.m('ADD', .45, n.m('MULTIPLY', n.rng(up, .3, .95), .55)), wet)
        col = n.mix(n.m('MULTIPLY', damp, .55), col, (0, 0, 0, 1)); rough = n.m('MULTIPLY', rough, n.m('SUBTRACT', 1., n.m('MULTIPLY', damp, .58))); rough = n.fmix(pud, rough, .035); bn = n.t.nodes.new('ShaderNodeMix'); bn.data_type = 'VECTOR'; n.put(bn.inputs[0], n.m('MULTIPLY', pud, .96)); n.put(bn.inputs[4], bump); n.put(bn.inputs[5], n('ShaderNodeBump', _Strength=.06, _Distance=.02, _Height=fine)); bump = bn.outputs[1]
    B = n('ShaderNodeBsdfPrincipled', _Base_Color=col, _Roughness=rough, _Metallic=metal, _Normal=bump, _Emission_Color=at('tint', 0), _Emission_Strength=em); out = B
    if layer in (40, 41): # wire and grating: holes, cut exactly
        s = n('ShaderNodeSeparateXYZ', pos); s = n.t.nodes[-1]; X = n.m('ADD', s.outputs[0], s.outputs[1]); Z = s.outputs[2]
        a, b = (n.m('ADD', X, Z), n.m('SUBTRACT', X, Z)) if layer == 40 else (s.outputs[0], s.outputs[1]); f = 11. if layer == 40 else 9.; w = .14 if layer == 40 else .28
        bar = n.m('MAXIMUM', *[n.m('LESS_THAN', n.m('FRACT', n.m('MULTIPLY', k, f)), w) for k in (a, b)]); out = n('ShaderNodeMixShader', bar, n('ShaderNodeBsdfTransparent'), B)
    if 42 <= layer < 46: # leaves, grass, needles: thin blades cut out of a card, light comes through them
        s = n('ShaderNodeSeparateXYZ', uv); s = n.t.nodes[-1]; u = n.m('FRACT', s.outputs[0]); v = s.outputs[1]
        if layer == 43 and GRASS: # every blade its own height, place and lean, or a card reads as a comb
            card = n.m('MULTIPLY', n('ShaderNodeNewGeometry').node.outputs['Random Per Island'], 91.)
            def blades(k, seed):
                r = lambda i, z: n.m('FRACT', n.m('MULTIPLY', n.m('SINE', n.m('ADD', n.m('MULTIPLY', i, 12.99), n.m('ADD', card, seed + z))), 4375.5)); lean = n.m('MULTIPLY', n.m('MULTIPLY', v, v), n.m('SUBTRACT', r(n.m('FLOOR', n.m('MULTIPLY', u, 3.)), 5.), .5))
                x = n.m('MULTIPLY', n.m('ADD', u, n.m('MULTIPLY', lean, .5)), k); i = n.m('FLOOR', x); top = n.m('ADD', .3, n.m('MULTIPLY', r(i, 1.), .7)); at_ = n.m('ADD', .3, n.m('MULTIPLY', r(i, 2.), .4)); wide = n.m('MULTIPLY', n.m('SUBTRACT', 1., n.m('DIVIDE', v, top)), n.m('ADD', .10, n.m('MULTIPLY', r(i, 3.), .16)))
                return n.m('LESS_THAN', n.m('ABSOLUTE', n.m('SUBTRACT', n.m('FRACT', x), at_)), wide)
            a = n.m('MAXIMUM', blades(9., 0.), blades(14., 40.))
        elif layer == 43: c = n.m('FRACT', n.m('MULTIPLY', u, 11.)); a = n.m('LESS_THAN', n.m('ABSOLUTE', n.m('SUBTRACT', c, .5)), n.m('MULTIPLY', n.m('SUBTRACT', 1., v), .34))
        else:
            k = {42: 5., 44: 17., 45: 26.}[layer]; x = n.m('ABSOLUTE', n.m('SUBTRACT', u, .5)); y = n.m('FRACT', n.m('SUBTRACT', n.m('MULTIPLY', v, k), n.m('MULTIPLY', x, k * (.72 if layer == 42 else .45)))); a = n.m('MULTIPLY', n.m('LESS_THAN', n.m('ABSOLUTE', n.m('SUBTRACT', y, .5)), .30 if layer == 42 else .24), n.m('LESS_THAN', x, n.m('MULTIPLY', n.m('SUBTRACT', 1.02, v), .5))); a = n.m('MAXIMUM', a, n.m('LESS_THAN', x, .012))
        out = n('ShaderNodeMixShader', a, n('ShaderNodeBsdfTransparent'), n('ShaderNodeMixShader', .4, B, n('ShaderNodeBsdfTranslucent', col)))
    if layer == 46: out = n('ShaderNodeMixShader', .35, B, n('ShaderNodeBsdfTranslucent', col))
    n('ShaderNodeOutputMaterial', out); return M

def mesh(raw, q, name, shift=0.):
    """The game's own vertex: position 3f, normal 3b + texture strength, uv 2f, tint 3B + grime, layer rough metal glow."""
    V = np.frombuffer(raw, np.uint8, q['v'][1], q['v'][0]).reshape(-1, 32); I = np.frombuffer(raw, np.uint32, q['i'][1] // 4, q['i'][0]).reshape(-1, 3); f = V.view(np.float32).reshape(-1, 8); b = V.view(np.int8); p = f[:, :3].copy(); p[:, 0] -= shift
    a, c, d = p[I[:, 0]], p[I[:, 1]], p[I[:, 2]]; ok = np.linalg.norm(np.cross(c - a, d - a), axis=1) > 1e-10; I = I[ok]; k = I.reshape(-1); T = len(I); m = bpy.data.meshes.new(name)
    m.vertices.add(len(p)); m.vertices.foreach_set('co', p.reshape(-1)); m.loops.add(T * 3); m.loops.foreach_set('vertex_index', k.astype(np.int32)); m.polygons.add(T); m.polygons.foreach_set('loop_start', np.arange(T, dtype=np.int32) * 3)
    lay = V[:, 28]; L = np.unique(lay[I[:, 0]]) if T else []; sl = np.zeros(256, np.int32)
    for i, l in enumerate(L): m.materials.append(surface(int(l), q['wet'], q['two'])); sl[l] = i
    m.polygons.foreach_set('material_index', sl[lay[I[:, 0]]]); u = m.uv_layers.new(name='uv'); u.uv.foreach_set('vector', (f[k, 4:6] * [1, -1] + [0, 1]).astype(np.float32).reshape(-1))
    def attr(nm, x): t = m.attributes.new(nm, 'FLOAT_COLOR', 'POINT'); t.data.foreach_set('color', np.column_stack([x, np.ones(len(x))]).astype(np.float32).reshape(-1))
    attr('tint', (V[:, 24:27] / 255.) ** 2); attr('prop', np.column_stack([V[:, 29] / 255., V[:, 30] / 255., V[:, 27] / 255.])); attr('glow', np.column_stack([(V[:, 31] / 255.) ** 2 * 40, np.maximum(b[:, 15], 0) / 127., np.zeros(len(V))]))
    m.update(); nn = b[:, 12:15].astype(np.float32); nn /= np.maximum(np.linalg.norm(nn, axis=1), 1e-6)[:, None]; m.normals_split_custom_set(nn[k]); return m

WHO = ['girl', 'man', 'dog', 'thing']; CH = {}; PRE = {}; POST = {}
def body(who):
    if who in CH: return CH[who]
    n = WHO[who]; j = json.load(open(f'{A}/char/{n}.json')); d = lambda k, t: np.frombuffer(base64.b64decode(j[k]), t); p = d('pos', np.float32).reshape(-1, 3); I = d('idx', np.uint32).reshape(-1, 3); k = I.reshape(-1); m = bpy.data.meshes.new(n); T = len(I)
    m.vertices.add(len(p)); m.vertices.foreach_set('co', p.reshape(-1)); m.loops.add(T * 3); m.loops.foreach_set('vertex_index', k.astype(np.int32)); m.polygons.add(T); m.polygons.foreach_set('loop_start', np.arange(T, dtype=np.int32) * 3)
    u = m.uv_layers.new(name='uv'); u.uv.foreach_set('vector', (d('uv', np.float32).reshape(-1, 2)[k] * [1, -1] + [0, 1]).astype(np.float32).reshape(-1)); ex = d('ex', np.uint8).reshape(-1, 4) / 255.; t = m.attributes.new('ex', 'FLOAT_COLOR', 'POINT'); t.data.foreach_set('color', ex.astype(np.float32).reshape(-1)); m.materials.append(None); m.update()
    nn = d('nrm', np.int8).reshape(-1, 4)[:, :3].astype(np.float32); nn /= np.maximum(np.linalg.norm(nn, axis=1), 1e-6)[:, None]; m.normals_split_custom_set(nn[k]); w = d('sw', np.uint8).reshape(-1, 4).astype(float); CH[who] = (m, j['bones'], d('si', np.uint8).reshape(-1, 4), w / w.sum(1, keepdims=True)); return CH[who]
def flesh(who, tint, wet):
    """Skin with light under it, hair with two glints, denim that is never smooth."""
    n0 = WHO[who]; M = bpy.data.materials.new(n0); M.use_nodes = True; n = N(M.node_tree); uv = n('ShaderNodeUVMap', uv_map='uv'); T = n('ShaderNodeTexImage', uv, image=img(f'{A}/char/{n0}_a.webp')); col = n.mix(1., n.mix(1., T, T, 'MULTIPLY'), (*tint[:3], 1), 'MULTIPLY'); s = n('ShaderNodeSeparateColor', n('ShaderNodeTexImage', uv, image=img(f'{A}/char/{n0}_n.webp'))); s = n.t.nodes[-1]
    nm = n('ShaderNodeNormalMap', 1., n('ShaderNodeCombineColor', s.outputs[0], n.m('SUBTRACT', 1., s.outputs[1]), 1.), uv_map='uv'); rough = s.outputs[2]; e = n('ShaderNodeSeparateColor', n('ShaderNodeAttribute', attribute_name='ex', out=0)); e = n.t.nodes[-1]; kind = n.m('MULTIPLY', e.outputs[1], 255 / 80.); skin = n.m('MULTIPLY', n.m('GREATER_THAN', kind, .5), n.m('LESS_THAN', kind, 1.5)); hair = n.m('GREATER_THAN', kind, 1.5); ob = n('ShaderNodeTexCoord', out='UV')
    f1 = n('ShaderNodeTexNoise', ob, _Scale=46., _Detail=5., out=0); f2 = n('ShaderNodeTexNoise', ob, _Scale=420., _Detail=2., out=0); cl = n.m('SUBTRACT', 1., n.m('MAXIMUM', skin, hair)); bump = n('ShaderNodeBump', _Strength=.5, _Distance=1., _Height=n.m('MULTIPLY', cl, n.m('ADD', n.m('MULTIPLY', f1, .004), n.m('MULTIPLY', f2, .0007)))); n.put(n.t.nodes[-1].inputs['Normal'], nm)
    if wet: col = n.mix(n.m('MULTIPLY', cl, .40 * wet), col, (0, 0, 0, 1)); rough = n.m('MULTIPLY', rough, n.fmix(skin, 1 - .35 * wet, 1 - .5 * wet))
    B = n('ShaderNodeBsdfPrincipled', _Base_Color=col, _Roughness=rough, _Normal=bump, _Subsurface_Weight=n.m('MULTIPLY', skin, .35 if who == 0 else .1), _Subsurface_Radius=(.012, .005, .003), _Subsurface_Scale=1., _Sheen_Weight=n.m('MULTIPLY', cl, .25 if who < 2 else .6), _Sheen_Roughness=.5); n('ShaderNodeOutputMaterial', B); return M

def hair(o, ao, root, tint=(.30, .040, .008), n=26000, seed=4):
    """Real strands over the sculpted cap: combed from the hairline back to the tie, down the tail, and a few that got away. They ride on the bones like the rest of her."""
    from mathutils.kdtree import KDTree
    m, bones, si, sw = body(0); R = np.random.default_rng(seed); P = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', P); P = P.reshape(-1, 3); ex = np.empty(len(P) * 4, np.float32); m.attributes['ex'].data.foreach_get('color', ex); kind = np.round(ex.reshape(-1, 4)[:, 1] * 255 / 80).astype(int); nm = [b['n'] for b in bones]; dom = si[:, 0]; H = {b['n']: np.array(b['h']) for b in bones}
    I = np.empty(len(m.loops), np.int32); m.loops.foreach_get('vertex_index', I); I = I.reshape(-1, 3); cap = I[((kind[I] == 2) & (dom[I] == nm.index('head'))).all(1)]; a, b, c = P[cap[:, 0]], P[cap[:, 1]], P[cap[:, 2]]; X = np.cross(b - a, c - a); ar = np.linalg.norm(X, axis=1); Nf = X / np.maximum(ar, 1e-12)[:, None]; C = (a + b + c) / 3; mid = np.array([0, 1.45, -.01]); Nf *= np.sign(((C - mid) * Nf).sum(1))[:, None]
    out = ((C - mid) * Nf).sum(1) > .06; w = ar * out; f = R.choice(len(cap), n, p=w / w.sum()); u = R.random((n, 2)); fl = u.sum(1) > 1; u[fl] = 1 - u[fl]; p = a[f] + (b - a)[f] * u[:, :1] + (c - a)[f] * u[:, 1:]; kd = KDTree(int(out.sum())); ids = np.nonzero(out)[0]
    for i, j in enumerate(ids): kd.insert(C[j], i)
    kd.balance(); tie = H['pony0'] + [0, .004, -.004]; K = 13; S = np.zeros((n, K, 3)); lift = .0015 + .006 * R.random(n) ** 1.6; wob = R.normal(0, 1, (n, 3)); L = np.linalg.norm(tie - p, axis=1); S[:, 0] = p; q = p.copy(); go = np.minimum(1, (.05 + .10 * R.random(n)) / np.maximum(L, 1e-3))
    for k in range(1, K):
        d = tie - q; l = np.linalg.norm(d, axis=1, keepdims=True); q = q + d / np.maximum(l, 1e-4) * np.minimum(l, (L * go / (K - 1))[:, None] * 1.25) + wob * .00035
        for i in range(n):
            co, j, _ = kd.find(q[i]); nn = Nf[ids[j]]; h = (q[i] - co) @ nn; q[i] += nn * (min(lift[i] * min(1, k / 3), .02) - h)
        S[:, k] = q
    # the tail: a bundle that opens a little and comes to a point
    nt = n // 3; ax = np.array([tie + [0, .004, .012], H['pony0'] + [0, .010, -.046], H['pony1'] + [0, -.030, -.026], H['pony2'] + [0, -.092, -.020]]); T = np.zeros((nt, K, 3)); an = R.random(nt) * 6.283; ra = np.sqrt(R.random(nt)); ln = 1 - .30 * R.random(nt) ** 1.5; lock = R.integers(0, 9, nt); la = lock / 9 * 6.283 + .4; tip = .75 + .25 * R.random(9)[lock]; ln *= tip
    cr = lambda t: (lambda i, z: .5 * ((2 * E_[i + 1]) + (E_[i + 2] - E_[i]) * z + (2 * E_[i] - 5 * E_[i + 1] + 4 * E_[i + 2] - E_[i + 3]) * z ** 2 + (3 * E_[i + 1] - E_[i] - 3 * E_[i + 2] + E_[i + 3]) * z ** 3))(np.minimum(t.astype(int), 2), (t - np.minimum(t.astype(int), 2))[:, None]); E_ = np.vstack([2 * ax[0] - ax[1], ax, 2 * ax[3] - ax[2]])
    for k in range(K): # it opens behind the tie, parts into locks and comes to points
        t = k / (K - 1) * ln * 3; x = t / 3; wd = .013 + .046 * np.sin(np.clip(x * 1.25, 0, 1) * 3.14) ** .8; cl = np.clip((x - .60) / .40, 0, 1) ** 1.8; ox, oy = np.cos(an) * ra * (1 - .85 * cl) + np.cos(la) * .62 * cl, np.sin(an) * ra * (1 - .85 * cl) + np.sin(la) * .62 * cl; wd = np.maximum(wd, .020 * cl)
        T[:, k] = cr(t) + np.column_stack([ox * wd, oy * wd * (1 - x) * .8, oy * wd * (.55 + x * .5)]) + (np.sin(k * .8 + an * 3) * .0010 * x)[:, None]
    # and those that came loose while she ran
    nl = 420; fr = np.nonzero((S[:, 0, 1] < 1.50) & (abs(S[:, 0, 0]) > .06))[0]; l0 = S[R.choice(fr, nl), 0]; Lo = np.zeros((nl, K, 3)); dr = np.column_stack([np.sign(l0[:, 0]) * (.25 + .5 * R.random(nl)), -.55 - .5 * R.random(nl), R.normal(-.15, .5, nl)]); ll = .02 + .06 * R.random(nl); cu = R.normal(0, 1, (nl, 3))
    for k in range(K): t = k / (K - 1); Lo[:, k] = l0 + dr * (ll * t)[:, None] + cu * (t * t * ll * .35)[:, None]
    A = np.concatenate([S, T, Lo]); N_ = len(A); V = A.reshape(-1, 3); e0 = (np.arange(N_)[:, None] * K + np.arange(K - 1)).reshape(-1); me = bpy.data.meshes.new('hair'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).reshape(-1)); me.edges.add(len(e0)); me.edges.foreach_set('vertices', np.column_stack([e0, e0 + 1]).astype(np.int32).reshape(-1)); me.update(); ob = new('hair', me, root)
    sh = np.repeat(R.random(N_), K); t = me.attributes.new('strand', 'FLOAT', 'POINT'); t.data.foreach_set('value', sh.astype(np.float32)); rd = np.tile(np.linspace(1, .25, K), N_) * np.repeat(np.concatenate([np.full(n, .00042), np.full(nt, .00042), np.full(nl, .00022)]), K); t = me.attributes.new('thick', 'FLOAT', 'POINT'); t.data.foreach_set('value', rd.astype(np.float32))
    g = {k: ob.vertex_groups.new(name=k) for k in ('head', 'pony0', 'pony1', 'pony2')}; g['head'].add([*range(n * K), *range((n + nt) * K, N_ * K)], 1., 'REPLACE')
    for k in range(K):
        v = n * K + np.arange(nt) * K + k; t = k / (K - 1) * 3
        for i, b in enumerate(('pony0', 'pony1', 'pony2')):
            z = max(0, 1 - abs(t - i - .5)) if i < 2 else min(1, max(0, t - 1.5))
            if i == 0 and t < .5: z = 1
            if z > 0: g[b].add(v.tolist(), z, 'REPLACE')
    dl = np.isin(dom, [nm.index(q) for q in ('pony0', 'pony1', 'pony2')]) & (kind == 2); cut(o, dl) # the sculpted tail makes room
    return strands(ob, ao, root, tint)
def cut(o, dl):
    import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(dl)[0]], context='VERTS'); bm.to_mesh(o.data); bm.free()
def strands(ob, ao, root, tint, rough=.34, coat=0.):
    """turns a mesh of edges that rides on bones into drawn hair"""
    md = ob.modifiers.new('arm', 'ARMATURE'); md.object = ao; G = bpy.data.node_groups.new('strands', 'GeometryNodeTree'); G.interface.new_socket('g', in_out='INPUT', socket_type='NodeSocketGeometry'); G.interface.new_socket('g', in_out='OUTPUT', socket_type='NodeSocketGeometry'); x = G.nodes; i_, mc, sr, sm, na, o_ = [x.new(k) for k in ('NodeGroupInput', 'GeometryNodeMeshToCurve', 'GeometryNodeSetCurveRadius', 'GeometryNodeSetMaterial', 'GeometryNodeInputNamedAttribute', 'NodeGroupOutput')]; na.data_type = 'FLOAT'; na.inputs[0].default_value = 'thick'
    M = bpy.data.materials.new('hair'); M.use_nodes = True; nn = N(M.node_tree); sv = nn('ShaderNodeAttribute', attribute_name='strand', out=2); B = nn('ShaderNodeBsdfHairPrincipled', _Color=nn.mix(sv, (tint[0] * .55, tint[1] * .5, tint[2] * .5, 1), (tint[0] * 1.25, tint[1] * 1.35, tint[2] * 1.5, 1)), _Roughness=rough, _Coat=coat, _Radial_Roughness=.42); nn('ShaderNodeOutputMaterial', B); sm.inputs['Material'].default_value = M
    oi = x.new('GeometryNodeObjectInfo'); oi.transform_space = 'RELATIVE'; oi.inputs[0].default_value = ob
    for a_, b_ in ((oi.outputs['Geometry'], mc.inputs[0]), (mc.outputs[0], sr.inputs[0]), (na.outputs[0], sr.inputs['Radius']), (sr.outputs[0], sm.inputs[0]), (sm.outputs[0], o_.inputs[0])): G.links.new(a_, b_)
    # only an object of the hair kind is drawn as hair; the mesh of edges that rides on the bones is its skeleton
    ob.hide_render = True; hc = new('strands', bpy.data.hair_curves.new('strands'), root); hc.modifiers.new('strands', 'NODES').node_group = G; return hc

def curves(ob, chan):
    """chan: [(path, index, frames, values)...]; straight lines between the ticks."""
    a = bpy.data.actions.new(ob.name); ad = ob.animation_data_create(); ad.action = a; sl = a.slots.new(id_type='OBJECT', name=ob.name); ad.action_slot = sl; bag = a.layers.new('l').strips.new(type='KEYFRAME').channelbag(sl, ensure=True)
    for path, i, x, y in chan:
        y = np.asarray(y, np.float32); x = np.asarray(x, np.float32)
        if len(y) > 2 and np.ptp(y) < 1e-6: x, y = x[:1], y[:1]
        c = bag.fcurves.new(path, index=i); c.keyframe_points.add(len(y)); c.keyframe_points.foreach_set('co', np.column_stack([x, y]).reshape(-1)); c.keyframe_points.foreach_set('interpolation', np.ones(len(y), np.int32)); c.update()
def quats(R):
    q = np.array([Matrix(r.tolist()).to_quaternion()[:] for r in R]); 
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0: q[i] *= -1
    return q
def trs(M): s = np.linalg.norm(M[:, :3, :3], axis=1); s[s < 1e-6] = 1e-6; return M[:, :3, 3], quats(M[:, :3, :3] / s[:, None, :]), s

class Take:
    """rec: folder. t0: seconds into it that the shot starts. slow: 1 is life, .5 half speed. handle: seconds kept before and after"""
    def __init__(s, rec, t0=0., slow=1., reach=None):
        s.J = json.load(open(f'{rec}/scene.json')); raw = open(f'{rec}/mesh.bin', 'rb').read(); s.F = s.J['frames']; s.t0, s.slow = t0, slow; s.cx = s.F[0]['hero'][0]; s.root = bpy.data.objects.new('world', None); bpy.context.scene.collection.objects.link(s.root); s.root.rotation_euler = (math.pi / 2, 0, 0); s.fr = np.array([s.at(i / 60) for i in range(len(s.F))]); s.shapes = {}
        for i, q in enumerate(s.J['statics']): o = new(f'st{i}', mesh(raw, q, f'st{i}', s.cx), s.root); o.visible_shadow = not q['noShadow'] or q['two']
        s.dyn = {}; hist = {q['id']: [] for q in s.J['dyn']}
        for i, f in enumerate(s.F):
            for d in f['d']: hist[d[0]].append((i, d[2:]))
        for q in s.J['dyn']:
            H = hist[q['id']]; key = (q['v'][0], q['i'][0], q['wet']); m = s.shapes.get(key) or mesh(raw, q, f'dy{q["id"]}'); s.shapes[key] = m; o = new(f'dy{q["id"]}', m, s.root); o.rotation_mode = 'QUATERNION'; s.dyn[q['id']] = o; X = np.array([h[1] for h in H], float).reshape(-1, 4, 4).transpose(0, 2, 1); X[:, 0, 3] -= s.cx; x = [s.fr[h[0]] for h in H]; p, r, k = trs(X); ch = [('location', j, x, p[:, j]) for j in range(3)] + [('rotation_quaternion', j, x, r[:, j]) for j in range(4)] + [('scale', j, x, k[:, j]) for j in range(3)]
            on = [h[0] for h in H]
            if len(on) < len(s.F): v = np.ones(len(s.F)); v[on] = 0; ch += [('hide_render', 0, s.fr, v)]
            curves(o, ch)
        s.sk = {}; H = {}
        for i, f in enumerate(s.F):
            for w, k, tint, sk, M in f['s']: H.setdefault((w, k), []).append((i, M, tint, sk))
        for (w, k), h in H.items(): s.sk[(w, k)] = s.person(w, k, h)
    def at(s, t): return 1 + (t - s.t0) / s.slow * FPS   # which picture a moment of the recording falls on
    def person(s, w, k, h, cx=None):
        cx = s.cx if cx is None else cx
        m, bones, si, sw = body(w); h = PRE[w](h, bones) if w in PRE else h; arm = bpy.data.armatures.new(f'a{w}_{k}'); ao = new(f'arm{w}_{k}', arm, s.root); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
        for b in bones: e = arm.edit_bones.new(b['n']); e.head = b['h']; e.tail = (b['h'][0], b['h'][1] + .05, b['h'][2]); e.roll = 0
        bpy.ops.object.mode_set(mode='OBJECT'); o = new(f'{WHO[w]}_{k}', m.copy(), s.root); o.data.materials[0] = flesh(w, h[0][2], h[0][3][0]); md = o.modifiers.new('arm', 'ARMATURE'); md.object = ao
        for bi, b in enumerate(bones):
            g = o.vertex_groups.new(name=b['n']); x = (sw * (si == bi)).sum(1); v = np.nonzero(x > .002)[0]; q = np.round(x[v] * 255).astype(int)
            for z in np.unique(q): g.add(v[q == z].tolist(), float(z / 255), 'REPLACE')
        X = np.array([a[1] for a in h], float).reshape(len(h), -1, 3, 4); fr = [s.fr[a[0]] for a in h]; ch = []
        for bi, b in enumerate(bones):
            M = X[:, bi]; hd = np.array(b['h']); p, r, k3 = trs(M); loc = np.einsum('nij,j->ni', M[:, :3, :3], hd) + M[:, :3, 3] - hd - np.array([cx, 0, 0]); path = f'pose.bones["{b["n"]}"].'; ao.pose.bones[b['n']].rotation_mode = 'QUATERNION'
            ch += [(path + 'location', j, fr, loc[:, j]) for j in range(3)] + [(path + 'rotation_quaternion', j, fr, r[:, j]) for j in range(4)] + ([(path + 'scale', j, fr, k3[:, j]) for j in range(3)] if abs(k3 - 1).max() > 1e-3 else [])
        on = [a[0] for a in h]
        if len(on) < len(s.F): v = np.ones(len(s.F)); v[on] = 0; curves(o, [('hide_render', 0, s.fr, v)])
        curves(ao, ch); hr = hair(o, ao, s.root) if w == 0 else None; q = dict(o=o, hair=hr, arm=ao, fr=np.array(fr), X=X, names=[b['n'] for b in bones], h=np.array([b['h'] for b in bones]), cx=cx)
        if w in POST: POST[w](s, q)
        return q
    def bone(s, who, name, pic):
        """where a bone is, in game metres with her start as x 0, on a given picture"""
        q = s.sk[who]; i = q['names'].index(name); M = q['X'][:, i]; p = np.einsum('nij,j->ni', M[:, :3, :3], q['h'][i]) + M[:, :3, 3] - [q['cx'], 0, 0]; return np.array([np.interp(pic, q['fr'], p[:, j]) for j in range(3)])
    def lamps(s, gain=1., keep=lambda l: True, soft=.06, only=60):
        """the game's own lamps, the strongest first"""
        H = {}
        for i, f in enumerate(s.F):
            for l in f['l']: H.setdefault(l[0], []).append((i, l))
        best = sorted(H.values(), key=lambda h: -max(a[1][5] / (4 + np.hypot(a[1][2][0] - s.F[a[0]]['hero'][0], a[1][2][2]) ** 2) for a in h)); n = 0
        for h in best:
            l = h[0][1]
            if l[12] or l[1] == 3 or not keep(l) or n >= only: continue # bounce and sky panels: here the light bounces by itself
            n += 1; spot = l[1] == 0; d = bpy.data.lights.new(f'lamp{l[0]}', 'SPOT' if spot else 'POINT'); o = new(d.name, d, s.root); d.color = l[4]; d.shadow_soft_size = soft if l[6] < 40 else .4; fr = [s.fr[a[0]] for a in h]; P = np.array([a[1][2] for a in h], float); P[:, 0] -= s.cx
            if spot: d.spot_size = min(3.1, 2 * math.acos(max(-1, min(1, l[7])))); d.spot_blend = max(.15, min(1., 1 - math.acos(max(-1, min(1, l[8]))) / max(.01, math.acos(max(-1, min(1, l[7]))))))
            o.rotation_mode = 'QUATERNION'; r = np.array([Vector((0, 0, -1)).rotation_difference(Vector(a[1][3]))[:] for a in h]); curves(o, [('location', j, fr, P[:, j]) for j in range(3)] + [('rotation_quaternion', j, fr, r[:, j]) for j in range(4)])
            E = np.zeros(len(s.F)); E[[a[0] for a in h]] = [a[1][5] for a in h]; d.energy = 1; a = bpy.data.actions.new(d.name + 'e'); ad = d.animation_data_create(); ad.action = a; sl = a.slots.new(id_type='LIGHT', name=d.name); ad.action_slot = sl; c = a.layers.new('l').strips.new(type='KEYFRAME').channelbag(sl, ensure=True).fcurves.new('energy'); c.keyframe_points.add(len(E)); c.keyframe_points.foreach_set('co', np.column_stack([s.fr, E * gain * 12.]).astype(np.float32).reshape(-1)); c.keyframe_points.foreach_set('interpolation', np.ones(len(E), np.int32)); c.update()

def lamp(p, at, power, colour=(1, 1, 1), kind='AREA', size=1., angle=40., blend=.3, size_y=None):
    """a film lamp, in game metres"""
    d = bpy.data.lights.new('film', kind); o = bpy.data.objects.new('film', d); bpy.context.scene.collection.objects.link(o); d.energy = power; d.color = colour; o.location = W(p); o.rotation_euler = (W(at) - W(p)).to_track_quat('-Z', 'Y').to_euler()
    if kind == 'AREA': d.shape = 'RECTANGLE'; d.size = size; d.size_y = size_y or size
    if kind == 'SPOT': d.spot_size = math.radians(angle); d.spot_blend = blend; d.shadow_soft_size = size
    return o
def air(density=.03, colour=(.8, .9, 1.), g=.55, box=((-60, -3, -60), (60, 30, 25)), sky=(.010, .014, .018), low=0.):
    """fog that every lamp shines through"""
    s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*sky, 1)
    if density <= 0: return
    a, b = np.array(box[0], float), np.array(box[1], float); bpy.ops.mesh.primitive_cube_add(size=1, location=W((a + b) / 2)); o = bpy.context.object; d = b - a; o.scale = (d[0], d[2], d[1]); o.name = 'air'; M = bpy.data.materials.new('air'); M.use_nodes = True; n = N(M.node_tree); D = density
    if low: z = n('ShaderNodeSeparateXYZ', n('ShaderNodeNewGeometry', out='Position'), out=2); D = n.m('MULTIPLY', density, n.m('ADD', .35, n.m('EXPONENT', n.m('MULTIPLY', z, -1. / low))))
    v = n('ShaderNodeVolumePrincipled', _Color=(*colour, 1), _Density=D, _Anisotropy=g); q = n.t.nodes.new('ShaderNodeOutputMaterial'); n.t.links.new(v, q.inputs['Volume']); o.data.materials.append(M); return o
def camera(path, n, lens=35., stop=2., shake=0., seed=1, sub=2):
    """path(t, picture) gives eye, at, focus point or distance, and optionally lens and roll; t in seconds of the shot"""
    s = bpy.context.scene; c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); s.collection.objects.link(o); s.camera = o; c.sensor_width = 36; c.dof.use_dof = True; c.dof.aperture_fstop = stop; c.dof.aperture_blades = 0; c.dof.aperture_ratio = 1.6; o.rotation_mode = 'QUATERNION'; last = None; rnd = np.random.default_rng(seed); ph = rnd.uniform(0, 99, 24); jit = lambda t, k: sum(math.sin(t * f * 6.283 + ph[k * 4 + i]) * a for i, (f, a) in enumerate(((.7, 1), (1.9, .55), (4.3, .26), (8.7, .10))))
    for i in range(-sub, n * sub + sub * 2):
        pic = 1 + i / sub; t = (pic - 1) / FPS; r = path(t, pic); e, a, f = r[:3]; ls = r[3] if len(r) > 3 and r[3] else lens; roll = r[4] if len(r) > 4 else 0; e, a = W(e), W(a); q = (a - e).to_track_quat('-Z', 'Y'); S = shake if np.isscalar(shake) else shake(t)
        from mathutils import Quaternion, Euler
        q = q @ Euler((jit(t, 0) * S * .008, jit(t, 1) * S * .008, jit(t, 2) * S * .006 + roll)).to_quaternion(); q = q if last is None or q.dot(last) > 0 else -q; last = q; o.location = e + Vector((jit(t, 3), jit(t, 4), jit(t, 5))) * S * .012; o.rotation_quaternion = q; c.lens = ls; c.dof.focus_distance = f if np.isscalar(f) else (W(f) - e).length
        o.keyframe_insert('location', frame=pic); o.keyframe_insert('rotation_quaternion', frame=pic); c.keyframe_insert('lens', frame=pic); c.dof.keyframe_insert('focus_distance', frame=pic)
    return o
def film(w=1280, h=536, samples=48, blur=.5, exposure=0., look='AgX - Medium High Contrast', noise=.03):
    s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.fps = FPS; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = noise; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'ACCURATE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 3; c.transparent_max_bounces = 10; c.volume_bounces = 0; c.sample_clamp_indirect = 3.; c.sample_clamp_direct = 0; c.caustics_reflective = c.caustics_refractive = False; c.use_light_tree = False; c.blur_glossy = .6
    r.use_motion_blur = blur > 0; r.motion_blur_shutter = max(blur, .01); s.view_settings.view_transform = 'AgX'; s.view_settings.look = look; s.view_settings.exposure = exposure; r.use_persistent_data = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_depth = '16'
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True); CH.clear(); return bpy.context.scene
