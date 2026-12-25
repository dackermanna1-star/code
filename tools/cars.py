import sys, os, json, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carlib import *; import carspecs
OUT = os.environ.get('GLB', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', 'glb'))
def Y(S, s): return S['fo']+S['wb']/2-s
def details(S, lod):
    """lamps, handles, mirrors housing, wipers, plates, underbody, wheel wells"""
    L = []; hw = S['W']/2; y = lambda s: Y(S, s); c = S['fo']+S['wb']; g = S['R']+S.get('gap', .055); f = S.get('floor', .2)
    xs = [(-hw*.93, S['fo']+g+.03, c-g-.03), ]
    L.append(box('floor', (0, y((S['fo']+c)/2), f+.05), (hw*1.86, S['wb']-2*g-.02, .1), 'under')); L.append(box('eng', (0, y(S['fo']), f+.32), (hw*1.86-2*S['tw']-.16, 2*g+.3, .5), 'under')); L.append(box('rr', (0, y(c), f+.3), (hw*1.86-2*S['tw']-.16, 2*g+.3, .42), 'under'))
    for a in (S['fo'], c):
        for sx in (-1, 1):                      # wheel-well liners
            n = 14; pr = []
            for i in range(n+1):
                t = math.pi*(.0+1.0*i/n); pr.append((math.cos(t)*(g+.015), S['R']+math.sin(t)*(g+.015)))
            V = [(sx*x, y(a)+p, z) for x in (hw*.93, hw-S['tw']-.1) for p, z in pr]; k = n+1; F = [(i, i+1, k+i+1, k+i) for i in range(n)]+[tuple(range(k, 2*k))]; w = obj('well', V, F, 'under'); L.append(w)
    if lod >= 1:
        import numpy as np
        for sx in (-1, 1):
            for (sd, zz) in ((S['b']-.17, 0), (S['b']+.17+(S['wb']*.24), .015)):
                zb = float(np.interp(sd, *S['shoulder']))+.012+zz; L.append(box('handle', (sx*(hw*.997+.012), y(sd), zb), (.022, .17, .03), 'paint', .008))
        zc = S['top'][6][1]; s0 = S['top'][6][0]; s1 = S['top'][7][0]; z1 = S['top'][7][1]
        for x0, ln in ((-hw*.42, .66*hw/.9), (hw*.18, .56*hw/.9)):       # parked wipers lie on the glass base
            L.append(tube('arm', [(x0, y(s0-.02), zc+.012), (x0+ln*.45, y(s0+.075), zc+.06), (x0+ln*.8, y(s0+.07), zc+.058)], .008, 5, 'black')) if not S.get('player') else None
        zf = .47*S['R']/.33; b0 = S['nbow'][2]
        L.append(box('plateF', (0, y(S.get('nose', .16)-b0-.004), zf), (.305, .012, .152), 'plate')); 
        zr = (S['belt'][1][-1]+f)*.5+.06; L.append(box('plateR', (0, y(S['L']-S.get('tail', .15)+S['tbow'][2]+.006), zr), (.305, .014, .152), 'plate'))
        L.append(lathe('exh', [(-.05, .024), (.05, .024), (.05, .018), (-.03, .018)], 12, 'Y', 'chrome', (hw*.55, y(S['L']-.10), f+.05)))
        L.append(loft('fin', [[(-.022, y(S['top'][13][0])+.08, S['top'][13][1]-.004), (.022, y(S['top'][13][0])+.08, S['top'][13][1]-.004), (.004, y(S['top'][13][0])-.03, S['top'][13][1]+.055), (-.004, y(S['top'][13][0])-.03, S['top'][13][1]+.055)], [(-.022, y(S['top'][13][0])-.06, S['top'][13][1]-.012), (.022, y(S['top'][13][0])-.06, S['top'][13][1]-.012), (.004, y(S['top'][13][0])-.055, S['top'][13][1]+.055), (-.004, y(S['top'][13][0])-.055, S['top'][13][1]+.055)]], 'black')) if S['name'] != 'pickup' else None
    return [q for q in L if q]
def mirrors(S, lod):
    out = []; hw = S['W']/2; z = float(np.interp(S['d0']+.12, *S['belt']))+.075; s = S['d0']+.16; r = (.115, .085)
    for sx in (-1, 1):
        x = sx*(hw+.075); P = []
        for q, k in ((-.075, .55), (-.045, .9), (0, 1.0), (.05, .97)):
            P.append([(x+math.copysign(abs(math.cos(t))**.62, math.cos(t))*r[0]*k, Y(S, s+q), z+math.copysign(abs(math.sin(t))**.62, math.sin(t))*r[1]*k) for t in [2*math.pi*i/(20 if lod else 6) for i in range(20 if lod else 6)]])
        out.append(loft('mh', P, 'paint', 0)); out.append(box('mstalk', (sx*(hw-.02), Y(S, s-.01), z-.075), (.12, .07, .035), 'black', .01))
        n = 20; out.append(obj('mglass'+('L' if sx < 0 else 'R'), [(x+math.copysign(abs(math.cos(t))**.62, math.cos(t))*r[0]*.88, Y(S, s+.053), z+math.copysign(abs(math.sin(t))**.62, math.sin(t))*r[1]*.86) for t in [2*math.pi*i/n for i in range(n)]], [tuple(range(n))], 'mirror', False))
    return out
def seat(cx, S, s, z, w=.50, back=1.0, m='fabric'):
    """seat: cushion + reclined back + bolsters + headrest"""
    y = lambda q: Y(S, q); L = []
    def pad(secs): return loft('pad', secs, m, 2)
    def ring(c, u, v, hw_, ht, n=8):
        o = []
        for a, b in ((-1, -.55), (-1, .55), (-.72, 1), (.72, 1), (1, .55), (1, -.55), (.72, -1), (-.72, -1)): o.append(tuple(np.array(c)+np.array(u)*a*hw_+np.array(v)*b*ht))
        return o
    ux = (1, 0, 0); L.append(pad([ring((cx, y(s-.26+q*.52), z+.05+.035*math.cos(q*3)), ux, (0, 0, 1), w/2*(1 if .05 < q < .95 else .9), .085 if .05 < q < .95 else .05) for q in (0, .06, .35, .7, 1)]))
    rec = math.radians(20); d = np.array((0, -math.sin(rec), math.cos(rec))); nrm = np.array((0, math.cos(rec), math.sin(rec))); p0 = np.array((cx, y(s+.22), z+.06))
    L.append(pad([ring(p0+d*q*back, ux, nrm, w/2*k, t) for q, k, t in ((0, .88, .05), (.05, .98, .075), (.25, 1.0, .07), (.45, .96, .065), (.58, .78, .055), (.62, .66, .035))]))
    for sx in (-1, 1): L.append(pad([ring(p0+d*q*back+nrm*.045+np.array((sx*w*.43, 0, 0)), ux, nrm, .045*k, .05*k) for q, k in ((.02, .6), (.1, 1), (.36, 1), (.5, .6))])); L.append(pad([ring((cx+sx*w*.43, y(s-.2+q*.4), z+.10), ux, (0, 0, 1), .045*k, .05*k) for q, k in ((0, .6), (.2, 1), (.8, 1), (1, .7))]))
    L.append(pad([ring(p0+d*q*back, ux, nrm, w/2*k, t) for q, k, t in ((.665, .36, .03), (.69, .46, .05), (.79, .46, .05), (.83, .36, .03))]))
    for sx in (-1, 1): L.append(tube('post', [p0+d*.58*back+np.array((sx*.06, 0, 0)), p0+d*.72*back+np.array((sx*.06, 0, 0))], .006, 6, 'chrome'))
    return L
def interior(S):
    L = []; T = S['top']; y = lambda s: Y(S, s); hw = S['W']/2; cw = hw*.80; ex, es, ez = S['eye']; s0 = T[6][0]+.06; z0 = T[6][1]-.035; f = S.get('floor', .2)+.12; k = ez-1.155
    # dashboard loft across the car
    secs = []
    for x in np.linspace(-1, 1, 15):
        X = x*cw; q = max(0, abs(x)-.8)/.2; hood = math.exp(-((X-ex)/.19)**4)*.055; ctr = math.exp(-(X/.17)**4)
        h = hood/.055
        p = [(s0-.02, z0-.01), (s0+.20, z0+.012+hood*.45), (s0+.36, z0+.004+hood*.9), (s0+.415+.02*h, z0-.022+hood*.9), (s0+.408+.018*h, z0-.036+hood*.75), (s0+.405-.075*h, z0-.045+hood*.55), (s0+.40-.055*h, z0-.128), (s0+.405, z0-.145), (s0+.41+ctr*.05, z0-.24), (s0+.36+ctr*.07, z0-.38), (s0+.18, z0-.46), (s0, z0-.42)]
        secs.append([(X, y(s_+.05*q), z_) for s_, z_ in p])
    d = loft('dash', secs, 'isoft', 1); L.append(d)
    L.append(box('trimstrip', (.02, y(s0+.412), z0-.135), (cw*1.72, .018, .035), 'gloss', .006))
    # instrument binnacle
    gz = z0-.062; gs = s0+.358; G = box('gauge', (ex, y(gs), gz+.005), (.31, .004, .115), 'gauge', 0, (math.radians(-14), 0, 0)); L.append(G)
    L.append(tube('bezel', [(ex+math.copysign(abs(math.cos(t))**.5, math.cos(t))*.172, y(gs+.004-.02*math.sin(t)), gz+.006+math.copysign(abs(math.sin(t))**.6, math.sin(t))*.071) for t in [2*math.pi*i/28 for i in range(28)]], .011, 6, 'gloss', True))
    # centre screen, vents, climate knobs
    L.append(box('scrframe', (.02, y(s0+.405), z0+.005), (.272, .022, .168), 'gloss', .01, (math.radians(-9), 0, 0))); L.append(box('screen', (.02, y(s0+.4185), z0+.007), (.246, .004, .142), 'screen', 0, (math.radians(-9), 0, 0)))
    for x in (-cw*.90, -.115, .155, cw*.90):
        L.append(box('vent', (x, y(s0+.408), z0-.115+(0 if abs(x) > .3 else -.01)), (.12, .02, .05), 'gloss', .008)); 
        for i in range(4): L.append(box('fin', (x, y(s0+.42), z0-.133+i*.0125+(0 if abs(x) > .3 else -.01)), (.104, .008, .003), 'idark'))
    for i in (-1, 0, 1): L.append(lathe('knob', [(0, .001), (0, .021), (-.022, .023), (-.03, .023)], 18, 'Y', 'gloss', (.02+i*.075, y(s0+.475), z0-.245))); L.append(lathe('kr', [(.001, .0225), (-.004, .025), (-.008, .0235)], 18, 'Y', 'chrome', (.02+i*.075, y(s0+.473), z0-.245)))
    L.append(box('hazard', (.02, y(s0+.417), z0-.135), (.035, .012, .02), 'taillight', .003))
    # console, shifter, cup holders, handbrake
    cz = f+.24+k*.7; L.append(loft('console', [[(-.115, y(s_), z_-.3), (-.115, y(s_), z_-.02), (-.095, y(s_), z_), (.135, y(s_), z_), (.155, y(s_), z_-.02), (.155, y(s_), z_-.3)] for s_, z_ in ((s0+.34, z0-.34), (s0+.52, cz+.07), (s0+.66, cz+.03), (s0+.95, cz+.02), (s0+1.02, cz+.10), (s0+1.32, cz+.11), (s0+1.36, cz))], 'isoft', 0)); bevel(L[-1], .012)
    L.append(box('armrest', (.02, y(s0+1.17), cz+.125), (.2, .30, .05), 'fabric', .02)); L.append(box('shiftplate', (.02, y(s0+.66), cz+.036), (.11, .17, .006), 'gloss', .002)); L.append(tube('shift', [(.02, y(s0+.66), cz+.03), (.02, y(s0+.645), cz+.11)], .011, 10, 'chrome')); L.append(box('shiftknob', (.02, y(s0+.638), cz+.135), (.048, .06, .06), 'black', .022, None, 3))
    for q in (0, .1): L.append(lathe('cup', [(-.05, .001), (-.05, .036), (.001, .04), (.004, .044), (.0, .046)], 20, 'Z', 'black', (.02, y(s0+.80+q), cz+.028)))
    # travel cup in the holder
    L.append(lathe('cupbody', [(-.045, .028), (.075, .036), (.076, .038), (.082, .038), (.09, .034), (.0905, .001)], 20, 'Z', 'white', (.02, y(s0+.80), cz+.028))); L.append(lathe('sleeve', [(-.01, .0325), (.04, .0355)], 20, 'Z', 'accent', (.02, y(s0+.80), cz+.028)))
    # pedals
    for x, w in ((ex+.02, .10), (ex+.15, .055)): L.append(box('pedal', (x, y(s0+.18), f+.13), (w, .02, .075 if w > .08 else .13), 'rubber', .006, (math.radians(38), 0, 0)))
    # carpets, floor, tunnel, firewall, sills
    r = S['cargo'].get('back', (0, 0, S['b']+.4, 0, 0, 0)); L.append(box('carpet', (0, y((s0+S['fo']+S['wb'])/2+.05), f-.03), (hw*1.72, S['fo']+S['wb']-s0+.1, .05), 'carpet'))
    L.append(box('fire', (0, y(s0+.06), f+.24), (cw*2, .05, .55), 'carpet', 0, (math.radians(-18), 0, 0)))
    # seats
    sz = ez-.80; ss = es+.02; L += seat(ex, S, ss, sz); L += seat(-ex, S, ss, sz)
    rs = S['b']+.62; rz = sz+.01
    if S['name'] != 'van':
        for x in (-.40, 0, .40): L += seat(x*hw/.9, S, rs, rz, .43 if x else .34, .92)
    # headliner bits: visors, inside mirror, grab handles, dome lamp
    zt, st = T[7][1], T[7][0]
    for sx in (-1, 1): L.append(box('visor', (sx*.35, y(st+.10), zt-.062), (.38, .16, .018), 'ilight', .008, (math.radians(-7), 0, 0)))
    L.append(box('dome', (0, y(st+.24), T[8][1]-.055), (.12, .16, .02), 'ilight', .008)); mz = zt-.085; ms = st+.02
    L.append(tube('mstem', [(0, y(st-.02), zt-.03), (0, y(ms), mz)], .008, 6, 'black')); L.append(box('mirhouse', (0, y(ms+.008), mz), (.245, .03, .07), 'black', .014, (math.radians(6), 0, math.radians(-0))))
    L.append(box('mirrorC', (0, y(ms+.0245), mz), (.225, .002, .054), 'mirror', 0, (math.radians(6), 0, 0)))
    # A-pillar liners + phone mount arm
    for sx in (-1, 1): L.append(tube('apil', [(sx*hw*(.80*(1-t)+.655*t)*.97, y(T[6][0]*(1-t)+T[7][0]*t+.055), (T[6][3]*(1-t)+T[7][3]*t)-.028) for t in np.linspace(-.02, 1.02, 7)], .030, 8, 'ilight'))
    px, ps, pz = ex+.30, s0+.40, z0+.055; L.append(tube('pm1', [(px, y(s0+.30), z0+.0), (px, y(ps-.02), pz)], .009, 8, 'black')); L.append(lathe('pball', [(-.012, .001), (-.01, .02), (.004, .022), (.01, .012)], 14, 'Y', 'black', (px, y(ps), pz)))
    # cargo floor + side trims
    c = S['cargo'].get('trunk')
    if c:
        L.append(box('cfloor', (0, y((c[2]+S['L']-.16)/2), c[4]-.03), (hw*1.62, S['L']-.24-c[2], .05), 'carpet')); L.append(box('cbase', (0, y((c[2]+S['L']-.2)/2), (c[4]+f)/2-.05), (hw*1.4, S['L']-.24-c[2], c[4]-f), 'under'))
        for sx in (-1, 1): L.append(box('ctrim', (sx*(c[1]+.05), y((c[2]+c[3])/2-.03), c[4]+.16), (.10, c[3]-c[2]-.02, .34), 'idark', .03))
    return L, dict(phone=[px, y(ps)-.012, pz+.075], gauge=[ex, y(gs), gz], wheelc=[ex, y(s0+.53), z0-.125], shift=[.02, y(s0+.638), cz+.135], pw=(s0, z0))
def steering(S, c):
    L = [tube('rim', [(math.cos(t)*.183, 0, math.sin(t)*.183) for t in [2*math.pi*i/64 for i in range(64)]], .0155, 14, 'isoft', True, (0, 1, 0))]
    hub = loft('hub', [[(math.copysign(abs(math.cos(t))**.75, math.cos(t))*a, h, math.copysign(abs(math.sin(t))**.75, math.sin(t))*b-.01) for t in [2*math.pi*i/16 for i in range(16)]] for h, a, b in ((.05, .05, .045), (.012, .082, .068), (-.012, .078, .064), (-.02, .055, .044))], 'isoft', 1); L.append(hub)
    for a, w in ((math.radians(8), .05), (math.radians(172), .05), (math.radians(270), .045)):
        P = []
        for r, ww, h in ((.055, w, -.002), (.12, w*.72, .008), (.178, w*.62, .001)):
            u = (math.cos(a), math.sin(a)); v = (-u[1], u[0]); P.append([(u[0]*r+v[0]*ww*q/2, h+e*.009, u[1]*r+v[1]*ww*q/2) for q, e in ((-1, 1), (1, 1), (1, -1), (-1, -1))])
        L.append(loft('spoke', P, 'gloss', 1))
    for sx in (-1, 1): L.append(box('btn', (sx*.095, -.008, .006), (.035, .012, .03), 'idark', .004))
    L.append(lathe('badge', [(-.0225, .001), (-.0225, .016), (-.018, .018)], 20, 'Y', 'chrome', (0, 0, -.01))); o = join('steering', L); return o
def card(S, o, side, front, y0, y1):
    """door card details: armrest, pull, speaker, window switch, inner handle"""
    hw = S['W']/2; x = side*(hw*.965-.052); y = lambda s: Y(S, s); zb = float(np.interp((y0+y1)/2, *S['belt'])); f = S.get('floor', .2)
    m = (y0+y1)/2; w = y1-y0; L = [o]
    L.append(box('arm', (x-side*.035, y(m+.05), zb-.27), (.09, w*.62, .055), 'isoft', .02)); L.append(box('sill', (x-side*.012, y(m), zb-.015), (.05, w*.93, .03), 'isoft', .012)); L.append(box('inlay', (x-side*.004, y(m), zb-.13), (.02, w*.8, .10), 'fabric', .008))
    L.append(box('pull', (x-side*.02, y(m-w*.22), zb-.10), (.02, .11, .028), 'chrome', .008)); L.append(box('sw', (x-side*.05, y(m-.05), zb-.238), (.045, .15, .012), 'gloss', .004)); L.append(box('pocket', (x-side*.025, y(m+.02), f+.26), (.05, w*.7, .13), 'idark', .015))
    L.append(lathe('spk', [(0, .001), (.004*-side, .06), (.012*side, .066)], 24, 'X', 'black', (x-side*.012, y(m-w*.27), f+.36))); return join(o.name, L)
def tag_doors(parts): return parts
def uvfix(o):
    """simple UVs only where the game draws on surfaces: gauge, screen, plates, mirrors (planar x/z)"""
    me = o.data; uv = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]; b = {}
    for p in me.polygons:
        n = me.materials[p.material_index].name.split('|')[0]
        if n in ('gauge', 'screen', 'plate', 'mirror') and abs(p.normal.y) > .5: b.setdefault((n, round(p.center.y, 1), p.normal.y > 0), []).append(p)
    for (n, _, front), ps in b.items():
        P = [me.vertices[i].co for p in ps for i in p.vertices]; x0, x1, z0, z1 = min(v.x for v in P), max(v.x for v in P), min(v.z for v in P), max(v.z for v in P)
        for p in ps:
            for l in p.loop_indices: v = me.vertices[me.loops[l].vertex_index].co; u = (v.x-x0)/(x1-x0); uv.data[l].uv = (1-u if front else u, (v.z-z0)/(z1-z0))
def clean(o):
    """drop unused slots, strip name suffixes"""
    me = o.data; used = sorted({p.material_index for p in me.polygons}); base = []; mp = {}
    for i in used:
        n = me.materials[i].name.split('|')[0]
        if n not in base: base.append(n)
        mp[i] = base.index(n)
    ix = [mp[p.material_index] for p in me.polygons]; me.materials.clear()
    for n in base: me.materials.append(mat(n))
    me.polygons.foreach_set('material_index', ix); me.update(); uvfix(o)
def export(name, objs):
    for o in objs: clean(o); sharp(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', use_selection=True, export_apply=True, export_yup=True, export_texcoords=True, export_normals=True, export_animations=False, export_materials='EXPORT')
    print(name, os.path.getsize(f'{OUT}/{name}.glb')//1024, 'KB', sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in objs), 'tris')
def traffic(S, lod):
    reset(); S = dict(S, player=False, yN=S['fo']+S['wb']/2, hoodline=lod > 0); o, names = shell(S, lod); split(o, names, S, lod > 0); parts = separate(o, names); L = details(S, lod)+mirrors(S, lod)[: None if lod else 0]
    for ax in (S['fo'], S['fo']+S['wb']): pass
    hw = S['W']/2; f = S.get('floor', .2)
    L.append(box('cab', (0, Y(S, S['eye'][1]+.15), (f+S['eye'][2]-.38)/2), (hw*1.7, 2.1, S['eye'][2]-.38-f), 'idark'))
    if lod: 
        for sx in (-1, 1): L.append(box('st', (sx*.38, Y(S, S['eye'][1]+.32), S['eye'][2]-.34), (.48, .16, .72), 'idark', .05, (math.radians(-14), 0, 0)))
    if S['name'] == 'pickup': 
        parts['body'].name = 'body'
    body = join('body', [parts['body']]+L); objs = [body]+([parts['body_glass']] if 'body_glass' in parts else []); w = wheel(S['R'], S['tw'], S['rim'], lod); objs.append(w); export(f"{S['name']}_l{lod}", objs)
def player(S):
    reset(); S = dict(S, player=True, yN=S['fo']+S['wb']/2); o, names = shell(S, 2); split(o, names, S); parts = separate(o, names); hw = S['W']/2; meta = {}
    T = S['top']; d1 = S['b']; rl = S['fo']+S['wb']-S['R']*.2
    doors = {'dF': (1, True, S['d0'], d1), 'DF': (-1, True, S['d0'], d1), 'dR': (1, False, d1+.05, d1+.95), 'DR': (-1, False, d1+.05, d1+.95)}
    objs = []; piv = {}
    for n, (sd, fr, a, b) in doors.items():
        p = thicken(parts[n], .045, 'idark'); p = card(S, p, sd, fr, a+.05, b-.06); g = parts.get(n+'_glass'); piv[n] = [sd*(hw*.96), Y(S, a-.01), .5]
        origin(p, piv[n]); objs.append(p); p.name = 'door_'+{'dF': 'FR', 'DF': 'FL', 'dR': 'RR', 'DR': 'RL'}[n]
        if g: origin(g, piv[n]); g.name = 'glass_'+p.name[5:]; objs.append(g)
    h = backpanel(parts['hatch'], .05, 'idark'); hp = [0, Y(S, T[14][0]-.02), T[14][1]-.03]; hd = [h, box('hhandle', (0, Y(S, S['L']-.13), float(S['belt'][1][-1])-.30), (.22, .05, .03), 'black', .01)]
    L = details(S, 2); pl = next(q for q in L if q.name.startswith('plateR')); L.remove(pl); hd.append(pl); h = join('hatch', hd); origin(h, hp); objs.append(h); g = parts.get('hatch_glass'); 
    if g: origin(g, hp); g.name = 'glass_hatch'; objs.append(g)
    body = thicken(parts['body'], .035, 'ilight'); me = body.data; me.materials.append(mat('interior_blk')); ns = [m.name for m in me.materials]
    for q in me.polygons:
        if ns[q.material_index] == 'ilight' and q.center.z < float(np.interp(Y(S, 0)-q.center.y, *S['belt']))+(.13 if Y(S, 0)-q.center.y < S['top'][6][0]+.12 else .03): q.material_index = len(ns)-1
    it, im = interior(S); meta.update(im); M = mirrors(S, 2); mg = [q for q in M if q.name.startswith('mglass')]; M = [q for q in M if q not in mg]
    ce = [q for q in it if q.name.startswith('mirrorC')]; ga = [q for q in it if q.name.startswith(('gauge', 'screen'))]; it = [q for q in it if q not in ce and q not in ga]
    body = join('body', [body]+L+M); objs.append(body); inn = join('interior', it); objs.append(inn)
    for q in mg+ce+ga: 
        c = sum((v.co for v in q.data.vertices), Vector())/len(q.data.vertices); q.name = q.name.split('.')[0]; origin(q, c); objs.append(q)
    if 'body_glass' in parts: parts['body_glass'].name = 'glass_body'; objs.append(parts['body_glass'])
    st = steering(S, None); st.location = meta['wheelc']; st.rotation_euler = (math.radians(-24), 0, 0); objs.append(st)
    # wiper: separate arm, pivot at base
    s0, z0 = T[6][0], T[6][1]; sl = math.atan2(T[7][1]-T[6][1], T[7][0]-T[6][0]); wl = min(.62, (T[7][0]-T[6][0])/math.cos(sl)*.80)
    wp = join('wiper', [tube('a', [(0, 0, 0), (0, .02, .02), (0, wl*.45, .022), (0, wl*.55, .012)], [.012, .009, .006, .005], 6, 'black'), box('bl', (0, wl*.58, .006), (.012, wl*.86, .014), 'black', .003)]); objs.append(wp)
    objs.append(wheel(S['R'], S['tw'], S['rim'], 2)); export(S['name'], objs)
    cg = {k: [v[0], v[1], Y(S, v[3]), Y(S, v[2]), v[4], v[5]] for k, v in S['cargo'].items()}
    t3 = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
    m = dict(name=S['name'], L=S['L'], W=S['W'], H=S['H'], wb=S['wb'], R=S['R'], tw=S['tw'], track=S['W']-S['tw']-.03, nose=round(S['fo']+S['wb']/2, 3), eye=t3((S['eye'][0], Y(S, S['eye'][1]), S['eye'][2])), wheel=t3(meta['wheelc']), phone=t3(meta['phone']), shift=t3(meta['shift']), gauge=t3(meta['gauge']),
        wiper=dict(p=[t3((-hw*.42, Y(S, s0+.05), z0+.05)), t3((hw*.10, Y(S, s0+.05), z0+.05))], tilt=round(sl, 4), len=round(wl, 3)), hatch=t3(hp), cargo={k: dict(x=[v[0], v[1]], z=[round(-v[3], 3), round(-v[2], 3)], y=[v[4], v[5]]) for k, v in cg.items()}, lamps=dict(head=t3((hw*.74, Y(S, .2), float(np.interp(.2, *S['shoulder']))+.03)), tail=t3((hw*.8, Y(S, S['L']-.1), float(S['shoulder'][1][-1])+.05))))
    return m
def boxy(kind):
    """transit bus / box truck / station step-van: rounded-box lofts with real glazing panels"""
    reset(); L, G = [], []
    D = dict(bus=(12.2, 2.55, 3.05, 6.2, 2.7, .48), truck=(7.4, 2.35, 3.2, 4.3, 1.15, .42), stepvan=(6.6, 2.15, 2.85, 3.9, 1.0, .39))[kind]; Ln, W, H, wb, fo, R = D; yN = fo+wb/2; hw = W/2
    def sec(s, w, z0, z1, r): return [(sx*(w-r*(1-math.cos(t))), yN-s, z) for sx, z, t in ()]
    def rr(s, w, z0, z1, r, top=1.):
        P = []
        for cx, cz, a0 in ((w-r, z1-r, 0), (-w+r, z1-r, 90), (-w+.05, z0+.05, 180), (w-.05, z0+.05, 270)):
            q = r if cz > (z0+z1)/2 else .05
            for k in range(5): t = math.radians(a0+k*22.5); P.append(((cx+q*math.cos(t))*(top if cz > (z0+z1)/2 else 1), yN-s, cz+q*math.sin(t)))
        return P
    g = R+.09; axles = (fo, fo+wb); z0 = .33
    def body(a, b, z1, m, r=.14, nose=0): 
        ss = [a, a+.05, b-.05, b]; return loft('b', [rr(a+nose*0, hw-.05, z0+.02, z1-.05, r), rr(a+.06, hw, z0, z1, r), rr(b-.06, hw, z0, z1, r), rr(b, hw-.05, z0+.02, z1-.05, r)], m, 0)
    if kind == 'bus':
        L.append(body(0, Ln, H, 'paint')); zb, zt = 1.35, 2.45
        for sx in (-1, 1):
            for i in range(7):
                a = 1.35+i*1.42+(.0 if i < 3 else .12); 
                if sx > 0 and i in (0, 3): L.append(box('door', (hw+.004, yN-a-.62, 1.42), (.02, 1.18, 2.1), 'black', .01)); G.append(box('gd', (hw+.012, yN-a-.62, 1.45), (.02, 1.02, 1.9), 'glass')); continue
                L.append(box('fr', (sx*(hw+.002), yN-a-.66, (zb+zt)/2), (.02, 1.34, zt-zb+.08), 'black', .02)); G.append(box('gw', (sx*(hw+.010), yN-a-.66, (zb+zt)/2), (.02, 1.24, zt-zb-.04), 'glass'))
        L.append(box('wsf', (0, yN+.002, 1.78), (W-.2, .03, 1.5), 'black', .04)); G.append(box('ws', (0, yN+.014, 1.75), (W-.34, .03, 1.3), 'glass')); L.append(box('dest', (0, yN+.02, 2.72), (1.7, .03, .26), 'screen')); L.append(box('rack', (0, yN+.3, .62), (1.6, .55, .05), 'chrome', .01)); L.append(box('ac', (0, yN-9.5, H+.10), (1.7, 2.6, .24), 'white', .06)); L.append(box('grr', (0, yN-Ln-.004, 1.3), (1.8, .03, .9), 'grille'))
        for sx in (-1, 1): L.append(box('hl', (sx*.98, yN+.012, .78), (.34, .04, .18), 'headlight', .03)); L.append(box('tl', (sx*1.08, yN-Ln-.01, 1.1), (.14, .03, .55), 'taillight', .02)); L.append(tube('mirr', [(sx*1.2, yN-.1, 2.5), (sx*1.42, yN+.2, 2.45), (sx*1.42, yN+.2, 2.2)], .02, 6)); L.append(box('mh', (sx*1.42, yN+.19, 1.98), (.2, .07, .42), 'black', .03))
        fr = (0, 0)
    else:
        cab = 2.25 if kind == 'truck' else 1.0; ztop = H; white = 'white' if kind == 'truck' else 'paint'
        L.append(loft('bx', [rr(cab+.12, hw, .72 if kind == 'truck' else z0, ztop, .05), rr(Ln, hw, .72 if kind == 'truck' else z0, ztop, .05)], white, 0)); ch = 2.35 if kind == 'truck' else 2.6; bn = 1.25 if kind == 'truck' else .42; wz = 1.32
        L.append(loft('cab', [rr(0, hw-.16, .45, bn-.12, .1), rr(.10, hw-.08, z0+.08, bn, .12), rr(.85 if kind == 'truck' else .12, hw-.05, z0, wz, .1), rr(.95 if kind == 'truck' else .2, hw-.05, z0, wz+.1, .1), rr(1.42 if kind == 'truck' else .62, hw-.08, z0, ch, .16, .95), rr(cab, hw-.06, z0, ch+.02, .16, .95)], 'paint', 0))
        a, b = (.93, 1.44) if kind == 'truck' else (.18, .64); V = [(-hw+.16, yN-a+.02, wz+.1), (hw-.16, yN-a+.02, wz+.1), (hw-.22, yN-b+.02, ch-.12), (-hw+.22, yN-b+.02, ch-.12)]; G.append(obj('ws', [(x, y+.02, z+.02) for x, y, z in V], [(0, 1, 2, 3)], 'glass', False)); L.append(obj('wsb', [(x*1.04, y+.012, z+.012) for x, y, z in V], [(0, 1, 2, 3)], 'black', False))
        for sx in (-1, 1): 
            c = (b+cab)/2+.05; L.append(box('sf', (sx*(hw-.055), yN-c, wz+.42), (.03, cab-b-.12, .74), 'black', .03)); G.append(box('sg', (sx*(hw-.043), yN-c, wz+.43), (.03, cab-b-.2, .62), 'glass')); L.append(box('hl', (sx*.8, yN+.0, .86), (.28, .06, .2), 'headlight', .03)); L.append(box('tl', (sx*.98, yN-Ln-.01, .95), (.1, .03, .3), 'taillight', .01)); L.append(box('mh', (sx*(hw+.14), yN-b+.05, wz+.45), (.16, .07, .36), 'black', .03)); L.append(box('mst', (sx*(hw+.03), yN-b+.03, wz+.3), (.2, .03, .03), 'black'))
        L.append(box('gr', (0, yN+.0, .84 if kind == 'truck' else 1.0), (1.1, .05, .3), 'grille', .02)); L.append(box('bmp', (0, yN+.03, .52), (W-.2, .14, .2), 'black', .03)); L.append(box('rb', (0, yN-Ln-.05, .62), (W-.1, .14, .1), 'black', .01)); L.append(box('rd', (0, yN-Ln-.006, 1.95), (W-.24, .02, 2.1), 'rim')); L.append(box('fl', (0, yN-Ln/2, .52), (.9, Ln-.6, .2), 'under'))
    for s in axles:
        for sx in (-1, 1): L.append(lathe('well', [(sx*(hw-.02), g+.03), (sx*(hw-.02), g-.004), (sx*(hw-.36), g-.004), (sx*(hw-.36), .001)], 24, 'X', 'under', (0, yN-s, R)))
        cut = lathe('cut', [(-hw-.2, .001), (-hw-.2, g), (hw+.2, g), (hw+.2, .001)], 24, 'X', 'under', (0, yN-s, R)); fixn(cut)
        for q in L:
            if q.name.split('.')[0] in ('b', 'bx', 'cab'):
                m = q.modifiers.new('c', 'BOOLEAN'); m.object = cut; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; apply(q)
        bpy.data.objects.remove(cut)
    b = join('body', L); o = [b, join('body_glass', G), wheel(R, .28, 1, 1)]; export(kind+'_l1', o); json.dump(dict(name=kind, L=Ln, W=W, H=H, wb=wb, R=R, tw=.28, nose=round(yN, 3)), open(f'{OUT}/{kind}.json', 'w'))
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    what = sys.argv[1]
    if what == 'boxy': boxy(sys.argv[2]); sys.exit()
    S = next(s for s in carspecs.ALL if s['name'] == sys.argv[2])
    if what == 'player': json.dump(player(S), open(f"{OUT}/{S['name']}.json", 'w'), indent=1)
    else:
        traffic(S, int(what))
        if S['name'] in ('sedan', 'pickup'): json.dump(dict(name=S['name'], L=S['L'], W=S['W'], H=S['H'], wb=S['wb'], R=S['R'], tw=S['tw'], nose=round(S['fo']+S['wb']/2, 3)), open(f"{OUT}/{S['name']}.json", 'w'))
