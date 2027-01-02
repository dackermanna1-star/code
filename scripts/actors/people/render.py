"""Cycles contact sheets, either from raw arrays (draft checks) or from a finished GLB with its clips."""
import bpy, math, os, sys
import numpy as np
from mathutils import Vector
from PIL import Image


def reset(res=(384, 640), samples=16, sun=(50, 35), strength=3.2):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples
    s.cycles.use_denoising = True; s.render.threads_mode = 'FIXED'; s.render.threads = 2
    s.cycles.max_bounces = 3; s.cycles.diffuse_bounces = 2; s.cycles.glossy_bounces = 1
    s.render.resolution_x, s.render.resolution_y = res
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'None'
    s.render.use_persistent_data = True
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.55, .68, .9, 1); bg.inputs[1].default_value = .7
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.angle = .01; l.color = (1, .95, .86)
    o = bpy.data.objects.new('sun', l); s.collection.objects.link(o)
    o.rotation_euler = (math.radians(90 - sun[0]), 0, math.radians(sun[1]))
    c = bpy.data.cameras.new('cam'); c.lens = 70; co = bpy.data.objects.new('cam', c); s.collection.objects.link(co); s.camera = co
    bpy.ops.mesh.primitive_plane_add(size=30); g = bpy.context.object
    m = bpy.data.materials.new('ground'); m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.36, .3, .22, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
    g.data.materials.append(m)
    return s


def cam(az, target=(0, 0, .9), dist=4.6, el=6, lens=70):
    """az: 0 = front (glTF +Z = Blender -Y), 90 = figure's left side (+X)."""
    c = bpy.context.scene.camera; c.data.lens = lens
    a = math.radians(az); e = math.radians(el); t = Vector(target)
    p = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    c.location = p; c.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler()


def add_mesh(v, f, color=None, name='m', rough=.8, smooth=True):
    """v in glTF space; color = per-vertex rgb (linear) or a single tuple"""
    me = bpy.data.meshes.new(name); vb = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
    me.from_pydata(vb.tolist(), [], [tuple(dict.fromkeys(map(int, q))) for q in f]); me.update()
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    if color is not None and np.ndim(color) == 2:
        at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
        at.data.foreach_set('color', np.c_[color, np.ones(len(color))].astype(np.float32).ravel())
        n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'c'; m.node_tree.links.new(n.outputs[0], b.inputs[0])
    else: b.inputs[0].default_value = (*(color or (.6, .55, .5)), 1)
    o = bpy.data.objects.new(name, me); me.materials.append(m); bpy.context.scene.collection.objects.link(o)
    return o


def shot(path):
    s = bpy.context.scene; s.render.filepath = path; bpy.ops.render.render(write_still=True); return Image.open(path).convert('RGB')


def sheet(ims, path, cols=None):
    cols = cols or len(ims); w, h = ims[0].size; rows = (len(ims) + cols - 1) // cols
    im = Image.new('RGB', (w * cols, h * rows))
    for i, a in enumerate(ims): im.paste(a, ((i % cols) * w, (i // cols) * h))
    im.save(path, quality=90)


def load_glb(path):
    bpy.ops.import_scene.gltf(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    return arm


def set_clip(arm, clip, t):
    """pose at time t seconds of a clip"""
    act = next(a for a in bpy.data.actions if a.name.split('_')[0] == clip or a.name == clip or a.name.startswith(clip + '_'))
    ad = arm.animation_data or arm.animation_data_create()
    for tr in list(ad.nla_tracks): tr.mute = True
    for b in arm.pose.bones: b.matrix_basis.identity()
    ad.action = act
    if hasattr(ad, 'action_slot') and act.slots: ad.action_slot = act.slots[0]
    fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
    f = act.frame_range[0] + t * fps; bpy.context.scene.frame_set(int(f), subframe=f - int(f))
    return (act.frame_range[1] - act.frame_range[0]) / fps
