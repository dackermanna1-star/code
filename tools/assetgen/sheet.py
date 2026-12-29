"""Contact sheet of generated tiles for visual review: each tile repeated 2x2."""
import sys
from PIL import Image, ImageDraw


def sheet(items, path, cols=12, scale=3, rep=2, bg=(88, 96, 110)):
    s = items[0][1].size[0] * rep * scale
    rows = (len(items) + cols - 1) // cols
    img = Image.new('RGB', (cols * (s + 6), rows * (s + 16)), bg)
    d = ImageDraw.Draw(img)
    for i, (name, t) in enumerate(items):
        x, y = i % cols * (s + 6), i // cols * (s + 16)
        k = Image.new('RGBA', (t.size[0] * rep, t.size[1] * rep))
        for a in range(rep):
            for b in range(rep):
                k.paste(t, (a * t.size[0], b * t.size[1]))
        k = k.resize((k.size[0] * scale, k.size[1] * scale), Image.NEAREST)
        img.paste(k, (x, y), k)
        d.text((x + 1, y + s + 1), name[-24:], fill=(255, 255, 255))
    img.save(path)
