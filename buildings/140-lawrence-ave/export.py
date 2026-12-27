"""Write the two buildings as a game-ready GLB (metres, Y up)."""
import bpy, os
H=os.path.dirname(os.path.abspath(__file__)); bpy.ops.wm.open_mainfile(filepath=os.path.join(H,'lawrence.blend'))
for ob in list(bpy.data.objects):
    if ob.get('group') not in('b140','h122'): bpy.data.objects.remove(ob)
g=bpy.data.materials['glass']; nt=g.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled')
b.inputs['Base Color'].default_value=(.05,.07,.08,1); b.inputs['Roughness'].default_value=.05; b.inputs['Alpha'].default_value=.45; nt.links.new(b.outputs[0],o.inputs[0])
for m in bpy.data.materials:           # plain texture -> colour so every engine reads it
    nt=m.node_tree; b=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None); t=next((n for n in nt.nodes if n.type=='TEX_IMAGE' and n.image and n.image.colorspace_settings.name!='Non-Color'),None)
    if b and t: nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
bpy.ops.export_scene.gltf(filepath=os.path.join(H,'140-lawrence-ave.glb'),export_format='GLB',export_image_format='JPEG',export_yup=True)
