"""Quick looks in Cycles while shaping her."""
import bpy, numpy as np, math
from mathutils import Vector
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 16; s.cycles.use_denoising = True; s.view_settings.view_transform = 'AgX'; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 24
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .8, .85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .35
    for p, r, e, sz in [((1.6, .5, 2.4), (0, .55, 0), 26, 1.2), ((.6, -1.6, 2.2), (-.75, 0, 0), 12, .8), ((-1.4, .8, 2.3), (0, -.7, 0), 18, .8)]:
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; o = bpy.data.objects.new('l', l); o.location = p; o.rotation_euler = (Vector((0, 0, 1.35)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o)
def tex(nt, path, col=True):
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(path, check_existing=True)
    if not col: n.image.colorspace_settings.name = 'Non-Color'
    return n
def mat(name, color=(.5, .5, .5), rough=.5, metal=0, image=None, alpha=False, sss=0, nrm=None, tint=None, coat=0, rimg=None, bump=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .03
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (1, .35, .2); b.inputs['Subsurface Scale'].default_value = .006
    if image:
        t = tex(nt, image); s = t.outputs[0]
        if tint:
            x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; nt.links.new(s, x.inputs[6]); x.inputs[7].default_value = (*tint, 1); s = x.outputs[2]
        nt.links.new(s, b.inputs['Base Color'])
        if alpha: nt.links.new(t.outputs[1], b.inputs['Alpha'])
    if nrm: t = tex(nt, nrm, False); q = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0], q.inputs[1]); nt.links.new(q.outputs[0], b.inputs['Normal'])
    return m
def add(name, v, f, m, uv=None, ft=None, smooth=True, sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(), [], [list(map(int, q)) for q in f]); me.materials.append(m)
    if uv is not None:
        l = me.uv_layers.new(name='uv'); d = np.array([uv[i] for q in ft for i in q]); l.data.foreach_set('uv', d.ravel())
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if sub: q = o.modifiers.new('s', 'SUBSURF'); q.levels = sub; q.render_levels = sub
    return o
def shot(path, at, frm, lens=70, size=(520, 640), spp=None):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); o.location = frm; o.rotation_euler = (Vector(at) - Vector(frm)).to_track_quat('-Z', 'Y').to_euler(); s.camera = o; s.render.resolution_x, s.render.resolution_y = size; s.render.filepath = path; c.clip_start = .01
    if spp: s.cycles.samples = spp
    bpy.ops.render.render(write_still=True)
