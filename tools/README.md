# How the assets were made

Nothing here is needed to play; the results are in `assets/`. These scripts are kept so that a change to a face, a boot or a lamp can be made at the source.

You need Python with `bpy`, `numpy`, `pillow`, `scipy` and `pyoidn`, the MPFB extension installed for that `bpy` with the MakeHuman system assets and the community packs named in `CREDITS.md`, and a work folder that holds:

```
ph/     Poly Haven models        pht/   Poly Haven surfaces (_diff, _nor, _rough)
hdri/   Poly Haven panoramas     cmu/   CMU clips as BVH
```

Run from the work folder, with `tools/blender` on `PYTHONPATH`.

**People.** `people.py` holds their build and features, `outfit.py` the made-to-measure clothes, `strands.py` the loose hair.

```bash
python tools/blender/export_people.py lauren out/lauren.glb
```

```bash
python tools/anim/split_glb.py out/lauren.glb assets/people lauren
```

**Apartment.** `apartment.py` builds it from the pieces in `kit.py`. The light is baked in stages, each of which can be run again by itself: `prep`, `A` (walls and floors), `B` (simple furniture), `V` (detailed models and light probes), `env` (reflections).

```bash
python tools/blender/bake.py prep .
```

```bash
python tools/blender/export_apartment.py . bake assets/apt
```

**Pictures.** `pictures.py` makes the prints, the rug and the city; `keepsakes.py` the framed photographs.

**Movement.** `retarget.py <bvh folder> <rig.json> <out>` turns the clips into poses that fit both bodies. `survey.py` helps to choose clips.
