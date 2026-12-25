#!/usr/bin/env python3
"""Tiles screenshots into one contact sheet: tools/sheet.py out.png cols size img..."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

out, cols, size, paths = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
rows = -(-len(paths) // cols)
sheet = Image.new("RGB", (cols * size, rows * size))
for i, p in enumerate(paths):
    im = Image.open(p).convert("RGB")
    im.thumbnail((size, size), Image.LANCZOS)
    x, y = i % cols * size, i // cols * size
    sheet.paste(im, (x, y))
    ImageDraw.Draw(sheet).text((x + 6, y + 4), Path(p).stem, fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
sheet.save(out)
