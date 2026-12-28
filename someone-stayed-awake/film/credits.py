"""Who made what: collects the credits for everything that is really used. credits.py DAWN  ->  ../CREDITS.md, credits.json (on screen), DAWN/out/description.txt"""
import sys, os, re, json
D = sys.argv[1]; H = os.path.dirname(os.path.abspath(__file__)); rd = lambda n: open(os.path.join(H, n)).read(); J = lambda p: json.load(open(f"{D}/{p}"))
stem = lambda f: os.path.splitext(os.path.basename(f))[0]; M = {}
for k in ("animals", "land", "arch", "sound"):
    if os.path.exists(f"{D}/a/{k}/manifest.json"): M[k] = {stem(x["file"]): x for x in J(f"a/{k}/manifest.json")}
shots, clips, plates = rd("shots.py"), rd("clips.sh"), rd("plates.py")
src = dict((a, stem(b)) for a, b in re.findall(r'grab (\w+) (\S+)', clips)); src["stars2dawn"] = "dusk_to_stars_horizon"
used = []
for n in dict.fromkeys(re.findall(r'^clip_\("(\w+)"', shots, re.M)):
    if n in ("knap_take", "knap_a", "hands_empty"): continue
    s = src.get(n) or {"embers": "embers_pulsing_long"}.get(n); x = M["animals"].get(s) or M.get("land", {}).get(s)
    if x: used.append((n, x))
    else: print("NO CREDIT for clip", n, s)
if "camp" in shots: used.append(("the flame at the camp", M.get("land", {}).get("flame_slowmo_black") or dict(what="flame", author="?", licence="?", source="?")))
ph = [M["animals"][stem(n)] for n in dict.fromkeys(re.findall(r'(?:lion|hyena|striped|scorpion|carp)_\d+\.jpg', plates))]
plants = {x["file"]: x for x in J("dl/pics/plants.json")}; pl = [plants[k] for k in ("Q0", "O22", "V0", "E0")]; lic = {"cc-by": "CC BY 4.0", "cc0": "CC0"}
name = lambda a: re.sub(r"&amp;", "&", re.sub(r"^\(c\) |, some rights reserved.*$|, no rights reserved.*$", "", a)); snd = [(n, M["sound"][n]) for n in J("w/used_sounds.json")]
who = lambda a: "a radio aporee contributor" if "@" in a or a.startswith("iNaturalist obs") else a
FINDS = [("Footprints at Happisburgh", "Ashton et al., PLOS ONE 9(2), e88329, 2014; photographs by Simon Parfitt and Martin Bates", "CC BY 4.0", "https://doi.org/10.1371/journal.pone.0088329"), ("Jaws, teeth and vertebrae from Casablanca", "Hublin et al., Nature 649, 902-908, 2026", "CC BY 4.0", "https://doi.org/10.1038/s41586-025-09914-y"),
    ("The chewed thigh bone", "Daujeard et al., PLOS ONE 11(4), e0152284, 2016", "CC BY 4.0", "https://doi.org/10.1371/journal.pone.0152284"), ("Fox nut from the camp", "Goren-Inbar et al., Internet Archaeology 37, 2014", "CC BY 3.0", "https://doi.org/10.11141/ia.37.1"),
    ("Plan of the hearth", "Alperson-Afil, Richter and Goren-Inbar, PLOS ONE 12(11), e0188091, 2017", "CC BY 4.0", "https://doi.org/10.1371/journal.pone.0188091"), ("Hand axes, 3D scans", "Antoine Muller and Leore Grosman, 2024", "CC BY 4.0", "https://zenodo.org/records/14534846"),
    ("Worn teeth, Dmanisi", "Bermudez de Castro et al., PLOS ONE 9(2), e88212, 2014", "CC BY 4.0", "https://doi.org/10.1371/journal.pone.0088212"), ("Cut marks, KNM-ER 741", "Pobiner, Pante and Keevil, Scientific Reports 13, 9896, 2023", "CC BY 4.0", "https://doi.org/10.1038/s41598-023-35702-7"),
    ("Section of Gran Dolina", "PLOS ONE 13(1), e0190889, 2018, fig. 1, redrawn", "CC BY 4.0", "https://doi.org/10.1371/journal.pone.0190889"), ("Tektites", "Carling et al., Progress in Earth and Planetary Science 11, 58, 2024", "CC BY 4.0", "https://doi.org/10.1186/s40645-024-00660-9"),
    ("Body louse", "CDC / James Gathany, Frank Collins (PHIL 9202)", "public domain", "https://phil.cdc.gov/details.aspx?pid=9202"), ("Engraving of the straight-tusked elephant's skull", "Falconer and Cautley, Fauna Antiqua Sivalensis, 1846", "public domain", "https://archive.org/details/Faunaantiquasivpt1Falc"),
    ("The knapper's hands and the sound of the stone", "Kuijt, Fajardo, Roussel and Soressi, 2025; cut out and relit", "CC BY 4.0", "https://zenodo.org/records/17506300")]
OTHER = [("Ground, stones, wood, plants and skies of the camp", "polyhaven.com", "CC0", "https://polyhaven.com"), ("Heights around the Hula valley", "NASA / USGS, SRTM", "public domain", "https://www.earthdata.nasa.gov"), ("Star positions", "HYG database, David Nash (Hipparcos, Yale, Gliese)", "CC BY-SA 4.0", "https://github.com/astronexus/HYG-Database"),
    ("Milky Way", "NASA / Goddard, Scientific Visualization Studio, Deep Star Maps 2020; Gaia: ESA/DPAC", "public domain", "https://svs.gsfc.nasa.gov/4851"), ("Earth", "NASA, Blue Marble", "public domain", "https://visibleearth.nasa.gov"), ("Figures", "Blender Studio, Human Base Meshes", "CC0", "https://www.blender.org/download/demo-files/")]
row = lambda a, b, c, d: f"| {a} | {b} | {c} | {d} |"; head = "\n| What | Who | Licence | Where |\n|---|---|---|---|"
o = ["# Credits", "", "Everything real in the film was made, found or recorded by somebody. Pictures and clips are cropped and colour-graded. Sounds are cut, layered and levelled.", "", "## Finds" + head] + [row(*x) for x in FINDS]
o += ["", "## Footage" + head] + [row(x["what"].replace("|", "/")[:90], who(name(x["author"])), x["licence"], x["source"]) for _, x in dict((id(x), (n, x)) for n, x in used).values()]
o += ["", "## Photographs of animals and plants" + head] + [row(x["what"].replace("|", "/")[:90], name(x["author"]), x["licence"], x["source"]) for x in ph] + [row(x["taxon"].replace("_", " "), "CC0 observer" if x["lic"] == "cc0" else name(x["by"]), lic[x["lic"]], x["obs"]) for x in pl]
o += ["", "## Sounds" + head] + [row(x["what"].replace("|", "/")[:80], who(name(x["author"])), x["licence"], x["source"]) for n, x in snd] + ["", "## Everything else" + head] + [row(*x) for x in OTHER] + ["", "The narrator is a synthetic voice. Music, drawings, 3D and edit were made with code in this folder.", ""]
open(os.path.join(H, "..", "CREDITS.md"), "w").write("\n".join(o)); print(len(used), "clips", len(ph) + len(pl), "photos", len(snd), "sounds")
uniq = lambda L: list(dict.fromkeys(L)); fa = uniq(who(name(x["author"])) for _, x in used); pa = uniq([name(x["author"]) for x in ph] + [name(x["by"]) for x in pl if x["lic"] != "cc0"]); sa = uniq(who(name(x["author"])) for n, x in snd if x["licence"].startswith("CC BY")); sp = uniq(who(name(x["author"])) for n, x in snd if not x["licence"].startswith("CC BY"))
json.dump(dict(footage=fa, photos=pa, sounds_by=sa, sounds_pd=sp), open(f"{D}/w/names.json", "w"), indent=1, ensure_ascii=False); print("footage:", "; ".join(fa)); print("photos:", "; ".join(pa)); print("sounds CC BY:", "; ".join(sa)); print("sounds free:", "; ".join(sp))
# the text under the video: YouTube takes 5000 characters, and no angle brackets
mmss = lambda s: f"{int(s) // 60}:{int(s) % 60:02d}"; T = J("w/timeline.json")
def byl(items, base):
    """"name number, number; name number": the number goes behind the address in the heading"""
    d = {}
    for a, u in items: d.setdefault(a, []).append(u.rstrip("/").split("/")[-1])
    return "; ".join(f"{a} {', '.join(dict.fromkeys(v))}" for a, v in d.items())
cc = [(who(name(x["author"])), x["source"], x["licence"]) for n, x in snd if x["licence"].startswith("CC BY")]
part = lambda host: byl([(a, u) for a, u, l in cc if host in u], host)
photos = byl([(name(x["author"]), x["source"]) for x in ph] + [(name(x["by"]), x["obs"]) for x in pl if x["lic"] != "cc0"], "")
sounds = f"\nfreesound.org/s/ (CC BY 3.0): {part('freesound.org')}\ninaturalist.org/observations/ (CC BY 4.0): {part('inaturalist.org')}\narchive.org/details/ (CC BY 4.0): {part('archive.org')}"
fd = {}
for x in dict((id(x), x) for _, x in used).values():
    if x["licence"].startswith("CC BY"): fd.setdefault((re.sub(r" \(.*", "", name(x["author"])), x["licence"]), []).append(re.sub(r"^https?://(www\.)?", "", x["source"]).rstrip("/"))
footage = "\n".join(f"{a} ({l}): {', '.join(dict.fromkeys(u))}" for (a, l), u in fd.items())
d = open(os.path.join(H, "description.txt")).read().format(chapters="\n".join(f"{mmss(c['start'])} {c['title']}" for c in T["chapters"]), photos=photos, sounds=sounds, footage=footage)
assert "<" not in d and ">" not in d; os.makedirs(f"{D}/out", exist_ok=True); open(f"{D}/out/description.txt", "w").write(d); print("description:", len(d), "characters, YouTube takes 5000"); assert len(d) <= 5000
