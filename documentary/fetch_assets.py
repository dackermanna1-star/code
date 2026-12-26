"""Downloads every picture, clip, sample and data file the film uses into $DOC_WORK. Already-present files are skipped.

Needs: curl, ffmpeg, npm (for fonts, coastline and piano samples), and numpy, opencv-python, astropy, fonttools, brotli.
usage: DOC_WORK=/path/to/work python fetch_assets.py
"""
import glob, os, shutil, subprocess, sys
WORK = os.environ["DOC_WORK"]; J = os.path.join
nasa = lambda i: f"https://images-assets.nasa.gov/image/{i}/{i}~orig.jpg"
sss = lambda n: f"https://www.solarsystemscope.com/textures/download/{n}"
TEX = {   # file: (url, credit, licence)
    "antarctica.jpg": (nasa("PIA00116"), "Galileo, 8 Dec 1990. NASA/JPL", "public domain"),
    "galdeploy.jpg": (nasa("S89-48714"), "STS-34 crew, IMAX camera. NASA", "public domain"), "galdeploy2.jpg": (nasa("s34-72-070"), "STS-34 crew. NASA", "public domain"),
    "europa_hem.jpg": (nasa("PIA19048"), "Galileo. NASA/JPL-Caltech/SETI Institute", "public domain"), "europa_ice.jpg": (nasa("PIA00291"), "Galileo. NASA/JPL", "public domain"), "europa_spots.jpg": (nasa("PIA03878"), "Galileo. NASA/JPL/University of Arizona/University of Colorado", "public domain"),
    "jupcas.jpg": (nasa("PIA03451"), "Cassini. NASA/JPL/University of Arizona", "public domain"), "marsfirst.jpg": (nasa("PIA00381"), "Viking 1, 20 July 1976. NASA/JPL", "public domain"), "record.jpg": (nasa("PIA17035"), "Voyager, 1977. NASA/JPL-Caltech", "public domain"),
    "PIA12897.jpg": (nasa("PIA12897"), "Apollo 14 site, LRO. NASA/GSFC/Arizona State University", "public domain"), "bootprint.jpg": (nasa("as11-40-5877"), "Apollo 11. NASA", "public domain"), "strom2.jpg": (nasa("PIA24240"), "Tumbiana stromatolite. NASA/JPL-Caltech", "public domain"),
    "iberia.jpg": (nasa("iss030e010008"), "ISS Expedition 30. NASA", "public domain"), "mednight.jpg": (nasa("iss072e000922"), "ISS Expedition 72. NASA", "public domain"), "galaxy_hurt.jpg": (nasa("PIA10748"), "Milky Way, artist's concept. NASA/JPL-Caltech/R. Hurt", "public domain"), "crab.jpg": (nasa("PIA03606"), "Hubble. NASA, ESA, J. Hester and A. Loll", "public domain"),
    "webbdeep.jpg": ("https://cdn.esawebb.org/archives/images/large/weic2209a.jpg", "NASA, ESA, CSA, STScI", "CC BY 4.0"), "m13.jpg": ("https://cdn.esahubble.org/archives/images/large/heic1011a.jpg", "NASA, ESA (heic1011a)", "CC BY 4.0"), "eso_mw.jpg": ("https://cdn.eso.org/images/large/eso0932a.jpg", "ESO/S. Brunier", "CC BY 4.0"),
    "earth_day.jpg": (sss("8k_earth_daymap.jpg"), "Solar System Scope", "CC BY 4.0"), "earth_night.jpg": (sss("8k_earth_nightmap.jpg"), "Solar System Scope", "CC BY 4.0"), "earth_clouds.jpg": (sss("8k_earth_clouds.jpg"), "Solar System Scope", "CC BY 4.0"), "moon.jpg": (sss("8k_moon.jpg"), "Solar System Scope", "CC BY 4.0"), "jupiter.jpg": (sss("8k_jupiter.jpg"), "Solar System Scope", "CC BY 4.0"),
    "fermi.jpg": ("https://commons.wikimedia.org/wiki/Special:FilePath/Enrico%20Fermi%201943-49.jpg", "U.S. Department of Energy", "public domain"), "wow.jpg": ("https://commons.wikimedia.org/wiki/Special:FilePath/Wow%20signal%20%28large%29.jpg", "Big Ear Radio Observatory / NAAPO, 1977", "public domain (US, no notice)"),
    "giza_loc2.tif": ("https://tile.loc.gov/storage-services/master/pnp/hec/33600/33659u.tif", "Harris & Ewing. Library of Congress", "no known restrictions"), "negev.tif": ("https://tile.loc.gov/storage-services/master/pnp/matpc/09200/09264u.tif", "Matson Collection. Library of Congress", "no known restrictions"),
    "ant3.jpg": ("https://inaturalist-open-data.s3.amazonaws.com/photos/485387209/original.jpg", "Linepithema humile, iNaturalist photo 485387209", "CC0"), "pinned.jpg": ("https://media01.symbiota.org/media/ecdysis/UCSB_IZC/UCSB-IZC00006/UCSB-IZC00006892_lg.jpg", "Linepithema humile, UCSB Invertebrate Zoology Collection 00006892", "CC0"),
    "apk001.jpg": ("https://images2.metmuseum.org/CRDImages/an/original/DP-16190-001.jpg", "Apkallu figure, 9th to 8th century BC. The Metropolitan Museum of Art, object 324338", "CC0"),
}
AR = "https://archive.org/download/"; DOE, ANT1, ANT2, GAL = AR + "gov.doe.0800001/gov.doe.0800001.mpeg", AR + "0955PreparednessAmongAnts/0955_Preparedness_Among_Ants.mp4", AR + "6008_Ants_Natures_Craftsmen_09_43_52_00/6008_Ants_Natures_Craftsmen_09_43_52_00.mp4", AR + "SVS-1375/a001375.m2v"
F = "fps=24,crop=in_w-{}:in_h-{},scale=1280:-2,hqdn3d=2"
CLIPS = {"galspin": (GAL, 0, 44, "fps=30,scale=720:540"), "trinland": (DOE, 22, 32, F.format(24, 16)), "trintower": (DOE, 497, 24, F.format(24, 16)), "trinblast": (DOE, 526, 30, F.format(24, 16)), "anthand": (ANT2, 676, 20, F.format(16, 16)), "antcrowd": (ANT1, 760, 20, F.format(16, 20))}
KEP = "https://archive.stsci.edu/pub/kepler/lightcurves/0084/008462852/"
HIP = "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=I/239/hip_main&HIP=98700..99300&-out=HIP,RAhms,DEdms,Vmag,Plx,B-V,SpType&-out.max=700"

def run(*a, **k): return subprocess.run(a, check=True, **k)
def get(u, p):
    if not os.path.exists(p): print("get", os.path.basename(p), flush=True); run("curl", "-fsSL", "--retry", "3", "-o", p + ".part", u); os.replace(p + ".part", p)
def npm(name, d): os.makedirs(d, exist_ok=True); t = run("npm", "pack", name, "--silent", cwd=d, capture_output=True, text=True).stdout.split()[-1]; run("tar", "xzf", t, "--no-same-owner", cwd=d); os.remove(J(d, t))

if __name__ == "__main__":
    for d in ("tex", "mov", "clips", "data", "fonts", "geo", "piano"): os.makedirs(J(WORK, d), exist_ok=True)
    for f, (u, *_c) in TEX.items(): get(u, J(WORK, "tex", f))
    for n, (u, s, l, vf) in CLIPS.items():
        m = J(WORK, "mov", os.path.basename(u)); d = J(WORK, "clips", n); get(u, m)
        if not os.path.isdir(d): os.makedirs(d); run("ffmpeg", "-v", "error", "-ss", str(s), "-t", str(l), "-i", m, "-vf", vf, "-q:v", "2", J(d, "%05d.jpg"))
    get(HIP, J(WORK, "data", "hip.tsv"))
    if not glob.glob(J(WORK, "fonts", "*.ttf")):
        from fontTools.ttLib import TTFont
        for pk, L in (("newsreader", {"newsreader-200": "200-normal", "newsreader-300": "300-normal", "newsreader-300i": "300-italic"}), ("instrument-sans", {"instrument-400": "400-normal"}), ("ibm-plex-mono", {"plexmono-300": "300-normal", "plexmono-400": "400-normal"})):
            d = J(WORK, "fonts", pk); npm("@fontsource/" + pk, d)
            for o, w in L.items(): f = TTFont(J(d, "package", "files", f"{pk}-latin-{w}.woff2")); f.flavor = None; f.save(J(WORK, "fonts", o + ".ttf"))
    if not os.path.exists(J(WORK, "geo", "land-10m.json")): npm("world-atlas", J(WORK, "geo")); shutil.copy(J(WORK, "geo", "package", "land-10m.json"), J(WORK, "geo"))
    for v in (3, 5, 8):
        if not os.path.isdir(J(WORK, "piano", f"v{v}")): npm(f"@audio-samples/piano-velocity{v}", J(WORK, "piano", f"v{v}"))
    import cv2, numpy as np
    if not os.path.exists(J(WORK, "data", "kic.npy")):
        import re, urllib.request; from astropy.io import fits
        T, Y = [], []
        for n in sorted(set(re.findall(r"kplr008462852-\d+_llc\.fits", urllib.request.urlopen(KEP).read().decode()))):
            get(KEP + n, J(WORK, "data", n)); d = fits.open(J(WORK, "data", n))[1].data; t, y, q = d["TIME"], d["PDCSAP_FLUX"], d["SAP_QUALITY"]; ok = np.isfinite(t) & np.isfinite(y) & (q == 0); T.append(t[ok]); Y.append(y[ok] / np.median(y[ok]))
        np.save(J(WORK, "data", "kic.npy"), np.stack([np.concatenate(T), np.concatenate(Y)]).astype(np.float32))
    p = J(WORK, "tex", "apkallu.jpg")
    if not os.path.exists(p):           # cut the clay figure out of its pale studio background
        im = cv2.resize(cv2.imread(J(WORK, "tex", "apk001.jpg")), None, fx=.8, fy=.8, interpolation=cv2.INTER_AREA); lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); m = ((lab[..., 2] - 128) > 5).astype(np.uint8) | (lab[..., 0] < 110).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)); _, l, s, _ = cv2.connectedComponentsWithStats(m); m = (l == 1 + np.argmax(s[1:, 4])).astype(np.uint8); _, l, s, _ = cv2.connectedComponentsWithStats(1 - m); m = 1 - (l == l[0, 0]).astype(np.uint8)
        a = cv2.GaussianBlur(cv2.erode(m, np.ones((7, 7), np.uint8)).astype(np.float32), (0, 0), 2.2)[..., None]; cv2.imwrite(p, (im * a).clip(0, 255).astype(np.uint8), [1, 95])
    with open(J(os.path.dirname(os.path.abspath(__file__)), "CREDITS.md"), "w") as f:
        f.write("# Credits and licences\n\n## Pictures\n\n| File | Credit | Licence | Source |\n|---|---|---|---|\n" + "".join(f"| {k} | {c} | {l} | {u} |\n" for k, (u, c, l) in TEX.items()))
        f.write(f"\n## Footage\n\n| Clip | Source |\n|---|---|\n| Earth seen from Galileo | NASA/GSFC Scientific Visualization Studio, animation 1375, {GAL} |\n| New Mexico, tower, explosion | U.S. Department of Energy film 0800001, {DOE} |\n| Ants | Prelinger/Internet Archive: {ANT1} and {ANT2} |\n")
        f.write("\n## Data\n\n- Kepler light curve of KIC 8462852: MAST, " + KEP + "\n- Hipparcos main catalogue, entries 98700 to 99300: VizieR I/239\n- Coastlines: Natural Earth (public domain), via `world-atlas`\n\n## Sound\n\n- Piano: Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0, via `@audio-samples/piano-velocity3`, `5` and `8`. Pitched, filtered and re-reverberated.\n- Everything else in the music and sound design is synthesised by `audio/score.py`.\n- Narrator: Qwen3-TTS (Apache-2.0), using a voice designed from a text description. No recording of a real person was used.\n\n## Type\n\nNewsreader, Instrument Sans and IBM Plex Mono, all SIL Open Font License.\n")
    print("ready")
