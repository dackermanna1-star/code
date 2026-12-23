#!/usr/bin/env python3
"""Downloads CC0 PBR scans from Poly Haven and packs them into the game's texture layers.

Each layer becomes two 512x512 WebP files in public/tex:
  <n>_c.webp  sRGB albedo
  <n>_n.webp  R,G = tangent-space normal XY (OpenGL), B = roughness
plus manifest.json holding the real-world tile size (metres) of every layer.

usage: python3 tools/fetch_textures.py [cache_dir]
"""
import json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import numpy as np

# name, polyhaven id, neutral (desaturate + normalise so it can be tinted), tile override in metres, gain
LAYERS = [
    ("brickRed", "red_brick", False, 0, 1.0),
    ("brickOrange", "brick_wall_006", False, 0, 1.0),
    ("brickDark", "red_brick_03", False, 0, 1.0),
    ("brickTan", "brick_wall_003", False, 0, 1.0),
    ("brickPaint", "white_sandstone_bricks_03", True, 0, 1.0),
    ("concrete", "concrete_wall_008", True, 0, 1.0),
    ("concreteStain", "concrete_wall_003", True, 0, 1.0),
    ("concreteDirty", "dirty_concrete", False, 0, 1.0),
    ("plaster", "painted_plaster_wall", True, 0, 1.0),
    ("asphaltCrack", "asphalt_02", False, 0, 1.0),
    ("asphalt", "asphalt_04", False, 0, 0.72),
    ("asphaltNew", "clean_asphalt", False, 0, 1.0),
    ("sidewalk", "concrete_pavement", False, 0, 1.35),
    ("concreteFloor", "concrete_floor_worn_001", False, 0, 1.0),
    ("grass", "leafy_grass", False, 0, 0.8),
    ("dryGrass", "withered_grass", False, 0, 0.9),
    ("gravel", "ground_grey", False, 0, 1.0),
    ("corrugated", "corrugated_iron", True, 0, 1.0),
    ("corrugatedOld", "worn_corrugated_iron", False, 0, 1.0),
    ("siding", "weathered_plank_siding", True, 0, 1.0),
    ("rust", "rusty_metal_sheet", False, 0, 1.0),
    ("roofTar", "tarred_gravel", False, 0, 1.0),
    ("shingle", "roof_slates_02", True, 0, 1.0),
    ("wood", "weathered_planks", False, 0, 1.2),
    ("container", "container_side", True, 0, 1.0),
    ("tile", "long_white_tiles", True, 0, 1.0),
    ("shutter", "painted_metal_shutter", True, 0, 1.0),
    ("cobble", "brick_pavement_02", False, 0, 1.0),
    ("leather", "fabric_leather_01", True, 0, 1.0),
    ("carpet", "dirty_carpet", True, 0, 1.0),
]
SIZE = 512
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, "..", "public", "tex")
cache = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, ".cache")
os.makedirs(out, exist_ok=True); os.makedirs(cache, exist_ok=True)

def get(url, path=None):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    data = urllib.request.urlopen(req, timeout=90).read()
    if path:
        open(path, "wb").write(data)
    return data

def load(aid, files, keys):
    for k in keys:
        if k in files:
            p = os.path.join(cache, f"{aid}_{k}.jpg")
            if not os.path.exists(p):
                get(files[k]["1k"]["jpg"]["url"], p)
            return Image.open(p)
    raise KeyError(f"{aid}: none of {keys} in {list(files)}")

def build(i):
    name, aid, neutral, tile, gain = LAYERS[i]
    files = json.loads(get(f"https://api.polyhaven.com/files/{aid}"))
    info = json.loads(get(f"https://api.polyhaven.com/info/{aid}"))
    col = load(aid, files, ["Diffuse", "diffuse", "Color"]).convert("RGB").resize((SIZE, SIZE), Image.LANCZOS)
    nor = load(aid, files, ["nor_gl"]).convert("RGB").resize((SIZE, SIZE), Image.LANCZOS)
    rgh = load(aid, files, ["Rough", "rough"]).convert("L").resize((SIZE, SIZE), Image.LANCZOS)
    c = (np.asarray(col, np.float32) / 255) ** 2.2
    if neutral:
        l = c @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        l = np.clip(l / l.mean() * 0.55, 0, 1)
        c = np.repeat(l[..., None], 3, 2)
    c = np.clip(c * gain, 0, 1) ** (1 / 2.2)
    Image.fromarray((c * 255 + .5).astype(np.uint8)).save(f"{out}/{i}_c.webp", quality=78, method=6)
    n = np.asarray(nor).copy(); n[..., 2] = np.asarray(rgh)
    Image.fromarray(n).save(f"{out}/{i}_n.webp", quality=82, method=6)
    dims = info.get("dimensions") or [2000, 2000]
    return {"name": name, "tile": tile or round(dims[0] / 1000, 2), "src": aid}

with ThreadPoolExecutor(6) as ex:
    man = list(ex.map(build, range(len(LAYERS))))
json.dump({"size": SIZE, "layers": man}, open(f"{out}/manifest.json", "w"), indent=1)
for m in man: print(m)
