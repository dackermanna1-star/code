"""Parametric original vehicles built from a subdivision cage. Blender axes: X right, Y forward, Z up (exports to three.js -Z forward)."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix
MATS = {}
SPEC = dict(paint=((.55, .56, .58), .35, .25), black=((.02, .02, .022), 0, .55), glass=((.05, .06, .06), 0, .05), chrome=((.75, .76, .78), 1, .18), headlight=((.9, .92, .95), 0, .12), taillight=((.45, .01, .015), 0, .18),
            indicator=((.9, .35, .02), 0, .2), reverse=((.85, .85, .85), 0, .2), grille=((.012, .012, .014), .2, .45), rubber=((.018, .018, .018), 0, .88), rim=((.5, .51, .53), .9, .3), disc=((.3, .3, .3), .9, .4), under=((.015, .015, .015), 0, .9),
            idark=((.035, .036, .04), 0, .78), ilight=((.42, .41, .39), 0, .9), isoft=((.075, .077, .083), 0, .7), fabric=((.06, .063, .07), 0, .95), carpet=((.03, .03, .032), 0, 1), gloss=((.012, .012, .014), 0, .12), gauge=((.01, .01, .01), 0, .3), screen=((.01, .01, .01), 0, .15), plate=((.8, .8, .8), 0, .4), mirror=((.9, .9, .9), 1, .02), white=((.8, .8, .8), 0, .5), accent=((.02, .16, .14), 0, .5), interior_blk=((.02, .021, .023), 0, .8))
def mat(n):
    if n not in MATS or n not in bpy.data.materials:
        m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c, me, r = SPEC.get(n.split('|')[0], ((.5, .5, .5), 0, .5))
        b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = r
        if n.startswith('glass'): b.inputs['Alpha'].default_value = .35
        MATS[n] = m
    return bpy.data.materials[n]
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
def obj(name, verts, faces, m='black', smooth=True, coll=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat(m)); 
    if smooth: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    return o
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); old = o.data; o.data = me; bpy.data.meshes.remove(old); return o
def subsurf(o, n):
    if n > 0: s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = n; apply(o)
    return o
def bevel(o, w, seg=2, ang=35):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(ang); b.harden_normals = False; apply(o); o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons)); return o
def box(name, c, s, m='black', bev=0, rot=None, seg=2):
    x, y, z = (q/2 for q in s); V = [Vector((a*x, b*y, d*z)) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]
    R = Matrix.Identity(3) if rot is None else (Matrix.Rotation(rot[2], 3, 'Z') @ Matrix.Rotation(rot[1], 3, 'Y') @ Matrix.Rotation(rot[0], 3, 'X'))
    o = obj(name, [R@v+Vector(c) for v in V], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bev > 0)
    return bevel(o, bev, seg) if bev else o
def lathe(name, prof, n=32, axis='X', m='rubber', c=(0, 0, 0)):
    V, F = [], []
    for i in range(n):
        a = 2*math.pi*i/n; ca, sa = math.cos(a), math.sin(a)
        for (h, r) in prof: V.append({'X': (h, r*ca, r*sa), 'Y': (r*ca, h, r*sa), 'Z': (r*ca, r*sa, h)}[axis])
    k = len(prof)
    for i in range(n):
        j = (i+1) % n
        for q in range(k-1): F.append((i*k+q, i*k+q+1, j*k+q+1, j*k+q) if axis != 'Y' else (i*k+q, j*k+q, j*k+q+1, i*k+q+1))
    o = obj(name, [Vector(v)+Vector(c) for v in V], F, m); return o
def tube(name, pts, r, n=8, m='black', closed=False, up=(0, 0, 1)):
    P = [Vector(p) for p in pts]; V, F = [], []; N = len(P); up = Vector(up)
    for i, p in enumerate(P):
        t = ((P[(i+1) % N] if closed or i < N-1 else p)-(P[i-1] if closed or i else p)).normalized(); a = t.cross(up); a = a.normalized() if a.length > .05 else t.cross(Vector((1, 0, 0))).normalized(); b = a.cross(t)
        rr = r[i] if hasattr(r, '__len__') else r
        for k in range(n): q = 2*math.pi*k/n; V.append(p+(a*math.cos(q)+b*math.sin(q))*rr)
    for i in range(N if closed else N-1):
        j = (i+1) % N
        for k in range(n): F.append((i*n+k, i*n+(k+1) % n, j*n+(k+1) % n, j*n+k))
    if not closed: F += [tuple(range(n))[::-1], tuple((N-1)*n+k for k in range(n))]
    return obj(name, V, F, m)
def loft(name, secs, m, sub=0, cap=True, close=True):
    k = len(secs[0]); V = [v for s in secs for v in s]; F = []
    for i in range(len(secs)-1):
        for q in range(k if close else k-1): F.append((i*k+q, i*k+(q+1) % k, (i+1)*k+(q+1) % k, (i+1)*k+q))
    if cap and close: F += [tuple(range(k))[::-1], tuple((len(secs)-1)*k+q for q in range(k))]
    o = obj(name, V, F, m); fixn(o); return subsurf(o, sub)
def fixn(o):
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
def join(name, L):
    L = [o for o in L if o]; bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]
    if len(L) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; return o
def mirror(o, name=None):
    q = o.copy(); q.data = o.data.copy(); bpy.context.scene.collection.objects.link(q); q.data.transform(Matrix.Diagonal((-1, 1, 1, 1))); q.data.flip_normals(); 
    if name: q.name = name
    return q
def origin(o, p): o.data.transform(Matrix.Translation(-Vector(p))); o.location = p; return o

# ------------------------------------------------------------------ body cage
def cage(S):
    """returns verts,faces,(mat per face),(seam edges),(creases). s = distance from nose; y = yN - s."""
    L, W, H, R = S['L'], S['W'], S['H'], S['R']; a = S['fo']; c = a+S['wb']; g = R+S.get('gap', .055); fl = S.get('floor', .20); hw = W/2
    b = S['b']; d0 = S['d0']                       # B-pillar, front door leading edge
    sL = [S.get('nose', .16), a-g-.035, a-g*.72, a, a+g*.72, a+g+.035, d0, (d0+b)/2-.05, b-.055, b+.055, (b+c)/2-.05, c-g-.035, c-g*.72, c, c+g*.72, c+g+.035, L-S.get('tail', .15)]
    archz = {1: fl+.03, 2: R+g*.62, 3: R+g, 4: R+g*.62, 5: fl+.01, 11: fl+.01, 12: R+g*.62, 13: R+g, 14: R+g*.62, 15: fl+.05}
    belt = np.interp(sL, *S['belt']); sh = np.interp(sL, *S['shoulder']); plan = np.interp(sL, [0, .16, .6, 1.3, L*.55, L-1., L-.35, L], S.get('plan', [.83, .87, .955, .99, 1, .985, .95, .9]))
    top = S['top']                                 # 17 x (s, z centre, half width at rail, rail z)
    rows = np.zeros((17, 6, 3))
    for i, s in enumerate(sL):
        z0 = archz.get(i, fl if i not in (0, 16) else fl+.03); mid = i in (2, 3, 4, 12, 13, 14)
        z1 = z0+.035 if mid else fl+.12; z3 = sh[i]; z2 = z1+(z3-z1)*(.45 if not mid else .4); z4 = belt[i]
        fr = [.955, .985, 1.0, .995, .955 if S.get('tumble', 1) else .985]
        if mid: fr[0] = 1.0; fr[1] = 1.008; fr[2] = 1.005
        if i in (0, 16): fr = [.9, .97, 1, .985, .93]
        o4 = S.get('s4', {}).get(i, s)
        for j, (z, f) in enumerate(zip((z0, z1, z2, z3, z4), fr)): rows[i, j] = (hw*f*plan[i], o4 if j == 4 else (s+o4)/2 if j == 3 else s, z)
        ts, tz, tw, rz = top[i]; rows[i, 5] = (hw*tw, ts, rz)
    V, F, M, seam, cre = [], [], [], set(), {}
    idx = {}
    def v(p):
        k = tuple(round(q, 4) for q in p)
        if k not in idx: idx[k] = len(V); V.append(Vector((p[0], S['yN']-p[1], p[2])))
        return idx[k]
    side = [[v(rows[i, j]) for j in range(6)] for i in range(17)]
    TX = (1, .68, .34, 0.)
    topv = [[side[i][5]] for i in range(17)]
    for i in range(17):
        ts, tz, tw, rz = top[i]
        for q in TX[1:]:
            bow = S.get('bow', .05)*(1-q*q)*(1 if i in (0,) else .5 if i in (6,) else -.35 if i >= 15 else 0)
            topv[i].append(v((hw*tw*q, ts-bow if i <= 6 else ts+S.get('rbow', .05)*(1-q*q) if i >= 15 else ts, rz+(tz-rz)*(1-q**2.4))))
    def face(q, m): F.append(tuple(q)); M.append(m)
    win = S['win']                                 # set of side columns that are glass between belt and rail
    pk = S.get('player'); 
    def part(i, j):
        if not pk: return ''
        if j >= 1 and 6 <= i < 9: return '|dF'
        if j >= 1 and 9 <= i < S.get('rdoor', 12) and (j >= 2 or i < 11): return '|dR'
        return ''
    for i in range(16):
        for j in range(5):
            m = 'glass' if j == 4 and i in win else 'black' if (j == 4 and i in (8,)) or (j == 0 and S.get('clad')) else 'paint'
            face((side[i][j], side[i+1][j], side[i+1][j+1], side[i][j+1]), m+part(i, j))
    ws = S.get('ws', (6, 7)); rg = S.get('rg', (14, 15))
    for i in range(16):
        for q in range(3):
            m = 'glass' if ws[0] <= i < ws[1] or rg[0] <= i < rg[1] else S.get('roofm', 'paint') if ws[1] <= i < rg[0] else 'paint'
            p = '|hatch' if pk and i >= rg[0] else '|hood' if False else ''
            face((topv[i][q], topv[i+1][q], topv[i+1][q+1], topv[i][q+1]), m+p)
    # nose and tail faces
    for end, sg in ((0, -1), (16, 1)):
        g_ = []
        for j in range(6):
            x, s, z = rows[end, j]; r = [side[end][j]]
            for q in TX[1:]:
                if j == 5: r.append(topv[end][TX.index(q)]); continue
                bow = S['nbow'][j] if end == 0 else S['tbow'][j]; r.append(v((x*q, s+sg*bow*(1-q**2.6), z+(S.get('smile', 0)*(1-q*q) if j in (2, 3) and end == 0 else 0))))
            g_.append(r)
        fm = S['front'] if end == 0 else S['rear']
        for j in range(5):
            for q in range(3):
                m = fm[4-j][q]; p = '|hatch' if pk and end == 16 and j >= S.get('hatchrow', 2) else ''
                f = (g_[j][q], g_[j][q+1], g_[j+1][q+1], g_[j+1][q]); face(f if end == 0 else f, m+p)
    # wrap-around lamps
    for (i, j, m) in S.get('sidelamp', ()):
        k = i*5+j; M[k] = m+(M[k][M[k].index('|'):] if '|' in M[k] else '')
    def E(a_, b_): return (min(a_, b_), max(a_, b_))
    for i in (6, 9): seam |= {E(side[i][j], side[i][j+1]) for j in range(1, 4)}
    seam |= {E(side[i][1], side[i+1][1]) for i in range(6, 11)}
    rd = S.get('rdoor', 12); seam |= {E(side[11][j], side[11][j+1]) for j in range(1, 2)} | {E(side[11][2], side[12][2])}|{E(side[12][j], side[12][j+1]) for j in range(2, 4)}
    if S.get('hoodline', 1): seam |= {E(topv[i][0], topv[i+1][0]) for i in range(0, 6)} | {E(topv[6][q], topv[6][q+1]) for q in range(3)} | {E(topv[0][q], topv[0][q+1]) for q in range(3)}
    for i in list(range(1, 5))+list(range(11, 15)): cre[E(side[i][0], side[i+1][0])] = .9
    for i in range(17): 
        if i < 16: cre[E(side[i][3], side[i+1][3])] = S.get('shoulderc', .35)
    for i in range(ws[1], rg[0]): cre[E(topv[i][0], topv[i+1][0])] = .3
    for i in range(0, 6): cre[E(topv[i][0], topv[i+1][0])] = .45
    return V, F, M, seam, cre
def shell(S, lod):
    V, F, M, seam, cre = cage(S); n = len(V); V = V+[Vector((-v.x, v.y, v.z)) for v in V]; F2 = [tuple(i+n for i in f)[::-1] for f in F]
    names = sorted(set(M)|{m.replace('|d', '|D') for m in M}); o = obj('body', V, F+F2, names[0]); me = o.data
    for m in names[1:]: me.materials.append(mat(m))
    me.polygons.foreach_set('material_index', [names.index(m) for m in M]+[names.index(m.replace('|d', '|D')) for m in M])
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.edges.ensure_lookup_table()
    cl = b.edges.layers.float.get('crease_edge') or b.edges.layers.float.new('crease_edge'); key = {}
    P = lambda v: (round(abs(v.co.x), 4), round(v.co.y, 4), round(v.co.z, 4)); KV = lambda i: (round(V[i].x, 4), round(V[i].y, 4), round(V[i].z, 4))
    sm = {frozenset((KV(a), KV(c))) for a, c in seam}; cr = {frozenset((KV(a), KV(c))): w for (a, c), w in cre.items()}
    base = lambda f: names[f.material_index].split('|')[0]; hard = {'glass', 'headlight', 'taillight', 'grille', 'black', 'reverse', 'indicator'}
    for e in b.edges:
        k = frozenset((P(e.verts[0]), P(e.verts[1]))); e.seam = k in sm; w = cr.get(k, 0); fs = e.link_faces
        if len(fs) == 2 and base(fs[0]) != base(fs[1]) and (base(fs[0]) in hard or base(fs[1]) in hard): w = 1 if 'glass' not in (base(fs[0]), base(fs[1])) else .75
        e[cl] = w
    b.to_mesh(me); b.free(); subsurf(o, lod)
    return o, names
def split(o, names, S, seams=True):
    """window rubbers, panel gaps, then separate parts by material suffix"""
    me = o.data; b = bmesh.new(); b.from_mesh(me); base = lambda f: names[f.material_index].split('|')[0]
    if 'black' not in [m.name for m in me.materials]: me.materials.append(mat('black')); names.append('black')
    suf = lambda f: names[f.material_index].split('|')[1] if '|' in names[f.material_index] else ''
    # rubber surround: inset each connected glass region
    seen = set()
    for f in list(b.faces):
        if not f.is_valid or f in seen or base(f) != 'glass': continue
        st = [f]; reg = {f}
        while st:
            q = st.pop()
            for e in q.edges:
                for h in e.link_faces:
                    if h not in reg and base(h) == 'glass': reg.add(h); st.append(h)
        seen |= reg; r = bmesh.ops.inset_region(b, faces=list(reg), thickness=S.get('rubber', .016), depth=-.004, use_even_offset=True)
        for q in r['faces']:
            s = suf(q); n = 'black'+('|'+s if s else '')
            if n not in names: names.append(n); me.materials.append(mat(n))
            q.material_index = names.index(n)
    if seams:
        es = [e for e in b.edges if e.seam and len(e.link_faces) == 2]
        r = bmesh.ops.bevel(b, geom=es, offset=.0035, segments=1, profile=.5, affect='EDGES', clamp_overlap=True)
        for q in r['faces']:
            s = suf(q); n = 'black'+('|'+s if s else '')
            if n not in names: names.append(n); me.materials.append(mat(n))
            q.material_index = names.index(n)
        vs = {v for q in r['faces'] for v in q.verts}
        for q in r['faces']: 
            pass
    b.normal_update(); b.to_mesh(me); b.free(); return o
def separate(o, names):
    parts = {}
    sufs = {n.split('|')[1] if '|' in n else '' for n in names}
    for s in sufs:
        for gl in (False, True):
            q = o.copy(); q.data = o.data.copy(); b = bmesh.new(); b.from_mesh(q.data)
            keep = lambda f: ((names[f.material_index].split('|')+[''])[1] == s) and ((names[f.material_index].split('|')[0] == 'glass') == gl)
            bmesh.ops.delete(b, geom=[f for f in b.faces if not keep(f)], context='FACES')
            if len(b.faces): 
                b.to_mesh(q.data); bpy.context.scene.collection.objects.link(q); parts[(s or 'body')+('_glass' if gl else '')] = q
            b.free()
    bpy.data.objects.remove(o)
    for k, q in parts.items(): q.name = k
    return parts
def sharp(o, a=38): o.data.set_sharp_from_angle(angle=math.radians(a)); return o
def backpanel(o, dy, inner):
    """inner skin pushed forward by dy, for the tailgate"""
    me = o.data; me.materials.append(mat(inner)); k = len(me.materials)-1; b = bmesh.new(); b.from_mesh(me); fs = list(b.faces); be = [e for e in b.edges if len(e.link_faces) == 1]
    r = bmesh.ops.duplicate(b, geom=fs); nf = [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]; vm = r['vert_map']; nv = {v for f in nf for v in f.verts}
    for v in nv: v.co += Vector((-.02*(1 if v.co.x > .2 else -1 if v.co.x < -.2 else 0), dy, 0))
    bmesh.ops.reverse_faces(b, faces=nf)
    for f in nf: f.material_index = k
    for e in be:
        a, c = e.verts; q = b.faces.new((a, c, vm[c], vm[a])); q.material_index = k
    bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); return o
def thicken(o, t, inner):
    """closed panel with an interior trim face"""
    me = o.data; n = len(me.materials)
    for i in range(n): me.materials.append(mat(inner))
    s = o.modifiers.new('t', 'SOLIDIFY'); s.thickness = t; s.offset = -1; s.use_even_offset = False; s.material_offset = n; s.material_offset_rim = n; apply(o); return o

# ------------------------------------------------------------------ wheels
def wheel(R, w, style=0, lod=2, m='rim'):
    n = (14, 24, 40)[lod]; r = R*.66; h = w/2
    tyre = lathe('tyre', [(-h*.72, r), (-h*.96, r+.02), (-h, r+(R-r)*.5), (-h*.93, R-.016), (-h*.8, R-.004), (-h*.3, R), (h*.3, R), (h*.8, R-.004), (h*.93, R-.016), (h, r+(R-r)*.5), (h*.96, r+.02), (h*.72, r)], n, m='rubber'); fixn(tyre); L = [tyre]
    L.append(lathe('barrel', [(h*.78, r+.004), (h*.86, r-.006), (h*.74, r-.022), (h*.3, r-.045), (-h*.8, r-.05)], n, m=m))
    if lod: L.append(lathe('disc', [(h*.12, .03), (h*.12, r*.72), (-h*.02, r*.72), (-h*.02, .03)], n, m='disc'))
    k = (5, 10, 5, 7)[style]
    if lod == 0: L.append(lathe('hub', [(h*.5, .001), (h*.55, r*.4), (h*.66, r-.02)], n, m=m))
    else:
        for i in range(k):
            a = 2*math.pi*i/k; S = []
            for q, (rr, ww, hh, x) in enumerate(((.045, .05, .05, .62), (r*.45, .034 if k > 7 else .046, .04, .7), (r*.8, .03 if k > 7 else .055, .034, .74), (r-.02, .036 if k > 7 else .075, .03, .72))):
                for dx, dy in ((1, -.8), (1, .8), (0, 1), (0, -1)): 
                    p = Vector((h*x-(0 if dx else hh), dy*ww*.5, rr)); S.append(Matrix.Rotation(a, 3, 'X')@p)
            L.append(loft('sp', [S[z:z+4] for z in range(0, 16, 4)], m, 1 if lod == 2 else 0))
        L.append(lathe('cap', [(h*.6, .052), (h*.76, .046), (h*.8, .03), (h*.81, .001)], 16, m=m))
        if lod == 2:
            for i in range(5):
                a = 2*math.pi*(i+.5)/5; L.append(lathe('nut', [(h*.6, .009), (h*.72, .009), (h*.73, .001)], 6, m='chrome', c=(0, .036*math.cos(a), .036*math.sin(a))))
    return join('wheel', L)
