"""What the soldiers wear and carry, built here from simple shapes. Everything hangs on the bones."""
from stage import *
import bmesh
def paint(name, c, rough=.6, metal=0., glow=0., coat=0.):
    M = bpy.data.materials.get(name)
    if M: return M
    M = bpy.data.materials.new(name); M.use_nodes = True; n = N(M.node_tree); p = n('ShaderNodeTexCoord', out='Object'); a = n('ShaderNodeTexNoise', p, _Scale=26., _Detail=4., out=0); b = n('ShaderNodeTexNoise', p, _Scale=160., _Detail=2., out=0)
    B = n('ShaderNodeBsdfPrincipled', _Base_Color=n.mix(n.rng(a, .4, .7, 0, .5), (*c, 1), (*[x * .45 + .012 for x in c], 1)), _Roughness=n.m('ADD', rough - .12, n.m('MULTIPLY', a, .25), clamp=True), _Metallic=metal, _Coat_Weight=coat, _Coat_Roughness=.12, _Normal=n('ShaderNodeBump', _Strength=.25, _Distance=.002, _Height=b), _Emission_Color=(*c, 1), _Emission_Strength=glow); n('ShaderNodeOutputMaterial', B); return M
class Shape:
    def __init__(s, name): s.bm = bmesh.new(); s.mats = []; s.name = name
    def put(s, geom, M, mat):
        if mat not in s.mats: s.mats.append(mat)
        bmesh.ops.transform(s.bm, matrix=M, verts=geom)
        for f in {f for v in geom for f in v.link_faces}: f.material_index = s.mats.index(mat); f.smooth = True
        return s
    def ball(s, p, r, mat, cut=None, seg=28):
        g = bmesh.ops.create_uvsphere(s.bm, u_segments=seg, v_segments=seg * 2 // 3, radius=1.)['verts']
        if cut is not None: bmesh.ops.delete(s.bm, geom=[v for v in g if v.co.y < cut], context='VERTS'); g = [v for v in g if v.is_valid]
        return s.put(g, Matrix.Translation(p) @ Matrix.Diagonal((*r, 1)), mat)
    def box(s, p, d, mat, rot=None, bev=.006):
        g = bmesh.ops.create_cube(s.bm, size=1.)['verts']; bmesh.ops.transform(s.bm, matrix=Matrix.Diagonal((*d, 1)), verts=g); e = list({e for v in g for e in v.link_edges}); q = bmesh.ops.bevel(s.bm, geom=e, offset=min(bev, min(d) * .4), segments=2, affect='EDGES'); g = list({v for f in q['faces'] for v in f.verts} | {v for v in g if v.is_valid}); g = list({v for x in g for f in x.link_faces for v in f.verts}); return s.put(g, Matrix.Translation(p) @ (rot or Matrix()), mat)
    def rod(s, a, b, r, mat, r2=None, seg=16): a, b = Vector(a), Vector(b); d = b - a; g = bmesh.ops.create_cone(s.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length)['verts']; return s.put(g, Matrix.Translation((a + b) / 2) @ Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4(), mat)
    def shell(s, voxel=.004, smooth=6):
        """melts everything so far into one skin"""
        m = bpy.data.meshes.new('raw'); s.bm.to_mesh(m); s.bm.free(); o = bpy.data.objects.new('raw', m); bpy.context.scene.collection.objects.link(o); a = o.modifiers.new('r', 'REMESH'); a.mode = 'VOXEL'; a.voxel_size = voxel; b = o.modifiers.new('s', 'SMOOTH'); b.factor = .5; b.iterations = smooth; d = bpy.context.evaluated_depsgraph_get(); e = bpy.data.meshes.new_from_object(o.evaluated_get(d)); bpy.data.objects.remove(o); s.bm = bmesh.new(); s.bm.from_mesh(e); s.mats = s.mats[:1]
        for f in s.bm.faces: f.material_index = 0; f.smooth = True
        return s
    def done(s): m = bpy.data.meshes.new(s.name); s.bm.normal_update(); s.bm.to_mesh(m); s.bm.free(); m.set_sharp_from_angle(angle=math.radians(38)); [m.materials.append(x) for x in s.mats]; return m
def kit():
    """head and chest pieces in the man's own rest pose, y up, facing +z; the rifle along +z from its grip"""
    cloth, plate, rub, glass, steel, lit = paint('web', (.020, .023, .022), .85), paint('plate', (.030, .034, .034), .55, coat=.2), paint('rubber', (.010, .011, .012), .5), paint('visor', (.004, .005, .006), .06, coat=1.), paint('gun', (.018, .019, .021), .38, .7), paint('bulb', (.85, .93, 1.), glow=60.)
    h = Shape('helmet'); h.ball((0, .13, -.005), (.137, .148, .158), plate, cut=-.10).box((0, .125, .150), (.21, .020, .040), plate).ball((0, .088, .030), (.114, .078, .122), glass).ball((0, .018, .062), (.074, .062, .088), rub).rod((.062, .008, .100), (.092, -.004, .142), .032, rub).rod((-.062, .008, .100), (-.092, -.004, .142), .032, rub).box((0, .240, -.02), (.05, .03, .09), plate).box((0, .16, -.155), (.08, .06, .03), cloth)
    c = Shape('vest'); c.box((0, .02, .118), (.33, .37, .062), cloth, bev=.02).box((0, .03, -.135), (.34, .40, .075), cloth, bev=.02).box((0, .13, .155), (.24, .10, .02), plate)
    for i in (-1, 0, 1): c.box((i * .098, -.085, .165), (.082, .135, .046), cloth, bev=.012)
    for i in (-1, 1): c.box((i * .150, .215, 0), (.066, .035, .27), cloth, bev=.012).box((i * .215, .165, 0), (.09, .06, .15), plate, rot=Matrix.Rotation(-i * .5, 4, 'Z'), bev=.02).box((i * .185, -.06, -.02), (.04, .20, .20), cloth, bev=.015)
    c.box((.10, .13, -.20), (.09, .19, .06), rub).rod((.13, .22, -.20), (.15, .52, -.23), .003, rub)
    g = Shape('rifle'); g.box((0, .03, .09), (.044, .072, .30), steel).box((0, .035, .33), (.050, .056, .24), rub).rod((0, .038, .44), (0, .038, .60), .011, steel).rod((0, .038, .58), (0, .038, .64), .017, steel).box((0, .015, -.16), (.036, .10, .22), rub).box((0, -.045, -.01), (.034, .11, .045), rub, rot=Matrix.Rotation(-.3, 4, 'X')).box((0, -.075, .14), (.028, .17, .058), steel, rot=Matrix.Rotation(.18, 4, 'X')).box((0, .088, .12), (.030, .040, .12), steel).rod((.040, .030, .36), (.040, .030, .47), .017, steel).rod((.040, .030, .468), (.040, .030, .474), .015, lit)
    return h.done(), c.done(), g.done()
def uniform():
    M = bpy.data.materials.get('uniform')
    if M: return M
    M = bpy.data.materials.new('uniform'); M.use_nodes = True; n = N(M.node_tree); uv = n('ShaderNodeTexCoord', out='UV'); a = n('ShaderNodeTexNoise', uv, _Scale=9., _Detail=4., out=0); b = n('ShaderNodeTexNoise', uv, _Scale=38., _Detail=5., out=0); c = n('ShaderNodeTexNoise', uv, _Scale=500., _Detail=1., out=0)
    n('ShaderNodeOutputMaterial', n('ShaderNodeBsdfPrincipled', _Base_Color=n.mix(n.rng(a, .42, .6), (.022, .026, .028, 1), (.040, .045, .046, 1)), _Roughness=.72, _Sheen_Weight=.3, _Normal=n('ShaderNodeBump', _Strength=.8, _Distance=1., _Height=n.m('ADD', n.m('MULTIPLY', b, .016), n.m('MULTIPLY', c, .0006))))); return M
def squad(take, f, at=(0, 0, 0), torch=90., beam=20., t0=0., colour=(.86, .94, 1.), lit=99):
    """f: from squad.mjs. at: where its origin stands, in metres from her start. Each carries a torch under the barrel."""
    J = json.load(open(f)); K = kit(); H = {}; out = []; old = take.fr; take.fr = np.array([1 + (i / 60 - t0) / take.slow * FPS for i in range(len(J['frames']))]); sF = take.F; take.F = J['frames']
    for i, fr in enumerate(J['frames']):
        for w, k, tint, sk, M in fr['s']: M = np.array(M).reshape(-1, 3, 4); M[:, :, 3] += at; H.setdefault(k, []).append((i, M.reshape(-1), tint, sk))
    for k, h in H.items():
        q = take.person(1, 100 + k, h, 0.); take.sk[(1, 100 + k)] = q; out.append((1, 100 + k)); q['o'].data.materials[0] = uniform()
        for part, bone, s in ((K[0], 'head', 1.), (K[1], 'chest', 1.)):
            o = new(part.name, part, q['arm']); o.parent_type = 'BONE'; o.parent_bone = bone; o.matrix_parent_inverse = Matrix(); o.location = (0, -.05, 0) if bone == 'head' else (0, -.05 + .02, 0)
        g = np.array(J['guns'][k]); o = new('rifle', K[2], take.root); o.rotation_mode = 'QUATERNION'; R = []
        for d in g[:, 3:]: z = Vector(d).normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); R.append(Matrix((x, y, z)).transposed().to_quaternion()[:])
        R = np.array(R); P = g[:, :3] + at; ch = [('location', j, take.fr, P[:, j]) for j in range(3)] + [('rotation_quaternion', j, take.fr, R[:, j]) for j in range(4)]; curves(o, ch)
        if torch and k < lit: d = bpy.data.lights.new('torch', 'SPOT'); l = new('torch', d, o); l.location = (.040, .030, .49); l.rotation_euler = (math.pi, 0, 0); d.energy = torch; d.color = colour; d.spot_size = math.radians(beam); d.spot_blend = .7; d.shadow_soft_size = .012
    take.fr, take.F = old, sF; return out
