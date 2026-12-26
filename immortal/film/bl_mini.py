"""The same bird, small and softly lit, for the museum case in the wide picture.  blender -b -P bl_mini.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from bird_model import *
s = reset((640, 480), 48, False); s.render.film_transparent = True; s.render.image_settings.color_mode = "RGBA"
b = bird(); area((-.6, -1.2, 6), (0, 0, .8), 5, 520, (1, .93, .84)); area((3, -5, 2.5), (0, 0, .8), 5, 160, (1, .95, .9)); area((-5, -3, 2), (0, 0, .8), 4, 120, (1, .93, .86))
cam = camera((-2.0, -9.0, 1.5), (0, 0, .86), 90, 0); cam.data.dof.use_dof = False
s.world.node_tree.nodes["Background"].inputs[0].default_value = (.10, .10, .10, 1); s.render.filepath = f"{WORK}/ren/mini.png"; bpy.ops.render.render(write_still=True)
