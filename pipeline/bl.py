"""Bridge between numpy meshes and Blender/Cycles."""
import bpy, numpy as np
from core import M, LAYERS

# linear-ish mean albedo per layer, used only for bounce light in the bake
ALB = dict(pebble=(.42, .40, .37), concrete=(.36, .36, .34), plaster=(.48, .47, .45), silicate=(.50, .48, .45), redbrick=(.30, .15, .11), mosaic=(.35, .35, .34),
           peelpaint=(.38, .38, .38), paintmetal=(.35, .35, .35), rust=(.25, .15, .10), corrpaint=(.36, .36, .36), corrzinc=(.45, .46, .47), woodgrey=(.20, .19, .18),
           woodpaint=(.40, .40, .40), bark=(.13, .11, .09), birch=(.5, .5, .48), snow=(.86, .88, .91), snowpack=(.72, .74, .77), snowdirt=(.5, .5, .5), asphalt=(.10, .10, .10),
           slush=(.25, .24, .24), smooth=(.55, .55, .55), stained=(.5, .46, .40), bitumen=(.06, .06, .06))
AL = np.array([ALB[n] for n in LAYERS])


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    return sc


def diffuse(name='bakeDiffuse', attr='alb'):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = attr; d = nt.nodes.new('ShaderNodeBsdfDiffuse'); o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(a.outputs['Color'], d.inputs['Color']); nt.links.new(d.outputs[0], o.inputs[0])
    return m


def solidmat(name, rgb, emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial')
    if emit: d = nt.nodes.new('ShaderNodeEmission'); d.inputs[0].default_value = (*rgb, 1); d.inputs[1].default_value = emit
    else: d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (*rgb, 1)
    nt.links.new(d.outputs[0], o.inputs[0]); return m


def mesh(name, v, i, n=None, mat=None, alb=None, uv=None, coll=None):
    me = bpy.data.meshes.new(name); v = np.asarray(v, np.float32); i = np.asarray(i, np.int32)
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(i.size); me.loops.foreach_set('vertex_index', i.ravel())
    me.polygons.add(len(i)); me.polygons.foreach_set('loop_start', np.arange(0, i.size, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(i), 3, np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(i), bool)); me.update(calc_edges=True)
    if alb is not None:
        c = me.color_attributes.new('alb', 'FLOAT_COLOR', 'POINT'); a = np.ones((len(v), 4), np.float32); a[:, :3] = alb; c.data.foreach_set('color', a.ravel())
    if uv is not None:
        l = me.uv_layers.new(name='LM'); l.data.foreach_set('uv', np.asarray(uv, np.float32)[i.ravel()].ravel())
    if n is not None: me.normals_split_custom_set_from_vertices(np.asarray(n, np.float32))
    o = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(o)
    if mat: me.materials.append(mat)
    return o


def albedo(d):
    """Per-vertex linear albedo from layer + tint."""
    t = (d['a'][:, 1:] * 2) ** 1.6
    return np.clip(AL[d['a'][:, 0].astype(int)] * t, .02, .92)


def camera(sc, eye, target, fov=65, res=(960, 540)):
    from mathutils import Vector
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o
    c.angle = np.radians(fov); c.clip_end = 500; o.location = eye; o.rotation_euler = (Vector(target) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x, sc.render.resolution_y = res


def world(sc, rgb, s):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*rgb, 1); b.inputs[1].default_value = s
