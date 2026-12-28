"""Fetch photoscanned models, ground textures and real skies from Poly Haven (all CC0). usage: ph.py OUT"""
import json, os, subprocess, sys, hashlib
from concurrent.futures import ThreadPoolExecutor
O = sys.argv[1]; UA = "film-research/1.0 (generic client)"
MODELS = "namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_05 namaqualand_boulder_06 boulder_01 namaqualand_rocks_01 namaqualand_stones_01 sand_rocks_small_01 dead_tree_trunk dead_tree_trunk_02 dry_branches_medium_01 grass_medium_01 grass_medium_02 grass_bermuda_01 island_tree_01 island_tree_02 searsia_burchellii wild_rooibos_bush shrub_03 weed_plant_02 bark_debris_01 single_root stone_01".split()
TEX = "brown_mud_02 brown_mud_leaves_01 burned_ground_01 damp_sand rocks_ground_01 aerial_mud_1".split()
SKY = [f"qwantani_{t}_puresky" for t in "dawn sunrise morning mid_morning noon afternoon late_afternoon sunset dusk_1 dusk_2 night moonrise".split()]
def get(url, f, md5=None):
    if os.path.exists(f) and os.path.getsize(f): return
    os.makedirs(os.path.dirname(f), exist_ok=True); subprocess.run(["curl", "-fsSL", "--retry", "4", "-m", "300", "-A", UA, "-o", f + ".part", url], check=True)
    if md5 and hashlib.md5(open(f + ".part", "rb").read()).hexdigest() != md5: raise SystemExit("bad " + f)
    os.rename(f + ".part", f)
def files(a): return json.loads(subprocess.run(["curl", "-fsSL", "--retry", "4", "-A", UA, f"https://api.polyhaven.com/files/{a}"], check=True, capture_output=True).stdout)
def model(a):
    d = files(a)["blend"]; r = "2k" if "2k" in d else sorted(d)[0]; d = d[r]["blend"]; get(d["url"], f"{O}/m/{a}/{a}.blend", d["md5"]); [get(v["url"], f"{O}/m/{a}/{k}", v["md5"]) for k, v in d["include"].items() if ".." not in k]
def tex(a):
    d = files(a)
    for k in ("Diffuse", "nor_gl", "Rough", "Displacement"):
        if k in d: x = d[k]["4k" if k == "Diffuse" else "2k"]; x = x.get("jpg") or x.get("png"); get(x["url"], f"{O}/t/{a}/{k}.{x['url'].rsplit('.', 1)[1]}", x["md5"])
def sky(a): x = files(a)["hdri"]["4k"]["hdr"]; get(x["url"], f"{O}/s/{a}.hdr", x["md5"])
with ThreadPoolExecutor(3) as ex:
    J = [(a, ex.submit(f, a)) for f, L in ((model, MODELS), (tex, TEX), (sky, SKY)) for a in L]
    for a, j in J:
        try: j.result()
        except Exception as e: print("FAILED", a, repr(e)[:200], flush=True)
