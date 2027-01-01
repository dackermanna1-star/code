"""Single source of truth for timing + first-person camera. Pure python/numpy: imported by Blender AND the compositor."""
import math, numpy as np
FPS = 24; W, H = 1920, 1080
# name, start s, end s
SEG = [('intro', 0, 17), ('T1', 17, 22), ('florida', 22, 49), ('T2', 49, 54), ('devonian', 54, 81), ('T3', 81, 87),
       ('future', 87, 110), ('T4', 110, 115), ('brooklyn', 115, 142), ('T5', 142, 147), ('iceland', 147, 187)]
SEGD = {n: (a, b) for n, a, b in SEG}; DUR = SEG[-1][2]; NF = DUR * FPS
ENV = ('florida', 'devonian', 'future', 'brooklyn', 'iceland')
PRE, POST = 2.5, 2.5          # scenes are alive this long before/after their segment (revealed / dissolved by transitions)

def mj(x):                    # minimum-jerk ease: how human heads and arms actually move
    x = np.clip(x, 0, 1); return x * x * x * (10 - 15 * x + 6 * x * x)
def keys(t, K):               # K=[(t, v...)], min-jerk between keys
    K = [(k[0], np.array(k[1:], float)) for k in K]
    if t <= K[0][0]: return K[0][1]
    for (a, va), (b, vb) in zip(K, K[1:]):
        if t < b: return va + (vb - va) * mj((t - a) / (b - a))
    return K[-1][1]
def sn(t, seed):              # smooth quasi-random in [-1,1], sub-2Hz
    return sum(a * math.sin(2 * math.pi * f * t + seed * (1.7 + 2.3 * i)) for i, (f, a) in
               enumerate(((0.11, .45), (0.23, .28), (0.41, .17), (0.83, .07), (1.3, .03))))

# Per scene, local time u (0 = segment start).  look: (u, yaw deg [+left], pitch deg, hfov deg)   pos: (u, x, y)
# watch: u at which the wrist starts to rise / button press
CAM = {
 'intro':    dict(look=[(0, 0, -6, 46), (4, 0, -8, 40), (9, 0, -7, 37), (17, 0, -6, 39), (19.5, 0, 0, 60)], pos=[(0, 0, 0)], eye=1.68, watch=(0.3, 15.6)),
 'florida':  dict(look=[(-3, 4, 0, 64), (2, 3, 0, 66), (6.5, 34, -3, 66), (9.5, 30, 3, 66), (14.5, -30, -2, 66), (18.5, -34, -8, 64), (21, -12, -2, 62), (22.6, -8, -5, 46), (27, -8, -5, 40), (29.5, -6, -15, 58)],
                  pos=[(0, 0, 0), (1.5, 0, 0), (7, .15, .9), (11, .15, 1.0), (17, .9, 1.9), (21, 1.0, 2.1)], eye=1.68, watch=(21.2, 26.2)),
 'devonian': dict(look=[(-3, -6, 1, 64), (2.5, -5, 1, 66), (7, 30, -4, 66), (11, 8, -14, 64), (13, 2, -38, 58), (18, -5, -41, 52), (20.5, -14, -2, 64), (22.6, -8, -5, 46), (27, -8, -5, 40), (29.5, -6, 9, 60)],
                  pos=[(0, 0, 0), (2, 0, 0), (7, .1, .7), (11.5, .1, 1.7), (19, .1, 1.8), (22, .1, 1.7)], eye=1.68, kneel=(11.2, 13.4, 18.6, 20.8, .55), watch=(21.2, 26.2)),
 'future':   dict(look=[(-3, 4, 3, 66), (2.5, 4, 3, 67), (7, -32, -3, 67), (11, 12, 11, 67), (12, 13, 11, 67), (15.3, 30, -4, 67), (17, 22, -3, 64), (18.6, 10, -5, 46), (23, 10, -5, 40), (25.5, 5, 1, 60)],
                  pos=[(0, 0, 0), (2, 0, 0), (9, -.3, 1.2), (16, 0, 2.0)], eye=1.68, watch=(17.2, 22.2)),
 'brooklyn': dict(look=[(-3, 0, 3, 66), (2.5, 0, 4, 67), (7.5, 36, 3, 67), (10.5, 34, 10, 67), (16, -28, 2, 67), (20, -32, -3, 64), (21.2, -14, -2, 62), (22.7, -8, -5, 46), (27, -8, -5, 40), (29.5, -5, 2, 60)],
                  pos=[(0, 0, 0), (2, 0, 0), (8, -.2, 1.0), (16, .2, 1.8), (21, .2, 2.0)], eye=1.68, watch=(21.3, 26.2)),
 'iceland':  dict(look=[(-3, 0, 1, 66), (2.5, 0, 2, 67), (8, 36, 0, 67), (11, 33, 7, 67), (16.5, -30, -4, 67), (19.5, -15, -33, 62), (21.5, -11, -35, 61), (25.5, 0, 3, 66), (28, 2, 2, 64), (30.5, 0, -5, 46), (34, 0, -6, 38), (40, 0, -6, 36)],
                  pos=[(0, 0, 0), (2, 0, 0), (9, -.2, 1.1), (18, .4, 2.3), (26, .4, 2.6)], eye=1.68, watch=(28.2, 99)),
}
def cam(scene, u):
    """-> pos(3), rot 3x3 (columns right, up, back; world Z up, looking +Y at yaw 0), hfov rad"""
    c = CAM[scene]; yaw, pit, fov = keys(u, c['look']); x, y = keys(u, c['pos'])
    x2, y2 = keys(u + .25, c['pos']); sp = math.hypot(x2 - x, y2 - y) / .25          # walking speed -> gait
    z = c['eye']
    if 'kneel' in c:
        a, b, d, e, dz = c['kneel']; z -= dz * (mj((u - a) / (b - a)) - mj((u - d) / (e - d)))
    g = min(1, sp / .35); ph = 2 * math.pi * 0.85 * u
    z += .0035 * math.sin(2 * math.pi * .24 * u) + g * .011 * math.cos(2 * ph)
    x += .006 * sn(u, 1.3) + g * .009 * math.sin(ph); y += .005 * sn(u, 4.1)
    yaw += .35 * sn(u, 2.2) + g * .18 * math.sin(ph); pit += .28 * sn(u, 7.7) + .10 * math.sin(2 * math.pi * .24 * u + 1) + g * .15 * math.cos(2 * ph + .6)
    rol = .35 * sn(u, 9.1) + g * .22 * math.sin(ph)
    a, p, r = map(math.radians, (yaw, pit, rol))
    f = np.array([-math.sin(a) * math.cos(p), math.cos(a) * math.cos(p), math.sin(p)])
    rt = np.array([math.cos(a), math.sin(a), 0.]); up = np.cross(rt, f)
    rt, up = rt * math.cos(r) + up * math.sin(r), up * math.cos(r) - rt * math.sin(r)
    return np.array([x, y, z]), np.stack([rt, up, -f], 1), math.radians(fov)

OVER = 1.13; PW, PH = 2048, 1152     # plates carry 13% overscan so gaze drift never runs off the edge
def plate_cam(scene, u):
    p, R, f = cam(scene, u); return p, R, 2 * math.atan(math.tan(f / 2) * OVER)
def plate_times(scene, max_rot=9.0, max_par=.28, max_dt=6.0):
    """adaptive plate placement: new plate after max_rot deg of gaze travel, max_par metres of travel or max_dt s"""
    a, b = SEGD[scene]; u, end = -PRE, b - a + (POST if scene != 'iceland' else 0); T = [u]
    p0, R0, _ = cam(scene, u); wu = CAM[scene]['watch'][0] + 1.6
    while u < end:
        u += 1 / FPS; p, R, _ = cam(scene, u); lim = 2.2 if u > wu else 1.0           # background is defocused behind the watch
        ang = math.degrees(math.acos(min(1, float(R[:, 2] @ R0[:, 2]))))
        if ang > max_rot * lim or np.linalg.norm(p - p0) > max_par * lim or u - T[-1] > max_dt: T.append(u); p0, R0 = p, R
    if end - T[-1] > .05: T.append(end)
    return [round(x * FPS) / FPS for x in T]
def all_plates(scene):
    """adaptive plates, then the extra ones cover.py found necessary at the turning points of the gaze (appended, so finished files keep their numbers)"""
    import json, os; f = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'extra.json'); return plate_times(scene) + (json.load(open(f)).get(scene, []) if os.path.exists(f) else [])
if __name__ == '__main__':
    for s in ENV:
        T = plate_times(s); print(s, len(T), [round(x, 1) for x in T])
