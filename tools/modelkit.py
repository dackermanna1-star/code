"""Small toolkit that turns painted boxes into Minecraft block models.

Boxes are described in "machine space": model pixels, x to the player's right, y up and z towards the
player, spanning the whole multi-block machine. Every face gets its own painted region in a texture
atlas. On export static geometry is sliced along block boundaries so each block of a machine owns the
geometry inside it (and is lit by its own light level), while animated parts become separate models
centred on their pivot.
"""
import json
import math
import os
import re
import zlib

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "..", "src", "main", "resources", "assets", "arcadecraft")
JAVA_FONT = os.path.join(HERE, "..", "src", "main", "java", "dev", "arcadecraft", "sim", "PixelFont.java")
FACE_NAMES = {"n": "north", "s": "south", "e": "east", "w": "west", "u": "up", "d": "down"}


def rgb(value):
    """'#rrggbb' to a float triple."""
    value = value.lstrip("#")
    return np.array([int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as file:
        json.dump(data, file, separators=(",", ":"))
        file.write("\n")


# --- pixel font (shared with the in-game screens) -------------------------------------------------

def _load_font():
    source = open(JAVA_FONT).read()
    body = source.split("COLUMNS = {")[1].split("};")[0]
    return [int(value, 16) for value in re.findall(r"0x([0-9A-Fa-f]{2})", body)]


FONT = _load_font()


def text_mask(text, scale=1, spacing=1):
    """Boolean mask of a line of text in the arcade font."""
    width = len(text) * (5 + spacing) - spacing
    mask = np.zeros((7, width), bool)
    for i, char in enumerate(text.upper()):
        for column in range(5):
            bits = FONT[(ord(char) - 32) * 5 + column]
            for row in range(7):
                mask[row, i * (5 + spacing) + column] = bits >> row & 1
    return np.kron(mask, np.ones((scale, scale), bool))


def dilate(mask, radius=1):
    out = mask.copy()
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            out |= np.roll(np.roll(mask, dy, 0), dx, 1)
    return out


# --- painting -------------------------------------------------------------------------------------

class Face:
    """Drawing context for one box face, as seen from outside the box."""

    def __init__(self, name, lo, hi, res):
        self.name = name
        x0, y0, z0 = lo
        x1, y1, z1 = hi
        self.w, self.h = {"n": (x1 - x0, y1 - y0), "s": (x1 - x0, y1 - y0), "e": (z1 - z0, y1 - y0), "w": (z1 - z0, y1 - y0),
                          "u": (x1 - x0, z1 - z0), "d": (x1 - x0, z1 - z0)}[name]
        self.tw, self.th = max(1, round(self.w * res)), max(1, round(self.h * res))
        self.res = res
        self.u = (np.arange(self.tw) + 0.5) / self.tw * self.w
        self.v = (np.arange(self.th) + 0.5) / self.th * self.h
        self.u, self.v = np.meshgrid(self.u, self.v)
        u, v = self.u, self.v
        full = lambda value: np.full_like(u, value)
        self.x = {"n": x1 - u, "e": full(x1), "w": full(x0)}.get(name, x0 + u)
        self.y = {"u": full(y1), "d": full(y0)}.get(name, y1 - v)
        self.z = {"n": full(z0), "s": full(z1), "e": z1 - u, "w": z0 + u, "u": z0 + v, "d": z1 - v}[name]
        self.rng = np.random.default_rng(zlib.crc32(repr((name, lo, hi)).encode()))
        self.px = np.zeros((self.th, self.tw, 4))
        self.px[..., 3] = 1

    # Each helper mutates the texel buffer and returns self so painters can chain.
    def fill(self, color):
        self.px[..., :3] = rgb(color) if isinstance(color, str) else color
        return self

    def where(self, mask, color, alpha=1.0):
        target = rgb(color) if isinstance(color, str) else color
        self.px[mask, :3] = self.px[mask, :3] * (1 - alpha) + target * alpha
        return self

    def alpha(self, value, mask=None):
        self.px[..., 3][mask if mask is not None else slice(None)] = value
        return self

    def grain(self, amount=0.03, brushed=None):
        noise = self.rng.uniform(-1, 1, (self.th, self.tw))
        if brushed == "h":
            noise = np.repeat(self.rng.uniform(-1, 1, (self.th, 1)), self.tw, 1) * 0.75 + noise * 0.25
        elif brushed == "v":
            noise = np.repeat(self.rng.uniform(-1, 1, (1, self.tw)), self.th, 0) * 0.75 + noise * 0.25
        self.px[..., :3] *= (1 + amount * noise)[..., None]
        return self

    def shade(self, top=0.06, bottom=-0.10):
        t = self.v / self.h
        self.px[..., :3] *= (1 + top * (1 - t) + bottom * t)[..., None]
        return self

    def bevel(self, light=0.22, dark=0.28):
        if self.tw > 3 and self.th > 3:
            p = self.px[..., :3]
            p[0] = p[0] * (1 - light) + light
            p[1:-1, 0] = p[1:-1, 0] * (1 - light * 0.6) + light * 0.6
            p[-1] *= 1 - dark
            p[1:-1, -1] *= 1 - dark * 0.7
        return self

    def rect(self, u0, v0, u1, v1, color, alpha=1.0):
        return self.where((self.u >= u0) & (self.u < u1) & (self.v >= v0) & (self.v < v1), color, alpha)

    def disc(self, cu, cv, radius, color, alpha=1.0):
        return self.where((self.u - cu) ** 2 + (self.v - cv) ** 2 < radius ** 2, color, alpha)

    def screw(self, cu, cv):
        return self.disc(cu, cv, 0.55, "#8a909c").disc(cu - 0.12, cv - 0.12, 0.28, "#d8dce4")

    def text(self, text, cu, cv, scale, color, outline=None, glow=None, gradient=None):
        """Text centred on (cu, cv) in face pixels; scale is texels per font dot."""
        mask = np.zeros((self.th, self.tw), bool)
        glyphs = text_mask(text, scale)
        gh, gw = glyphs.shape
        left = round(cu * self.res - gw / 2)
        top = round(cv * self.res - gh / 2)
        for row in range(gh):
            for column in range(gw):
                if glyphs[row, column] and 0 <= top + row < self.th and 0 <= left + column < self.tw:
                    mask[top + row, left + column] = True
        if glow:
            self.where(dilate(mask, scale + 1), glow, 0.55)
        if outline:
            self.where(dilate(mask, max(1, scale // 2)), outline)
        self.where(mask, color)
        if gradient:
            rows = (np.arange(self.th) - top) / max(1, gh - 1)
            blend = np.clip(rows, 0, 1)[:, None, None]
            ramp = rgb(color) * (1 - blend) + rgb(gradient) * blend
            self.px[..., :3] = np.where(mask[..., None], np.broadcast_to(ramp, self.px[..., :3].shape), self.px[..., :3])
        return self

    def sprite(self, rows, palette, cu, cv, scale):
        """Pixel-art stamp centred on (cu, cv)."""
        sh, sw = len(rows), len(rows[0])
        left, top = round(cu * self.res - sw * scale / 2), round(cv * self.res - sh * scale / 2)
        for r, row in enumerate(rows):
            for c, char in enumerate(row):
                if char in palette:
                    y0, x0 = max(0, top + r * scale), max(0, left + c * scale)
                    self.px[y0:max(0, top + (r + 1) * scale), x0:max(0, left + (c + 1) * scale), :3] = rgb(palette[char])
        return self


def plastic(color, grain=0.022, bevel=True):
    def paint(f):
        f.fill(color).grain(grain).shade()
        if bevel:
            f.bevel()
    return paint


def metal(color="#9aa2b0", direction="h"):
    return lambda f: f.fill(color).grain(0.07, direction).shade(0.12, -0.14).bevel(0.35, 0.35)


def flat(color):
    return lambda f: f.fill(color)


def glass(tint="#cfeaff", strength=0.10):
    """Mostly clear pane with a bright frame edge and diagonal glints."""
    def paint(f):
        f.fill(tint).alpha(strength)
        glint = ((f.u + f.v) % 11 < 1.2) | ((f.u + f.v + 2.6) % 11 < 0.5)
        f.alpha(strength + 0.13, glint)
        edge = np.zeros_like(glint)
        edge[0], edge[-1], edge[:, 0], edge[:, -1] = True, True, True, True
        f.alpha(0.42, edge)
        f.where(edge | glint, "#ffffff", 0.7)
    return paint


# --- geometry -------------------------------------------------------------------------------------

class Box:
    def __init__(self, lo, hi, faces, rot, glow, shade):
        self.lo, self.hi, self.faces, self.rot, self.glow, self.shade = lo, hi, faces, rot, glow, shade


class Model:
    """A machine or prop: static boxes plus named animated parts sharing one atlas."""

    def __init__(self, name, size=(1, 1, 1)):
        self.name = name
        self.size = size
        self.static = []
        self.parts = {}
        self.pivots = {}
        self._target = self.static
        self._regions = []
        self._dedupe = {}
        self.texture = None

    def part(self, name, pivot=None):
        """Starts an animated part. Its boxes use coordinates relative to the pivot."""
        self._target = self.parts.setdefault(name, [])
        self.pivots[name] = pivot
        return self

    def body(self):
        self._target = self.static
        return self

    def box(self, lo, hi, paint, faces="nsewud", res=2, rot=None, glow=0, shade=True):
        """paint is a painter or a dict of face letter to painter with '*' as fallback.
        rot is (axis, degrees, origin). glow is a light level or a dict per face group."""
        lo, hi = tuple(map(float, lo)), tuple(map(float, hi))
        painted = {}
        for name in faces:
            painter = paint
            if isinstance(paint, dict):
                painter = paint.get(name, paint.get("*"))
                if painter is None:
                    continue
            face_res = res.get(name, res.get("*", 2)) if isinstance(res, dict) else res
            face = Face(name, lo, hi, face_res)
            painter(face)
            painted[name] = self._store(face)
        self._target.append(Box(lo, hi, painted, rot, glow, shade))
        return self

    def _store(self, face):
        pixels = (np.clip(face.px, 0, 1) * 255 + 0.5).astype(np.uint8)
        key = (pixels.shape, pixels.tobytes())
        if key not in self._dedupe:
            self._dedupe[key] = len(self._regions)
            self._regions.append({"pixels": pixels})
        return self._dedupe[key]

    # --- atlas ---
    def _pack(self):
        order = sorted(self._regions, key=lambda r: (-r["pixels"].shape[0], -r["pixels"].shape[1]))
        area = sum((r["pixels"].shape[0] + 2) * (r["pixels"].shape[1] + 2) for r in order)
        size = 32
        while True:
            if size * size >= area and self._try_pack(order, size):
                break
            size *= 2
        atlas = np.zeros((size, size, 4), np.uint8)
        for region in order:
            pixels = np.pad(region["pixels"], ((1, 1), (1, 1), (0, 0)), "edge")
            y, x = region["y"] - 1, region["x"] - 1
            atlas[y:y + pixels.shape[0], x:x + pixels.shape[1]] = pixels
        self.texture = atlas
        self.texture_size = size

    @staticmethod
    def _try_pack(order, size):
        x = y = shelf = 0
        for region in order:
            h, w = region["pixels"].shape[0] + 2, region["pixels"].shape[1] + 2
            if w > size:
                return False
            if x + w > size:
                x, y, shelf = 0, y + shelf, 0
            if y + h > size:
                return False
            region["x"], region["y"] = x + 1, y + 1
            x, shelf = x + w, max(shelf, h)
        return True

    # --- export ---
    def _element(self, box, lo, hi, offset):
        element = {"from": [round(a - o, 4) for a, o in zip(lo, offset)], "to": [round(a - o, 4) for a, o in zip(hi, offset)], "faces": {}}
        for name, index in box.faces.items():
            region = self._regions[index]
            rect = self._face_window(name, box, lo, hi)
            if rect is None:
                continue
            u0, v0, u1, v1 = rect
            h, w = region["pixels"].shape[:2]
            unit = 16 / self.texture_size
            element["faces"][FACE_NAMES[name]] = {
                "uv": [round((region["x"] + u0 * w) * unit, 5), round((region["y"] + v0 * h) * unit, 5),
                       round((region["x"] + u1 * w) * unit, 5), round((region["y"] + v1 * h) * unit, 5)],
                "texture": "#t"}
        if box.rot:
            axis, angle, origin = box.rot
            element["rotation"] = {"axis": axis, "angle": angle, "origin": [round(a - o, 4) for a, o in zip(origin, offset)]}
        if box.glow:
            element["light_emission"] = box.glow
        if not box.shade:
            element["shade"] = False
        return element

    @staticmethod
    def _face_window(name, box, lo, hi):
        """Normalised sub-rectangle of a face covered by a slice, or None when the slice does not touch it."""
        axis = {"e": 0, "w": 0, "u": 1, "d": 1, "n": 2, "s": 2}[name]
        outer = box.hi if name in "eus" else box.lo
        inner = hi if name in "eus" else lo
        if abs(outer[axis] - inner[axis]) > 1e-6:
            return None

        def span(i, flip):
            size = box.hi[i] - box.lo[i]
            a, b = (lo[i] - box.lo[i]) / size, (hi[i] - box.lo[i]) / size
            return (1 - b, 1 - a) if flip else (a, b)
        u = {"n": span(0, True), "s": span(0, False), "e": span(2, True), "w": span(2, False), "u": span(0, False), "d": span(0, False)}[name]
        v = {"u": span(2, False), "d": span(2, True)}.get(name) or span(1, True)
        return u[0], v[0], u[1], v[1]

    def _slices(self, box):
        """Cuts a box along block boundaries; rotated boxes stay whole in the block holding their centre."""
        def cell(i, value):
            return min(self.size[i] - 1, max(0, int(math.floor(value / 16))))
        if box.rot:
            yield tuple(cell(i, (box.lo[i] + box.hi[i]) / 2) for i in range(3)), box.lo, box.hi
            return
        cuts = []
        for i in range(3):
            points = [box.lo[i]] + [16.0 * k for k in range(1, self.size[i]) if box.lo[i] < 16 * k < box.hi[i]] + [box.hi[i]]
            cuts.append(list(zip(points, points[1:])))
        for xs in cuts[0]:
            for ys in cuts[1]:
                for zs in cuts[2]:
                    lo, hi = (xs[0], ys[0], zs[0]), (xs[1], ys[1], zs[1])
                    yield tuple(cell(i, (lo[i] + hi[i]) / 2) for i in range(3)), lo, hi

    def _model_json(self, elements, display=None):
        texture = f"arcadecraft:block/{self.name}"
        data = {"ambientocclusion": False, "textures": {"t": texture, "particle": texture}, "elements": elements}
        if display:
            data["gui_light"] = "side"
            data["display"] = display
        return data

    def part_index(self, cell):
        x, y, z = cell
        return x + self.size[0] * (y + self.size[1] * z)

    def export(self, item_parts=(), item_scale=None, item_shift=(0, 0, 0), multiblock=True):
        self._pack()
        textures = os.path.join(ASSETS, "textures", "block")
        os.makedirs(textures, exist_ok=True)
        Image.fromarray(self.texture).save(os.path.join(textures, self.name + ".png"), optimize=True)
        models = os.path.join(ASSETS, "models", "block")

        w, h, d = self.size
        blocks = {self.part_index((x, y, z)): [] for x in range(w) for y in range(h) for z in range(d)}
        for box in self.static:
            for cell, lo, hi in self._slices(box):
                element = self._element(box, lo, hi, tuple(16 * c for c in cell))
                if element["faces"]:
                    blocks[self.part_index(cell)].append(element)
        if self.static:
            rotation = {"south": 0, "west": 90, "north": 180, "east": 270}
            variants = {}
            for index, elements in blocks.items():
                name = f"{self.name}_{index}" if multiblock and w * h * d > 1 else self.name
                save_json(os.path.join(models, name + ".json"), self._model_json(elements))
                for facing, angle in rotation.items():
                    key = f"facing={facing}" + (f",part={index}" if multiblock and w * h * d > 1 else "")
                    variant = {"model": f"arcadecraft:block/{name}"}
                    if angle:
                        variant["y"] = angle
                    variants[key] = variant
            save_json(os.path.join(ASSETS, "blockstates", self.name + ".json"), {"variants": variants})
        for name, boxes in self.parts.items():
            elements = [self._element(box, box.lo, box.hi, (-8, -8, -8)) for box in boxes]
            save_json(os.path.join(models, f"{self.name}_{name}.json"), self._model_json(elements))

        if item_scale is not None:
            shift = [(8 - 8 * s) for s in self.size]
            elements = []
            for box in self.static:
                elements.append(self._element(box, box.lo, box.hi, tuple(-a for a in shift)))
            for name, pivot in item_parts:
                for box in self.parts[name]:
                    offset = tuple(-(a + p) for a, p in zip(shift, pivot))
                    elements.append(self._element(box, box.lo, box.hi, offset))
            for element in elements:
                for corner in ("from", "to"):
                    assert all(-16 <= value <= 32 for value in element[corner]), (self.name, element[corner])
            g = item_scale
            sx, sy, sz = item_shift
            display = {
                "gui": {"rotation": [25, -40, 0], "translation": [sx, sy, sz], "scale": [g, g, g]},
                "ground": {"rotation": [0, 0, 0], "translation": [0, 2, 0], "scale": [g * 0.42] * 3},
                "fixed": {"rotation": [0, 180, 0], "translation": [0, 0, 0], "scale": [g * 0.85] * 3},
                "thirdperson_righthand": {"rotation": [75, 200, 0], "translation": [0, 2.5, 0], "scale": [g * 0.55] * 3},
                "firstperson_righthand": {"rotation": [0, 200, 0], "translation": [0, 2, 0], "scale": [g * 0.6] * 3},
                "firstperson_lefthand": {"rotation": [0, 160, 0], "translation": [0, 2, 0], "scale": [g * 0.6] * 3},
            }
            save_json(os.path.join(ASSETS, "models", "item", self.name + ".json"), self._model_json(elements, display))
            save_json(os.path.join(ASSETS, "items", self.name + ".json"), {"model": {"type": "minecraft:model", "model": f"arcadecraft:item/{self.name}"}})
        return self

    # --- offline preview ---
    def preview(self, path, eye, target, fov=40, size=(420, 420), poses=()):
        """Ray-casts the painted boxes for a quick look without launching the game."""
        if self.texture is None:
            self._pack()
        w, h = size
        eye, target = np.array(eye, float), np.array(target, float)
        forward = target - eye
        forward /= np.linalg.norm(forward)
        right = np.cross(forward, [0, 1, 0])
        right /= np.linalg.norm(right)
        up = np.cross(right, forward)
        scale = math.tan(math.radians(fov / 2))
        px, py = np.meshgrid((np.arange(w) + 0.5) / w * 2 - 1, 1 - (np.arange(h) + 0.5) / h * 2)
        rays = forward + (px * scale * w / h)[..., None] * right + (py * scale)[..., None] * up
        layers = []
        jobs = [(box, np.zeros(3)) for box in self.static]
        for name, pivot in poses:
            jobs += [(box, np.array(pivot, float)) for box in self.parts[name]]
        for box, offset in jobs:
            o, r = eye - offset, rays
            if box.rot:
                axis, angle, origin = box.rot
                a = math.radians(-angle)
                c, s = math.cos(a), math.sin(a)
                m = {"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis]
                m = np.array(m)
                o = m @ (o - np.array(origin)) + np.array(origin)
                r = rays @ m.T
            for name, index in box.faces.items():
                axis = {"e": 0, "w": 0, "u": 1, "d": 1, "n": 2, "s": 2}[name]
                plane = box.hi[axis] if name in "eus" else box.lo[axis]
                sign = 1 if name in "eus" else -1
                if (o[axis] - plane) * sign <= 0:
                    continue
                with np.errstate(divide="ignore", invalid="ignore"):
                    depth = (plane - o[axis]) / r[..., axis]
                    hit = o + r * depth[..., None]
                face = [None] * 3
                ok = depth > 0
                for i in range(3):
                    if i != axis:
                        t = (hit[..., i] - box.lo[i]) / (box.hi[i] - box.lo[i])
                        ok &= (t >= 0) & (t < 1)
                        face[i] = t
                if not ok.any():
                    continue
                u, v = {"n": (1, 0), "s": (0, 0)}.get(name, (0, 0)), None
                if name in "ns":
                    u, v = (1 - face[0] if name == "n" else face[0]), 1 - face[1]
                elif name in "ew":
                    u, v = (1 - face[2] if name == "e" else face[2]), 1 - face[1]
                else:
                    u, v = face[0], (face[2] if name == "u" else 1 - face[2])
                pixels = self._regions[index]["pixels"]
                th, tw = pixels.shape[:2]
                iu, iv = np.clip((u[ok] * tw).astype(int), 0, tw - 1), np.clip((v[ok] * th).astype(int), 0, th - 1)
                sample = pixels[iv, iu] / 255.0
                light = 1 if box.glow else {"u": 1, "d": 0.5, "n": 0.8, "s": 0.8, "e": 0.62, "w": 0.62}[name]
                layers.append((ok, depth[ok], np.concatenate([sample[:, :3] * light, sample[:, 3:]], 1)))
        image = np.zeros((h, w, 3)) + np.array([0.30, 0.34, 0.42])
        zbuf = np.full((h, w), np.inf)
        for ok, depth, colour in layers:
            solid = colour[:, 3] > 0.9
            idx = np.nonzero(ok)
            closer = solid & (depth < zbuf[idx])
            target_idx = (idx[0][closer], idx[1][closer])
            image[target_idx], zbuf[target_idx] = colour[closer, :3], depth[closer]
        for ok, depth, colour in layers:
            idx = np.nonzero(ok)
            show = (colour[:, 3] > 0.02) & (colour[:, 3] <= 0.9) & (depth < zbuf[idx])
            target_idx = (idx[0][show], idx[1][show])
            a = colour[show, 3:]
            image[target_idx] = image[target_idx] * (1 - a) + colour[show, :3] * a
        Image.fromarray((np.clip(image, 0, 1) * 255).astype(np.uint8)).save(path)
