"""Authors the villa: architecture, built-ins, furniture placement, lights, colliders, interactive parts.
Produces work/house_geo.pkl (consumed by bake.py)."""
import sys, os, math, json, pickle
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from hiu import *

W = sys.argv[1]
np.random.seed(11)
A = Atlas(2048); B = Builder(A)
UP, T = 3.6, .1                                  # upper floor level, half wall thickness
#        name: x0 z0 x1 z1 floor height  wall floor ceiling
R = {
 'foyer':(11,0,19,6,0,3.2,'wall','marble_floor'), 'hallw':(8,3.2,11,6,0,3.2,'wall','marble_floor'), 'powder':(8,0,11,3.2,0,3.0,'marble_grey','marble_grey'),
 'living':(8,6,20,15,0,6.5,'wall','marble_floor'), 'dining':(0,4,8,9.5,0,3.2,'wall_warm','marble_floor'), 'kitchen':(0,9.5,8,15,0,3.2,'wall','marble_floor'),
 'laundry':(0,0,8,4,0,3.0,'wall','tile_grey'), 'garage':(-7,0,0,8,0,3.2,'concrete','garage_floor'), 'office':(19,0,27,4,0,3.2,'wall_green','oak_floor'),
 'spa':(27,0,35,4,0,3.0,'travertine','travertine'), 'halle':(19,4,35,6,0,3.2,'wall','marble_floor'), 'library':(20,6,27,15,0,3.2,'wall_blue','parquet'),
 'theater':(27,6,35,15,0,3.2,'wall_dark','carpet_dark'), 'pool':(35,0,47,15,0,4.2,'wall','travertine'),
 'gallery':(8,2.6,20,6,UP,2.9,'wall','oak_floor'), 'uhallw':(5,0,8,6,UP,2.9,'wall','oak_floor'), 'mbath':(0,0,5,6,UP,2.9,'marble_white','marble_grey'),
 'bedA':(0,6,8,15,UP,2.9,'wall_warm','oak_floor'), 'uhalle':(20,3.6,35,6,UP,2.9,'wall','oak_floor'), 'bedB':(20,6,26,15,UP,2.9,'wall_blue','carpet'),
 'closB':(26,10,28.6,15,UP,2.7,'wall','oak_floor'), 'closC':(26,6,28.6,10,UP,2.7,'wall','oak_floor'), 'bedC':(28.6,6,35,15,UP,2.9,'wall_dark','oak_floor'),
 'bathB':(20,0,27,3.6,UP,2.9,'tile_white','terrazzo'),
}
BOX = {n: (r[0], r[1], r[2], r[3], r[4], r[4] + r[5]) for n, r in R.items()}
# openings: axis of the wall normal, wall coordinate, along0, along1, y0, y1, type, only-this-room or None
O = []
def op(ax, c, a0, a1, y0, y1, ty, only=None, **k): O.append(dict(ax=ax, c=c, a0=a0, a1=a1, y0=y0, y1=y1, ty=ty, only=only, **k))
DOORS = []
def door(id, ax, c, mid, side, y=0, w=.95, h=2.25, style='walnut', only=None, portal=None, hinge=1, label=None, swing=1.75):
    """side: +1 when the room the leaf swings into lies on the positive side of the wall."""
    op(ax, c, mid - w / 2, mid + w / 2, y, y + h, 'portal' if portal else 'door', only, id=id)
    DOORS.append(dict(id=id, ax=ax, c=c, mid=mid, side=side, y=y, w=w, h=h, style=style, portal=portal, hinge=hinge, label=label, swing=swing, room=only))
# -- portals
door('city', 'z', 0, 15, 1, w=1.25, h=2.6, style='front', only='foyer', portal='city', label='Front door')
door('forest', 'x', 8, 1.35, 1, w=.8, h=2.1, style='white', only='powder', portal='rainforest', label='Linen cupboard')
door('garden', 'z', 0, 1.6, 1, w=.75, h=1.95, style='white', only='laundry', portal='garden', label='Utility cupboard')
door('galley', 'x', 0, 12.1, 1, w=.9, h=2.25, style='walnut', only='kitchen', portal='space', label='Pantry')
door('ocean', 'x', 20, 13.95, -1, w=.95, only='living', portal='ocean', label='Coat room')
door('desert', 'z', 2.6, 11, 1, y=UP, only='gallery', portal='desert', label='Hall cupboard')
door('inverted', 'z', 2.6, 17, 1, y=UP, only='gallery', portal='inverted', label='Attic stairs')
door('beach', 'x', 0, 9.2, 1, y=UP, only='bedA', portal='beach', label='Dressing room')
door('snow', 'z', 15, 27.3, -1, y=UP, w=.9, h=2.15, style='white', only='closB', portal='snow', label='Back of the closet')
door('space', 'x', 35, 9.6, -1, y=UP, only='bedC', portal='space', label='Ensuite')
door('cabin', 'z', 3.6, 28.2, 1, y=UP, only='uhalle', portal='snow', label='Storage')
# -- ordinary doors
door('d_powder', 'x', 11, 1.7, -1, w=.85, only=None, label='Bathroom', hinge=-1)
door('d_laundry', 'z', 4, 1.6, 1, w=.9, label='Laundry')
door('d_garage', 'x', 0, 2.6, -1, w=.95, style='white', label='Garage')
door('d_office', 'z', 4, 21.2, -1, label='Office')
door('d_spa', 'z', 4, 33.4, -1, label='Spa bath')
door('d_library', 'z', 6, 23.5, 1, w=1.0, label='Library')
door('d_theater', 'z', 6, 28.4, 1, w=1.0, label='Home theater')
door('d_pool', 'x', 35, 5, 1, w=1.1, h=2.4, style='glass', label='Pool')
door('d_bedA', 'z', 6, 7.0, 1, y=UP, label='Primary bedroom')
door('d_mbathA', 'z', 6, 1.4, -1, y=UP, label='Primary bath')
door('d_mbath', 'x', 5, 1.2, -1, y=UP, w=.85, label='Primary bath')
door('d_bedB', 'z', 6, 21.2, 1, y=UP, label='Bedroom')
door('d_bedC', 'z', 6, 30.2, 1, y=UP, label='Bedroom')
door('d_closB', 'x', 26, 12.4, 1, y=UP, w=.85, h=2.15, style='white', label='Walk-in closet')
door('d_closC', 'x', 28.6, 8, -1, y=UP, w=.85, h=2.15, style='white', label='Walk-in closet')
door('d_bathB', 'z', 3.6, 21.4, -1, y=UP, w=.85, label='Bathroom')
door('d_terr', 'z', 3.6, 32.6, 1, y=UP, w=1.1, h=2.4, style='glass', label='Roof terrace')
door('d_balA', 'z', 15, 6.6, -1, y=UP, w=1.1, h=2.4, style='glass', label='Balcony')
door('d_balB', 'z', 15, 21.2, -1, y=UP, w=1.1, h=2.4, style='glass', label='Balcony')
door('d_balC', 'z', 15, 33.6, -1, y=UP, w=1.1, h=2.4, style='glass', label='Balcony')
door('d_poolout', 'z', 15, 36.2, -1, w=1.1, h=2.4, style='glass', label='Garden')
door('d_kitout', 'z', 15, 1.2, -1, w=1.1, h=2.4, style='glass', label='Terrace')
# -- plain openings
op('z', 6, 11.6, 18.3, 0, 2.95, 'open'); op('x', 11, 3.6, 5.7, 0, 2.7, 'open'); op('x', 8, 4.3, 5.8, 0, 2.7, 'open')
op('x', 8, 6.6, 8.5, 0, 2.8, 'open'); op('x', 8, 11.7, 14.6, 0, 2.8, 'open'); op('z', 9.5, 3.9, 7.5, 0, 2.8, 'open'); op('x', 19, 4.25, 5.75, 0, 2.7, 'open')
op('z', 6, 8.1, 19.9, UP, UP + 2.9, 'open', 'living+gallery'); op('x', 8, 3.2, 5.6, UP, UP + 2.5, 'open'); op('x', 20, 3.8, 5.8, UP, UP + 2.5, 'open')
# -- glazing (type 'glass': framed panes with mullion spacing)
op('z', 15, 8.3, 13.2, 0, 6.3, 'glass', mull=1.63, tr=3.2); op('z', 15, 13.2, 15.2, 0, 3.2, 'open'); op('z', 15, 13.2, 15.2, 3.2, 6.3, 'glass', mull=2); op('z', 15, 15.2, 19.7, 0, 6.3, 'glass', mull=1.5, tr=3.2)
op('z', 15, 2.2, 7.6, 0, 3.0, 'glass', mull=1.8); op('x', 0, 8.3, 9.2, .9, 2.8, 'glass', mull=1)
op('z', 15, 20.4, 26.6, 0, 3.0, 'glass', mull=1.55); op('z', 0, 20.2, 25.8, .9, 2.8, 'glass', mull=1.9); op('z', 0, 28.2, 33.8, 1.9, 2.7, 'glass', mull=1.9); op('z', 0, 9, 10.2, 1.5, 2.6, 'frost', mull=2)
op('z', 0, 13.3, 13.9, .3, 2.6, 'glass', mull=2); op('z', 0, 16.1, 16.7, .3, 2.6, 'glass', mull=2)
op('z', 15, 37.2, 46.6, 0, 3.8, 'glass', mull=1.9); op('x', 47, .6, 14.6, 0, 3.8, 'glass', mull=2.0); op('z', 0, 37, 46.6, .9, 3.6, 'glass', mull=1.95); op('x', -7, 2, 6, 1.6, 2.6, 'glass', mull=2)
op('z', 15, .5, 5.7, UP, UP + 2.7, 'glass', mull=1.75); op('x', 0, 1, 5, UP + .9, UP + 2.5, 'frost', mull=2); op('z', 0, 5.6, 7.4, UP + .4, UP + 2.6, 'glass', mull=1)
op('z', 15, 22, 25.6, UP, UP + 2.7, 'glass', mull=1.8); op('z', 15, 29, 32.8, UP, UP + 2.7, 'glass', mull=1.9); op('z', 0, 21, 26, UP + 1.0, UP + 2.4, 'frost', mull=1.7)
op('z', 3.6, 29.4, 31.8, UP + .3, UP + 2.4, 'glass', mull=1.2)

COL, FLO, LIGHT, PLACE, PARTS, ITEMS, EXTRA = [], [], [], [], {}, [], {}
def col(x0, y0, z0, x1, y1, z1, ry=0): COL.append([round((x0 + x1) / 2, 3), round((y0 + y1) / 2, 3), round((z0 + z1) / 2, 3), round(abs(x1 - x0) / 2, 3), round(abs(y1 - y0) / 2, 3), round(abs(z1 - z0) / 2, 3), round(ry, 4)])
def room(n): B.room = n
def openings(n, ax, c):
    out = []
    for o in O:
        if o['ax'] != ax or abs(o['c'] - c) > 1e-6: continue
        if o['only'] and n not in o['only'].split('+'): continue
        out.append(o)
    return out
def cells(a0, a1, y0, y1, ops, extra=()):
    xs = sorted({a0, a1, *[min(max(v, a0), a1) for o in ops for v in (o['a0'], o['a1'])], *[v for v in extra if a0 < v < a1]}); ys = sorted({y0, y1, *[min(max(v, y0), y1) for o in ops for v in (o['y0'], o['y1'])]})
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            m, k = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
            if xs[i + 1] - xs[i] > 1e-5 and ys[j + 1] - ys[j] > 1e-5: yield xs[i], xs[i + 1], ys[j], ys[j + 1], any(o['a0'] < m < o['a1'] and o['y0'] < k < o['y1'] for o in ops)
FEATURE = {('living', 'x', 8): 'wall', ('foyer', 'x', 11): 'slats', ('bedA', 'z', 6): 'wall_warm', ('office', 'x', 19): 'walnut', ('theater', 'x', 27): 'velvet_dark', ('theater', 'x', 35): 'velvet_dark', ('pool', 'x', 35): 'stone_wall', ('dining', 'x', 0): 'wall_dark', ('mbath', 'z', 0): 'marble_black', ('bedC', 'x', 28.6): 'walnut_dark'}
def walls(n):
    x0, z0, x1, z1, y0, h, mat, fl = R[n]; y1 = y0 + h; room(n)
    for ax, c, a0, a1, sg in (('x', x0, z0, z1, 1), ('x', x1, z0, z1, -1), ('z', z0, x0, x1, 1), ('z', z1, x0, x1, -1)):
        ops = openings(n, ax, c); m = FEATURE.get((n, ax, c), mat); p = c + sg * T; lo, hi = a0 + T, a1 - T; ch = A.alloc(hi - lo, h)
        for u0, u1, v0, v1, hole in cells(lo, hi, y0, y1, ops):
            if hole: continue
            if ax == 'x': o, eu = ([p, v0, u1], [0, 0, u0 - u1]) if sg > 0 else ([p, v0, u0], [0, 0, u1 - u0])
            else: o, eu = ([u0, v0, p], [u1 - u0, 0, 0]) if sg > 0 else ([u1, v0, p], [u0 - u1, 0, 0])
            # chart coordinates always follow +along so neighbouring pieces stay continuous
            s = 1 if eu[0] + eu[2] > 0 else -1
            P = np.array([o, np.add(o, eu), np.add(np.add(o, eu), [0, v1 - v0, 0]), np.add(o, [0, v1 - v0, 0])]); al = P[:, 2] if ax == 'x' else P[:, 0]
            N = np.zeros((4, 3)); N[:, 0 if ax == 'x' else 2] = sg; g = ax == 'x' and m == 'slats'
            U = np.stack([al, P[:, 1]], -1); B.emit(m if m != 'slats' else 'walnut_dark', P, N, U, [0, 1, 2, 0, 2, 3], chart=ch, L=np.stack([al - lo, P[:, 1] - y0], -1), kind='L')
        # skirting
        if n not in ('spa', 'powder', 'garage', 'mbath', 'bathB'):
            for u0, u1, v0, v1, hole in cells(lo, hi, y0, y0 + .09, ops):
                if hole: continue
                k = [0, 0]; k[0], k[1] = (p, p + sg * .014); 
                (B.box('trim', (p, y0, u0), (k[1], y0 + .09, u1), .003, skip='-y' + ('-x' if sg > 0 else '+x')) if ax == 'x' else B.box('trim', (u0, y0, p), (u1, y0 + .09, k[1]), .003, skip='-y' + ('-z' if sg > 0 else '+z')))
        # collision: each room owns its half of the wall
        for u0, u1, v0, v1, hole in cells(a0, a1, y0, y1, [o for o in ops if o['ty'] in ('open', 'door', 'portal')]):
            if hole or v0 > y0 + 2.05: continue
            (col(c, v0, u0, p, v1, u1) if ax == 'x' else col(u0, v0, c, u1, v1, p))
def floor(n, holes=()):
    x0, z0, x1, z1, y0, h, mat, fl = R[n]; room(n); lo, hi = x0 + T, x1 - T; ch = A.alloc(x1 - x0, z1 - z0)
    for a0, a1, b0, b1, hole in cells(x0, x1, z0, z1, [dict(a0=q[0], a1=q[2], y0=q[1], y1=q[3]) for q in holes]):
        if hole: continue
        P = np.array([[a0, y0, b1], [a1, y0, b1], [a1, y0, b0], [a0, y0, b0]], float); B.emit(fl, P, [[0, 1, 0]] * 4, P[:, [0, 2]], [0, 1, 2, 0, 2, 3], chart=ch, L=P[:, [0, 2]] - [x0, z0], kind='L'); FLO.append([a0, b0, a1, b1, y0])
def ceiling(n, tray=None, mat='ceiling', sky=None):
    x0, z0, x1, z1, y0, h, *_ = R[n]; room(n); y = y0 + h; ch = A.alloc(x1 - x0, z1 - z0); hs = [q for q in (tray, sky) if q]
    for a0, a1, b0, b1, hole in cells(x0, x1, z0, z1, [dict(a0=q[0], a1=q[2], y0=q[1], y1=q[3]) for q in hs]):
        if hole: continue
        P = np.array([[a0, y, b0], [a1, y, b0], [a1, y, b1], [a0, y, b1]], float); B.emit(mat, P, [[0, -1, 0]] * 4, P[:, [0, 2]], [0, 1, 2, 0, 2, 3], chart=ch, L=P[:, [0, 2]] - [x0, z0], kind='L')
    if tray:
        a0, b0, a1, b1 = tray; t = y + .2; c2 = A.alloc(a1 - a0 + .3, b1 - b0 + .3); e = .15; P = np.array([[a0 - e, t, b0 - e], [a1 + e, t, b0 - e], [a1 + e, t, b1 + e], [a0 - e, t, b1 + e]], float)
        B.emit(mat, P, [[0, -1, 0]] * 4, P[:, [0, 2]], [0, 1, 2, 0, 2, 3], chart=c2, L=P[:, [0, 2]] - [a0 - e, b0 - e], kind='L')
        for o, eu in (([a0 - e, y + .06, b0 - e], [a1 - a0 + 2 * e, 0, 0]), ([a1 + e, y + .06, b1 + e], [a0 - a1 - 2 * e, 0, 0]), ([a0 - e, y + .06, b1 + e], [0, 0, b0 - b1 - 2 * e]), ([a1 + e, y + .06, b0 - e], [0, 0, b1 - b0 + 2 * e])): B.quad('emit_cove', o, eu, [0, .05, 0], kind='P'); B.quad('trim', np.add(o, [0, .05, 0]), eu, [0, .1, 0])
        for o, eu, d in (([a0 - e, y + .02, b1 + e], [a1 - a0 + 2 * e, 0, 0], [0, 0, -e]), ([a1 + e, y + .02, b0 - e], [a0 - a1 - 2 * e, 0, 0], [0, 0, e]), ([a0 - e, y + .02, b0 - e], [0, 0, b1 - b0 + 2 * e], [e, 0, 0]), ([a1 + e, y + .02, b1 + e], [0, 0, b0 - b1 - 2 * e], [-e, 0, 0])): B.quad('trim', o, eu, d)
        for o, eu in (([a0, y, b1], [a1 - a0, 0, 0]), ([a1, y, b0], [a0 - a1, 0, 0]), ([a0, y, b0], [0, 0, b1 - b0]), ([a1, y, b1], [0, 0, b0 - b1])): B.quad('trim', o, eu, [0, .02, 0])
        LIGHT.append(dict(k='cove', room=n, r=[a0 - e, b0 - e, a1 + e, b1 + e], y=y + .1, w=12 * (a1 - a0 + b1 - b0)))
for n in R: walls(n)
for n in R:
    if n not in ('pool',): floor(n)
POOL = (38, 3, 45.4, 12.2); floor('pool', [POOL])
for n, r in R.items():
    m = .85 if n not in ('powder', 'closB', 'closC', 'hallw', 'halle', 'uhalle') else .55
    if n == 'living': ceiling(n, (9.2, 7.2, 18.8, 13.8))
    elif n == 'theater': ceiling(n, (28, 7, 34, 14), 'wall_dark')
    elif n == 'pool': ceiling(n, None, 'slats', (38.4, 4, 45, 11.4))
    elif n in ('garage', 'laundry', 'closB', 'closC', 'powder', 'hallw'): ceiling(n)
    else: ceiling(n, (r[0] + m, r[1] + m, r[2] - m, r[3] - m))

# ---------------------------------------------------------------- glazing, reveals, thresholds
def face(mat, p, e, f, n, **k):
    e, f = np.asarray(e, float), np.asarray(f, float); B.quad(mat, p, *((e, f) if np.dot(np.cross(e, f), n) > 0 else (f, e)), **k)
def reveal(o, mat='trim', full=True):
    """Lines the inside of an opening across the wall thickness."""
    ax, c, a0, a1, y0, y1 = (o[k] for k in ('ax', 'c', 'a0', 'a1', 'y0', 'y1')); q = (lambda a, y, t: np.array([t, y, a], float)) if ax == 'x' else (lambda a, y, t: np.array([a, y, t], float)); D = q(0, 0, 2 * T)
    face(mat, q(a0, y0, c - T), q(0, y1 - y0, 0), D, q(1, 0, 0)); face(mat, q(a1, y0, c - T), q(0, y1 - y0, 0), D, q(-1, 0, 0)); face(mat, q(a0, y1, c - T), q(a1 - a0, 0, 0), D, (0, -1, 0))
    if full: face(mat, q(a0, y0, c - T), q(a1 - a0, 0, 0), D, (0, 1, 0))
def glazing(o):
    ax, c, a0, a1, y0, y1 = (o[k] for k in ('ax', 'c', 'a0', 'a1', 'y0', 'y1')); f, dp = .05, .06; mk = (lambda a, y, t: (t, y, a)) if ax == 'x' else (lambda a, y, t: (a, y, t))
    bar = lambda u0, v0, u1, v1: B.box('black_metal', mk(u0, v0, c - dp), mk(u1, v1, c + dp), .003, seg=1.2)
    bar(a0, y0, a0 + f, y1); bar(a1 - f, y0, a1, y1); bar(a0 + f, y0, a1 - f, y0 + f); bar(a0 + f, y1 - f, a1 - f, y1); n = max(1, round((a1 - a0) / o['mull']))
    for i in range(1, n): m = a0 + (a1 - a0) * i / n; bar(m - f / 2, y0 + f, m + f / 2, y1 - f)
    if o.get('tr'): bar(a0 + f, y0 + o['tr'] - f / 2, a1 - f, y0 + o['tr'] + f / 2)
    m = 'glass' if o['ty'] == 'glass' else 'glass_frost'; P = mk(a0 + f, y0 + f, c); Q = mk(a1 - f, y1 - f, c); d = np.subtract(Q, P); u = d * (0, 0, 1) if ax == 'x' else d * (1, 0, 0); B.quad(m, P, u, [0, d[1], 0], kind='P', seg=99)
    if y0 < 2.2 or True: col(*(mk(a0, y0, c - dp)), *(mk(a1, y1, c + dp)))
    if y0 % UP > .2 or y0 in (.3,): reveal(o, 'marble_white' if o['ty'] == 'glass' else 'trim')
    else: reveal(o, 'trim', False)
    out = -1 if (ax == 'z' and c < 7) or (ax == 'x' and c < 20) else 1; EXTRA.setdefault('skyports', []).append([ax, c + out * .25, a0, a1, y0, y1, -out])
def owner(o):
    for n, r in R.items():
        if o['only'] and n not in o['only'].split('+'): continue
        for ax, c, a0, a1 in (('x', r[0], r[1], r[3]), ('x', r[2], r[1], r[3]), ('z', r[1], r[0], r[2]), ('z', r[3], r[0], r[2])):
            if ax == o['ax'] and abs(c - o['c']) < 1e-6 and a0 - 1e-6 <= (o['a0'] + o['a1']) / 2 <= a1 and r[4] - .01 <= o['y0'] < r[4] + r[5]: return n
for o in O:
    room(owner(o))
    if o['ty'] in ('glass', 'frost'): glazing(o)
    elif o['ty'] == 'open' and 'living+' not in (o['only'] or ''): reveal(o, 'trim', False)
# slab edge between living and gallery
room('living'); B.box('trim', (8.1, 3.2, 5.9), (19.9, UP + .001, 6.12), .004)

# ---------------------------------------------------------------- doors
def door_kit(b, d, tag):
    """Geometry in door space: origin at threshold centre, portal plane z=0, room side +z."""
    w, h, st = d['w'], d['h'], d['style']; jm = 'black_metal' if st in ('front', 'glass') else 'trim' if st == 'white' else 'walnut'; t = .022; cw = .07; b.part = tag + ':frame'
    for s in (-1, 1): b.box(jm, (s * w / 2, 0, 0), (s * (w / 2 - t), h, .2), .002, grain='y')
    b.box(jm, (-w / 2, h - t, 0), (w / 2, h, .2), .002, grain='x')
    for z, zz in ((.2, .216), (0, -.016)):
        for s in (-1, 1): b.box(jm, (s * (w / 2 - .008), 0, z), (s * (w / 2 + cw), h + cw, zz), .004, grain='y')
        b.box(jm, (-w / 2 + .008, h - .008, z), (w / 2 - .008, h + cw, zz), .004, grain='x')
    b.box('steel' if st != 'front' else 'marble_black', (-w / 2, -.002, 0), (w / 2, .006, .2), .002)
    b.box('rubber', (-w / 2 + t, h - t - .012, .13), (w / 2 - t, h - t, .152), .001)
    for s in (-1, 1): b.box('rubber', (s * (w / 2 - t), 0, .13), (s * (w / 2 - t - .012), h - t, .152), .001)
    # leaf, built about the hinge at x=0
    b.part = tag + ':leaf'; hs = d['hinge']; L = w - 2 * t - .006; z0, z1 = .154, .198; X = lambda x: hs * x; H = h - t - .003; y0 = .008
    if st == 'glass':
        f = .09
        for x0, x1, a, c in ((0, f, y0, H), (L - f, L, y0, H), (f, L - f, y0, y0 + .14), (f, L - f, H - f, H)): b.box('black_metal', (X(x0), a, z0), (X(x1), c, z1), .003)
        b.quad('glass', (min(X(f), X(L - f)), y0 + .14, (z0 + z1) / 2), (L - 2 * f, 0, 0), (0, H - f - y0 - .14, 0), kind='P', seg=99)
    elif st == 'front':
        n = 9; g = .006; b.box('walnut_dark', (X(0), y0, z0 + .004), (X(L), H, z1 - .004), .002, grain='y')
        for i in range(n): a = L * i / n; b.box('walnut_dark', (X(a + g / 2), y0, z0), (X(a + L / n - g / 2), H, z1), .003, grain='y')
    elif st == 'white':
        b.box('lacquer', (X(0), y0, z0 + .008), (X(L), H, z1 - .008), .002)
        rs = ((0, .1, y0, H), (L - .1, L, y0, H), (.1, L - .1, y0, y0 + .2), (.1, L - .1, H * .42, H * .42 + .12), (.1, L - .1, H - .11, H))
        for a, c, e, f in rs: b.box('lacquer', (X(a), e, z0), (X(c), f, z1), .005)
    else:
        b.box('walnut', (X(0), y0, z0), (X(L), H, z1), .003, grain='y')
        for yy in (.52, 1.04, 1.56): 
            for z, zz in ((z1, z1 + .0012), (z0, z0 - .0012)): b.box('brass', (X(.004), yy * H / 2.2, z), (X(L - .004), yy * H / 2.2 + .006, zz), .0005, seg=2)
    hx, hy, hm = L - .065, 1.02, 'brass' if st == 'walnut' else 'black_metal' if st in ('glass', 'front') else 'steel'
    for z, sg in ((z1, 1), (z0, -1)):
        if st == 'front':
            if sg > 0: b.tube(hm, [(X(hx), .5, z), (X(hx), .5, z + .06), (X(hx), .55, z + .065), (X(hx), 1.75, z + .065), (X(hx), 1.8, z + .06), (X(hx), 1.8, z)], .013, 10)
            else: b.tube(hm, [(X(hx), .5, z), (X(hx), .5, z - .06), (X(hx), .55, z - .065), (X(hx), 1.75, z - .065), (X(hx), 1.8, z - .06), (X(hx), 1.8, z)], .013, 10)
            continue
        p = b.xf; t2 = np.linspace(0, 2 * math.pi, 21); ring = lambda r, zz: np.stack([X(hx) + r * np.cos(t2), hy + r * np.sin(t2), np.full(21, zz)], -1)
        rows = [ring(.0001, z + sg * .009), ring(.024, z + sg * .009), ring(.026, z + sg * .007), ring(.026, z)]; b.surf(hm, np.array(rows), 4, 21, flip=sg > 0)
        b.tube(hm, [(X(hx), hy, z), (X(hx), hy, z + sg * .045), (X(hx - .004), hy, z + sg * .052), (X(hx - .014), hy, z + sg * .055), (X(hx - .125), hy, z + sg * .055)], [.009, .009, .0095, .0095, .009], 10, caps=True)
        b.box(hm, (X(hx - .018), hy - .1, z), (X(hx + .018), hy - .055, z + sg * .006), .002)
    for yy in (.2, H / 2, H - .22): b.tube(jm if st == 'white' else hm, [(X(-.004), yy, z1 + .004), (X(-.004), yy + .1, z1 + .004)], .008, 8, caps=True)
    b.part = None
KIT = Builder(); KIT.kind = 'P'
for d in DOORS:
    # orientation: door-space +z points into the room the leaf belongs to
    ax, c, s = d['ax'], d['c'], d['side']; far = c - s * T; ry = (0 if s > 0 else math.pi) if ax == 'z' else (math.pi / 2 if s > 0 else -math.pi / 2)
    pos = [d['mid'], d['y'], far] if ax == 'z' else [far, d['y'], d['mid']]; d['pos'], d['ry'] = pos, ry; d['hx'] = -d['hinge'] * (d['w'] / 2 - .022 - .003)
    if not d['room']: d['room'] = owner(dict(ax=ax, c=c + s * 0, a0=d['mid'], a1=d['mid'], y0=d['y'], only=None)) 
    rn = [n for n, b in BOX.items() if b[0] - .3 < pos[0] + 0 < b[2] + .3 and b[1] - .3 < pos[2] < b[3] + .3 and abs(b[4] - d['y']) < .1]; inn = np.array(pos) + rot_y(np.array([0, 0, .6]), ry); d['room'] = next(n for n in rn if BOX[n][0] < inn[0] < BOX[n][2] and BOX[n][1] < inn[2] < BOX[n][3])
    room(d['room']); tmp = Builder(); tmp.kind = 'V'; tmp.room = d['room']; door_kit(tmp, d, d['id'])
    for (part, rm, mat, kind), g in tmp.g.items():
        leaf = part.endswith('leaf'); B.part = part; B.xf = (np.array(pos) + rot_y(np.array([d['hx'], 0, 0]), ry) if leaf else pos, ry, 1)
        for i in range(len(g['P'])): pass
        q = {k: np.concatenate(g[k]) for k in 'PNUI'}; B.emit(mat, q['P'], q['N'], q['U'], q['I'], kind=kind); B.xf = None; B.part = None
    if d['portal']: door_kit(KIT, d, d['id'])

# ---------------------------------------------------------------- facade, slabs, terrain around the house
room('ext')
def inside(x, z, y): return any(b[0] < x < b[2] and b[1] < z < b[3] and b[4] - .39 < y < b[5] + .39 for b in BOX.values())
def facade():
    seen = set(); xs = sorted({v for r in R.values() for v in (r[0], r[2])}); zs = sorted({v for r in R.values() for v in (r[1], r[3])}); ylev = [0, 3.2, 3.6, 4.6, 6.76]
    for ax in 'xz':
        for c in (xs if ax == 'x' else zs):
            for sg in (-1, 1):
                ops = [o for o in O if o['ax'] == ax and abs(o['c'] - c) < 1e-6 and (not o['only'] or o.get('id') in ('city', 'snow'))]; al = zs if ax == 'x' else xs; p = c + sg * T; runs = []
                for i in range(len(al) - 1):
                    for j in range(len(ylev) - 1):
                        m, y = (al[i] + al[i + 1]) / 2, (ylev[j] + ylev[j + 1]) / 2; pt = lambda d: (c + d, m) if ax == 'x' else (m, c + d)
                        if inside(*pt(-sg * .3), y) and not inside(*pt(sg * .3), y): runs.append((al[i], al[i + 1], ylev[j], ylev[j + 1]))
                if not runs: continue
                a0, a1, b0, b1 = min(r[0] for r in runs), max(r[1] for r in runs), min(r[2] for r in runs), max(r[3] for r in runs); ch = A.alloc(a1 - a0 + .4, b1 - b0 + 1.0, .4)
                for r in runs:
                    e0 = r[0] - (T if not any(q[1] == r[0] for q in runs) else 0); e1 = r[1] + (T if not any(q[0] == r[1] for q in runs) else 0)
                    for u0, u1, v0, v1, hole in cells(e0, e1, r[2] - (.3 if r[2] == 0 else 0), r[3], ops):
                        if hole: continue
                        m = 'cladding' if (ax == 'z' and c == 15 and r[2] >= 3.6 and (r[0] < 8 or r[0] >= 20)) or (ax == 'z' and c == 0 and 11 <= r[0] < 19) else 'stone_wall' if (r[0] < 0 and ax == 'z') or c == -7 or (ax == 'x' and c == 35) else 'stucco'
                        if ax == 'x': P = np.array([[p, v0, u1], [p, v0, u0], [p, v1, u0], [p, v1, u1]] if sg > 0 else [[p, v0, u0], [p, v0, u1], [p, v1, u1], [p, v1, u0]], float); a = P[:, 2]
                        else: P = np.array([[u0, v0, p], [u1, v0, p], [u1, v1, p], [u0, v1, p]] if sg > 0 else [[u1, v0, p], [u0, v0, p], [u0, v1, p], [u1, v1, p]], float); a = P[:, 0]
                        N = np.zeros((4, 3)); N[:, 0 if ax == 'x' else 2] = sg; B.emit(m, P, N, np.stack([a, P[:, 1]], -1), [0, 1, 2, 0, 2, 3], chart=ch, L=np.stack([a - a0 + .2, P[:, 1] - b0 + .4], -1), kind='L')
                        if v0 < .1 or (v0 >= UP - .1): (col(c, v0, u0, p, v1, u1) if ax == 'x' else col(u0, v0, c, u1, v1, p))
facade()
def slab(mat, x0, z0, x1, z1, y0, y1, top=None, dens=.35, floorlvl=False, soffit='trim'):
    ch = A.alloc(x1 - x0, z1 - z0, dens); P = np.array([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], float); B.emit(top or mat, P, [[0, 1, 0]] * 4, P[:, [0, 2]], [0, 1, 2, 0, 2, 3], chart=ch, L=P[:, [0, 2]] - [x0, z0], kind='L')
    if soffit: ch = A.alloc(x1 - x0, z1 - z0, dens); P = np.array([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], float); B.emit(soffit, P, [[0, -1, 0]] * 4, P[:, [0, 2]], [0, 1, 2, 0, 2, 3], chart=ch, L=P[:, [0, 2]] - [x0, z0], kind='L')
    for o, eu in (([x0, y0, z1], [x1 - x0, 0, 0]), ([x1, y0, z0], [x0 - x1, 0, 0]), ([x0, y0, z0], [0, 0, z1 - z0]), ([x1, y0, z1], [0, 0, z0 - z1])): B.quad(mat, o, eu, [0, y1 - y0, 0], seg=1.5)
    if floorlvl: FLO.append([x0, z0, x1, z1, y1])
slab('stucco', -.9, -1.2, 8.1, 17.6, 6.76, 7.12, 'gravel'); slab('stucco', 8.1, -1.2, 19.9, 17.2, 6.78, 7.16, 'gravel'); slab('stucco', 19.9, -.8, 35.9, 17.6, 6.76, 7.12, 'gravel'); slab('stucco', -7.4, -.6, 0, 8.4, 3.23, 3.6, 'gravel')
for q in ((34.9, -.8, 47.8, 4), (34.9, 11.4, 47.8, 16.2), (34.9, 4, 38.4, 11.4), (45, 4, 47.8, 11.4)): slab('stucco', *q, 4.2, 4.65, 'gravel', soffit=None if 1 else 'trim')
for i in range(5): x = 38.4 + i * 1.65; B.box('black_metal', (x - .04, 4.2, 4), (x + .04, 4.5, 11.4), .003, seg=2)
B.quad('glass', (38.4, 4.48, 11.4), (6.6, 0, 0), (0, 0, -7.4), kind='P', seg=99); EXTRA['skyports'].append(['y', 4.9, 38.4, 45, 4, 11.4, -1])
slab('trim', -.2, 15.1, 8.1, 17.4, 3.35, UP, 'deck', floorlvl=True); slab('trim', 19.9, 15.1, 35.2, 17.4, 3.35, UP, 'deck', floorlvl=True); slab('stucco', 27.1, -.1, 35.1, 3.5, 3.2, UP, 'deck', floorlvl=True, soffit=None)
def balustrade(x0, z0, x1, z1, y, rm='ext', top='steel', h=1.05):
    room(rm); d = np.array([x1 - x0, 0, z1 - z0], float); L = np.linalg.norm(d); u = d / L; n = max(1, round(L / 1.5)); nr = np.array([u[2], 0, -u[0]]); O0 = np.array([x0, y, z0], float)
    for i in range(n):
        a, b = O0 + u * (L * i / n + .012), O0 + u * (L * (i + 1) / n - .012); B.quad('glass', a + [0, .05, 0], b - a, [0, h - .08, 0], kind='P', seg=99)
        for q in (a + u * .15, b - u * .15): B.box('steel', q - [.025, 0, .025], q + [.025, .11, .025], .003)
    ry = math.atan2(-u[2], u[0]); B.xf = ((x0, y + h - .035, z0), ry, 1); B.box(top, (0, 0, -.025), (L, .035, .025), .008, seg=.5, grain='x' if top == 'walnut' else None); B.xf = None
    c = (O0 + d / 2); COL.append([round(c[0], 3), y + h / 2, round(c[2], 3), round(L / 2, 3), h / 2 + .05, .04, round(ry, 4)])
balustrade(-.1, 17.3, 8, 17.3, UP); balustrade(-.1, 15.2, -.1, 17.3, UP); balustrade(8, 17.3, 8, 15.2, UP); balustrade(20, 17.3, 35.1, 17.3, UP); balustrade(20, 15.2, 20, 17.3, UP); balustrade(35.1, 17.3, 35.1, 15.2, UP); balustrade(27.2, .05, 35, .05, UP); balustrade(35, .05, 35, 3.5, UP)
balustrade(8.15, 6.02, 18.55, 6.02, UP, 'gallery', 'walnut')
# columns under the balconies
for x in (0, 8, 20.1, 27.5, 35): B.box('black_metal', (x - .07, -.1, 17.05), (x + .07, 3.35, 17.19), .006, seg=.8); col(x - .07, -.1, 17.05, x + .07, 3.35, 17.19)
# terrace and lawn
slab('trim', -.6, 15.1, 47.6, 21, -.25, -.02, 'terrace', dens=.4, floorlvl=True, soffit=None); slab('trim', 9, -7, 21, -.1, -.25, -.02, 'terrace', dens=.35, floorlvl=True, soffit=None); slab('trim', -7, -9, 0, -.1, -.25, -.04, 'gravel', dens=.3, floorlvl=True, soffit=None)
EXTRA['terrace'] = [[-.6, 15.1, 47.6, 21], [9, -7, 21, -.1], [-7, -9, 0, -.1]]
lx0, lz0, lx1, lz1 = -30, -28, 72, 52; ch = A.alloc(lx1 - lx0, lz1 - lz0, .11)
for a0, a1, b0, b1, hole in cells(lx0, lx1, lz0, lz1, [dict(a0=0, a1=35, y0=0, y1=15), dict(a0=35, a1=47, y0=0, y1=15), dict(a0=-7, a1=0, y0=0, y1=8)]):
    if hole: continue
    P = np.array([[a0, -.12, b1], [a1, -.12, b1], [a1, -.12, b0], [a0, -.12, b0]], float); B.emit('lawn', P, [[0, 1, 0]] * 4, P[:, [0, 2]], [0, 1, 2, 0, 2, 3], chart=ch, L=P[:, [0, 2]] - [lx0, lz0], kind='L')
FLO.append([-400, -400, 400, 400, -.12]); EXTRA['lawn'] = [lx0, lz0, lx1, lz1]

exec(open(os.path.join(os.path.dirname(__file__), 'house_fit.py')).read())
A.pack(); print('texel %.1f mm' % (A.texel * 1000), 'charts', len(A.charts))
out = dict(rooms={n: dict(box=[r[0], r[4], r[1], r[2], r[4] + r[5], r[3]]) for n, r in R.items()}, groups=[(k, g) for k, g in B.groups()], kit=[(k, g) for k, g in KIT.groups()], doors=DOORS, parts=PARTS, col=COL, floors=FLO, lights=LIGHT, place=PLACE, items=ITEMS, extra=EXTRA, openings=[{k: v for k, v in o.items()} for o in O], pool=POOL)
pickle.dump(out, open(W + '/house_geo.pkl', 'wb'))
nv = sum(len(g['P']) for k, g in out['groups']); print('verts', nv, 'V-lit', sum(len(g['P']) for k, g in out['groups'] if k[3] == 'V'), 'groups', len(out['groups']), 'colliders', len(COL), 'placements', len(PLACE))
