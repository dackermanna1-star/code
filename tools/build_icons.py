#!/usr/bin/env python3
"""Rasterises the pixel icons in tools/icons.txt into GUI sprites.

Icons are authored as ASCII so they can be reviewed in a diff:
  '#' lit face (100 % white)   '+' shaded face (72 %)   '-' faint (40 % alpha)
All sprites are white and get tinted by the theme at draw time.

Requires: pip install pillow
"""
import pathlib
import shutil

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "src/main/resources/assets/ashlar/textures/gui/sprites"
INK = {"#": (255, 255, 255, 255), "+": (184, 184, 184, 255), "-": (255, 255, 255, 102), ".": (0, 0, 0, 0)}


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    name, rows, count = None, [], 0

    def flush() -> None:
        nonlocal count
        if name is None:
            return
        width = max(map(len, rows))
        image = Image.new("RGBA", (width, len(rows)))
        for y, row in enumerate(rows):
            if len(row) != width:
                raise SystemExit(f"{name}: row {y} is {len(row)} wide, expected {width}")
            for x, char in enumerate(row):
                image.putpixel((x, y), INK[char])
        path = OUT / f"{name}.png"
        path.parent.mkdir(parents=True, exist_ok=True)
        image.save(path, optimize=True)
        count += 1

    for line in (ROOT / "tools/icons.txt").read_text().splitlines():
        if line.startswith("@"):
            flush()
            name, rows = line[1:].strip(), []
        elif line and not line.startswith("//"):
            rows.append(line)
    flush()
    print(f"{count} icons written to {OUT}")


if __name__ == "__main__":
    main()
