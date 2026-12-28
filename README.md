# code

## The Pillar and the Keep: 3D recreation in Blender

A knight on horseback overlooks a mist-filled valley, a hill castle and a storm sky split by a
pillar of light. Rebuilt in 3D from a low-resolution reference image and rendered with Cycles.

Shots not yet in `renders/` are still rendering.

| File | Shot |
| --- | --- |
| `renders/01_hero.png` | Matches the reference framing |
| `renders/02_rider.png` | Rider in profile with the castle behind |
| `renders/03_vigil.png` | From behind the rider, facing the pillar |
| `renders/04_castle.png` | Telephoto of the castle |
| `renders/05_wide.png` | Widescreen establishing shot |
| `renders/06_knight.png` | Close-up of the knight |

### How it is built

| Script | What it does |
| --- | --- |
| `scripts/horse.py` | Re-poses a rearing horse statue scan into a standing horse |
| `scripts/rider.py` | Knight, armour, draped cloak, tack, and hair-strand mane, tail and coat |
| `scripts/castle.py` | Procedural castle laid out from the reference silhouette |
| `scripts/sky.py`, `scripts/skypost.py` | Ray-marched storm clouds, pillar and light shafts, baked to a sky dome |
| `scripts/build.py` | Assembles terrain, forest, mist, bluff, plants, lights and cameras |
| `scripts/render.py`, `scripts/grade.py` | Renders a camera to linear EXR, then applies the film grade |

Everything runs on `bpy` 5.3.1 (Python 3.13) with `numpy`, `scipy`, `numba` and `pillow`.
`scripts/run_all.sh` runs the whole pipeline, starting with `scripts/fetch_assets.py`, which
downloads the assets listed below. Intermediate files, including `scene.blend`, go to `./work`, or
to the folder in the `WORK` environment variable.

### Asset credits

- Models and textures: [Poly Haven](https://polyhaven.com) (CC0): `horse_statue_01`, `island_tree_01`,
  `island_tree_02`, `tree_small_02`, `searsia_burchellii`, `grass_medium_01`, `grass_medium_02`,
  `shrub_01` to `shrub_04`, `nettle_plant`, `wild_rooibos_bush`, `namaqualand_cliff_02`, `rock_face_02`,
  `mountainside`, `rock_moss_set_01`, `modular_fort_01`, `dry_branches_medium_01`, and the
  `castle_wall_slates`, `grey_roof_tiles_02`, `cliff_side`, `leafy_grass` and `forest_ground_04` textures.
- Rider base body: Blender Studio Human Base Meshes bundle v1.4.1.
