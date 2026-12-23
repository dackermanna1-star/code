import sys, time, bpy; from bl import *; import station
tex, out, *views = sys.argv[1:]; g, col, info = station.build(tex)
try:
    import unique; unique.build(g, info, col, tex)
except ImportError: pass
sc = reset(24, 5); m = diffuse_mat(True)
for grp in 'SMFU':
    ps = [p for p in g.parts if p['page'] == grp and p['layer'] < DECAL and ':d' not in p['chunk']]
    if not ps: continue
    place(mesh(grp, [p for p in ps if p['emi'] <= 0], g, lm=False), grp, m, sc, MIR[grp]); emitters(g, ps, sc, MIR[grp], grp)
import train
def put(n, x, z, yaw=0):
    k, c = train.CARS[n]; t = train.car(k, tex, c); ps = [p for p in t.parts if p['chunk'] in ('body', 's1u', 's2u', 'front2') and p['layer'] < DECAL]
    for p in ps:
        if p['aux'] in (1, 3): p['P'] = p['P'] - [.6, 0, 0]
        if p['aux'] in (2, 4): p['P'] = p['P'] + [.6, 0, 0]
        if p['aux'] in (5, 6, 7, 8): p['aux'] = 0
    for o in place(mesh('t' + n, [p for p in ps if p['emi'] <= 0], t, lm=False), 't', m, sc, [(1, 1, 1)], (x, 0, z)): pass
    emitters(t, ps, sc, [(1, 1, 1)], 'te', loc=(x, 0, z))
if any(v.startswith('t_') for v in views): put('A', 0, 12.05); put('Bc', 4, 1.95); put('Bm', 4 - 15.65, 1.95)
sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = 1.2; sc.render.image_settings.file_format = 'JPEG'
V = dict(t_side=((-7.5, 1.6, 6.6), (3, 1.0, 1.9), 65), t_front=((13.4, 1.5, 9.9), (6.5, .9, 12.2), 62), t_frontB=((16.5, 1.55, 4.3), (10.5, .8, 1.7), 60), t_inA=((-5.8, 1.6, 12.05), (3, 1.15, 12.05), 78), t_inB=((-1.6, 1.6, 1.95), (8, 1.1, 1.95), 78), spawn=((-10.6, 1.62, 5.25), (6, 1.25, 7.4), 68), plat=((-28.5, 1.6, 7), (-60, 1.3, 7), 66), mezz=((-3, 6.0, 3.2), (24, 5.6, 3), 70), low=((-6.6, -3.0, 7.0), (2, -3.6, 1.5), 75), fl=((0, -7.5, 17.5), (0, -7.6, 0), 62), fls=((3.3, -7.5, 30), (1.5, -7.7, 60), 66), track=((-40, 1.5, 9.8), (-52, .1, 13), 70), dn=((-20, 1.6, 6.0), (-13, -1, 7.2), 72), out=((35, 6, 7), (44.0, 9, 7), 70), fare=((16, 6.0, 5.2), (23, 5.2, 4), 75))
for v in views:
    t = time.time(); p, l, f = V[v]; camera(sc, p, l, f, (800, 450)); sc.render.filepath = f'{out}/{v}.jpg'; bpy.ops.render.render(write_still=True); print(v, round(time.time() - t, 1), flush=True)
