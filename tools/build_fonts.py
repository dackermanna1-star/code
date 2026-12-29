#!/usr/bin/env python3
"""Builds the interface fonts.

Minecraft samples glyph textures with nearest-neighbour filtering, so a TrueType
font only looks sharp when its oversampling equals the GUI scale. We therefore
emit one font definition per role and per GUI scale; `UiFont` picks the match.

Requires: pip install fonttools
"""
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "src/main/resources/assets/ashlar/font"
MAX_SCALE = 10

# Latin, Latin Extended, Cyrillic, general punctuation, currency.
# Everything else falls through to the vanilla font via the reference provider.
UNICODES = "U+0021-007E,U+00A1-017F,U+0192,U+0218-021B,U+0400-045F,U+0490-0491,U+1E9E,U+2010-2026,U+2030,U+2039-203A,U+20AC,U+2116,U+2122,U+2212"

# role -> (file, em size in GUI pixels, vertical shift in GUI pixels)
ROLES = {
    "body": ("rubik_medium", 9.0, 0.0),
    "small": ("rubik_medium", 7.5, 0.0),
    "display": ("rubik_semibold", 16.0, 4.0),
}
SOURCES = {"rubik_medium": "Rubik_500Medium.ttf", "rubik_semibold": "Rubik_600SemiBold.ttf"}


def subset(source: str, target: str) -> None:
    subprocess.run([
        sys.executable, "-m", "fontTools.subset", str(ROOT / "tools/fonts" / source),
        f"--unicodes={UNICODES}", f"--output-file={OUT / target}",
        "--layout-features=", "--no-hinting", "--desubroutinize", "--name-IDs=0,1,2,13,14",
    ], check=True)


def space_advances(target: str, size: float) -> dict:
    """Rubik has no narrow spaces, which Java's time formats use before AM and PM."""
    from fontTools.ttLib import TTFont
    src = TTFont(ROOT / "tools/fonts" / SOURCES[target])
    space = src["hmtx"][src.getBestCmap()[0x20]][0] / src["head"].unitsPerEm * size
    return {" ": round(space, 2), "\u00a0": round(space, 2), "\u202f": round(space * 0.75, 2), "\u2009": round(space * 0.75, 2)}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, source in SOURCES.items():
        subset(source, f"{name}.ttf")
    for role, (font, size, shift) in ROLES.items():
        for scale in range(1, MAX_SCALE + 1):
            definition = {"providers": [
                {"type": "space", "advances": space_advances(font, size)},
                {"type": "ttf", "file": f"ashlar:{font}.ttf", "size": size, "oversample": float(scale), "shift": [0.0, shift]},
                {"type": "reference", "id": "minecraft:default"},
            ]}
            (OUT / f"{role}_{scale}.json").write_text(json.dumps(definition, indent=2) + "\n")
    print("fonts written to", OUT)


if __name__ == "__main__":
    main()
