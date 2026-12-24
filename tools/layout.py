"""Shared room layout. Blender coordinates: X right, Y depth, Z up. Metres.

The room is one enclosed public toilet:
  * basin counter along the left wall, mirrors above it         (reference photo 2)
  * three tiled cubicles on the right                           (reference photo 2)
      S1 cream tile, brown stone floor, close-coupled pan       (reference photo 1)
      S2 ochre joinery, star tile, high-level cistern, red door (reference photo 3)
      S3 wrecked, unlit
  * urinal alcove on the right, in front of the cubicles
Every flat wall face is a "panel": origin, U and V axes, size. Paint, grime and
light textures are all addressed through the same panel -> atlas mapping.
"""
import json, os
RX, RY = 4.7, 5.6          # room size
WH = 2.7                   # wall height (eaves)
PH = 2.12                  # partition height
SX = 3.1                   # front plane of cubicles
PT = 0.1                   # partition thickness
STALLS = [(2.1, 3.2), (3.3, 4.4), (4.5, 5.6)]
DOOR_W, DOOR_H, DOOR_Z = 0.70, 1.86, 0.12
# door opening (y range) inside each cubicle front
DOORS = [(2.32, 3.04), (3.50, 4.22), (4.70, 5.42)]
COUNTER_D, COUNTER_Z = 0.56, 0.84
COUNTER_Y = (0.75, 5.6)
SINK_Y = [1.40, 2.50, 3.60, 4.70]
ENTR = (0.75, 1.70, 2.08)  # entrance door x0,x1,height on the front wall
URINAL_Y = [0.42, 1.02, 1.62]
TUBES = [  # name, centre, axis, length, light group
    ("tubeA", (1.55, 1.75, 2.52), "y", 1.2, 0),
    ("tubeB", (1.55, 4.25, 2.52), "y", 1.2, 1),
    ("tubeC", (3.95, 0.95, 2.56), "x", 0.6, 0),
    ("bulb1", (4.12, 2.65, 2.42), "x", 0.35, 0),
    ("bulb2", (3.92, 3.85, 2.45), "y", 0.6, 0),
    ("bulb3", (3.84, 5.04, 2.45), "x", 0.45, 0),
]
def P(name, o, u, w, h, v=(0, 0, 1), d=1.0): return dict(name=name, o=o, u=u, v=v, w=w, h=h, d=d)
PANELS = [
    P("L",  (0, 0, 0),    (0, 1, 0),  RY, WH),
    P("B",  (0, RY, 0),   (1, 0, 0),  RX, WH),
    P("F",  (RX, 0, 0),   (-1, 0, 0), RX, WH),
    P("R",  (RX, RY, 0),  (0, -1, 0), RY, WH),
    P("PE", (SX, 2.0, 0), (1, 0, 0),  RX - SX, PH),
    P("PF", (SX, RY, 0),  (0, -1, 0), RY - 2.0, PH),
    P("PI", (SX + PT, 2.0, 0), (0, 1, 0), RY - 2.0, PH, d=0.5),
]
for i, (a, b) in enumerate(STALLS):
    PANELS.append(P(f"S{i+1}L", (RX, a, 0), (-1, 0, 0), RX - SX - PT, PH))
    if i < 2: PANELS.append(P(f"S{i+1}R", (SX + PT, b, 0), (1, 0, 0), RX - SX - PT, PH))
# doors: local panels (origin at hinge, resolved by the builder)
for i in range(3):
    PANELS.append(P(f"D{i+1}O", (0, 0, 0), (1, 0, 0), DOOR_W, DOOR_H))
    PANELS.append(P(f"D{i+1}I", (0, 0, 0), (1, 0, 0), DOOR_W, DOOR_H))
PANELS.append(P("ED", (ENTR[1], 0.0, 0), (-1, 0, 0), ENTR[1] - ENTR[0], ENTR[2]))
BY = {p["name"]: p for p in PANELS}
PAGE_W, PAGE_H, PAD = 8192, 4096, 24
FLOOR_TEX = 4096

def pack(density, pages=4):
    """Greedy max-rects packing with rotation. density in px per metre."""
    free = [[(0, 0, PAGE_W, PAGE_H)] for _ in range(pages)]
    out = {}
    for p in sorted(PANELS, key=lambda p: -p["w"] * p["h"] * p["d"] ** 2):
        k = density * p["d"]; w0, h0 = int(p["w"] * k) + PAD * 2, int(p["h"] * k) + PAD * 2
        best = None
        for pg in range(pages):
            for (fx, fy, fw, fh) in free[pg]:
                for rot in (0, 1):
                    w, h = (h0, w0) if rot else (w0, h0)
                    if w <= fw and h <= fh:
                        s = (min(fw - w, fh - h), pg)
                        if best is None or s < best[0]: best = (s, pg, fx, fy, w, h, rot)
        if best is None: return None
        _, pg, x, y, w, h, rot = best
        nf = []
        for (fx, fy, fw, fh) in free[pg]:
            if x >= fx + fw or x + w <= fx or y >= fy + fh or y + h <= fy: nf.append((fx, fy, fw, fh)); continue
            if x > fx: nf.append((fx, fy, x - fx, fh))
            if x + w < fx + fw: nf.append((x + w, fy, fx + fw - x - w, fh))
            if y > fy: nf.append((fx, fy, fw, y - fy))
            if y + h < fy + fh: nf.append((fx, y + h, fw, fy + fh - y - h))
        free[pg] = [a for i, a in enumerate(nf) if not any(j != i and b[0] <= a[0] and b[1] <= a[1] and b[0]+b[2] >= a[0]+a[2] and b[1]+b[3] >= a[1]+a[3] and (a != b or j < i) for j, b in enumerate(nf))]
        out[p["name"]] = dict(page=pg, x=x + PAD, y=y + PAD, rot=rot, k=k)
    return out

def atlas():
    lo = 1300
    while lo > 600:
        a = pack(lo)
        if a: return lo, a
        lo -= 5
DENS, ATLAS = atlas()

def atlas_uv(name, u, v):
    """panel metres -> atlas uv in 0..1 (v up). Accepts numpy arrays."""
    a = ATLAS[name]; k = a["k"]
    if a["rot"]:  # panel +u runs up the page, panel +v runs to -x
        h = BY[name]["h"] * k
        return (a["x"] + h - v * k) / PAGE_W, (a["y"] + u * k) / PAGE_H, a["page"]
    return (a["x"] + u * k) / PAGE_W, (a["y"] + v * k) / PAGE_H, a["page"]

if __name__ == "__main__":
    print("density px/m", DENS, "fill", sum(p["w"]*p["h"]*p["d"]**2 for p in PANELS)*DENS**2/(4*PAGE_W*PAGE_H))
    for k, a in ATLAS.items(): print(k, a)
