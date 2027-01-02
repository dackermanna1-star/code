# The Time-Travel Museum

A museum you walk through in the browser. Seven doorways in its time rotunda open onto places rebuilt from the evidence, and its galleries
hold 60 real objects, shown as open-access scans and photographs.

| Doorway | Time | Place |
|---|---|---|
| The Coal Forest | about 318 million years ago | Joggins, Nova Scotia |
| Hell Creek | 66.1 million years ago | eastern Montana |
| The Town Entered from Above | about 6500 BCE | Çatalhöyük, Anatolia |
| The City of the Sun Disc | about 1340 BCE | Amarna, Egypt |
| The Agora of Athens | 415 BCE | Athens |
| Pompeii, a Street at Work | August 79 CE | Via dell’Abbondanza |
| Goodramgate, York | June 1396 | York, England |

## Run it

```bash
npm install
npm start
```

`npm start` builds and opens the finished version. `npm run dev` starts the development server. Chrome, Edge and Safari on a MacBook Air M1 are
the target; any browser with WebGL 2 should work.

**Controls:** WASD or arrows walk, mouse looks, E reads and opens, I inspects an object closely, M atlas, C collection, J journal, L evidence
lens, G guide, T time of day and weather, Z zoom, X crouch, H hides the interface, Esc menu. Touch: left thumb walks, right thumb looks.

## How accuracy is handled

- Every place started from a dossier in `docs/research/`: date, plans, measurements, materials, plants, clothing, sources.
- Every label carries one of four grades: **A** direct evidence, **B** strongly supported, **C** reasonable interpretation, **D** speculation.
- The same grade is stored in the geometry itself. Press L and every wall, tree and tool is coloured by it.
- Each place lists what was changed or had to be invented (`compromises` in its `content.ts`, shown in the atlas).
- Collection objects are real or casts of real ones, and the labels say which. Modern stand-ins are labelled as such.

## Map of the code

| Folder | What it does |
|---|---|
| `src/core` | engine loop, stage (one loaded place), physics, visitor, settings, saving |
| `src/render` | sky, sun shadows, ambient-light volume, weather, water, post-processing, surface arrays |
| `src/kit` | building kit: walls, roofs, columns, plants, terrain, actors |
| `src/worlds/<id>` | one folder per place: `content.ts` holds facts and sources, the rest builds it |
| `src/museum` | the museum building, signs, collection, doorways, baked light |
| `src/ui`, `src/app` | atlas, collection, journal, menu, labels; travel and visit state |
| `src/audio` | all sound is synthesised in the browser, no recordings |
| `scripts` | asset pipelines, screenshots, tests |

Places are separate modules and load only when you travel there; the previous one is released first. Inside a place, geometry is merged into
34 m cells with near, normal and far versions, hidden cells are skipped with GPU occlusion queries, and plants are instanced. The museum's
light is path-traced offline (`scripts/bake-museum.mjs`), so its rooms need no live shadows.

### Graphics settings

Low, Medium, High and Custom (shadows, reflections, texture quality, resolution, ambient occlusion, vegetation, anti-aliasing, frame cap). *Medium* is
the default on an M1. Resolution adapts on its own to hold the frame rate, and a 30 fps cap keeps a fanless laptop cool.

## Checks

```bash
npm run typecheck
```

```bash
npm test
```

`npm test` checks the content (grades, sources, files), then opens every place in a headless browser, walks everywhere a visitor can go with the real
collision code, lists labels that cannot be reached, and measures draw calls and triangles.

## Rebuilding assets

| Command | Result |
|---|---|
| `npm run assets:textures` | `public/tex` from Poly Haven scans |
| `python scripts/collection/build.py` … | `public/collection`, see that folder |
| `python scripts/actors/…` | people and animals, needs Blender’s `bpy` |
| `node scripts/bake-museum.mjs <workdir>` | `public/museum`, needs `bpy`, `xatlas`, `oidn` |
| `node scripts/capture.mjs` | covers, doorway views and plans of the places |
| `node scripts/thumbs.mjs` | collection thumbnails |

## Credits

Surface scans: Poly Haven (CC0). Coastlines: Natural Earth (public domain). Ancient continents: Merdith et al. 2021 through the GPlates Web Service
(CC BY). Objects: open-access collections listed in `public/collection/CREDITS.md`. Typefaces: Marcellus, Alegreya Sans (SIL OFL). People, animals,
buildings and sound were made for this project. Sources for each place are in the atlas and in `docs/research/`.
