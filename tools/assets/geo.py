"""Small geometry kit used by build_world.py. Everything is authored in world metres (Blender axes: x right, y back, z up; the road is at -y)."""
import bpy, math, json
from mathutils import Matrix, Vector
TILE = dict(tile_floor=1.8, tile_wall=1.2, asphalt=5, road=5, siding_white=2.4, siding_red=2.4, siding_clean=2.4, brick=1.5, ceiling=3.6, plaster=2.2, plaster_dirty=2.4, concrete=3, sidewalk=2.5, concrete_raw=2.5, wood_shelf=1.2, wood_dark=1.1, wood_old=2.2,
            wood_panel=1.4, gravel=2.2, forest=2, mud=2.4, grass=2.5, paint=1.6, steel=1.3, rust=1.5, metal_rust=1.5, roof=3, bark=1, carpet=1.6, cork=.9, plastic=1, chrome=1, rubber=1, decal=3, leaves=2)
class Geo:
    def __init__(s): s.b = {}
    def _b(s, g, m): return s.b.setdefault((g, m), dict(v=[], f=[], uv=[], c=[], sm=[]))
    def poly(s, g, m, pts, uv=None, col=(1, 1, 1), smooth=False, idx=None, uvs=None):
        b = s._b(g, m); n0 = len(b['v']); b['v'] += [tuple(p) for p in pts]; faces = idx or [tuple(range(len(pts)))]
        for f in faces:
            b['f'].append(tuple(n0 + i for i in f)); b['c'].append(col); b['sm'].append(smooth)
            if uvs: b['uv'].append([uvs[i] for i in f])
            elif uv: b['uv'].append([uv[i] for i in f])
            else:
                a, q, c = (Vector(pts[f[0]]), Vector(pts[f[1]]), Vector(pts[f[-1]])); n = (q - a).cross(c - a); k = 1 / TILE.get(m, 1); ax = max(range(3), key=lambda i: abs(n[i]))
                b['uv'].append([((pts[i][0], pts[i][1]) if ax == 2 else (pts[i][1], pts[i][2]) if ax == 0 else (pts[i][0], pts[i][2])) for i in f]); b['uv'][-1] = [(u * k, v * k) for u, v in b['uv'][-1]]
    def rect(s, g, m, axis, pos, face, a0, a1, b0, b1, col=(1, 1, 1), uv=None):
        """axis-aligned rectangle; axis x: a=y,b=z; axis y: a=x,b=z; axis z: a=x,b=y. face=+1/-1 along the axis"""
        P = dict(x=lambda a, b: (pos, a, b), y=lambda a, b: (a, pos, b), z=lambda a, b: (a, b, pos))[axis]; pts = [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)]
        u = uv and [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])]
        flip = (face < 0) if axis in 'xz' else (face > 0)
        if flip: pts = pts[::-1]; u = u and u[::-1]
        s.poly(g, m, pts, uv=u, col=col)
    def wall(s, g, m, axis, pos, face, a0, a1, z0, z1, holes=(), col=(1, 1, 1)):
        A = sorted({a0, a1, *[max(a0, min(a1, h[i])) for h in holes for i in (0, 1)]}); Z = sorted({z0, z1, *[max(z0, min(z1, h[i])) for h in holes for i in (2, 3)]})
        for i in range(len(A) - 1):
            run = None
            for j in range(len(Z) - 1):
                ca, cz = (A[i] + A[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2; solid = not any(h[0] < ca < h[1] and h[2] < cz < h[3] for h in holes)
                if solid and run is None: run = Z[j]
                if run is not None and (not solid or j == len(Z) - 2): s.rect(g, m, axis, pos, face, A[i], A[i + 1], run, Z[j + 1] if solid else Z[j], col); run = None
    def reveal(s, g, m, axis, p0, p1, h, col=(1, 1, 1), sill=True):
        """the four inner faces of an opening h=(a0,a1,z0,z1) through a wall from p0 to p1"""
        a0, a1, z0, z1 = h
        if axis == 'y': s.rect(g, m, 'x', a0, 1, p0, p1, z0, z1, col); s.rect(g, m, 'x', a1, -1, p0, p1, z0, z1, col); s.rect(g, m, 'z', z1, -1, a0, a1, p0, p1, col); sill and z0 > .01 and s.rect(g, m, 'z', z0, 1, a0, a1, p0, p1, col)
        else: s.rect(g, m, 'y', a0, 1, p0, p1, z0, z1, col); s.rect(g, m, 'y', a1, -1, p0, p1, z0, z1, col); s.rect(g, m, 'z', z1, -1, p0, p1, a0, a1, col); sill and z0 > .01 and s.rect(g, m, 'z', z0, 1, p0, p1, a0, a1, col)
    def box(s, g, m, lo, hi, col=(1, 1, 1), skip='b', ch=0):
        x0, y0, z0 = lo; x1, y1, z1 = hi
        if ch:
            c = min(ch, (x1 - x0) * .45, (y1 - y0) * .45, (z1 - z0) * .45)
            P = lambda i, j, k, ax: tuple((lo[n] if t < 0 else hi[n]) + (0 if n == ax else c * (1 if t < 0 else -1)) for n, t in enumerate((i, j, k)))
            q = lambda pts, want: s.poly(g, m, pts if (Vector(pts[1]) - Vector(pts[0])).cross(Vector(pts[-1]) - Vector(pts[0])).dot(Vector(want)) > 0 else pts[::-1], col=col)
            for ax in range(3):
                for sg in (-1, 1):
                    if ax == 2 and sg < 0 and 'b' in skip: continue
                    o = [n for n in range(3) if n != ax]; pts = []
                    for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): t = [0, 0, 0]; t[ax] = sg; t[o[0]] = u; t[o[1]] = v; pts.append(P(*t, ax))
                    w = [0, 0, 0]; w[ax] = sg; q(pts, w)
            for a, b2 in ((0, 1), (0, 2), (1, 2)):
                e = 3 - a - b2
                for sa in (-1, 1):
                    for sb in (-1, 1):
                        if b2 == 2 and sb < 0 and 'b' in skip: continue
                        def T(se, ax): t = [0, 0, 0]; t[a] = sa; t[b2] = sb; t[e] = se; return P(*t, ax)
                        w = [0, 0, 0]; w[a] = sa; w[b2] = sb; q([T(-1, a), T(1, a), T(1, b2), T(-1, b2)], w)
            return
        if 'b' not in skip: s.rect(g, m, 'z', z0, -1, x0, x1, y0, y1, col)
        if 't' not in skip: s.rect(g, m, 'z', z1, 1, x0, x1, y0, y1, col)
        if 'l' not in skip: s.rect(g, m, 'x', x0, -1, y0, y1, z0, z1, col)
        if 'r' not in skip: s.rect(g, m, 'x', x1, 1, y0, y1, z0, z1, col)
        if 'f' not in skip: s.rect(g, m, 'y', y0, -1, x0, x1, z0, z1, col)
        if 'k' not in skip: s.rect(g, m, 'y', y1, 1, x0, x1, z0, z1, col)
    def cyl(s, g, m, p0, p1, r0, r1=None, n=12, col=(1, 1, 1), caps='', tile=None):
        r1 = r0 if r1 is None else r1; a, b = Vector(p0), Vector(p1); d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); L = (b - a).length; k = 1 / (tile or TILE.get(m, 1)); pts, uv, idx = [], [], []; rep = max(1, round(2 * math.pi * max(r0, r1) * k))
        for i in range(n + 1):
            t = 2 * math.pi * i / n; e = u * math.cos(t) + w * math.sin(t); pts += [a + e * r0, b + e * r1]; uv += [(i / n * rep, 0), (i / n * rep, L * k)]
        for i in range(n): idx.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
        s.poly(g, m, pts, uvs=uv, col=col, smooth=True, idx=idx)
        for c, p, r, sg in (('0', a, r0, -1), ('1', b, r1, 1)):
            if c in caps: ring = [p + (u * math.cos(2 * math.pi * i / n) + w * math.sin(2 * math.pi * i / n)) * r for i in range(n)]; s.poly(g, m, ring if sg > 0 else ring[::-1], col=col, uv=[((q - p).dot(u) * k, (q - p).dot(w) * k) for q in (ring if sg > 0 else ring[::-1])])
    def tube(s, g, m, pts, r, n=6, col=(1, 1, 1)):
        P = [Vector(p) for p in pts]; ring, uv, idx = [], [], []; L = 0; up = Vector((.13, .27, .95)).normalized()
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = d.cross(up).normalized(); w = u.cross(d); L += (p - P[i - 1]).length if i else 0
            for j in range(n + 1): t = 2 * math.pi * j / n; ring.append(p + (u * math.cos(t) + w * math.sin(t)) * r); uv.append((j / n, L * 2))
        for i in range(len(P) - 1):
            for j in range(n): a = i * (n + 1) + j; idx.append((a, a + n + 1, a + n + 2, a + 1))
        s.poly(g, m, ring, uvs=uv, col=col, smooth=True, idx=idx)
    def lathe(s, g, m, c, prof, n=16, col=(1, 1, 1)):
        pts, uv, idx = [], [], []; N = len(prof)
        for i in range(n + 1):
            t = 2 * math.pi * i / n
            for j, (r, z) in enumerate(prof): pts.append((c[0] + r * math.cos(t), c[1] + r * math.sin(t), c[2] + z)); uv.append((i / n, z))
        for i in range(n):
            for j in range(N - 1): a = i * N + j; idx.append((a, a + N, a + N + 1, a + 1))
        s.poly(g, m, pts, uvs=uv, col=col, smooth=True, idx=idx)
    def sign(s, g, m, atlas, name, c, w, h, n, col=(1, 1, 1), crop=(0, 0, 1, 1), up=None):
        """textured quad from the sign atlas centred at c, facing n"""
        x, y, W, H = atlas['rect'][name]; SW, SH = atlas['size']; e = 1; n = Vector(n).normalized(); up = Vector(up or ((0, 0, 1) if abs(n.z) < .9 else (0, 1, 0))); r = up.cross(n).normalized(); up = n.cross(r); c = Vector(c)
        u0, v0, u1, v1 = [(x + e + (W - 2 * e) * crop[0]) / SW, 1 - (y + H - e - (H - 2 * e) * crop[1]) / SH, (x + e + (W - 2 * e) * crop[2]) / SW, 1 - (y + H - e - (H - 2 * e) * crop[3]) / SH]
        s.poly(g, m, [c - r * w / 2 - up * h / 2, c + r * w / 2 - up * h / 2, c + r * w / 2 + up * h / 2, c - r * w / 2 + up * h / 2], uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)], col=col)
    def flush(s, mats, pivots, coll):
        """one object per group, one material slot per material. returns {group: object}"""
        out = {}
        for g in sorted({k[0] for k in s.b}):
            V, F, UV, C, SM, MI, slots = [], [], [], [], [], [], []
            for (gg, m), b in sorted(s.b.items()):
                if gg != g: continue
                n0 = len(V); V += b['v']; F += [tuple(n0 + i for i in f) for f in b['f']]; UV += b['uv']; C += b['c']; SM += b['sm']; MI += [len(slots)] * len(b['f']); slots.append(m)
            pv = Vector(pivots.get(g, (0, 0, 0))); me = bpy.data.meshes.new(g); me.from_pydata([tuple(Vector(v) - pv) for v in V], [], F); uvl = me.uv_layers.new(name='UVMap'); ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER'); i = 0
            fu = [c for f in UV for u in f for c in u]; uvl = me.uv_layers['UVMap']; uvl.data.foreach_set('uv', fu);  # refetched: adding the colour attribute moves the layer in memory
            fc = []
            for f, c in zip(F, C): fc += [*c, 1.0] * len(f)
            ca.data.foreach_set('color', fc); me.polygons.foreach_set('use_smooth', SM); me.polygons.foreach_set('material_index', MI)
            for m in slots: me.materials.append(mats(m))
            me.update(); o = bpy.data.objects.new(g, me); o.location = pv; coll.objects.link(o); out[g] = o
        return out
