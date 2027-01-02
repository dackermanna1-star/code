"""python check.py <name> [clip:phase,... ] : contact sheet of a finished GLB -> WORK/<name>_sheet.jpg"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R, bpy
W = os.environ.get('PEOPLE_WORK', '/tmp/claude-0/s/130987482949/scratchpad/people/work'); name = sys.argv[1]; what = sys.argv[2] if len(sys.argv) > 2 else 'idle:0@20,idle:0@90,idle:0@160,idle:0@270,idle:.7@340,walk:0@70,walk:.25@70,walk:.5@20,walk:.75@20,walk:.1@200'
res = tuple(map(int, (sys.argv[3] if len(sys.argv) > 3 else '300x500').split('x'))); cols = int(sys.argv[4]) if len(sys.argv) > 4 else 5; out = sys.argv[5] if len(sys.argv) > 5 else f'{W}/{name}_sheet.jpg'; tgt = float(sys.argv[6]) if len(sys.argv) > 6 else .88; dist = float(sys.argv[7]) if len(sys.argv) > 7 else 5.2; sun = (48, 40)
R.reset(res=res, samples=16, sun=sun); arm = R.load_glb(f'/home/user/code/public/actors/{name}.glb'); ims = []; dur = {}
for w in what.split(','):
    c, r = w.split(':'); ph, az = r.split('@'); d = R.set_clip(arm, c, 0); R.set_clip(arm, c, float(ph) * d); R.cam(float(az), target=(0, 0, tgt), dist=dist); ims.append(R.shot(f'{W}/_a_{name}.png'))
R.sheet(ims, out, cols)
