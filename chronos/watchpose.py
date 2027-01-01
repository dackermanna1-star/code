"""First-person arm choreography, shared by Blender and the compositor. Camera space: x right, y up, -z forward (metres). Pure numpy."""
import math, numpy as np
import timeline as TL
from timeline import mj, sn
RISE, DROP = 1.35, 1.25; FOVREF = 40.
def Rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], float)
def Ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], float)
def Rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], float)
def rest(scene): return dict(d=.222 if scene != 'intro' else .204, y=-.0135, x=.001)
def pose(scene, s):
    """watch -> camera at path parameter s: 0 arm hanging out of frame, 1 held up and read.  The wrist swings up in an arc and pronates"""
    r = rest(scene); q = 1 - s; x = r['x'] - .085 * q - .05 * q * q; y = r['y'] - .235 * q + .03 * math.sin(math.pi * s) * q; z = -r['d'] - .055 * math.sin(math.pi * s * .5 + .0) * q - .02 * q
    R = Rz(math.radians(9 + 38 * q)) @ Ry(math.radians(5 - 20 * q)) @ Rx(math.radians(-17 - 52 * q ** 1.3)); return np.array([x, y, z]), R
def spath(scene, u):
    """arm raised amount at scene-local time u"""
    a, p = TL.CAM[scene]['watch']; lo = p + (2.9 if scene == 'intro' else 2.5); return float(mj((u - a) / RISE) - mj((u - lo) / DROP))
def live(scene, u):
    """watch -> camera at time u, with pulse, breathing and muscle tremor"""
    s = spath(scene, u); t, R = pose(scene, s); pr = press(scene, u); t = t + np.array([.0011 * sn(u, 3.1), .0013 * sn(u, 5.7) + .0009 * math.sin(2 * math.pi * .24 * u), .0012 * sn(u, 8.8)]) + R @ np.array([-.0003, .0002, -.0011]) * pr
    return t, R @ Rz(math.radians(.7 * sn(u, 1.9))) @ Rx(math.radians(.9 * sn(u, 6.3))) @ Ry(math.radians(.9 * sn(u, 2.7) - .5 * pr)), s
def press(scene, u):
    """0..1 depression of the activation key"""
    p = TL.CAM[scene]['watch'][1]; return float(mj((u - p + .11) / .12) - mj((u - p - .16) / .18))
KEY = 27.3 * np.array([math.cos(math.radians(315)), math.sin(math.radians(315))]) * .001
def swipes(scene):
    """(start, end, detents) of bezel strokes, scene-local"""
    a, p = TL.CAM[scene]['watch']
    if scene == 'intro': return [(5.3, 6.5, 7), (7.5, 8.7, 7), (9.6, 10.6, 6)]
    if scene == 'iceland': return [(a + 3.3, a + 4.3, 7)]
    return [(a + 1.5, a + 2.25, 6), (a + 2.6, a + 3.25, 5)] if p - a > 4.6 else [(a + 1.7, a + 2.6, 7)]
def bezel(scene, u): return -5. * sum(n * mj((u - a) / (b - a)) for a, b, n in swipes(scene))           # degrees
def tip(scene, u):
    """right index fingertip in watch space (m) + how present the hand is (0 away .. 1 touching)"""
    p = TL.CAM[scene]['watch'][1]; K = []; away = np.array([.115, -.15, .075]); A = lambda d, r=.0247: np.array([r * math.cos(math.radians(d)), r * math.sin(math.radians(d)), .0019])
    for a, b, n in swipes(scene): K += [(a - .9, away), (a - .18, A(-2) + [.004, .003, .008]), (a, A(-4)), ('arc', a, b, -4, -4 - 5 * n), (b + .22, A(-4 - 5 * n) + [.006, -.004, .010])]
    if p < 90: kp = np.array([*KEY, .00085]); K += [(p - .55, kp + [.006, -.005, .013]), (p - .10, kp + [0, 0, .0004]), (p + .02, kp - [0, 0, .0008]), (p + .16, kp - [0, 0, .0008]), (p + .34, kp + [.006, -.006, .012]), (p + 1.15, away * 1.1)]
    else: K += [(K[-1][0] + 1.1, away * 1.1)]
    if u <= K[0][0] or u >= K[-1][0]: return away * 1.1, 0.
    P = None
    for i, k in enumerate(K):                                                      # smooth interpolation, constant-speed arc while stroking
        if k[0] == 'arc':
            if k[1] <= u <= k[2]: f = float(mj((u - k[1]) / (k[2] - k[1]))); return A(k[3] + (k[4] - k[3]) * f), 1.
            continue
        nx = next(q for q in K[i + 1:] if q[0] != 'arc') if i + 1 < len(K) else None
        if nx is not None and k[0] <= u < nx[0]:
            if K[i + 1][0] == 'arc' and nx is not K[i + 1]: t0, v0 = K[i + 1][2], A(K[i + 1][4]); 
            else: t0, v0 = k[0], k[1]
            if nx[0] - t0 > 1.4 and np.linalg.norm(v0) < .08 and np.linalg.norm(nx[1]) > .1: pass
            f = float(mj((u - t0) / (nx[0] - t0))); P = v0 + (nx[1] - v0) * f; break
    return P, 1.
def _hr():
    f = np.array([-.66, .62, -.43]); f /= np.linalg.norm(f); b = np.array([.30, .45, .85]); b -= f * (b @ f); b /= np.linalg.norm(b); th = np.cross(b, f); return np.stack([th, -b, -f], 1)          # columns: hand x (thumb side), y (palm), z (wrist) as seen by the viewer with the watch held up
HR = _hr()
def hand_live(scene, u):
    """right glove -> camera"""
    t, R, s = live(scene, u); p, on = tip(scene, u); sw = np.linalg.norm(p - np.array([.02, -.01, .002])) / .2; Rh = R @ pose(scene, 1.)[1].T @ Rz(math.radians(-16 * sw)) @ HR @ Rx(math.radians(10 * sw + 1.2 * sn(u, 4.4))) @ Rz(math.radians(1.4 * sn(u, 7.1))); return R @ p + t, Rh, on
# ------------------------------------------------------------------ plates
SL = [1., .94, .85, .74, .62, .48, .34]                                             # raised-arm plates sampled along the swing
def lit_u(scene): a, p = TL.CAM[scene]['watch']; return min(p, a + 5.)
LIGHT = {s: dict(hdr='{SP}/renders/%s/dome.exr' % s, k=1.) for s in TL.ENV}; 
for s_, v_ in dict(iceland=(60, 11, 8.5, (1, .83, .64), .6), florida=(104, 22, 5.2, (1, .84, .62), .9), devonian=(-62, 43, 4.6, (1, .965, .91), .6), future=(14, 29, 5.4, (1, .85, .66), 1.2), brooklyn=(113, 19, 5.0, (1, .83, .60), .7)).items(): LIGHT[s_]['sun'] = v_
LIGHT['intro'] = dict(hdr='{AS}/hdri/photo_studio_loft_hall.hdr', k=1.1); CLOSE = False
INTRO_YAW = math.radians(0)
def sun_dir(scene):
    if 'sun' not in LIGHT[scene]: return (0, 0, 1.)
    a, e = map(math.radians, LIGHT[scene]['sun'][:2]); return (-math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))
def rig_world(what, scene, k): R = pose(scene, SL[k])[1] if what == 'L' else hand_live(scene, hk(scene)[k])[1]; return world_R(scene) @ R
def world_R(scene):
    """camera -> world rotation while the watch is read"""
    return TL.cam(scene, lit_u(scene))[1]
def hk(scene):
    p = TL.CAM[scene]['watch'][1]; a = swipes(scene)[0]; return [a[0] - .3, a[0] + .3, a[1], p - .3 if p < 90 else a[1] + .3, p if p < 90 else a[1] + .6]
def plate(what, scene, k):
    """-> camera pose in rig space (pos, R), fov, and rig->world rotation rows for the light probe"""
    if what == 'L': t, R = pose(scene, SL[k])
    else: t, R, _ = hand_live(scene, hk(scene)[k])
    C = R.T; fov = math.radians(FOVREF if CLOSE is False else 24.); ov = 2 * math.atan(math.tan(fov / 2) * 1.10); Rw = world_R(scene) @ R; Q = Rw
    # equirect of 'dome' cameras: Blender pano looks along +Y with image centre = +Y ; environment lookup centre = +X -> rotate by -90 deg
    if scene != 'intro': Q = Rz(math.radians(-90)) @ Q
    else: Q = Rz(math.radians(INTRO_ROT)) @ Q
    return C @ (-t), C, ov, Q
INTRO_ROT = -66.
def holo_in_hand(scene, k): t, R, _ = hand_live(scene, hk(scene)[k]); tw, Rw, _ = live(scene, hk(scene)[k]); return tuple(R.T @ (Rw @ np.array([0, .002, .020]) + tw - t))
