"""quick Cycles stills:  preview.py out.png  x,y,z  tx,ty,tz  [fov] [spp] [w h] [exposure]"""
import sys, bpy
from mathutils import Vector
import blend
def main():
    a = sys.argv[1:]; W = blend.World(True); W.load(); W.only(blend.mats and ['S', 'C', 'F', 'I', 'B', 'R', 'Y']); s = W.s; s.cycles.use_denoising = True; s.view_settings.view_transform = 'AgX'
    cam = bpy.data.cameras.new('c'); co = W.obj('c', cam); s.camera = co; cam.clip_start = .03; cam.clip_end = 400
    for shot in ' '.join(a).split(';'):
        q = shot.split(); p = Vector([float(x) for x in q[1].split(',')]); t = Vector([float(x) for x in q[2].split(',')]); import math; cam.angle = math.radians(float(q[3]) if len(q) > 3 else 75); s.cycles.samples = int(q[4]) if len(q) > 4 else 24; s.render.resolution_x = int(q[5]) if len(q) > 5 else 1000; s.render.resolution_y = int(q[6]) if len(q) > 6 else 600; s.view_settings.exposure = float(q[7]) if len(q) > 7 else 1.0
        co.location = p; co.rotation_euler = (t-p).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = q[0]; bpy.ops.render.render(write_still=True)
main()
