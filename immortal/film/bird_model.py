"""The clay bird, modelled by hand in Blender. Imported by the shots in bl_*.py"""
import bpy, math, os, random, mathutils
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad")
from mathutils import Vector
def reset(res=(1920, 1080), spp=64, film=False, look="AgX - Medium High Contrast"):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; c = s.cycles; c.device = "CPU"; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 6; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 4
    s.render.resolution_x, s.render.resolution_y = res; s.render.resolution_percentage = 100; s.render.film_transparent = film; s.view_settings.view_transform = "AgX"; s.view_settings.look = look; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA" if film else "RGB"; s.render.use_persistent_data = True; s.render.threads_mode = "AUTO"
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1); return s
def mat(name): m = bpy.data.materials.new(name); m.use_nodes = True; return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes["Principled BSDF"]
def clay_mat(wear=1.0):
    m, n, l, b = mat("clay"); tc = n.new("ShaderNodeTexCoord"); a = n.new("ShaderNodeTexNoise"); a.inputs["Scale"].default_value = 2.2; a.inputs["Detail"].default_value = 9; a.inputs["Roughness"].default_value = .62; g = n.new("ShaderNodeTexNoise"); g.inputs["Scale"].default_value = 120; g.inputs["Detail"].default_value = 8; g.inputs["Roughness"].default_value = .7; v = n.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 60
    for t in (a, g, v): l.new(tc.outputs["Object"], t.inputs["Vector"])
    r = n.new("ShaderNodeValToRGB"); e = r.color_ramp.elements; e[0].position = .34; e[0].color = (.045, .026, .018, 1); e[1].position = .68; e[1].color = (.36, .150, .070, 1); x = e.new(.52); x.color = (.20, .083, .042, 1); l.new(a.outputs["Fac"], r.inputs[0])
    mx = n.new("ShaderNodeMixRGB"); mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = .55; l.new(r.outputs[0], mx.inputs[1]); r2 = n.new("ShaderNodeValToRGB"); r2.color_ramp.elements[0].position = .35; r2.color_ramp.elements[0].color = (.42, .40, .38, 1); r2.color_ramp.elements[1].position = .62; l.new(g.outputs["Fac"], r2.inputs[0]); l.new(r2.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = .78; b.inputs["Specular IOR Level"].default_value = .28; bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .28; bp.inputs["Distance"].default_value = .008; ad = n.new("ShaderNodeMath"); ad.operation = "ADD"; l.new(g.outputs["Fac"], ad.inputs[0]); ml = n.new("ShaderNodeMath"); ml.operation = "MULTIPLY"; ml.inputs[1].default_value = .35; l.new(v.outputs["Distance"], ml.inputs[0]); l.new(ml.outputs[0], ad.inputs[1]); l.new(ad.outputs[0], bp.inputs["Height"]); l.new(bp.outputs[0], b.inputs["Normal"]); return m
def bird():
    """The sculpted bird from bird_sculpt.py. About 2.2 units long, head towards +X, standing on z=0."""
    bpy.ops.wm.ply_import(filepath=WORK + "/geo/bird.ply"); b = bpy.context.object; b.name = "bird"; b.location.z = -.03
    for f in b.data.polygons: f.use_smooth = True
    b.data.materials.clear(); b.data.materials.append(clay_mat()); return b
def look(cam, at): cam.rotation_euler = (Vector(at) - cam.location).to_track_quat("-Z", "Y").to_euler()
def camera(loc, at, lens=85, f=2.8, focus=None):
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o); o.location = loc; look(o, at); c.lens = lens; c.dof.use_dof = f > 0; c.dof.aperture_fstop = max(f, .01); c.dof.focus_distance = focus or (Vector(at) - Vector(loc)).length; bpy.context.scene.camera = o; return o
def area(loc, at, size, power, col=(1, 1, 1), sy=None):
    d = bpy.data.lights.new("a", "AREA"); d.energy = power; d.color = col; d.size = size; o = bpy.data.objects.new("a", d); bpy.context.collection.objects.link(o); o.location = loc; look(o, at)
    if sy: d.shape = "RECTANGLE"; d.size_y = sy
    return o
def plane(z=0, size=40, col=(.02, .02, .022), rough=.5):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z)); p = bpy.context.object; m, n, l, b = mat("floor"); b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; p.data.materials.append(m); return p
