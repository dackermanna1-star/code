"""Sculpts the clay bird as a distance field and writes geo/bird.ply. About 2.2 units long, head towards +X, standing on z=0."""
import numpy as np, trimesh, os, cv2
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad"); h = .0125; r = np.random.default_rng(12)
x, y, z = np.meshgrid(np.arange(-1.45, 1.45, h), np.arange(-.85, .85, h), np.arange(-.15, 1.75, h), indexing="ij"); x, y, z = (q.astype(np.float32) for q in (x, y, z))
def ell(c, s, rot=0.0):
    a = np.radians(rot); X, Y, Z = x - c[0], y - c[1], z - c[2]; X, Z = X * np.cos(a) + Z * np.sin(a), -X * np.sin(a) + Z * np.cos(a); k0 = np.sqrt((X / s[0]) ** 2 + (Y / s[1]) ** 2 + (Z / s[2]) ** 2) + 1e-6; k1 = np.sqrt((X / s[0] ** 2) ** 2 + (Y / s[1] ** 2) ** 2 + (Z / s[2] ** 2) ** 2) + 1e-6; return k0 * (k0 - 1) / k1
def sm(a, b, k): q = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - q) + a * q - k * q * (1 - q)
def cone(p0, p1, r0, r1, flat=1.0):
    p0, p1 = np.array(p0), np.array(p1); d = p1 - p0; L = d @ d; u = np.clip(((x - p0[0]) * d[0] + (y - p0[1]) * d[1] + (z - p0[2]) * d[2]) / L, 0, 1); return np.sqrt((x - p0[0] - u * d[0]) ** 2 + ((y - p0[1] - u * d[1]) * flat) ** 2 + (z - p0[2] - u * d[2]) ** 2) - (r0 + (r1 - r0) * u)
f = ell((-.04, .01, .58), (.80, .60, .57), 7)                               # belly
f = sm(f, ell((-.42, 0, .66), (.50, .42, .36), 24), .16)                    # rump, tipping up
f = sm(f, cone((-.70, .0, .80), (-1.12, .015, 1.03), .20, .115, .62), .17)  # tail, a pinched wedge
f = sm(f, cone((.36, 0, .92), (.55, -.01, 1.17), .30, .25), .20)            # neck
f = sm(f, ell((.60, -.012, 1.26), (.325, .285, .285), 6), .10)              # head
f = sm(f, cone((.86, -.015, 1.235), (1.075, -.02, 1.175), .115, .042, 1.15), .085)     # beak
f = np.maximum(f, .035 - z + .012 * np.sin(x * 5) + .01 * np.cos(y * 7))    # pressed flat on a table
n1, n2, n3 = (gaussian_filter(r.standard_normal(f.shape).astype(np.float32), s) for s in (16, 6.0, 2.0)); f += n1 / n1.std() * .0105 + n2 / n2.std() * .0036 + n3 / n3.std() * .0008
V, F, N, _ = marching_cubes(f, 0, spacing=(h, h, h)); V += np.array([-1.45, -.85, -.15]); m = trimesh.Trimesh(V, F); m = max(m.split(only_watertight=False), key=lambda q: len(q.faces)); m = trimesh.Trimesh(*trimesh.remesh.subdivide(m.vertices, m.faces)); trimesh.smoothing.filter_taubin(m, iterations=6); V = np.array(m.vertices); N = np.array(m.vertex_normals); print(len(V), "points")
d = np.zeros(len(V)); side = np.sign(V[:, 1]); P2 = V[:, [0, 2]]
def groove(pts, w, deep, s):
    k, _ = cKDTree(pts).query(P2, distance_upper_bound=w * 6); k = np.where(np.isfinite(k), k, 9); on = (side == s) & (np.abs(N[:, 1]) > .12); d[on] += (-deep * np.exp(-(k / w) ** 2) + deep * .30 * np.exp(-((k - 2.1 * w) / (w * .8)) ** 2))[on]
u = np.linspace(0, 1, 400)
for s in (-1, 1):
    for k in range(4):                                                       # the wing: four strokes of a stick, no two alike
        a = .30 - .07 * k; e = -.52 + .045 * k; X = a + (e - a) * u; Z = .90 - .115 * k - np.sin(u * np.pi * .86) * (.235 - .028 * k) + .02 * np.sin(u * 7 + k + s) + .10 * u; groove(np.column_stack([X, Z]), .0125, .024, s)
    for q in np.linspace(0, 1, 9):                                           # a row of pricked dots under it
        t = np.linspace(0, 6.28, 14); cx = .24 - .68 * q + r.normal(0, .006); cz = .405 - np.sin(q * np.pi * .9) * .135 + .09 * q + r.normal(0, .006); k = np.hypot(P2[:, 0] - cx, P2[:, 1] - cz); on = side == s; d[on] += (-.034 * np.exp(-(k / .019) ** 2) + .007 * np.exp(-((k - .040) / .013) ** 2))[on]
    k = np.hypot(P2[:, 0] - .675, P2[:, 1] - 1.315); on = side == s; d[on] += (-.060 * np.exp(-(k / .030) ** 4) + .012 * np.exp(-((k - .055) / .016) ** 2))[on]          # eye: the end of a reed
t = V[:, 0] * .70 + V[:, 2] * .72                                            # two lines round the neck
for c in (1.105, 1.175): on = (V[:, 2] > .60) & (V[:, 0] > .0); d[on] += (-.017 * np.exp(-((t - c - .012 * np.sin(V[:, 1] * 8 + c * 30)) / .0125) ** 2))[on]
for c, rad, dep in [((-.25, -.55, .78), .20, .020), ((.18, .58, .55), .22, .022), ((.42, -.44, .52), .17, .018), ((-.62, .30, .62), .16, .016), ((.0, -.60, .33), .19, .016), ((-.95, -.10, .98), .12, .022), ((-.95, .11, .98), .12, .022), ((.1, .2, 1.13), .2, .014)]: k = np.linalg.norm(V - np.array(c), axis=1) / rad; d -= dep * np.clip(1 - k * k, 0, 1) ** 2         # fingers
k = np.linalg.norm(V - np.array((-1.20, .05, 1.10)), axis=1); d -= .05 * np.clip(1 - (k / .13) ** 2, 0, 1)                                                       # the chipped tail
k = np.linalg.norm(V - np.array((1.12, -.05, 1.20)), axis=1); d -= .02 * np.clip(1 - (k / .07) ** 2, 0, 1)
V = V + N * d[:, None]; trimesh.Trimesh(V, m.faces, process=False).export(f"{WORK}/geo/bird.ply"); print("ok", V.min(0), V.max(0))
