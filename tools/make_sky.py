"""Condenses the two public sky sources into small files for the repo.
usage: make_sky.py hyg.csv.gz milkyway_2020_4k.exr   (HYG database v3.8; NASA SVS Deep Star Maps 2020)"""
import sys, gzip, csv, os, numpy as np, cv2, OpenEXR
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "sky"); os.makedirs(out, exist_ok=True)
rows = []
for r in csv.DictReader(gzip.open(sys.argv[1], "rt")):
    m = float(r["mag"] or 99)
    if m > 6.6 or r["proper"] == "Sol": continue
    rows.append([float(r[k] or 0) for k in ("x", "y", "z", "vx", "vy", "vz")] + [m, float(r["ci"] or .5), float(r["hip"] or 0)])
np.savez_compressed(f"{out}/stars.npz", stars=np.array(rows, np.float32)); print(len(rows), "stars")
with OpenEXR.File(sys.argv[2]) as f:
    ch = f.channels(); a = ch["RGB"].pixels if "RGB" in ch else np.stack([ch[k].pixels for k in "RGB"], -1)
a = cv2.resize(np.asarray(a, np.float32), (2048, 1024), interpolation=cv2.INTER_AREA); a = np.clip(a / np.percentile(a.mean(2), 99.6), 0, 3)
cv2.imwrite(f"{out}/milky.png", (np.sqrt(a / 3) * 65535).astype(np.uint16)[..., ::-1])     # square-root encoded, 0..3
