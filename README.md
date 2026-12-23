# School No. 17

A first-person walk through a Russian school on Thursday, 23 December 2004, during the third lesson.
It runs in the browser with Three.js (WebGL 2). Everything in the building was laid out by hand in code; there are no asset-store rooms.

![Room 21, rendered in the browser](docs/room21.jpg)

**Spaces:** entrance hall, cloakroom, two 42 m corridors, stairwell, primary class (№ 3), Russian (№ 21), chemistry (№ 22), geography (№ 23), computer room (№ 24), canteen, gym, boys' toilet.

## Run

Serve the folder over HTTP and open it:

```bash
python3 -m http.server 8000
```

Then go to <http://localhost:8000>. No build step is needed; `data/` holds the finished assets.

| Input | Action |
|---|---|
| W A S D / arrows | walk |
| Mouse | look (drag if the pointer cannot be locked) |
| Shift | hurry |
| E or click | open a door, read a page, notice or graffiti |
| Esc | menu: graphics preset, field of view, mouse speed, volume, head movement |
| M / H | mute / hide the interface |

Touch screens: left thumb walks, right thumb looks, tap to interact.

## How it works

| Part | Where | Notes |
|---|---|---|
| Geometry and layout | `tools/geo.py`, `tools/props.py`, `tools/school.py` | mesh kit, about 100 furniture and fixture prototypes, every room dressed individually |
| Materials | `tools/materials.py`, `tools/models.py` | photoscanned CC0 sources packed into two texture arrays (albedo + tint mask, normal + roughness) |
| Period art | `tools/art/` | chalkboards, timetable, posters, maps, notes, exercise books, graffiti, stains, cracks |
| Light | `tools/bake.cpp` | Embree path tracer: five bounces of sky, snow, lamps and sunlight into lightmaps (with a direction map for normal mapping), per-vertex light on props, and roughness-filtered reflection probes; denoised with Open Image Denoise |
| Renderer | `js/engine.js`, `js/shaders.js` | portal culling, one cached sun shadow map sheared to the south facade, planar floor reflections, probe reflections, light shafts through that shadow map, dust, bloom, eye adaptation, film grade |
| Body | `js/player.js` | gait-driven camera, stairs, collision with walls, furniture and door leaves |
| Sound | `js/audio.js` | nothing is sampled: footsteps per floor type, lamps, wind, pipes, creaks and a distant piano are synthesised; each room has its own impulse response; sources travel through the portal graph and are muffled by closed doors |

Performance comes from doing the expensive lighting offline, drawing each room in a handful of merged calls, skipping rooms that cannot be seen through any doorway, dropping clutter and then furniture in rooms seen as slivers through distant doors, re-rendering the sun shadow only when a door moves, and adjusting the internal resolution to hold the frame rate.

Budget at the High preset, measured over 128 viewpoints in every space: median 730 thousand triangles and 88 draw calls per frame including the floor reflection, worst case 1.7 million and 183; about 600 MB of textures (the Low preset halves texture resolution). High renders at most 2.6 megapixels, which suits a MacBook Air M1; Ultra lifts that to 6. These are counts, not frame times: the frame rate has not been measured on an M1.

`index.html?q=low|medium|high|ultra` starts with a given preset. `index.html?dev=1` skips the interface and exposes `shot(x, y, z, yaw, pitch, fov)` in the console for still views.

## Rebuild the assets

Needs Python 3 (`numpy pillow scipy fonttools opencv-python-headless meshoptimizer`, optionally `pyoidn`), g++, and Embree 4.

```bash
python tools/fetch.py RAW
```
```bash
python tools/materials.py RAW data/tex && python tools/models.py RAW data/tex models.npz
```
```bash
RAW_DIR=RAW FONT_DIR=fonts_ttf ATLAS_DIR=world-atlas python tools/art/pack.py data/tex
```
```bash
g++ -O3 -march=native -ffast-math -std=c++17 tools/bake.cpp -o bake -lembree4 -lpthread
```
```bash
mkdir -p work && python tools/build.py prep data/tex models.npz work data && ./bake work/bake.bin work/bake.out 24 256 && python tools/build.py pack data/tex models.npz work data
```

Some hosts refuse `.bin` files. `python tools/web_json.py data/school.bin data/school.json` writes the same data as JSON, which the page falls back to.

`tools/art/fonts.py` turns the `@fontsource` packages listed in it into the TTFs that the art scripts use.

## Credits

- Textures, models and sky photographs: [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), CC0.
- Portraits of Pushkin (O. Kiprensky), Lermontov, Gogol, Tolstoy (S. Prokudin-Gorsky) and Chekhov (O. Braz): public domain, via Wikimedia Commons.
- Coastlines: Natural Earth via `world-atlas`, public domain data.
- Typefaces in the interface and art: PT Sans, PT Serif, Bad Script, Marck Script, Caveat, Neucha, Oswald and others, SIL Open Font License.
- [Three.js](https://threejs.org) r188, MIT (`vendor/three.LICENSE`). Embree and Open Image Denoise, Apache 2.0, are used only in the build.

The school, its pupils, teachers and notices are fictional.
