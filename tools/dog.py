import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from carlib import *
SPEC.update(fur=((.36, .22, .10), 0, .95), fur2=((.62, .48, .32), 0, .95), nose=((.02, .02, .02), 0, .4), collar=((.5, .05, .05), 0, .5)); reset()
def ell(c, r, y, n=12): return [(c[0]+math.cos(t)*r[0], y, c[1]+math.sin(t)*r[1]) for t in [2*math.pi*i/n for i in range(n)]]
body = [loft('b', [ell((0, z), (a, b), y) for y, z, a, b in ((-.34, .50, .04, .05), (-.31, .51, .09, .10), (-.18, .50, .105, .115), (0, .49, .10, .11), (.14, .485, .115, .135), (.26, .50, .11, .14), (.33, .54, .085, .11), (.37, .58, .05, .06))], 'fur', 1), loft('n', [ell((0, z), (a, b), y) for y, z, a, b in ((.24, .55, .07, .09), (.33, .64, .065, .08), (.38, .72, .06, .07))], 'fur', 1), tube('col', [(math.cos(t)*.072, .335+math.sin(t)*.05, .655-math.sin(t)*.05) for t in [2*math.pi*i/16 for i in range(16)]], .012, 6, 'collar', True)]
b = join('body', body)
hd = [loft('h', [ell((0, z), (a, b_), y) for y, z, a, b_ in ((-.09, .02, .03, .03), (-.06, .03, .075, .075), (.02, .035, .085, .08), (.08, .015, .062, .06), (.11, -.01, .042, .042), (.20, -.02, .034, .034), (.225, -.02, .02, .022))], 'fur', 1), box('ns', (0, .232, -.004), (.034, .02, .024), 'nose', .008)]
for s in (-1, 1): hd += [loft('e', [[(s*(.05+w*.5*q), y, z) for q, y in ((-1, .0), (1, .0), (1, -.022), (-1, -.022))] for z, w in ((.09, .05), (.02, .062), (-.05, .02))], 'fur2', 1), lathe('ey', [(0, .013), (.008, .009), (.011, .001)], 10, 'Y', 'nose', (s*.040, .083, .055))]
h = join('head', hd); h.location = (0, .40, .78); objs = [b, h]
t = tube('tail', [(0, 0, 0), (0, -.10, .05), (0, -.19, .13), (0, -.24, .22)], [.034, .032, .026, .010], 8, 'fur'); t.location = (0, -.33, .55); objs.append(t)
for n, x, y, f in (('FL', -.075, .24, 1), ('FR', .075, .24, 1), ('RL', -.07, -.24, 0), ('RR', .07, -.24, 0)):
    l = join('leg'+n, [tube('u', [(0, 0, .04), (0, -.01 if f else .035, -.12), (0, 0 if f else -.045, -.26), (0, .005 if f else -.02, -.44)], [.055, .042, .026, .022], 8, 'fur'), box('paw', (0, .02, -.455), (.055, .085, .04), 'fur2', .015)]); l.location = (x, y, .47); objs.append(l)
o = os.environ.get('GLB', '/tmp/claude-0/s/802124868758/scratchpad/glb'); bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=o+'/dog.glb', use_selection=True, export_apply=True, export_yup=True, export_animations=False)
