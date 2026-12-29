#!/usr/bin/env python3
"""Builds the device meshes (OBJ, quads only) and bakes their textures.

Bodies are lathed around +Z with the nose at +Z; upright devices are lathed around +Y. One unit is one block.
Texture layout, 512x512: the upper 3/4 is the unrolled body (u around, v from nose to tail), the lowest quarter holds
four material swatches for fins, cables, cradles and markings.
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ASSETS = Path(__file__).parent.parent / "src/client/resources/assets/criticality"
T = 512
BODY = 384
FIN, DARK, HAZARD, ACCENT = range(4)


class Mesh:
    """`far` meshes skip small parts and use fewer segments; they replace the detailed ones beyond 20 blocks."""
    far = False

    def __init__(self):
        self.v, self.vt, self.vn, self.groups = [], [], [], {"body": [], "cradle": []}
        self.group = "body"

    def vert(self, p, n, uv):
        n = np.asarray(n, float)
        n /= max(np.linalg.norm(n), 1e-9)
        self.v.append(tuple(p)); self.vn.append(tuple(n)); self.vt.append(tuple(uv))
        return len(self.v)

    def quad(self, a, b, c, d):
        self.groups[self.group].append((a, b, c, d))

    def lathe(self, profile, segs=36, up=False, smooth=40.0):
        """profile: [(axis, radius)] from nose to tail. Creases sharper than `smooth` degrees get split normals."""
        segs = max(segs // 3, 10) if Mesh.far else segs
        pts = [np.array(p, float) for p in profile]
        length = np.cumsum([0] + [np.linalg.norm(b - a) for a, b in zip(pts, pts[1:])])
        length /= length[-1]
        slopes = []
        for a, b in zip(pts, pts[1:]):
            d = b - a
            slopes.append(np.array([d[1], -d[0]]) / max(np.linalg.norm(d), 1e-9))  # (axis, radial) outward normal
        def ring(i, n):
            row = []
            for s in range(segs + 1):
                ang = 2 * math.pi * s / segs
                c, si = math.cos(ang), math.sin(ang)
                z, r = pts[i]
                if up:
                    p, nn = (r * c, z, r * si), (n[1] * c, n[0], n[1] * si)
                else:
                    p, nn = (r * si, r * c, z), (n[1] * si, n[1] * c, n[0])
                row.append(self.vert(p, nn, (1 - s / segs, length[i] * BODY / T)))
            return row
        limit = math.cos(math.radians(smooth))
        def normal(i, seg):
            other = seg - 1 if i == seg else seg + 1
            if 0 <= other < len(slopes) and slopes[seg] @ slopes[other] > limit:
                return slopes[seg] + slopes[other]
            return slopes[seg]
        for k in range(len(pts) - 1):
            a, b = ring(k, normal(k, k)), ring(k + 1, normal(k + 1, k))
            for s in range(segs):
                self.quad(a[s], a[s + 1], b[s + 1], b[s])

    def box(self, center, size, mat, rot=None):
        """Axis aligned box, optionally rotated by a 3x3 matrix about the origin."""
        if Mesh.far and max(size) < 0.15:
            return
        c, h = np.array(center, float), np.array(size, float) / 2
        rot = np.eye(3) if rot is None else rot
        for axis in range(3):
            u, v = (axis + 1) % 3, (axis + 2) % 3
            for sign in (-1, 1):
                n = np.zeros(3); n[axis] = sign
                corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
                if sign < 0:
                    corners.reverse()
                ids = []
                for cu, cv in corners:
                    p = c.copy(); p[axis] += sign * h[axis]; p[u] += cu * h[u]; p[v] += cv * h[v]
                    # Uniform texel density inside the swatch, clamped to its border.
                    tu = 0.02 + min(size[u], 1.0) * 0.21 * (cu + 1) / 2
                    tv = 0.02 + min(size[v], 1.0) * 0.21 * (cv + 1) / 2
                    ids.append(self.vert(rot @ p, rot @ n, (mat * 0.25 + tu, 0.75 + tv)))
                self.quad(*ids)

    def tube(self, path, radius, mat, segs=6):
        if Mesh.far:
            if radius < 0.012:
                return
            segs, path = 3, path[::3] + ([path[-1]] if len(path) % 3 != 1 else [])
        path = [np.array(p, float) for p in path]
        prev = None
        for i, p in enumerate(path):
            d = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
            d /= np.linalg.norm(d)
            ref = np.array([0, 1, 0]) if abs(d[1]) < 0.9 else np.array([1, 0, 0])
            a = np.cross(ref, d); a /= np.linalg.norm(a); b = np.cross(d, a)
            row = []
            for s in range(segs + 1):
                ang = 2 * math.pi * s / segs
                n = a * math.cos(ang) + b * math.sin(ang)
                row.append(self.vert(p + n * radius, n, (mat * 0.25 + 0.02 + 0.2 * s / segs, 0.77 + 0.2 * (i % 2))))
            if prev:
                for s in range(segs):
                    self.quad(prev[s], prev[s + 1], row[s + 1], row[s])
            prev = row
            if i in (0, len(path) - 1) and radius >= 0.015:  # cap the visible ends
                out = -d if i == 0 else d
                hub = self.vert(p, out, (mat * 0.25 + 0.12, 0.87))
                rim = [self.vert(p + (a * math.cos(2 * math.pi * s / segs) + b * math.sin(2 * math.pi * s / segs)) * radius, out,
                                 (mat * 0.25 + 0.12 + 0.03 * math.cos(2 * math.pi * s / segs), 0.87 + 0.03 * math.sin(2 * math.pi * s / segs))) for s in range(segs + 1)]
                for s in range(segs):
                    self.quad(hub, hub, rim[s + (i == 0)], rim[s + (i != 0)])

    def write(self, name):
        out = ASSETS / f"models/device/{name}{'_far' if Mesh.far else ''}.obj"
        out.parent.mkdir(parents=True, exist_ok=True)
        lines = ["# Generated by tools/gen_devices.py"]
        lines += ["v %.4f %.4f %.4f" % p for p in self.v]
        lines += ["vt %.4f %.4f" % p for p in self.vt]
        lines += ["vn %.3f %.3f %.3f" % p for p in self.vn]
        for g, faces in self.groups.items():
            if faces:
                lines.append("g " + g)
                lines += ["f " + " ".join(f"{i}/{i}/{i}" for i in f) for f in faces]
        out.write_text("\n".join(lines) + "\n")
        return sum(len(f) for f in self.groups.values())


def rz(deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def ry(deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def ellipse(z0, z1, r0, r1, n, start=0.0, end=math.pi / 2):
    """Quarter ellipse from the axis at z0 to radius r1 at z1."""
    return [(z0 + (z1 - z0) * (1 - math.cos(a)), r0 + (r1 - r0) * math.sin(a)) for a in np.linspace(start, end, n)]


def cradle(m, lift, radius, spots, width):
    m.group = "cradle"
    for z in spots:
        m.box((0, -lift + 0.05, z), (width, 0.10, 0.16), DARK)
        for side in (-1, 1):
            m.box((side * width * 0.36, -lift + 0.05 + (lift - radius * 0.55) / 2, z), (0.10, lift - radius * 0.55, 0.12), DARK)
        m.box((0, -radius - 0.035, z), (radius * 1.25, 0.07, 0.12), HAZARD)
    span = spots[0] - spots[-1]
    for side in (-1, 1):
        m.box((side * width * 0.36, -lift + 0.13, (spots[0] + spots[-1]) / 2), (0.07, 0.07, span), DARK)
    m.group = "body"


# ---------------------------------------------------------------- meshes

def little_boy():
    m, r = Mesh(), 0.355
    m.lathe([(1.50, 0.001), (1.50, 0.13)] + ellipse(1.50, 1.36, 0.13, r, 7)[1:] + [(0.62, r), (0.60, r + 0.012), (0.54, r + 0.012), (0.52, r), (-0.42, r)]
            + [(-0.58, r * 0.92), (-0.78, r * 0.70), (-0.86, 0.215), (-1.40, 0.205), (-1.42, 0.001)])
    for k in range(4):
        rot = rz(90 * k)
        m.box((0, 0.355, -1.21), (0.71, 0.018, 0.52), FIN, rot)       # box kite panels
        m.box((0, 0.27, -1.18), (0.016, 0.17, 0.46), FIN, rz(90 * k + 45) )  # diagonal struts
        m.box((0, 0.285, -1.18), (0.014, 0.15, 0.40), FIN, rot)
    for z in (0.35, -0.10):
        m.box((0, r + 0.045, z), (0.05, 0.10, 0.12), DARK)               # suspension lugs
    for k in (0, 1, 2, 3):
        rot = rz(45 + 90 * k)
        m.tube([rot @ np.array(p) for p in [(0, r, 0.95), (0, r + 0.10, 0.95), (0, r + 0.10, 1.12)]], 0.010, DARK, 5)  # fuse antennas
        m.tube([rot @ np.array(p) for p in [(0, r + 0.10, 1.05), (0, r + 0.10, 0.86)]], 0.006, DARK, 4)
    for z in (0.14, 0.08, 0.02):
        m.box((0.10, r - 0.005, z), (0.05, 0.05, 0.04), ACCENT)           # arming plugs
    cradle(m, 0.52, r, (0.55, -0.45), 0.8)
    return m


def fat_man():
    m, r = Mesh(), 0.76
    front = ellipse(1.62, 0.45, 0.0, r, 13)
    back = [(0.45 - 1.62 * math.sin(a), max(r * math.cos(a) ** 0.85, 0.36)) for a in np.linspace(0.12, 1.12, 9)]
    m.lathe([(1.62, 0.001)] + front[1:] + back + [(-1.14, 0.35), (-1.60, 0.33), (-1.62, 0.001)], 44)
    for k in range(4):
        rot = rz(90 * k)
        m.box((0, 0.70, -1.27), (1.42, 0.022, 0.70), FIN, rot)
        m.box((0, 0.53, -1.24), (0.020, 0.34, 0.62), FIN, rot)
        m.box((0, 0.66, -1.24), (0.020, 0.62, 0.62), FIN, rz(90 * k + 45))
        nose = rz(45 + 90 * k)
        m.tube([nose @ np.array(p) for p in [(0, 0.27, 1.50), (0, 0.28, 1.66)]], 0.045, DARK, 10)  # contact fuses
    for z in (0.62, 0.05):
        m.box((0, r - 0.0, z), (0.07, 0.12, 0.16), DARK)
    m.box((0.34, 0.655, 0.35), (0.16, 0.07, 0.22), DARK, None)
    cradle(m, 0.92, r, (0.85, -0.35), 1.35)
    return m


def tsar_bomba():
    m, r = Mesh(), 0.90
    m.lathe([(3.20, 0.001)] + ellipse(3.20, 1.95, 0.0, r, 12)[1:] + [(1.0, r), (0.98, r + 0.015), (0.88, r + 0.015), (0.86, r), (-0.95, r), (-0.97, r + 0.015), (-1.07, r + 0.015), (-1.09, r)]
            + [(-1.5, r * 0.97), (-2.1, r * 0.80), (-2.7, r * 0.58), (-3.18, r * 0.44), (-3.20, 0.001)], 48)
    for k in range(4):
        rot = rz(45 + 90 * k)
        for i in range(4):  # swept trapezoid fins built from chords
            z = -1.95 - i * 0.30
            top = 0.98 + i * 0.09
            inner = r * (0.84 - i * 0.12)
            m.box((0, (top + inner) / 2, z), (0.045, top - inner, 0.31), FIN, rot)
    for k in range(3):
        rot = rz(120 * k + 60)
        m.tube([rot @ np.array(p) for p in [(0, r * 0.80, 2.45), (0, r + 0.12, 2.35), (0, r + 0.12, 2.75)]], 0.018, DARK, 6)
    for z in (0.7, -0.7):
        for side in (-1, 1):
            m.box((side * 0.22, r + 0.02, z), (0.10, 0.14, 0.26), DARK)
    for side in (-1, 1):
        m.box((side * (r + 0.01), 0.0, 0.2), (0.04, 0.12, 1.5), FIN)
    cradle(m, 1.06, r, (1.4, 0.0, -1.3), 1.7)
    return m


def trinity():
    m, r, cy = Mesh(), 0.66, 1.18
    m.lathe([(cy - r * math.cos(a), max(r * math.sin(a), 0.001)) for a in np.linspace(math.pi, 0, 21)][::1], 40, up=True)
    rng = np.random.default_rng(1945)
    dirs = []
    for lat in (-52, -18, 18, 52):
        count = 6 if abs(lat) > 40 else 10
        for i in range(count):
            a, b = math.radians(lat), 2 * math.pi * (i + (0.5 if lat in (-18, 52) else 0)) / count
            dirs.append(np.array([math.cos(a) * math.cos(b), math.sin(a), math.cos(a) * math.sin(b)]))
    hub = np.array([0, 0.45, 0.78]); hub /= np.linalg.norm(hub)
    c = np.array([0, cy, 0])
    for d in dirs:
        yaw = math.degrees(math.atan2(d[0], d[2])); pitch = -math.degrees(math.asin(d[1]))
        a = math.radians(pitch); rx = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
        rot = ry(yaw) @ rx
        before = len(m.v)
        m.box((0, 0, r + 0.025), (0.13, 0.10, 0.07), DARK, rot)           # detonator boxes
        for i in range(before, len(m.v)):
            m.v[i] = tuple(np.array(m.v[i]) + c)
        if d @ hub < 0.985:  # sagging firing cables to the junction box
            path = []
            for t in np.linspace(0, 1, 7):
                p = d * (1 - t) + hub * t + rng.normal(size=3) * 0.02
                p /= np.linalg.norm(p)
                path.append(c + p * (r + 0.045 + 0.10 * math.sin(math.pi * t)))
            m.tube(path, 0.013, DARK if rng.random() < 0.7 else ACCENT, 5)
    before = len(m.v)
    m.box(tuple(hub * (r + 0.09)), (0.34, 0.26, 0.16), FIN)
    for i in range(before, len(m.v)):
        m.v[i] = tuple(np.array(m.v[i]) + c)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube([(sx * 0.62, 0.06, sz * 0.62), (sx * 0.40, 0.76, sz * 0.40)], 0.045, FIN, 8)
        m.box((sx * 0.62, 0.04, 0), (0.12, 0.08, 1.42), DARK)
        m.box((0, 0.10, sx * 0.62), (1.42, 0.06, 0.12), DARK)
    m.box((0, 0.70, 0), (0.98, 0.05, 0.98), HAZARD)
    return m


def castle_bravo():
    m, r = Mesh(), 0.64
    rings = []
    for z in (1.45, 0.5, -0.5, -1.45):
        rings += [(z + 0.07, r), (z + 0.06, r + 0.045), (z - 0.06, r + 0.045), (z - 0.07, r)]
    m.lathe([(2.10, 0.001), (2.10, r * 0.80), (2.04, r * 0.92), (1.95, r)] + rings + [(-1.95, r), (-2.04, r * 0.92), (-2.10, r * 0.80), (-2.10, 0.001)], 44)
    for z in (1.45, 0.5, -0.5, -1.45):
        for k in range(12):
            m.box((0, r + 0.055, z), (0.05, 0.035, 0.16), DARK, rz(30 * k))
    m.box((0, r + 0.12, 0.95), (0.30, 0.22, 0.46), FIN)
    m.tube([(0.0, r + 0.20, 0.72), (0.1, r + 0.26, 0.3), (0.05, r + 0.14, -0.2), (0.12, r + 0.05, -0.9)], 0.022, DARK, 7)
    m.tube([(0.08, r + 0.20, 0.72), (0.2, r + 0.22, 0.2), (0.16, r + 0.08, -0.4)], 0.016, ACCENT, 6)
    for side in (-1, 1):
        m.tube([(side * 0.2, 0.25, 2.09), (side * 0.2, 0.25, 2.22)], 0.05, DARK, 10)
    cradle(m, 0.82, r, (1.0, -1.0), 1.25)
    return m


def davy_crockett():
    m, r = Mesh(), 0.165
    m.lathe([(0.52, 0.001)] + ellipse(0.52, 0.12, 0.0, r, 10)[1:] + [(0.10, r + 0.006), (0.06, r + 0.006), (0.04, r)]
            + [(0.10 - 0.42 * math.sin(a), r * math.cos(a) ** 0.8) for a in np.linspace(0.2, 1.15, 7)] + [(-0.36, 0.055), (-0.48, 0.055), (-0.48, 0.001)], 30)
    for k in range(4):
        rot = rz(45 + 90 * k)
        m.box((0, 0.128, -0.40), (0.010, 0.176, 0.13), FIN, rot)
        m.box((0, 0.155, -0.41), (0.315, 0.010, 0.12), FIN, rz(90 * k))
    m.tube([(0, 0, 0.51), (0, 0, 0.56)], 0.018, DARK, 8)
    cradle(m, 0.30, r, (0.16, -0.14), 0.36)
    return m


def experimental():
    m = Mesh()
    m.lathe([(0.94, 0.001), (0.94, 0.24), (0.90, 0.31), (0.80, 0.335), (0.72, 0.335), (0.71, 0.36), (0.66, 0.36), (0.65, 0.335), (0.36, 0.335), (0.35, 0.36), (0.30, 0.36), (0.29, 0.335), (0.10, 0.335)], 36, up=True)
    m.box((0, 0.05, 0), (0.90, 0.10, 0.90), DARK)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.tube([(sx * 0.38, 0.10, sz * 0.38), (sx * 0.38, 0.86, sz * 0.38)], 0.028, FIN, 8)
    for y in (0.20, 0.84):
        for s in (-1, 1):
            m.box((s * 0.38, y, 0), (0.035, 0.05, 0.76), HAZARD)
            m.box((0, y, s * 0.38), (0.76, 0.05, 0.035), HAZARD)
    m.box((0, 0.52, 0.355), (0.30, 0.24, 0.07), DARK)
    m.box((0.06, 0.55, 0.395), (0.13, 0.10, 0.02), ACCENT)
    m.tube([(0.0, 0.94, 0.0), (0.0, 1.0, 0.0)], 0.05, ACCENT, 10)
    return m


# ---------------------------------------------------------------- textures

def noise(rng, size, octaves, wrap=True):
    out = np.zeros((size, size)); amp = 1.0
    for o in octaves:
        g = rng.random((o, o)); g = np.pad(g, ((0, 1), (0, 1)), mode="wrap")
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((size + size // o, size + size // o), Image.BICUBIC)
        out += amp * np.asarray(im)[:size, :size] / 255.0; amp *= 0.55
    return (out - out.min()) / (out.max() - out.min())


def shade(rng, base, wear, grime, streak):
    """Painted metal: tonal drift, brushed streaks, chips down to bare metal, dirt settling into low spots."""
    drift = noise(rng, T, (4, 8, 16, 64))
    fine = rng.normal(size=(T, T)) * 0.012
    lines = np.repeat(rng.normal(size=(1, T)), T, 0) * streak
    k = 0.90 + 0.18 * drift + fine + lines
    rgb = np.clip(np.array(base) / 255.0 * k[..., None], 0, 1)
    dirt = np.clip(noise(rng, T, (5, 11, 23, 47)) - 0.52, 0, 1) * 2.0 * grime
    rgb = rgb * (1 - dirt[..., None]) + np.array([0.13, 0.11, 0.09]) * dirt[..., None]
    chips = np.clip((noise(rng, T, (24, 48, 96)) - (1 - wear)) * 14, 0, 1)
    rgb = rgb * (1 - chips[..., None]) + np.array([0.60, 0.60, 0.58]) * chips[..., None]
    return rgb


FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def stencil(img, text, xy, size, color, angle=90, alpha=200):
    try:
        font = ImageFont.truetype(FONT, size)
    except OSError:
        font = ImageFont.load_default(size)
    w, h = int(ImageDraw.Draw(img).textlength(text, font)) + 4, size + 8
    layer = Image.new("RGBA", (w, h))
    ImageDraw.Draw(layer).text((2, 2), text, font=font, fill=color + (alpha,))
    layer = layer.rotate(angle, expand=True)
    img.alpha_composite(layer, (int(xy[0] - layer.width / 2), int(xy[1] - layer.height / 2)))


def bake(name, base, wear=0.12, grime=0.45, streak=0.015, fin=None, accent=(168, 32, 26), seams=(), rivets=(), stripes=(), marks=(), longitudinal=0, seal=None):
    rng = np.random.default_rng(sum(map(ord, name)))
    rgb = shade(rng, base, wear, grime, streak)
    img = Image.fromarray((rgb * 255).astype(np.uint8)).convert("RGBA")
    d = ImageDraw.Draw(img, "RGBA")
    for v0, v1, color in stripes:
        band = Image.fromarray((shade(rng, color, wear * 1.3, grime, streak) * 255).astype(np.uint8)).convert("RGBA")
        img.paste(band.crop((0, int(v0 * BODY), T, int(v1 * BODY))), (0, int(v0 * BODY)))
    for v in seams:
        y = int(v * BODY)
        if seal:
            wob = np.cumsum(rng.normal(size=T)) * 0.05
            for x in range(T):
                h = 4 + abs(wob[x] - wob.mean()) * 1.4
                d.line([(x, y - h), (x, y + h)], fill=seal + (235,))
        else:
            d.line([(0, y), (T, y)], fill=(18, 18, 18, 210), width=2)
            d.line([(0, y + 2), (T, y + 2)], fill=(255, 255, 255, 50), width=1)
    for i in range(longitudinal):
        x = int((i + 0.5) * T / longitudinal)
        d.line([(x, 0), (x, BODY)], fill=(20, 20, 20, 150) if not seal else seal + (215,), width=2 if not seal else 5)
    for v, count in rivets:
        y = int(v * BODY)
        for i in range(count):
            x = (i + 0.5) * T / count
            d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(25, 25, 25, 190))
            d.ellipse([x - 1.6, y - 2, x + 0.8, y + 0.4], fill=(230, 230, 230, 120))
    for text, xy, size, color, angle in marks:
        # Lying bodies read from nose to tail on one side and from tail to nose on the other.
        stencil(img, text, (xy[0] * T, xy[1] * BODY), size, color, angle if angle == 0 or xy[0] < 0.5 else -angle)
    # Swatches
    sw = T // 4
    fins = Image.fromarray((shade(rng, fin or base, wear * 1.6, grime, 0.03) * 255).astype(np.uint8)).convert("RGBA")
    steel = Image.fromarray((shade(rng, (62, 63, 66), 0.10, 0.6, 0.03) * 255).astype(np.uint8)).convert("RGBA")
    acc = Image.fromarray((shade(rng, accent, 0.06, 0.25, 0.01) * 255).astype(np.uint8)).convert("RGBA")
    haz = Image.fromarray((shade(rng, (214, 168, 28), 0.10, 0.35, 0.01) * 255).astype(np.uint8)).convert("RGBA")
    hd = ImageDraw.Draw(haz, "RGBA")
    for x in range(-T, T * 2, 44):
        hd.polygon([(x, 0), (x + 22, 0), (x + 22 - sw, sw), (x - sw, sw)], fill=(24, 24, 24, 235))
    for i, s in enumerate((fins, steel, haz, acc)):
        img.paste(s.crop((0, 0, sw, sw)), (i * sw, BODY))
    f = ImageDraw.Draw(img, "RGBA")
    for i in (FIN, DARK):
        f.rectangle([i * sw + 4, BODY + 4, (i + 1) * sw - 5, T - 5], outline=(15, 15, 15, 120), width=2)
        for k in range(6):
            for e in (12, sw - 14):
                f.ellipse([i * sw + 14 + k * 19, BODY + e, i * sw + 18 + k * 19, BODY + e + 4], fill=(20, 20, 20, 170))
    out = ASSETS / f"textures/device/{name}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").filter(ImageFilter.UnsharpMask(1.2, 60, 2)).save(out, optimize=True)


def textures():
    white, black, red = (226, 224, 214), (20, 20, 20), (150, 26, 22)
    bake("little_boy", (74, 80, 78), 0.13, 0.55, seams=(0.17, 0.42, 0.62), rivets=((0.15, 26), (0.44, 32), (0.60, 26)), stripes=((0.345, 0.375, (52, 54, 54)),),
         marks=(("L-11", (0.24, 0.30), 26, white, 90), ("NO STEP", (0.30, 0.52), 13, white, 90), ("60-59-45", (0.76, 0.28), 16, white, 90), ("L-11", (0.76, 0.52), 24, white, 90)), accent=(52, 128, 58))
    bake("fat_man", (196, 152, 44), 0.07, 0.42, seams=(0.24, 0.42, 0.55), seal=(34, 30, 27), rivets=((0.22, 24), (0.57, 30)), fin=(182, 142, 46),
         marks=(("F-31", (0.23, 0.33), 30, black, 90), ("F-31", (0.77, 0.33), 30, black, 90)))
    bake("tsar_bomba", (178, 182, 180), 0.08, 0.35, seams=(0.10, 0.235, 0.34, 0.48, 0.60, 0.72, 0.84), longitudinal=8, rivets=((0.24, 48), (0.335, 48), (0.485, 48), (0.595, 48), (0.73, 40)),
         stripes=((0.0, 0.055, (46, 48, 50)), (0.62, 0.65, (156, 34, 30))), fin=(160, 164, 162),
         marks=(("AN602", (0.24, 0.41), 44, (150, 30, 26), 90), ("AN602", (0.76, 0.41), 44, (150, 30, 26), 90)))
    bake("trinity", (148, 146, 138), 0.12, 0.6, seams=(0.2, 0.35, 0.5, 0.65, 0.8), longitudinal=10, rivets=((0.33, 40), (0.37, 40), (0.63, 40), (0.67, 40)), fin=(120, 116, 104), accent=(196, 164, 92))
    bake("castle_bravo", (206, 206, 200), 0.07, 0.32, seams=(0.32, 0.5, 0.68), rivets=((0.2, 36), (0.8, 36)), fin=(122, 128, 126), accent=(38, 74, 142),
         marks=(("SHRIMP", (0.24, 0.40), 21, black, 90), ("TX-21", (0.24, 0.60), 24, black, 90), ("SHRIMP", (0.76, 0.40), 21, black, 90), ("TX-21", (0.76, 0.60), 24, black, 90)))
    bake("davy_crockett", (84, 90, 56), 0.10, 0.45, seams=(0.44, 0.52), rivets=((0.5, 20),), stripes=((0.40, 0.425, (200, 162, 40)),), fin=(78, 84, 54),
         marks=(("M388", (0.24, 0.28), 30, (206, 172, 60), 90), ("M388", (0.76, 0.28), 30, (206, 172, 60), 90)))
    bake("experimental", (88, 96, 104), 0.10, 0.4, seams=(0.42, 0.72), rivets=((0.40, 36), (0.75, 36)), stripes=((0.47, 0.54, (212, 166, 30)),), fin=(126, 132, 138), accent=(214, 44, 30),
         marks=(("XP-0", (0.50, 0.62), 28, white, 0), ("XP-0", (0.25, 0.62), 28, white, 0)))


if __name__ == "__main__":
    for build in (little_boy, fat_man, tsar_bomba, trinity, castle_bravo, davy_crockett, experimental):
        for Mesh.far in (False, True):
            print(build.__name__, "far" if Mesh.far else "near", build().write(build.__name__), "quads")
    textures()
