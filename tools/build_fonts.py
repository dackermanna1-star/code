#!/usr/bin/env python3
"""Builds the interface fonts.

Minecraft samples glyph textures with nearest-neighbour filtering, so a TrueType
font only looks sharp when its oversampling equals the GUI scale. We therefore
emit one font definition per typeface, role and GUI scale; `UiFont` picks the match.

block   Jersey, a pixel typeface that exists in cuts of 10, 15, 20 and 25 pixels cap
        height. For every size the cut is used whose pixels cover whole screen
        pixels, so letters are as crisp as the game's own at every GUI scale.
smooth  Rubik, a conventional outline typeface.

Requires: pip install fonttools
"""
import json
import pathlib
import subprocess
import sys

from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCES = ROOT / "tools/fonts"
OUT = ROOT / "src/main/resources/assets/ashlar/font"
SCALES = range(1, 11)

# Latin, Latin Extended, Cyrillic, general punctuation, currency.
# Everything else falls through to the vanilla font via the reference provider.
UNICODES = "U+0021-007E,U+00A1-017F,U+0192,U+0218-021B,U+0400-045F,U+0490-0491,U+1E9E,U+2010-2026,U+2030,U+2039-203A,U+20AC,U+2116,U+2122,U+2212"

VANILLA = {"type": "reference", "id": "minecraft:default"}
# Vertical shift that puts the baseline of large text where headings expect it, in GUI pixels.
DISPLAY_SHIFT = 4.0

# role -> (file, em size in GUI pixels, vertical shift in GUI pixels)
SMOOTH_ROLES = {
    "body": ("rubik_medium", 9.0, 0.0),
    "small": ("rubik_medium", 7.5, 0.0),
    "display": ("rubik_semibold", 16.0, DISPLAY_SHIFT),
}
SMOOTH_SOURCES = {"rubik_medium": "Rubik_500Medium.ttf", "rubik_semibold": "Rubik_600SemiBold.ttf"}

# cut (cap height in font pixels) -> (font units per font pixel, em size in font pixels)
JERSEY = {10: (75, 19), 15: (50, 27), 20: (38, 34), 25: (30, 41)}
# role -> GUI scale -> (cut, screen pixels per font pixel). Cap heights stay near 7 GUI pixels for
# body text, and at exactly 5 for small and 10 for display text (7 and 8 have no exact small size).
# At GUI scale 1 only the game's own font has letters that small.
BLOCK_ROLES = {
    "body": {2: (15, 1), 3: (20, 1), 4: (15, 2), 5: (15, 2), 6: (20, 2), 7: (25, 2), 8: (15, 4), 9: (20, 3), 10: (25, 3)},
    "small": {2: (10, 1), 3: (15, 1), 4: (20, 1), 5: (25, 1), 6: (15, 2), 7: (20, 2), 8: (20, 2), 9: (15, 3), 10: (25, 2)},
    "display": {scale: (10, scale) for scale in SCALES},
}


def subset(source: pathlib.Path, target: pathlib.Path) -> None:
    subprocess.run([
        sys.executable, "-m", "fontTools.subset", str(source),
        f"--unicodes={UNICODES}", f"--output-file={target}",
        "--layout-features=", "--no-hinting", "--desubroutinize", "--name-IDs=0,1,2,13,14",
    ], check=True)


def space_provider(space: float, unit: float) -> dict:
    """Neither typeface has narrow spaces, which Java's time formats use before AM and PM."""
    wide = round(space * unit, 4)
    narrow = round(max(1, round(space * 0.75)) * unit, 4) if unit < 1 else round(space * 0.75, 4)
    return {"type": "space", "advances": {" ": wide, "\u00a0": wide, "\u202f": narrow, "\u2009": narrow}}


def write(folder: str, role: str, scale: int, providers: list) -> None:
    (OUT / folder / f"{role}_{scale}.json").write_text(json.dumps({"providers": [*providers, VANILLA]}, indent=2) + "\n")


def build_smooth() -> None:
    spaces = {}
    for name, source in SMOOTH_SOURCES.items():
        subset(SOURCES / source, OUT / f"smooth/{name}.ttf")
        font = TTFont(SOURCES / source)
        spaces[name] = font["hmtx"][font.getBestCmap()[0x20]][0] / font["head"].unitsPerEm

    for role, (font, size, shift) in SMOOTH_ROLES.items():
        for scale in SCALES:
            write("smooth", role, scale, [
                space_provider(round(spaces[font] * size, 2), 1.0),
                {"type": "ttf", "file": f"ashlar:smooth/{font}.ttf", "size": size, "oversample": float(scale), "shift": [0.0, shift]},
            ])


def build_block() -> None:
    spaces = {}
    for cut, (units, em) in JERSEY.items():
        target = OUT / f"block/jersey_{cut}.ttf"
        subset(SOURCES / f"Jersey{cut}_400Regular.ttf", target)
        font = TTFont(target)
        # The game rounds the em size to whole pixels, so the em has to be a whole number of font pixels.
        font["head"].unitsPerEm = units * em
        font.save(target)
        source = TTFont(SOURCES / f"Jersey{cut}_400Regular.ttf")
        spaces[cut] = source["hmtx"][source.getBestCmap()[0x20]][0] / units

    for role, sizes in BLOCK_ROLES.items():
        for scale in SCALES:
            if scale not in sizes:
                write("block", role, scale, [space_provider(4, 1.0)])
                continue
            cut, pixel = sizes[scale]
            write("block", role, scale, [
                space_provider(spaces[cut] * pixel, 1.0 / scale),
                {"type": "ttf", "file": f"ashlar:block/jersey_{cut}.ttf", "size": round(JERSEY[cut][1] * pixel / scale, 5),
                 "oversample": float(scale), "shift": [0.0, DISPLAY_SHIFT if role == "display" else 0.0]},
            ])


def main() -> None:
    for folder in ("block", "smooth"):
        (OUT / folder).mkdir(parents=True, exist_ok=True)
    build_smooth()
    build_block()
    print("fonts written to", OUT)


if __name__ == "__main__":
    main()
