#!/usr/bin/env python3
"""Draws the mod icon: a course of dressed blocks with one accent block, lit from above."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
GRID = 32
SCALE = 8

STONE = (0x35, 0x37, 0x3E)
STONE_LIGHT = (0x42, 0x45, 0x4D)
ACCENT = (0x8F, 0xBF, 0x5A)
GROUND = (0x17, 0x18, 0x1B)

# x, y, width, height, colour
BLOCKS = [
    (2, 2, 17, 8, STONE_LIGHT), (20, 2, 10, 8, STONE),
    (2, 11, 9, 10, STONE), (12, 11, 18, 10, ACCENT),
    (2, 22, 14, 8, STONE), (17, 22, 13, 8, STONE_LIGHT),
]


def shade(color, amount):
    target = 255 if amount > 0 else 0
    return tuple(round(c + (target - c) * abs(amount)) for c in color)


def main():
    image = Image.new("RGBA", (GRID, GRID), (0, 0, 0, 0))
    pixels = image.load()

    for y in range(GRID):
        for x in range(GRID):
            corner = min(x, GRID - 1 - x) + min(y, GRID - 1 - y)
            if corner >= 2:
                pixels[x, y] = (*GROUND, 255)

    for left, top, width, height, color in BLOCKS:
        for y in range(height):
            for x in range(width):
                if (x in (0, width - 1)) and (y in (0, height - 1)):
                    continue
                amount = 0.24 if y == 0 else -0.28 if y == height - 1 else 0.0
                pixels[left + x, top + y] = (*(shade(color, amount) if amount else color), 255)

    target = ROOT / "src/main/resources/assets/ashlar/icon.png"
    image.resize((GRID * SCALE, GRID * SCALE), Image.NEAREST).save(target, optimize=True)
    print(target)


if __name__ == "__main__":
    main()
