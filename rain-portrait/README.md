# Rain portrait: photo recreated in Blender

A 3D recreation of a reference photo: a woman with wet red hair standing in a
rainy meadow. The scene is built in Blender 5.3, partly from the free assets
credited below, and path-traced with Cycles.
The photo was only measured for layout and colour; no pixels from it appear in any render.

## Renders (`renders/`)

| File | Shot |
| --- | --- |
| `01_hero.jpg` | Same framing as the reference photo (60 mm) |
| `02_portrait.jpg` | Close portrait, face to the rain (112 mm) |
| `03_shoes.jpg` | Muddy high-tops in the puddle (52 mm) |
| `04_low_angle.jpg` | From the grass, looking up at the storm sky (27 mm) |
| `05_hand.jpg` | Rain dripping from the fingertips (100 mm) |
| `06_back.jpg` | From behind, looking out over the field (55 mm) |
| `07_wide.jpg` | The whole meadow and forest (28 mm) |

`shots.py` holds the camera definitions, so adding another angle is one line.

## How it is built

* **Person**: MakeHuman/MPFB base mesh, posed and given a smile with face shapes;
  layered skin shader with freckles, water beads and palm creases.
* **Hair**: about 56,000 strands, simulated as wet locks over the head and collar.
* **Clothes**: sewing patterns draped with a small cloth solver (`cloth.py`).
  The denim colour and stitching are baked from a scanned jacket.
* **Meadow**: grass, seed heads, clover, sorrel and umbels are generated in
  `plants.py` and scattered as instances, mixed with scanned plants.
* **Weather**: procedural storm clouds, HDRI light, distance haze, rain streaks,
  puddles with ripple rings, drops on the fingers.
* `grade.py` applies the final tone curve, slight bloom and film grain.

## Rebuilding

The scripts expect a work folder at `/tmp/rainscene` with `stage/`, `out/` and
`final/` inside it, and the downloaded assets under `ph/` (Poly Haven),
`obj/glb/` (the two CC-BY models) and `ext/mpfb/` (the MPFB add-on source).
The assets are not in this repo. Run order:

    human.py  bodyinfo.py  jacket_raw.py  bake_views.py
    sweater_jeans.py sweater    sweater_jeans.py jeans
    jacket_sim.py 160   jacket_fix.py   jacket_tex.py
    char_build.py   hair.py 56000   hair_bl.py   scene.py
    final.sh            # renders every shot
    grade.py IN OUT "contrast=.34"

The scripts were run step by step in one session. A clean rebuild from an empty
folder has not been tested.

## Retouched areas

Five of the seven images were finished by re-rendering a small area after a fix
and blending it over the first render, instead of rendering the whole frame again:
the face and inseam in the hero, the face in the portrait, the palm in the hand
shot, two spots in the back view, and the head in the wide shot (rendered at four
times the size, then scaled down). `patch.py` lists the areas. The scripts contain
all the fixes, so a new render should not need them, except the wide-shot head.

## Credits

* "Jeans Jacket #AgisoftClothesChallenge" by [Sircher](https://sketchfab.com/Sircher),
  [source](https://sketchfab.com/3d-models/jeans-jacket-agisoftclotheschallenge-4348be24475c45dd9a5bdf6e62ba7ebc),
  [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Rebuilt as a draped garment and recoloured.
* "Vans Shoe" by [iamai](https://sketchfab.com/iamai),
  [source](https://sketchfab.com/3d-models/vans-shoe-51fa13593b8346028135e15fe72b0831),
  [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Mirrored, recoloured and muddied.
* Plants, trees, textures and HDRI from [Poly Haven](https://polyhaven.com) (CC0).
* Base human, skin, teeth and lashes from the MakeHuman/MPFB asset packs (CC0).
