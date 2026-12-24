"""The block around Kinlaw's: houses, apartments, laundry strip, package store, poles & wires, trees, parked cars."""
from geom import *
import layout as L
from station import ground, wall
R = random.Random(1977)
def fuv(k): return rect(k)[1][:4]
CUR = [(0, .5, .5, 1), (.5, .5, 1, 1), (0, 0, .5, .5), (.5, 0, 1, .5)]
STROKE = {'C': [[(1, .85), (.75, 1), (.25, 1), (0, .8), (0, .2), (.25, 0), (.75, 0), (1, .15)]], 'O': [[(.5, 1), (.12, .88), (0, .5), (.12, .12), (.5, 0), (.88, .12), (1, .5), (.88, .88), (.5, 1)]], 'L': [[(0, 1), (0, 0), (.9, 0)]], 'D': [[(0, 0), (0, 1), (.55, 1), (.95, .75), (.95, .25), (.55, 0), (0, 0)]], 'B': [[(0, 0), (0, 1), (.65, 1), (.9, .78), (.62, .53), (0, .53)], [(.62, .53), (.95, .28), (.65, 0), (0, 0)]], 'E': [[(.9, 1), (0, 1), (0, 0), (.9, 0)], [(0, .5), (.7, .5)]], 'R': [[(0, 0), (0, 1), (.65, 1), (.9, .76), (.62, .5), (0, .5)], [(.5, .5), (.95, 0)]], 'P': [[(0, 0), (0, 1), (.7, 1), (.95, .74), (.7, .48), (0, .48)]], 'N': [[(0, 0), (0, 1), (.95, 0), (.95, 1)]]}
def side(S, c, face): return S.xf(c, dict(s=0, e=90, n=180, w=-90)[face])
def window(S, c, w, h, face='s', cur=0, lit=None, frame='pwhite', bars=False, ac=False, broken=False, board=False, screen=False, sill=True, awn=None):
    """surface-mounted window unit with a real 6 cm reveal; c = centre on wall plane"""
    with side(S, c, face):
        f = .055
        for lo, hi in (((-w/2-f, -.055, -h/2-f), (w/2+f, .0, -h/2)), ((-w/2-f, -.055, h/2), (w/2+f, .0, h/2+f)), ((-w/2-f, -.055, -h/2), (-w/2, .0, h/2)), ((w/2, -.055, -h/2), (w/2+f, .0, h/2))): S.box(frame, lo, hi, skip='n', uvo=(R.random(), R.random()))
        S.box(frame, (-w/2, -.05, -.018), (w/2, -.012, .018), skip='n')
        if sill: S.box(frame, (-w/2-.09, -.095, -h/2-f-.03), (w/2+.09, 0, -h/2-f), bev=.006, skip='n')
        if board: S.box('ply', (-w/2-.05, -.075, -h/2-.04), (w/2+.05, -.058, h/2+.05), rot=(0, R.uniform(-1.5, 1.5), 0), uvo=(R.random(), 0)); return
        u = CUR[cur]; m = {None: 'curtains', 1: 'curtains_lit', 'tv': 'curtains_tv'}[lit]; a, b = (-w/2, w/2)
        S.quad(m, (a, -.008, -h/2), (b, -.008, -h/2), (b, -.008, h/2), (a, -.008, h/2), uv=u, dens=.7)
        with S.at(lm=None): S.quad('glass', (a, -.03, -h/2), (b, -.03, -h/2), (b, -.03, h/2), (a, -.03, h/2), uv=(R.random(), 0, R.random()+.4, 1))
        if broken: S.box('cardboard', (-w/2+.02, -.026, .03), (0, -.022, h/2-.04), rot=(0, 3, 0)); S.box('plastic_gray', (-w/2+.02, -.036, .25), (.02, -.034, .3), rot=(0, 38, 0))
        if bars:
            for i in range(int(w/.13)+1): S.box('metal_dark', (-w/2+i*.13-.006, -.13, -h/2-.04), (-w/2+i*.13+.006, -.118, h/2+.04), dens=.3)
            for z in (-h/2-.02, 0, h/2+.02): S.box('metal_dark', (-w/2-.06, -.132, z-.01), (w/2+.06, -.116, z+.01), dens=.3)
            for x in (-w/2-.05, w/2+.05): S.box('metal_dark', (x-.01, -.13, -h/2), (x+.01, 0, -h/2+.03)); S.box('metal_dark', (x-.01, -.13, h/2-.03), (x+.01, 0, h/2))
        if ac:
            q = min(w*.42, .34); S.box('plastic_beige', (-q, -.42, -h/2-.01), (q, .0, -h/2+.40), bev=.012); [S.box('metal_dark', (-q-.002, -.40+i*.045, -h/2+.06), (q+.002, -.385+i*.045, -h/2+.34), dens=.2) for i in range(7)]; [S.box('metal_dark', (-q+.03, -.425, -h/2+.05+i*.04), (q-.03, -.418, -h/2+.07+i*.04), dens=.2) for i in range(8)]; S.box('woodraw', (-.03, -.38, -h/2-.26), (.03, -.02, -h/2-.01), rot=(0, 0, 0)); S.box('plastic_white', (-w/2, -.024, -h/2+.4), (w/2, -.012, -h/2+.46)); S.tags.setdefault('ac', []).append([float(v) for v in (S.X[0]@V(0, -.4, 0)+S.X[1])])
        if awn: S.box(awn, (-w/2-.12, -.62, h/2+.10), (w/2+.12, 0, h/2+.125), rot=(28, 0, 0), dens=.8)
def fdoor(S, c, face='s', mat='woodpeel' if 0 else 'wood', screen=True, light=None, num=None, w=.9, h=2.03, glass=False):
    with side(S, c, face):
        f = .07
        for lo, hi in (((-w/2-f, -.04, 0), (-w/2, .0, h+f)), ((w/2, -.04, 0), (w/2+f, .0, h+f)), ((-w/2, -.04, h), (w/2, .0, h+f))): S.box('pwhite', lo, hi, skip='n')
        S.box(mat, (-w/2, -.018, .01), (w/2, 0, h), skip='n', uvo=(R.random(), R.random())); [S.box(mat, (x0, -.026, z0), (x1, -.016, z1), bev=.004, skip='n') for x0, x1 in ((-w/2+.12, -.05), (.05, w/2-.12)) for z0, z1 in ((.2, .85), (1.0, 1.85))]; S.lathe('steel', [(0, 0), (.03, 0), (.024, .03), (.03, .06), (0, .075)], (0, 0, 0), 10, axis='y') if 0 else S.box('steel', (w/2-.1, -.07, .95), (w/2-.05, -.02, 1.0), bev=.012)
        if screen:
            y = -.05
            for lo, hi in (((-w/2, y-.03, .0), (-w/2+.05, y, h)), ((w/2-.05, y-.03, 0), (w/2, y, h)), ((-w/2, y-.03, 0), (w/2, y, .28)), ((-w/2, y-.03, h-.05), (w/2, y, h)), ((-w/2, y-.03, 1.0), (w/2, y, 1.05))): S.box('alu', lo, hi)
        S.box('dconc', (-w/2-.1, -.1, -.03), (w/2+.1, .02, .0), skip='n')
        if light:
            S.box('metal_dark', (w/2+.22, -.05, h-.12), (w/2+.32, 0, h+.02), bev=.01); 
            with S.at(dens=.2): S.lathe('bulb' if light > 0 else 'dead', [(0, -.07), (.035, -.05), (.045, 0), (.02, .06), (0, .07)], (w/2+.27, -.09, h-.07), 12)
            if light > 0: S.light('S', 'POINT', (w/2+.27, -.16, h-.07), light, (1.0, .66, .34), (.05, .05))
def roof(S, w, d, z, pitch=22, over=.45, mat='shingle', gmat='siding_wht', axis='x', y0=0, fas='pwhite', tarp=False, patch_=True):
    """gable roof, ridge along local x; footprint x -w/2..w/2, y y0..y0+d"""
    t = math.tan(math.radians(pitch)); yc = y0+d/2; rz = z+d/2*t; a, b = -w/2-over, w/2+over; e = z-over*t; k = 1/math.cos(math.radians(pitch))
    for sg in (-1, 1):
        ye = yc+sg*(d/2+over); th = .07; p = [(a, ye, e+th), (b, ye, e+th), (b, yc, rz+th), (a, yc, rz+th)]; p = p if sg < 0 else [p[1], p[0], p[3], p[2]]; ln = (d/2+over)*k; S.quad(mat, *p, uv=(0, 0, (b-a)/TILE[mat], ln/TILE[mat]), sub=1); q = [(a, ye, e), (b, ye, e), (b, yc, rz), (a, yc, rz)]; q = q if sg < 0 else [q[1], q[0], q[3], q[2]]; S.quad('woodraw', *q[::-1], dens=.5)
        S.quad(fas, *([(a, ye, e-.1), (b, ye, e-.1), (b, ye, e+th), (a, ye, e+th)] if sg < 0 else [(b, ye, e-.1), (a, ye, e-.1), (a, ye, e+th), (b, ye, e+th)]), dens=.7)
    for x, sg in ((-w/2, -1), (w/2, 1)):
        pts = [(x, y0, z), (x, y0+d, z), (x, yc, rz)]; pts = pts if sg > 0 else [pts[1], pts[0], pts[2]]; P = np.array(pts, float); S.patch(gmat, P, (sg, 0, 0), P[:, 1:]/TILE[gmat], [(0, 1, 2)], P[:, 1:]); S.box('metal_dark', (x-.02 if sg < 0 else x, yc-.2, rz-.75), (x if sg < 0 else x+.02, yc+.2, rz-.4)); 
        xe = a if sg < 0 else b
        for s2 in (-1, 1): ye = yc+s2*(d/2+over); q = [(xe, ye, e-.1), (xe, yc, rz-.1), (xe, yc, rz+.07), (xe, ye, e+.07)]; S.quad(fas, *(q if s2*sg < 0 else q[::-1]), dens=.6, uv=(0, 0, 3, .2)) 
    S.box('metal_dark', (-w/2+.8, yc-.05, rz+.05), (w/2-.8, yc+.05, rz+.12), bev=.02, dens=.3); S.cyl('galv', (w*.22, yc+d*.2, rz-.8), (w*.22, yc+d*.2, rz-d*.2*t+.55), .05, 8)
    if tarp: q = [(w*.05, yc-d*.42, z+d*.08*t+.09), (w*.36, yc-d*.42, z+d*.08*t+.09), (w*.36, yc-.02, rz+.10), (w*.05, yc-.02, rz+.10)]; S.quad('plastic_blue', *q, sub=4); [S.box('woodraw', (w*.05, yc-d*.42+i*d*.19, z+d*(.08+.19*i)*t+.09), (w*.36, yc-d*.42+i*d*.19+.05, z+d*(.08+.19*i)*t+.12)) for i in (0, 1)]
def dish(S, p, az, el=35):
    with S.xf(p, az): S.tube('galv', [(0, 0, 0), (0, 0, .35), (.0, -.08, .45)], .02, 6); 
    with S.xf((p[0], p[1], p[2]+.45), M=euler((0, 0, az))@euler((90-el, 0, 0))): S.lathe('plastic_gray', [(0, -.10), (.12, -.09), (.24, -.05), (.30, 0), (.29, .0), (.23, -.04), (.12, -.08), (0, -.09)], (0, 0, .1), 18); S.tube('metal_dark', [(0, .25, .05), (0, .12, .35)], .01, 5); S.box('plastic_beige', (-.03, .06, .32), (.03, .14, .4))
def mailbox(S, x, y, yaw, bent=False, num=None):
    z = ground(x, y)
    with S.xf((x, y, z), M=euler((6 if bent else 0, -9 if bent else 1, yaw))):
        S.box('woodraw', (-.045, -.045, -.1), (.045, .045, 1.05)); S.box('woodraw', (-.045, -.4, .92), (.045, .1, 1.0)); S.box('metal_gray', (-.085, -.48, 1.05), (.085, 0, 1.18), bev=.004); S.lathe('metal_gray', [(0, 0), (.085, 0), (.085, .48), (0, .48)], (0, -.48, 1.18), 16, axis='y'); S.box('metal_red', (.086, -.2, 1.1), (.095, -.17, 1.32)); 
        if bent: S.box('metal_dark', (-.08, -.56, 1.0), (.08, -.485, 1.02), rot=(35, 0, 0))
    S.collide((x-.06, y-.06, 0), (x+.06, y+.06, 1.3))
def house(S, zone, x, y, yaw, w, d, body, wins, zf=.45, wh=2.55, roofk={}, porch=None, door=dict(x=0), sides=(), trim='pwhite', found='cmu_gray', dens=1.0, base=None, chim=False):
    gz = ground(x, y)
    with S.at(zone, 'hood', dens), S.xf((x, y, gz), yaw):
        S.box(found, (-w/2+.04, .04, -.2), (w/2-.04, d-.04, zf), skip='ud', dens=.6); S.box(body, (-w/2, 0, zf), (w/2, d, zf+wh), skip='ud', uvo=(R.random(), R.random())); S.collide((-w/2, 0, 0), (w/2, d, 4)); z = zf
        for q in (-w/2, w/2): 
            for yy in (0, d): S.box(trim, (q-.05, yy-.05, zf), (q+.05, yy+.05, zf+wh), skip='ud', dens=.7)
        S.box(trim, (-w/2-.02, -.02, zf-.04), (w/2+.02, d+.02, zf+.06), skip='ud', dens=.5); roof(S, w, d, zf+wh, gmat=body, **roofk)
        for q in wins: q = dict(q); f = q.pop('f', 's'); u = q.pop('x'); zz = zf+q.pop('z', 1.45); c = {'s': (u, 0, zz), 'n': (u, d, zz), 'w': (-w/2, u, zz), 'e': (w/2, u, zz)}[f]; window(S, c, q.pop('w', .95), q.pop('h', 1.25), f, **q)
        dx = door['x']; fdoor(S, (dx, 0, zf), 's', **{k: v for k, v in door.items() if k != 'x'})
        if porch:
            a, b, pd = porch['a'], porch['b'], porch.get('d', 1.9); m = porch.get('floor', 'wood')
            if m == 'dconc': S.box(m, (a, -pd, -.15), (b, 0, zf-.03), bev=.02, skip='dn')
            else:
                k = round((b-a)/.14)
                for i in range(k):
                    if i == porch.get('gone'): continue
                    S.box(m, (a+i*.14+.004, -pd, zf-.06), (a+(i+1)*.14-.004, 0, zf-.03), skip='n', uvo=(R.random(), R.random()), rot=(R.gauss(0, .25), 0, 0))
                S.box('woodraw', (a, -pd+.02, zf-.24), (b, -pd+.06, zf-.06)); [S.box('dconc', (q-.12, -pd+.05, -.2), (q+.12, -pd+.3, zf-.24)) for q in np.linspace(a+.2, b-.2, 3)]
            S.collide((a, -pd, -.2), (b, 0, zf-.03), surf='wood' if m != 'dconc' else 'concrete'); ph = wh-.12; pz = zf-.03
            for q in np.linspace(a+.08, b-.08, porch.get('posts', 3)): S.box(porch.get('post', trim), (q-.05, -pd+.03, pz), (q+.05, -pd+.13, zf+ph), rot=(0, R.gauss(0, .6), 0)); S.collide((q-.06, -pd+.02, 0), (q+.06, -pd+.14, 3))
            q = [(a-.2, -pd-.25, zf+ph-.02), (b+.2, -pd-.25, zf+ph-.02), (b+.2, .05, zf+wh+.12), (a-.2, .05, zf+wh+.12)]; mm = porch.get('roof', 'corrust'); S.quad(mm, *q, uv=(0, 0, (b-a)/TILE[mm], 1.6), sub=2); S.quad('woodraw', *q[::-1], dens=.6); S.box(trim, (a-.1, -pd+.02, zf+ph-.14), (b+.1, -pd+.12, zf+ph)); 
            sx = porch.get('steps', dx); n = max(1, round((zf-.03)/.17))
            for i in range(n): h_ = (zf-.03)*(n-i)/(n+0)-.0 if 0 else (zf-.03)*(i+1)/(n+1); S.box('dconc', (sx-.6, -pd-(n-i)*.29, -.2), (sx+.6, -pd-(n-i-1)*.29+.01, h_), bev=.014, skip='dn'); S.collide((sx-.6, -pd-(n-i)*.29, -.2), (sx+.6, -pd-(n-i-1)*.29+.01, h_), surf='concrete')
            if porch.get('rail'):
                for p0, p1 in ((a, sx-.65), (sx+.65, b)):
                    if p1-p0 < .3: continue
                    S.box('woodraw', (p0, -pd+.05, zf+.8), (p1, -pd+.1, zf+.86)); S.box('woodraw', (p0, -pd+.05, zf+.08), (p1, -pd+.09, zf+.13)); S.collide((p0, -pd+.03, 0), (p1, -pd+.12, zf+.9)); [S.box('woodraw', (u, -pd+.06, zf+.13), (u+.03, -pd+.09, zf+.8), dens=.4) for u in np.arange(p0+.08, p1, .15) if R.random() < .88]
        else: S.box('dconc', (dx-.7, -.9, -.2), (dx+.7, 0, zf*.55), bev=.02, skip='dn'); S.collide((dx-.7, -.9, -.2), (dx+.7, 0, zf*.55), surf='concrete'); S.box('dconc', (dx-.7, -.45, -.1), (dx+.7, 0, zf-.02), bev=.02, skip='dn')
        # gutters (one end dropped), downspout, meter, hose bib
        ov = roofk.get('over', .45); ez = zf+wh-ov*math.tan(math.radians(roofk.get('pitch', 22))); S.box('metal_white', (-w/2-ov, -ov-.11, ez-.07), (w*.18, -ov, ez+.03), skip='u'); S.box('metal_white', (w*.18, -ov-.11, ez-.19), (w/2+ov, -ov, ez-.09), skip='u', rot=(0, 2.4, 0)); S.tube('metal_white', [(-w/2-.1, -ov, ez-.05), (-w/2-.06, -.07, ez-.35), (-w/2-.06, -.07, .15), (-w/2-.1, -.25, .05)], .035, 6)
        S.box('metal_gray', (w/2, d*.3, 1.3), (w/2+.12, d*.3+.28, 1.75), bev=.01); S.lathe('metal_gray', [(.09, 0), (.09, .06), (.08, .1), (0, .11)], (w/2+.12, d*.3+.14, 1.55), 14, axis='x'); S.tube('galv', [(w/2+.05, d*.3+.14, 1.75), (w/2+.05, d*.3+.14, zf+wh+.2)], .025, 6)
def pole(S, x, y, h=10.5, arms=1, xf=False, lamp=None, yaw=0, lean=(0, 0), lampdir=1):
    z = ground(x, y); top = V(x+math.sin(math.radians(lean[1]))*h, y-math.sin(math.radians(lean[0]))*h, z+h)
    with S.at('poles', 'hood', .5), S.xf((x, y, z), M=euler((lean[0], lean[1], yaw))):
        S.lathe('bark', [(.17, -.2), (.165, 0), (.11, h), (0, h+.01)], (0, 0, 0), 12); out = []
        for a in range(arms):
            za = h-.45-a*.95; S.box('woodraw', (-1.2, -.17, za-.06), (1.2, -.06, za+.06)); S.box('galv', (-.45, -.16, za-.45), (-.42, -.13, za), rot=(0, -45, 0)); S.box('galv', (.42, -.16, za-.45), (.45, -.13, za), rot=(0, 45, 0))
            for q in (-1.1, -.55, .55, 1.1): S.lathe('plastic_brown', [(.02, 0), (.05, .05), (.03, .08), (.045, .12), (0, .15)], (q, -.115, za+.06), 8, dens=.3); out.append((q, -.115, za+.2))
        if xf: S.lathe('metal_lgray', [(0, 0), (.25, .0), (.27, .04), (.27, .78), (.22, .86), (0, .88)], (.0, .42, h-3.1), 18); S.lathe('plastic_brown', [(.03, 0), (.06, .06), (.03, .1), (.05, .16), (0, .2)], (.08, .42, h-2.24), 8); S.box('galv', (-.04, .1, h-2.6), (.04, .3, h-2.5)); S.tube('rubber', [(.08, .42, h-2.05), (.3, .2, h-1.5), (.55, -.1, h-.3)], .01, 5); S.tube('rubber', [(-.1, .4, h-2.9), (-.3, .3, h-3.4), (0, .12, h-3.6)], .012, 5)
        S.tube('galv', [(.13, .1, 0), (.13, .1, 3.0), (.12, .08, h*.7)], .022, 6); S.box('alu', (-.03, -.17, 1.7), (.05, -.155, 1.85)); S.lathe('rust', [(0, 0), (.012, 0), (0, .03)], (0, -.16, 2.1), 5, dens=.1)
        [S.box('steel', (R.uniform(-.09, .09), -.172, 1.1+i*.05), (R.uniform(-.09, .09)+.006, -.16, 1.108+i*.05), dens=.1) for i in range(14)]   # staples of old flyers
        S.tags.setdefault('polefly', []).append([x, y])
        if lamp:
            hz = 8.1; dy = lampdir
            S.tube('galv', [(0, dy*.12, hz-.6), (0, dy*.6, hz-.12), (0, dy*1.4, hz+.12), (0, dy*2.0, hz+.15)], .035, 8); S.box('metal_lgray', (-.16, dy*2.35-.42, hz+.06), (.16, dy*2.35+.36, hz+.23), bev=.05); c, k, P = lamp; m = c if k else 'dead'
            S.box(m, (-.12, dy*2.4-.26, hz+.015), (.12, dy*2.4+.26, hz+.065), bev=.02, dens=.3)
            if k: S.light('S', 'SPOT', (0, dy*2.4, hz-.02), P, {'sodium': (1.0, .55, .19), 'led': (.80, .91, 1.0)}[c], (.14, .14), (0, .12*dy, -1), 158, lamp=True)
    S.collide((x-.2, y-.2, 0), (x+.2, y+.2, 4))
    M = euler((lean[0], lean[1], yaw)); return [M@V(*q)+V(x, y, z) for q in out], M@V(0, -.14, h-3.9)+V(x, y, z), M@V(0, -.14, h-4.4)+V(x, y, z)
def wires(S, A, B, sg=.55, tel=True):
    with S.at('wires', None):
        for a, b in zip(A[0], B[0]): S.tube('rubber', sag(a, b, sg*R.uniform(.9, 1.15), 14), .011, 3, dens=.1)
        if tel: S.tube('rubber', sag(A[1], B[1], sg*1.3, 14), .022, 4, dens=.1); S.tube('rubber', sag(A[2], B[2], sg*1.5, 14), .014, 3, dens=.1)
# ---------- vegetation ------------------------------------------------
def card(S, c, w, h, key, az, tilt=0, sway=.0, up=None, bend=0, zone='veg', n=None):
    """alpha card; base centre at c, leans by tilt"""
    u = fuv(key); a = math.radians(az); r = V(math.cos(a), math.sin(a), 0); f = V(-math.sin(a), math.cos(a), 0); q = math.radians(tilt); U = V(0, 0, 1)*math.cos(q)+f*math.sin(q); c = V(*c); ph = R.random(); nn = n if n is not None else (V(0, 0, 1)*.75+f*.35)
    P = [c-r*w/2, c+r*w/2, c+r*w/2+U*h, c-r*w/2+U*h]; UV = [(u[0], u[1]), (u[2], u[1]), (u[2], u[3]), (u[0], u[3])]
    with S.at(zone, None): S.patch('foliage', P, nn/np.linalg.norm(nn), UV, [(0, 1, 2), (0, 2, 3)], UV, W=[(0, ph), (0, ph), (sway, ph), (sway, ph)])
def leafcard(S, c, w, h, key, M, sway, ctr, zone='veg', hang=False):
    u = fuv(key); ph = R.random(); P = np.array([(-w/2, 0, 0), (w/2, 0, 0), (w/2, 0, h), (-w/2, 0, h)], float)@M.T+c; N = P-ctr; N /= np.linalg.norm(N, axis=1)[:, None]+1e-6; N[:, 2] = N[:, 2]*.8+.25; UV = [(u[0], u[1]), (u[2], u[1]), (u[2], u[3]), (u[0], u[3])] if not hang else [(u[0], u[3]), (u[2], u[3]), (u[2], u[1]), (u[0], u[1])]
    with S.at(zone, None): S.patch('foliage', P, N, UV, [(0, 1, 2), (0, 2, 3)], UV, W=(sway, ph))
def branch(S, a, b, r0, r1, wob_=.12, n=5, zone='veg', mat='bark'):
    a, b = V(*a), V(*b); t = np.linspace(0, 1, n); p = a+(b-a)*t[:, None]; L_ = np.linalg.norm(b-a); p[1:-1] += np.array([[R.gauss(0, wob_)*L_*.12 for _ in range(3)] for _ in range(n-2)]); p[:, 2] += np.sin(t*math.pi)*L_*.05
    for i in range(n-1):
        with S.at(zone, None): S.cyl(mat, p[i], p[i+1]+(p[i+1]-p[i])*.04, r0+(r1-r0)*t[i], 7, caps=False, r2=r0+(r1-r0)*t[i+1], dens=.2)
    return p
def oak(S, x, y, h=9, sp=5.5, seed=1, moss=.5, leaves=150):
    global R; old = R; R = random.Random(seed); z = ground(x, y); f = V(x, y, z+h*.28); branch(S, (x, y, z-.1), f, h*.045, h*.034, .5); ctr = V(x, y, z+h*.45); tips = []
    with S.at('veg', None): S.lathe('bark', [(h*.075, -.1), (h*.055, .15), (h*.046, .5)], (x, y, z), 9)
    for i in range(6):
        a = i*1.047+R.uniform(-.3, .3); e = f+V(math.cos(a)*sp*R.uniform(.55, .8), math.sin(a)*sp*R.uniform(.55, .8), h*R.uniform(.22, .5)); p = branch(S, f, e, h*.024, h*.009); tips += list(p[2:])
        for j in range(3): q = p[R.randint(2, 4)]; a2 = a+R.uniform(-1.1, 1.1); e2 = q+V(math.cos(a2)*sp*.42, math.sin(a2)*sp*.42, h*R.uniform(.02, .2)); tips += list(branch(S, q, e2, h*.009, h*.003, n=3)[1:])
    top = z+h*.5; rx = sp*1.22   # a low, wide, broken dome of overlapping sprays, thickest where twigs end
    for i in range(int(leaves*2.1)):
        if R.random() < .62: t = tips[R.randrange(len(tips))]; c = t+V(R.gauss(0, .6), R.gauss(0, .6), R.gauss(.1, .38))
        else: a = R.uniform(0, 6.283); q = math.sqrt(R.random())*rx*(.86+.14*math.sin(a*3+seed)); c = V(x+math.cos(a)*q, y+math.sin(a)*q, top+h*.36*math.sqrt(max(0, 1-(q/rx)**2))*R.uniform(.62, 1.06)-h*.04)
        s = R.uniform(1.25, 2.3); up = R.uniform(-35, 35); leafcard(S, c, s, s*.92, 'oakspray', euler((up, R.uniform(-25, 25), R.uniform(0, 360))), .035, ctr)
        if i % 2: leafcard(S, c+V(R.gauss(0, .2), R.gauss(0, .2), .25), s*1.05, s*1.0, 'oakspray', euler((R.uniform(62, 98), R.uniform(-20, 20), R.uniform(0, 360))), .035, ctr)
    for i in range(int(leaves*.16*moss)): t = tips[R.randrange(len(tips))]; ln = R.uniform(.7, 1.7); leafcard(S, t-V(0, 0, ln-.05), .45, ln, 'moss', euler((0, 0, R.uniform(0, 360))), .06, ctr)
    S.collide((x-h*.05, y-h*.05, 0), (x+h*.05, y+h*.05, 4)); R = old
def pine(S, x, y, h=16, seed=1, n=70):
    global R; old = R; R = random.Random(seed); z = ground(x, y); top = V(x+R.gauss(0, .3), y+R.gauss(0, .3), z+h); branch(S, (x, y, z-.1), top, h*.0135, h*.004, .05, 6)
    for i in range(n):
        t = R.uniform(.62, 1.0); c = V(x, y, z)*(1-t)+top*t; a = R.uniform(0, 6.28); r = (1.05-t)*h*.24+.5; e = c+V(math.cos(a)*r, math.sin(a)*r, r*R.uniform(-.05, .35)); 
        if i % 3 == 0: branch(S, c, e, .035, .012, .1, 3)
        s = R.uniform(1.0, 1.7); leafcard(S, e-V(0, 0, s*.35), s, s*.85, 'needles', euler((R.uniform(-35, 35), 0, R.uniform(0, 360))), .04, V(x, y, z+h*.75))
    for i in range(5): t = R.uniform(.35, .6); c = V(x, y, z)*(1-t)+top*t; a = R.uniform(0, 6.28); branch(S, c, c+V(math.cos(a)*.7, math.sin(a)*.7, .1), .025, .008, .2, 3)
    S.collide((x-.22, y-.22, 0), (x+.22, y+.22, 4)); R = old
def palm(S, x, y, prop='palmA', s=1.0, yaw=0): S.put(prop, (x, y, ground(x, y)-.05), yaw, s, col=(.35, .35, 3))
def grass(S, x0, y0, x1, y1, n, keys=('tuft', 'tuft', 'blade0', 'blade1', 'blade2', 'blade3', 'seed0'), h=(.12, .34), zone='grass'):
    for _ in range(n):
        x, y = R.uniform(x0, x1), R.uniform(y0, y1); k = R.choice(keys); q = R.uniform(*h)*(.45 if k == 'weed' else 1); a = R.uniform(0, 180); w = q*rect(k)[1][4]*R.uniform(.9, 1.2)
        for j in range(2 if k in ('tuft', 'weed') else 1): card(S, (x, y, ground(x, y)-.015), w, q, k, a+j*85, R.uniform(-14, 14), .02+q*.05, zone=zone)
def shrub(S, x, y, k, yaw, s=1): S.put(k, (x, y, ground(x, y)-.03), yaw, s)
# ---------- the block --------------------------------------------------
def build(S):
    with S.at('x', 'hood'): pass
    west(S); apartments(S); strip(S); package(S); lots(S); utilities(S); trees(S); cars(S); distant(S)
    for lo, hi in (((-62, -60, -5), (-60, 60, 9)), ((66, -60, -5), (68, 60, 9)), ((-62, -46, -5), (68, -44, 9)), ((-62, 20.45, -5), (20.2, 20.65, 1.0)), ((27.8, 20.45, -5), (68, 20.65, 1.0)), ((20, 37, -5), (28, 39, 9)), ((20.0, 25.4, -2), (20.4, 39, 9)), ((27.6, 25.4, -2), (28.0, 39, 9))): S.collide(lo, hi)
def west(S):
    # 4418: pale yellow siding, porch light left on, blue roof tarp from last season's storm
    house(S, 'w1', -29, -3.6, 0, 9.6, 8.6, 'siding_yel', [dict(x=-3.1, cur=0, lit=1, ac=False, w=1.3), dict(x=3.2, cur=2, ac=True, bars=True), dict(f='e', x=2.1, cur=1, lit='tv', bars=True), dict(f='e', x=5.8, cur=3, w=.7, h=.8, z=1.7), dict(f='w', x=3, cur=1), dict(f='n', x=1, cur=2)], roofk=dict(tarp=True), porch=dict(a=-1.8, b=2.0, d=2.0, gone=9, rail=True), door=dict(x=.1, light=26, mat='door_red'))
    house(S, 'w2', -47, -4.6, 0, 8.6, 9, 'siding_old', [dict(x=-2.6, board=True), dict(x=2.7, cur=3, broken=True), dict(f='e', x=2.5, cur=0), dict(f='e', x=6, board=True, w=.8)], roofk=dict(mat='shingle2', pitch=26), porch=dict(a=-4.1, b=4.1, d=2.1, gone=17, posts=4, roof='corr'), door=dict(x=0, mat='wood', screen=False), zf=.55)
    with S.at('w1', 'hood', .8):
        dish(S, (-25.2, -3.2, 3.4), 40); mailbox(S, -26.6, -11.35, 180, True); mailbox(S, -45.0, -11.4, 180); S.put('chair', (-30.2, -4.7, .42+ground(-29, -3.6)), 200); S.put('woodchair', (-27.6, -4.4, .42+ground(-29, -3.6)), 160); S.put('planter', (-28.5, -6.35, ground(-28, -6)), 0); S.put('gnome', (-27.6, -6.5, ground(-28, -6)), 30, .8); S.put('cardbox', (-30.75, -3.95, .45+ground(-29, -3.6)), 20)
        for i in range(9): S.box('dconc', (-29.3, -11.6+i*.56, -.03), (-28.5, -11.12+i*.56, ground(-29, -11+i*.5)+.03), bev=.015, skip='d', rot=(0, 0, R.gauss(0, 3)))   # stepping slabs
        S.put('trashcan_r', (-24.0, -4.2, ground(-24, -4)), 10, col=(.5, .5, .9)); S.box('plastic_green', (-23.75, -5.55, .0), (-23.15, -4.9, 1.05), bev=.04, col=True); S.box('plastic_green', (-23.8, -5.62, 1.05), (-23.12, -4.86, 1.12), bev=.02)
        S.tube('rubber', [(-24.2, -2.8, .5), (-24.1, -2.9, .1), (-23.4, -4.2, .06), (-22.6, -3.1, .06), (-23.1, -2.1, .06), (-22.2, -1.6, .06)], .012, 5)
        S.box('dirty', (-36.4, -11.4, -.05), (-33.6, 2.4, .055), skip='d', dens=.4)
    chain = S.tags['chain']
    with S.at('w1', 'hood', .4): chain((-35.2, -11.55), (-30.1, -11.55), 1.15); chain((-28.2, -11.55), (-19.0, -11.55), 1.15, gap=(2,), bend={1: .12}); chain((-37.6, -11.4), (-37.6, 8), 1.2, bend={3: -.35, 4: -.2})
    S.collide((-35.2, -11.6, 0), (-30.1, -11.5, 1.2)); S.collide((-28.2, -11.6, 0), (-25.2, -11.5, 1.2)); S.collide((-22.2, -11.6, 0), (-19, -11.5, 1.2)); S.collide((-37.7, -11.4, 0), (-37.5, 8, 1.3)); S.panel('notrespass', (-31.5, -11.57, .8), .4, face='s', off=.02) if 0 else None
def apartments(S):
    """Sabal Arms: two-storey 1964 motel-style block, open stair and gallery"""
    x0, x1, y0, y1 = -44.0, -26.0, -39.5, -31.5; H = 2.7; w = x1-x0
    with S.at('apts', 'hood', 1.0), S.xf((x1, y1, ground(-35, -31)), 180):   # local: front -y => faces road; x 0..18 runs west
        S.box('stucco_pink', (0, 0, -.2), (w, y1-y0, 2*H+.55), skip='ud', uvo=(.3, .1)); S.collide((0, 0, 0), (w, 8, 7)); S.box('roofgravel', (-.35, -1.7, 2*H+.55), (w+.35, 8.3, 2*H+.8), skip='d', dens=.3); S.box('pwhite', (-.37, -1.72, 2*H+.42), (w+.37, 8.32, 2*H+.72), skip='ud', dens=.7); S.quad('ply', (-.35, 0, 2*H+.55), (w+.35, 0, 2*H+.55), (w+.35, -1.7, 2*H+.55), (-.35, -1.7, 2*H+.55), dens=.6)
        S.box('dconc', (-.1, -1.55, H-.16), (w+.1, 0, H), bev=.012); S.collide((-.1, -1.55, H-.16), (w+.1, 0, H)); S.box('slab', (0, -1.6, -.2), (w, 0, .1), skip='dn'); S.collide((0, -1.6, -.2), (w, 0, .1), surf='concrete')
        for x in np.linspace(.15, w-.15, 6): S.box('metal_cream', (x-.045, -1.5, .1), (x+.045, -1.41, 2*H+.5), dens=.8); S.collide((x-.06, -1.52, 0), (x+.06, -1.4, 5))
        S.box('metal_dark', (0, -1.5, H+1.0), (w, -1.46, H+1.04)); S.box('metal_dark', (0, -1.5, H+.1), (w, -1.47, H+.13)); [S.box('metal_dark', (x, -1.49, H+.12), (x+.014, -1.475, H+1.0), dens=.2) for x in np.arange(.1, w, .13) if R.random() < .96]
        doors = [2.2, 6.4, 10.6, 14.8]
        for fl in range(2):
            z = .1 if fl == 0 else H
            for i, x in enumerate(doors):
                on = {(0, 0): 14, (0, 2): 9, (1, 1): 12, (1, 3): -1, (0, 3): -1}.get((fl, i)); fdoor(S, (x, 0, z), 's', mat=['door_grn', 'door_grn', 'wood', 'door_grn'][i], screen=(i+fl) % 2 == 0, light=on); lit = {(0, 1): 1, (1, 2): 'tv', (1, 0): 1}.get((fl, i)); window(S, (x+1.75, 0, z+1.4), 1.5, 1.15, 's', cur=(i*3+fl) % 4, lit=lit, frame='alu', bars=fl == 0 and i != 1, ac=(fl, i) in ((0, 0), (0, 3), (1, 1), (1, 2)), broken=(fl, i) == (1, 3))
        for i in range(4): window(S, (w, 1.8+i*1.75 if 0 else 2+i*1.6, H+1.4), .7, .7, 'e', cur=i, lit=1 if i == 2 else None, frame='alu'); window(S, (0, 2+i*1.6, 1.5), .7, .7, 'w', cur=(i+1) % 4, frame='alu', bars=True)
        for i in range(14):   # stair, east end
            S.box('dconc', (-1.45-0, -1.5+i*.28-.0, .1+(i+1)*.186-.06) if 0 else (-1.35, .3+(13-i)*.27, .1+(i+1)*.186-.07), (-.15, .3+(13-i)*.27+.29, .1+(i+1)*.186), bev=.006); S.collide((-1.35, .3+(13-i)*.27, .1+(i+1)*.186-.07-.4), (-.15, .3+(13-i)*.27+.29, .1+(i+1)*.186), surf='concrete')
        S.box('dconc', (-1.4, -1.55, H-.16), (0, .32, H), bev=.01); S.collide((-1.4, -1.55, H-.16), (0, .32, H), surf='concrete'); [S.box('metal_dark', (x, .3, .1+.1), (x+.04, 4.1, .1+.16), rot=(0, 0, 0)) for x in ()]; S.box('metal_dark', (-1.4, -1.55, H+1.0), (-1.36, .3, H+1.04)); S.box('metal_dark', (-1.4, -1.55, H+1.0), (0, -1.51, H+1.04)); S.tube('metal_dark', [(-1.38, .3, H+1.02), (-1.38, 4.2, 1.1)], .02, 6); [S.box('metal_dark', (-1.39, y, H-.1-(y-.3)*.69), (-1.37, y+.015, H+1.0-(y-.3)*.69), dens=.2) for y in np.arange(.35, 4.1, .2)]
        for x in (-1.42,): S.collide((x, -1.6, H), (x+.06, 4.2, H+1.1)); S.collide((-1.4, -1.6, H), (w, -1.45, H+1.1)); S.collide((w-.02, -1.6, H), (w+.1, 0, H+1.1))
        S.panel('sg_apts', (9, -1.72, 2*H+.57 if 0 else 2*H+.62), 3.2, face='s', off=.02, t=.03) ; dish(S, (3, 1, 2*H+.8), 20); dish(S, (12.5, .6, 2*H+.8), 25); dish(S, (16.8, .4, 2*H+.8), 15); S.put('chair', (4.9, -.55, .1), 150); S.put('chair', (12.2, -.6, H), 190); S.put('trashbag', (9.6, -.35, .1), 40, .8); S.put('cardbox', (16.6, -.4, .1), 10); S.put('plasticbroom', (8.0, -.06, H), rot=(6, 0, 0)); S.put('football', (5.6, -2.1, .02), 0); S.put('crate2', (13.4, -.5, .1), 15); S.put('hosereel', (17.6, 0, .9), 0) if 0 else None
        for i, x in enumerate((-2.3, -3.1)): S.box('metal_green' if i else 'metal_brown', (x-.0, 1.2, 0), (x+.7, 2.6, 1.25), bev=.02) if 0 else None
        S.box('metal_gray', (5.0, -.22, 1.1), (5.9, 0, 1.75), bev=.01) if 0 else None
        for r in range(2): [S.box('alu', (8.55+i*.17, -.04, 1.25+r*.17), (8.70+i*.17, 0, 1.40+r*.17), bev=.003) for i in range(4)]   # mailbox bank
    S.light('S', 'POINT', (-35.0, -30.9, 2.3), 0.01, (1, .7, .4), (.05, .05)) if 0 else None
def strip(S):
    """Coin laundry (closed) + Miss Dee's beauty: low flat block across the street"""
    with S.at('strip', 'hood', 1.0), S.xf((6, -28.5, ground(-3, -28)), 180):   # local x 0..18 = world 6..-12
        W, D, H = 18.0, 8.5, 3.4; S.box('cmu_tan', (0, 0, -.2), (9, D, H), skip='ud'); S.box('stucco_blue', (9, 0, -.2), (W, D, H), skip='ud'); S.collide((0, 0, 0), (W, D, 5)); S.box('stucco_wht', (-.02, -.03, H), (W+.02, .3, H+.75), skip='d'); S.box('roofgravel', (0, .3, H), (W, D, H+.1), skip='d', dens=.3); S.box('metal_gray', (-.05, -.08, H+.75), (W+.05, .34, H+.8), bev=.01)
        S.box('walk', (-.4, -1.7, -.2), (W+.4, 0, .12), bev=.02, skip='dn'); S.collide((-.4, -1.7, -.2), (W+.4, 0, .12), surf='concrete'); S.box('corr', (-.3, -1.6, 2.75), (W+.3, 0, 2.8), rot=(4, 0, 0)); [S.box('metal_gray', (x-.04, -1.5, .12), (x+.04, -1.42, 2.75)) for x in (.1, 6, 12, 17.9)]; [S.collide((x-.05, -1.52, 0), (x+.05, -1.4, 3)) for x in (.1, 6, 12, 17.9)]
        S.panel('sg_laundry', (4.5, -.03, H+.38), 4.6, .66, 's', .01, t=.02); S.panel('sg_beauty', (13.4, -.03, H+.38), 4.2, .66, 's', .01, t=.02)
        def store(x, w, cur, lit, m='alu', bars=False, shutter_=False): 
            if shutter_: S.box('shutter', (x, -.03, .2), (x+w, 0, 2.6), skip='n'); S.box('metal_gray', (x-.05, -.12, 2.55), (x+w+.05, 0, 2.8), bev=.01); return
            window(S, (x+w/2, 0, 1.55), w, 1.9, 's', cur=cur, lit=lit, frame=m, bars=bars, sill=False)
        store(.6, 2.6, 1, None); store(5.6, 2.8, 2, None, shutter_=True); fdoor(S, (4.35, 0, .12), 's', mat='alu', screen=True); store(9.8, 2.7, 3, None, bars=True); fdoor(S, (13.6, 0, .12), 's', mat='metal_teal', screen=True, light=-1); store(14.9, 2.6, 0, None, bars=True)
        S.panel('hours', (4.35, -.082, 1.5), .22, face='s', off=.01); S.panel('camera', (.35, 0, 1.6), .3, face='s'); S.panel('forsale', (6.9, -.03, 1.4), .7, face='s', off=.004, roll=-2); S.panel('fly_cat', (9.45, 0, 1.6), .22, face='s', roll=3); S.panel('fly_room', (9.45, 0, 1.25), .22, face='s', roll=-4); S.plain('graffiti', (16.9+.0, 0, 1.3) if 0 else (7.3, -.032, 1.2), 2.2, 1.3, 's', (0, .5, .5, 1), off=.006)
        S.box('metal_dark', (2.0, -.1, 2.62), (2.3, 0, 2.72)); S.box('tube', (1.2, -1.0, 2.70), (2.4, -.9, 2.73), dens=.2) if 0 else None; S.put('seclight', (8.95, 0, 2.9), 0); S.light('S', 'SPOT', (8.95, -.45, 2.95), 60, (.95, .93, .82), (.08, .08), (0, -.45, -1), 140)
        S.put('newsbox', (.9, -.5, .12), 0, col=(.5, .5, 1.2)); S.put('chair', (12.55, -.55, .12), 170); S.put('chair', (15.2, -.5, .12), 200); S.put('trashbag', (17.3, -.4, .12), 80, .9); S.put('trashbag', (17.55, -.9, .12), 200, .75); S.put('splitac', (18.0, 3.5, .6), 90); S.box('galv', (3, 3, H+.1), (4.6, 4.8, H+1.2), bev=.02); S.box('galv', (12, 3.4, H+.1), (13.4, 4.9, H+1.1), bev=.02); dish(S, (15, .8, H+.75), 30)
        for i, x in enumerate(np.linspace(1.4, 16.6, 7)): S.box('dconc', (x-.9, -2.4, -.05), (x+.9, -2.22, .13), bev=.03, skip='d', rot=(0, 0, R.gauss(0, 3)))
def package(S):
    """Northside Package: painted block, bars on everything, neon still on at 2 AM"""
    with S.at('pkg', 'hood', 1.1), S.xf((36, 6, ground(35, 0)), -90):   # local front -y => west ; x 0..12 => world y 6..-6
        W, D, H = 12, 9, 3.7; S.box('cmu_white', (0, 0, -.2), (W, D, .95), skip='ud'); S.box('stucco_grn', (0, 0, .95), (W, D, H), skip='ud'); S.collide((0, 0, 0), (W, D, 5)); S.box('stucco_grn', (0, -.0, H), (W, .25, H+.9), skip='d'); S.box('metal_gray', (-.04, -.05, H+.9), (W+.04, .3, H+.95)); S.box('roofgravel', (0, .25, H), (W, D, H+.08), skip='d', dens=.3)
        S.box('walk', (-.3, -1.5, -.2), (W+.3, 0, .14), bev=.02, skip='dn'); S.collide((-.3, -1.5, -.2), (W+.3, 0, .14), surf='concrete'); S.panel('sg_package', (5.6, 0, H+.35), 5.8, .95, 's', .02, t=.06, emis=True); S.light('S', 'AREA', (5.6, -.4, H+.35), 22, (.95, .92, .8), (5.6, .8), (0, -1, -.35))
        window(S, (2.4, 0, 1.75), 2.5, 1.5, 's', cur=1, frame='alu', bars=True, sill=False); window(S, (9.2, 0, 1.75), 2.7, 1.5, 's', cur=2, frame='alu', bars=True, sill=False); fdoor(S, (5.6, 0, .14), 's', mat='metal_dark', screen=True); S.box('metal_dark', (5.1, -.1, .16), (6.1, -.08, .2)); [S.box('metal_dark', (5.12+i*.12, -.1, .16), (5.135+i*.12, -.085, 2.15), dens=.2) for i in range(9)]
        def neon(m, txt, x, z, h, g=.28):   # single-stroke tube lettering
            for ch in txt:
                for st in STROKE.get(ch, ()):
                    with S.at(dens=.3): S.tube(m, [(x+px*h*.6, -.045, z+pz*h) for px, pz in st], .0085, 6)
                x += h*(.6+g)
        neon('neon_r', 'COLD', 1.35, 1.98, .30); neon('neon_b', 'BEER', 1.35, 1.52, .30); neon('neon_b', 'OPEN', 7.98, 1.74, .22, .22)
        with S.at(dens=.3): S.tube('neon_r', [(8.4+math.cos(t)*.56, -.045, 1.85+math.sin(t)*.27) for t in np.linspace(0, 6.28, 26)], .009, 6)
        S.light('S', 'AREA', (2.3, -.25, 1.8), 1.6, (.75, .25, .55), (1.8, .4), (0, -1, -.4)); S.light('S', 'AREA', (8.4, -.25, 1.85), 1.6, (1.0, .15, .2), (.9, .5), (0, -1, -.4))
        for k, x, z, w_ in (('ad_beer1', 10.0, 1.6, .55), ('ad_beer2', 9.3, 1.45, .5), ('ad_lotto', 2.6, 1.3, .8), ('noloiter', 4.6, 1.7, .4), ('camera', 6.75, 1.75, .32), ('u21', 6.75, 1.4, .28), ('sg_tire', 0, 0, 0)):
            if w_: S.panel(k, (x, -.0 if k in ('noloiter', 'camera', 'u21') else -.034, z), w_, face='s', off=.004)
        S.put('seclight', (11.5, 0, 3.2), 0); S.light('S', 'SPOT', (11.5, -.45, 3.2), 110, (.88, .94, 1.0), (.08, .08), (-.2, -.6, -1), 140); S.put('camera2', (.4, -.1, 3.1), 200); S.put('icebox', (11.0, -.55, .14), 0, .95, col=(1, .8, 1.5)); S.put('trashcan', (4.2, -.45, .14), 0, col=(.5, .5, .9)); S.put('powerbox', (0, 4, 1.2), -90); S.put('splitac', (12, 5, 2.4), 90)
        S.plain('graffiti', (0, 6.2, 1.35), 2.8, 1.6, 'w', (.5, .5, 1, 1), off=.006); S.box('metal_brown', (13.0, 3.0, 0), (14.8, 4.4, 1.3), bev=.02, col=True); S.box('plastic_black', (12.95, 2.95, 1.3), (14.85, 4.45, 1.36), bev=.02); [S.put('trashbag', (12.7+i*.5, 2.4+R.uniform(-.2, .2), 0), i*80, .85) for i in range(3)]
        for i in range(4): S.box('dconc', (1.2+i*2.8-.0, -1.95, -.05), (3.0+i*2.8, -1.77, .13), bev=.03, skip='d', rot=(0, 0, R.gauss(0, 3)))
def lots(S):
    # south side houses
    house(S, 's1', 15, -28.2, 180, 9.2, 8.4, 'siding_blu', [dict(x=-2.9, cur=1, w=1.3), dict(x=3.0, cur=0, lit='tv', w=1.3, ac=True), dict(f='w', x=3, cur=2, bars=True), dict(f='e', x=3, cur=3), dict(f='e', x=6, cur=1, lit=1, w=.7, h=.7, z=1.7)], porch=dict(a=-1.4, b=1.4, d=1.7, floor='dconc', posts=2, roof='corr'), door=dict(x=.2, light=-1), roofk=dict(mat='shingle'), zf=.36)
    house(S, 's2', 31, -28.6, 180, 9.8, 8.8, 'stucco_yel', [dict(x=-3.1, cur=3, w=1.5, bars=True), dict(x=3.1, cur=0, w=1.4, bars=True, lit=1), dict(f='w', x=2.4, cur=1, bars=True, ac=True), dict(f='e', x=4, cur=2, bars=True)], porch=dict(a=-2.0, b=2.2, d=1.8, floor='dconc', posts=3, post='metal_white', roof='corrust'), door=dict(x=0, light=20, mat='metal_white'), zf=.3, roofk=dict(mat='shingle2', pitch=18))
    house(S, 's3', 47, -28.4, 180, 8.8, 8.2, 'siding_grn', [dict(x=-2.8, cur=2), dict(x=2.8, cur=1), dict(f='w', x=3, cur=3)], porch=dict(a=-3.9, b=3.9, d=2.0, posts=4, rail=True), door=dict(x=0, light=-1), roofk=dict(pitch=25))
    house(S, 'e1', 36.4, 18.6, -90, 9.2, 8.4, 'siding_pnk', [dict(x=-2.8, cur=0, ac=True), dict(x=3.0, cur=1, w=1.4, lit=1), dict(f='w', x=3, cur=3), dict(f='e', x=3, cur=2, bars=True)], porch=dict(a=-1.8, b=1.8, d=1.8, posts=3, rail=True), door=dict(x=0, light=16), roofk=dict(mat='shingle'))
    house(S, 'n1', -5, 30.5, 0, 9.5, 8, 'siding_raw', [dict(x=-2.8, cur=1, w=.9), dict(x=2.6, cur=2, w=1.2, lit='tv'), dict(x=.9+.0, cur=0, w=.6, h=.7, z=1.7)], door=dict(x=-.8, light=8, screen=True), roofk=dict(mat='corrust', pitch=16)); house(S, 'n1', -27, 31, 0, 9, 8, 'stucco_wht', [dict(x=-2.4, cur=0), dict(x=2.4, cur=3, ac=True)], door=dict(x=0, light=-1), roofk=dict(mat='shingle2')); house(S, 'n1', 12, 31.5, 0, 8.4, 7.6, 'siding_wht', [dict(x=-2.2, cur=3, lit=1), dict(x=2.3, cur=0)], door=dict(x=0, light=-1), roofk=dict(mat='shingle')); house(S, 'n1', 43, 31, 0, 9, 8, 'siding_old', [dict(x=-2.5, board=True), dict(x=2.5, cur=2)], door=dict(x=0), roofk=dict(mat='corrust', pitch=18))
    chain = S.tags['chain']
    with S.at('s1', 'hood', .8):
        for x, b in ((13.2, False), (28.6, True), (45.3, False)): mailbox(S, x, -22.75, 0, b)
        mailbox(S, 29.0, 14.2, 90); dish(S, (18.6, -28.6, 3.05), 200); dish(S, (27.6, -29.2, 2.9), 160); S.put('chair', (14.1, -27.3, .33+ground(15, -28)), 10); S.put('trashcan', (19.9, -27.6, ground(20, -27)), 0, col=(.5, .5, .9)); S.put('planter', (33.4, -26.2, ground(33, -26)), 5); S.put('hosereel', (26.05, -31, 1.0), 90) if 0 else None; S.put('cement', (9.6, -27.4, ground(9.6, -27)+.02), 30)
        S.box('walk', (20.6, -28, -.1), (23.3, -22.3, .05), skip='d', dens=.5); S.box('walk', (36.6, -29, -.1), (39.4, -22.3, .05), skip='d', dens=.5)
        for i in range(8): S.box('dconc', (14.4, -26.2+i*.5-.2, -.03), (15.3, -26.2+i*.5+.23, ground(15, -25)+.03), bev=.015, skip='d', rot=(0, 0, R.gauss(0, 3)))
        # vacant lot: slab of a demolished house, for-sale sign, tyre pile, dumped sofa
        S.box('slab', (-23.6, -37, -.1), (-16.2, -29.5, .2), bev=.02, skip='d'); S.collide((-23.6, -37, -.1), (-16.2, -29.5, .2), surf='concrete'); [S.cyl('galv', (x, y, .1), (x, y, .1+h), .04, 8) for x, y, h in ((-18, -31, .35), (-17.6, -31.2, .2), (-21.4, -33.5, .3))]
        for x in (-20.7, -19.1): S.box('woodraw', (x-.045, -24.05, -.1), (x+.045, -23.96, 1.75))
        S.panel('forsale', (-19.9, -23.94, 1.3), 1.6, face='n', off=.0, t=.02, roll=-3); S.panel('notrespass', (-19.9, -23.9, .72), .5, face='n', off=.02, roll=2)
        for i, (x, y, z, r) in enumerate(((-15.2, -31.2, .09, 0), (-15.15, -31.15, .255, 40), (-14.7, -30.7, .09, 20), (-15.6, -30.6, .3, 0))): S.put('tyre', (x, y, z+ground(x, y)), rot=((75, 0, 40) if i == 3 else (0, 0, r)))
        with S.xf((-17.6, -28.0, ground(-17, -28)), 14): S.box('laminate', (-.95, -.4, .1), (.95, .4, .42), bev=.05); S.box('stucco_grn', (-.93, -.38, .4), (0, .36, .55), bev=.05); S.box('stucco_grn', (.02, -.35, .36), (.93, .4, .5), bev=.05, rot=(0, 7, 0)); S.box('laminate', (-.95, .25, .3), (.95, .48, .85), bev=.06); S.box('laminate', (-1.08, -.42, .1), (-.9, .45, .62), bev=.05); S.box('laminate', (.9, -.42, .1), (1.08, .45, .62), bev=.05); S.collide((-1.1, -.45, 0), (1.1, .5, .8))
        S.put('trashbags2', (-16.0, -27.2, ground(-16, -27)), 20, 1.1); S.put('trashbags2', (-24.6, -24.4, ground(-24.6, -24.4)), 110); S.put('branches', (-21.8, -26.6, ground(-21, -26)), 40, 1.2); S.put('cart', (-22.3, -25.2, ground(-22, -25)+.32), rot=(0, 88, 25))
        S.box('dirty', (38.5, 9.8, -.05), (29, 12.4, .055), skip='d', dens=.4)
    with S.at('s1', 'hood', .4):
        chain((-24.9, -40), (-24.9, -22.7), 1.8, gap=(4,), bend={2: .3, 3: .45}); chain((9.6, -28), (9.6, -40), 1.8); chain((23.8, -23), (23.8, -38), 1.3, bend={3: .25}); chain((40.6, -23), (40.6, -38), 1.3); chain((29.2, 9.6), (48, 9.6), 1.8, gap=(5,)); chain((-24, 28.0), (18, 28.0), 1.5, gap=(3, 9), bend={8: .3})
    for lo, hi in (((-25, -40, 0), (-24.8, -30, 1.9)), ((-25, -27.5, 0), (-24.8, -22.7, 1.9)), ((9.5, -40, 0), (9.7, -28, 1.9)), ((23.7, -38, 0), (23.9, -23, 1.4)), ((40.5, -38, 0), (40.7, -23, 1.4)), ((29.2, 9.5, 0), (42, 9.7, 1.9))): S.collide(lo, hi)
def utilities(S):
    P = {}
    P[-50] = pole(S, -50, -23.0, lamp=('sodium', 0, 0), lean=(0, 1)); P[-20] = pole(S, -20, -22.95, lamp=('sodium', 1, 330), xf=True, lean=(.6, -.8)); P[12] = pole(S, 12, -23.05, lamp=('sodium', 1, 105), arms=2, lean=(-1.2, .5)); P[44] = pole(S, 44, -22.9, lamp=('led', 1, 430), xf=True); P[78] = pole(S, 78, -23, lamp=('sodium', 1, 260)); P[-84] = pole(S, -84, -23, lamp=('sodium', 1, 300)); P[112] = pole(S, 112, -23); P[-118] = pole(S, -118, -23)
    k = sorted(P); [wires(S, P[a], P[b], .5+(b-a)/60) for a, b in zip(k, k[1:])]
    e1 = pole(S, 28.7, 10.5, 9.5, lamp=('sodium', 1, 190), yaw=90, lean=(0, 1.0)); e2 = pole(S, 28.8, 34, 9.5, lamp=('sodium', 1, 220), yaw=90); wires(S, e1, e2, .5)
    with S.at('wires', None):
        def drop(a, b, d=.35, r=.012): S.tube('rubber', sag(a, b, d, 12), r, 3, dens=.1)
        for a, b in ((P[-20][1], (-8.6, 14.0, 4.95)), (P[12][1], (13.2, -29, 4.4)), (P[12][2], (4.0, 4.1, 4.4)), (P[-20][2], (-26, -3, 3.9)), (P[44][1], (36.4, -2, 4.6)), (P[44][2], (33.2, -29.4, 3.9)), (P[-50][1], (-43, -32.5, 6.2)), (P[-20][1], (-27, -31.6, 6.1)), (e1[1], (36.5, 16.5, 3.8)), (e1[2], (10.0, 11.3, 4.6)), (P[-20][1], (-1, -29, 4.3))): drop(a, b)
        drop(P[12][1], e1[1], .7); 
        # guy wire + yellow guard; pair of shoes over the line
        S.tube('galv', [(-20.2, -23, 8.2), (-24.6, -24.2, .05)], .008, 4); a = P[-20][1]; b = P[12][1]; m = sag(a, b, .9, 13)[5]; [S.tube('plastic_white', [m, m+V(.03*q, .02, -.25), m+V(.06*q, .03, -.42)], .003, 3) for q in (-1, 1)]; [S.box('plastic_red', m+V(.06*q-.05, -.03, -.52), m+V(.06*q+.16, .06, -.42), bev=.03) for q in (-1, 1)]
    with S.at('poles', 'hood', .5): S.cyl('plastic_yellow', (-24.1, -24.07, .35), (-22.9, -23.74, 2.4), .035, 8); S.panel('fly_cat', (-20, -23.12, 1.6), .22, face='n', off=.36) if 0 else None
    for x, k, z, r in ((-20, 'fly_cat', 1.62, 4), (-20, 'bandit', 2.35, -3), (12, 'fly_room', 1.55, -5), (12, 'fly_fish', 1.86, 3), (44, 'bandit', 2.2, 5)):   # stapled flyers wrap the pole
        with S.at('poles', 'hood', 1.5): w = .22 if k != 'bandit' else .42; S.panel(k, (x, -22.95+.165+(.06 if k == 'bandit' else 0), z), w, face='n', off=.0, roll=r)
def trees(S):
    oak(S, -22.6, 3.2, 10, 6.0, 3, .9, 170); oak(S, -40.5, -9.4, 9, 5.5, 5, .8, 150); oak(S, 21.6, -33, 11, 6.5, 8, .8, 170); oak(S, 41.5, 13.6, 9, 5.5, 11, .6, 140); oak(S, -14.2, -36, 10, 6, 14, 1, 150); oak(S, 2.0, 27.0, 9, 5, 15, .7, 130) ; oak(S, 33, 27.6, 8, 5, 21, .5, 120)
    for i, (x, y, h) in enumerate(((-15.8, 27.8, 18), (-19.6, 29.0, 15), (-11.0, 28.6, 16), (17.6, 28.8, 17), (-34.5, 12, 17), (-32.8, 14.6, 14), (51, 8, 18), (53, 11, 15), (8.4, -38.5, 17), (-26, 14.8, 16), (38.6, -38.0, 18), (26, -37.5, 15), (-47, 13, 17), (56, -26, 16))): pine(S, x, y, h, 30+i)
    palm(S, 14.6, -10.6, 'palmA', .8, 20); palm(S, -17.0, -10.4, 'palmA', .66, 140); palm(S, 30.4, -11.4, 'palmB', .62, 60); palm(S, -24.0, -21.9-2.2, 'palmB', .7, 200); palm(S, -45.6, -29.8, 'palmA', .72, 80); palm(S, 25.4, -25.6, 'palmA', .75, 300); palm(S, 9.0, -30+3.2, 'palmC', .9, 0) if 0 else None; palm(S, 52, -23.9, 'palmB', .75, 10); palm(S, -57, -9.8, 'palmA', .9, 40)
    for x, y, k, yw, s in ((-24.7, -1.2, 'shrubA', 0, .62), (-18.9, 7.5, 'shrubA', 40, .9), (-18.95, 10.2, 'shrubB', 90, .8), (-18.9, 13.6, 'shrubC', 10, .9), (13.4, 17.6, 'shrubA', 200, .95), (10.4, 18.6, 'shrubB', 20, .85), (17.6, 18.8, 'shrubC', 80, 1), (-9.5, 18.9, 'shrubA', 70, .8), (-2.5, 18.8, 'shrubC', 170, .9), (3.8, 19.3, 'shrubB', 300, .7), (-33.2, -5.2, 'shrubB', 0, .6), (-25.6, -4.4, 'shrubC', 60, .7), (20.2, -26.4, 'shrubA', 0, .7), (10.8, -27.4, 'shrubB', 80, .7), (35.4, -27.0, 'shrubC', 0, .8), (-22.5, -30, 'shrubB', 45, .8), (-18.7, -26, 'shrubC', 200, .7), (30.6, 21, 'shrubA', 100, .8), (31.2, 15.2, 'shrubB', 0, .6), (47, 8.4, 'shrubA', 30, .9), (17.2, -10.6, 'bush1', 0, 1.3), (16.2, -9.4, 'bush1', 90, 1.2), (17.9, -9.2, 'nettle', 0, 1.2), (15.7, -10.2, 'bush1', 200, 1.1)): shrub(S, x, y, k, yw, s)
    # ragged edges: along fences, walls, curb strips and the canal lip
    grass(S, -18.45, -10, -17.6, 17, 210); grass(S, -17.5, 18.4, 19, 20.3, 420, h=(.2, .55), keys=('tuft', 'weed', 'blade0', 'blade1', 'blade4', 'blade5', 'seed0', 'seed1', 'weed')); grass(S, 18.7, -11, 19.3, 18, 150); grass(S, 14.2, -11.3, 18.8, -8.8, 200, h=(.12, .4)); grass(S, -6.3, -11.55, 5.4, -11.2, 70); grass(S, -18, -11.5, -14.2, -9, 90)
    grass(S, -34, -11, -19.2, -6.4, 480); grass(S, -24, -6, -19, 12, 300, h=(.15, .5)); grass(S, -60, -11, -38, -5, 380); grass(S, -34, 5.6, -20, 19.5, 380, h=(.2, .55)); grass(S, -72, 26, 72, 29.5, 520, h=(.25, .7)); grass(S, -24.6, -39, -13.8, -22.8, 620, h=(.2, .75), keys=('tuft', 'weed', 'blade0', 'blade1', 'blade3', 'blade4', 'blade5', 'seed0', 'seed1', 'seed2', 'weed')); grass(S, 9.8, -27.5, 23, -22.5, 330); grass(S, 24.2, -28, 40, -22.5, 330); grass(S, 41, -28, 56, -22.5, 260); grass(S, 29, 10, 36, 20, 260); grass(S, 27.5, -10.8, 29, 20, 130); grass(S, 50, -11, 66, 12, 260); grass(S, -47, -30.5, -45, -22.5, 60); grass(S, -72, -31, -47, -22.6, 260); grass(S, 56, -30, 72, -22.6, 160)
    # single weeds pushing through the lot's cracks and joints
    for x, y in [(R.uniform(-17.5, 18.5), 2.38+R.gauss(0, .03)) for _ in range(26)]+[(R.uniform(-9, 9), 14.05) for _ in range(16)]+[(-9.05, R.uniform(4, 14)) for _ in range(16)]+[(10.05, R.uniform(4, 14)) for _ in range(12)]+[(R.uniform(-17, 19), R.uniform(-11, 18)) for _ in range(120)]+[(R.uniform(-60, 60), -11.6) for _ in range(90)]+[(R.uniform(-60, 60), -13.12) for _ in range(70)]+[(R.uniform(-60, 60), -20.86) for _ in range(60)]:
        if -10 < x < 8 and -9.6 < y < 2.3 and R.random() < .7: continue
        if -8.9 < x < 9.9 and 4.1 < y < 13.9: continue
        k = R.choice(('weed', 'tuft', 'blade1', 'blade3', 'weed')); h = R.uniform(.05, .17); [card(S, (x, y, ground(x, y)-.006), h*rect(k)[1][4], h, k, R.uniform(0, 360), R.uniform(-25, 25), .01, zone='grass') for _ in range(2)]
        if R.random() < .16: S.put(R.choice(('weed1', 'weed2', 'weed3', 'dandelion1', 'dandelion2')), (x, y, ground(x, y)-.004), R.uniform(0, 360), R.uniform(.7, 1.1), far=16)
def cars(S):
    S.put('sedan_g', (-4.55, -.1, ground(-4.5, 0)+.0), 92, tint=(.20, .235, .21), col=(4.9, 1.8, 1.35)); S.put('pickup78', (13.3, 8.5, ground(13, 8.5)), 181, tint=(.30, .24, .16), col=(4.7, 1.85, 1.35)); S.put('wagon', (-36.2, -28.0, ground(-36, -28)), -91, tint=(.16, .20, .24), col=(5, 1.8, 1.35)); S.put('suv', (33.0, 2.9, ground(33, 3)), 178, tint=(.34, .33, .31), col=(4.2, 1.8, 1.5)); S.put('sedan_k', (-30.5, -28.1, ground(-30, -28)), 89, tint=(.30, .08, .06), col=(4.9, 1.8, 1.3)); S.put('coveredcar', (38.0, -26.6, ground(38, -26)+.03), 4, col=(1.8, 4.3, 1.35)); S.put('pickup85', (-35.0, -2.6, ground(-35, -2.6)+.03), -92, tint=(.33, .32, .28), col=(4.6, 1.9, 1.5)); S.put('sedan_g', (22, -25.6, ground(22, -25)+.05), -88, tint=(.33, .28, .20), col=(4.9, 1.8, 1.3)); S.put('wagon', (-9.0, -25.6, ground(-9, -25)), -90, tint=(.23, .19, .15), col=(5, 1.8, 1.35))
    S.put('cart', (17.9, 13.2, ground(17.9, 13.2)), 65, dyn='cart1'); S.put('cart', (10.75, 13.15, ground(10.7, 13)), -80, dyn='cart2'); S.put('cart', (-17.4, 5.0, ground(-17, 5)+.33), rot=(0, 86, 60))
def distant(S):
    with S.at('far', None):
        for x0, x1 in ((72, 170), (-170, -72)): S.quad('asph', (x0, -20.7, 0), (x1, -20.7, 0), (x1, -13.3, 0), (x0, -13.3, 0)); S.quad('grassy', (x0, -13.3, .06), (x1, -13.3, .06), (x1, 46, .06), (x0, 46, .06)); S.quad('grassy', (x0, -54, .06), (x1, -54, .06), (x1, -20.7, .06), (x0, -20.7, .06)); [S.quad('paint_yellow', (x0, -17+q-.05, .012), (x1, -17+q-.05, .012), (x1, -17+q+.05, .012), (x0, -17+q+.05, .012)) for q in (-.13, .13)]
        S.quad('grassy', (-170, 46, .05), (170, 46, .05), (170, 95, .05), (-170, 95, .05)); S.quad('grassy', (-170, -110, .05), (170, -110, .05), (170, -54, .05), (-170, -54, .05)); S.quad('asph', (20.8, 46, .06), (27.2, 46, .06), (27.2, 95, .06), (20.8, 95, .06))
        # rows of plain neighbours fading into haze
        for x, y, w, d, m, r_ in ((-66, -34, 11, 8, 'siding_wht', 'shingle'), (-88, -33, 10, 8, 'siding_blu', 'shingle2'), (-110, -34, 12, 8, 'stucco_yel', 'shingle'), (66, -34, 10, 8, 'siding_wht', 'shingle2'), (86, -34, 11, 8, 'stucco_wht', 'shingle'), (106, -34, 10, 8, 'siding_grn', 'shingle'), (-70, -2, 10, 8, 'stucco_wht', 'shingle'), (-92, -1, 11, 8, 'siding_grn', 'shingle2'), (-116, 0, 10, 8, 'siding_wht', 'shingle'), (70, 0, 12, 9, 'stucco_yel', 'shingle'), (92, 2, 10, 8, 'siding_blu', 'shingle'), (-52, 34, 10, 8, 'siding_wht', 'shingle2'), (62, 34, 10, 8, 'stucco_pink', 'shingle'), (12, 60, 10, 8, 'siding_blu', 'shingle'), (40, 62, 11, 8, 'siding_wht', 'shingle2'), (-20, 62, 11, 8, 'siding_yel', 'shingle')):
            f = 1 if y < -20 else -1
            with S.xf((x, y+(d/2*f), .05), 180 if f > 0 else 0):
                S.box(m, (-w/2, 0, 0), (w/2, d, 3.0), skip='ud'); roof(S, w, d, 3.0, mat=r_, gmat=m, over=.4); u = R.random()
                for i, q in enumerate((-w*.3, w*.28)): S.quad('curtains_lit' if (u < .3 and i == 0) else ('curtains_tv' if u > .85 and i else 'curtains'), (q-.55, -.01, .95), (q+.55, -.01, .95), (q+.55, -.01, 2.2), (q-.55, -.01, 2.2), uv=CUR[R.randrange(4)])
                S.box('wood', (-.45, -.02, .1), (.45, 0, 2.1), skip='n')
                if R.random() < .4: S.box('bulb', (.7, -.12, 1.95), (.78, -.04, 2.08))
        # Tire King's lit pylon three blocks east, radio mast, billboard
        S.box('metal_dark', (117.6, -28.6, 0), (118, -28.2, 9)); S.box('metal_dark', (120.4, -28.6, 0), (120.8, -28.2, 9)); S.panel('sg_tire', (119.2, -28.8, 11.0), 7.5, 3.2, 'w', 0, emis=True) if 0 else None
        with S.xf((112, -29.5, 11), -90+22): S.box('metal_dark', (-3.8, .0, -1.7), (3.8, .5, 1.7)); S.panel('sg_tire', (0, -.01, 0), 7.4, 3.2, 's', .0, emis=True)
        S.box('metal_dark', (111.6, -29.6, 0), (112.2, -29.1, 9.5))
        for i in range(3):
            a, b = [V(-58+math.cos(t+i*2.09)*r, 118+math.sin(t+i*2.09)*r, z) for t, r, z in ((0, 3.2, 0), (0, .5, 62))]; S.tube('metal_dark', [a, b], .09, 4)
        for z in range(4, 60, 5): r = 3.2-(2.7*z/62); p = [V(-58+math.cos(q*2.09)*r, 118+math.sin(q*2.09)*r, z) for q in range(4)]; r2 = 3.2-(2.7*(z+5)/62); p2 = [V(-58+math.cos(q*2.09)*r2, 118+math.sin(q*2.09)*r2, z+5) for q in range(4)]; [S.tube('metal_dark', [p[q], p[q+1]], .05, 3) for q in range(3)]; [S.tube('metal_dark', [p[q], p2[q+1]], .04, 3) for q in range(3)]
    for i, z in enumerate((62.4, 41, 21)):
        with S.at('far', None), S.node(f'beacon{i}', (-58, 118, z), kind='beacon', i=i): S.box('glowred', (-58.35, 117.65, z-.35), (-57.65, 118.35, z+.35))
    with S.at('far', 'hood', .35):   # back of a billboard lit from below, over the package store
        with S.xf((54, -8.5, 0), -60): S.cyl('rust', (-2, .3, -.2), (-2, .3, 6), .16, 10); S.cyl('rust', (2, .3, -.2), (2, .3, 6), .16, 10); S.box('metal_dark', (-3.7, -.05, 5.2), (3.7, .15, 8.9)); S.panel('billboard', (0, -.05, 7.05), 7.2, 3.5, 's', .01, dens=2); S.box('metal_gray', (-2.6, -1.3, 4.98), (2.6, -1.2, 5.06)); S.light('S', 'AREA', (0, -1.4, 5.05), 60, (1, .93, .78), (4.6, .15), (0, .75, 1))
    # tree line silhouettes
    r = random.Random(9)
    for i in range(210):
        q = r.random(); x, y = (r.uniform(-150, 150), r.uniform(46, 62)) if q < .5 else ((r.uniform(-150, 150), r.uniform(-62, -44)) if q < .85 else (r.choice((-1, 1))*r.uniform(74, 130), r.uniform(12, 44)))
        if 17 < x < 31 and y > 40: continue
        s = r.uniform(5, 11); k = 'needles' if r.random() < .3 else 'oakspray'; [card(S, (x+r.uniform(-1, 1), y+r.uniform(-1, 1), r.uniform(-.5, 1.5)+j*s*.35), s*1.2, s*.8, k, r.uniform(-30, 30)+(0 if q < .85 else 90), 0, .03, zone='treeline', n=V(0, -.3, .9)) for j in range(3)]
