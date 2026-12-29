# Hearthwild

A world-generation and environment overhaul for **Minecraft 1.21.11** on **Fabric**. It adds its own terrain, 24 land regions with their own
vegetation, 776 blocks with drawn materials and custom models, villages, and ten kinds of large, fully furnished places to explore.

It keeps Minecraft's scale, blocks and rules. Everything is made of blocks you can break, collect and build with.

| | |
| --- | --- |
| ![Village square in autumn](docs/images/village.jpg) | ![Farmstead with a windmill](docs/images/farm.jpg) |
| ![Cypress swamp](docs/images/swamp.jpg) | ![Blossom vale](docs/images/blossom.jpg) |
| ![Painted canyon](docs/images/canyon.jpg) | ![Glacial peaks](docs/images/alps.jpg) |
| ![Office tower](docs/images/tower.jpg) | ![Operating theatre of the abandoned hospital](docs/images/surgery.jpg) |

Pictures were taken in the game without shaders.

## Install

You need:

| | Version |
| --- | --- |
| Minecraft | 1.21.11 |
| Fabric Loader | 0.19.2 or newer |
| Fabric API | 0.141.7+1.21.11 or newer for 1.21.11 |
| Java | 21 |

1. Install Fabric Loader for 1.21.11.
2. Put `hearthwild-1.0.0.jar` and the Fabric API jar into the `mods` folder.
3. Create a new world. The world type **Hearthwild** is already selected; you can change it on the *World* tab.

For a dedicated server, set `level-type=hearthwild:hearthwild` in `server.properties` before the world is created. Server and clients both need the mod.

**Existing worlds are safe.** Terrain only changes in worlds created with the Hearthwild type. In any other world you get the blocks, the
redrawn materials, wind, wet surfaces, puddles and sounds, but generation stays exactly as it was: none of the mod's structures appear there.
One rule changes everywhere: the outer leaves of a tree let daylight through, so forests are a little brighter underneath.

## What is in it

**Land.** Mountain ranges with ridges and scree, folded valleys, stepped cliffs, plateaus, river systems that run downhill from source to sea,
waterfalls where they drop, lakes, beaches and rocky coasts. Regions blend at their edges instead of stopping at a line. Buttes, calderas,
cenotes and natural arches serve as landmarks.

**Vegetation.** Trees grow from trunk, limbs and crown rather than from templates, so no two are alike: beech, maple, pine, larch, willow, olive,
aspen, cypress, kapok, palm, mangrove and others, with roots, stumps, snags and fallen logs. Under them come ferns, shrubs, moss, mushrooms and leaf litter,
placed by light, slope, moisture and altitude.

**Places.** Villages have streets, a market, inns, smithies, chapels, shops, gardens and farms, in a style that follows the region. The large sites are an abandoned
factory, hospital, research laboratory, underground bunker, office tower, shopping centre, apartment blocks, school, military base, and a lived-in farmstead.
Every room is furnished for its purpose, with services, wear, loot, notes left behind and some rooms that are not meant to be found.

**Weather you can see.** Plants bend with gusts that travel across the land and grow with the storm. Rain darkens stone, forms a film on level ground and fills the
same shallow dips each time; puddles dry up afterwards.

**Sound.** Leaves, wind, reeds, birds, crickets, frogs, dripping water and groaning metal, chosen from the blocks around you rather than from the biome.

## Finding places

```
/locate structure hearthwild:village
/locate structure hearthwild:abandoned_hospital
```

The others are `farmstead`, `abandoned_factory`, `research_laboratory`, `underground_bunker`, `office_tower`, `shopping_center`, `apartment_block`, `abandoned_school` and `military_base`.

## Options

`config/hearthwild.json` is written on first start.

| Option | Default | Meaning |
| --- | --- | --- |
| `structureDensity` | 1.0 | Share of possible sites that are built, 0 to 3 |
| `vegetationDensity` | 1.0 | Trees and undergrowth, 0 to 3 |
| `detailDensity` | 1.0 | Pebbles, litter, roadside objects, 0 to 3 |
| `roads` | true | Roads between sites |
| `puddles` | true | Rain leaves puddles on hard ground |
| `windStrength` | 1.0 | Plant movement, 0 (off) to 2 |
| `wetSurfaces` | true | Rain darkens and glosses exposed surfaces |
| `cullLeaves` | true | Skip leaf faces deep inside crowns; faster |
| `ambienceVolume` | 0.7 | Ambient sounds, 0 (off) to 1 |
| `defaultWorldType` | true | Preselect the Hearthwild world type |

The first four are recorded in a world when it is created, so changing them later never leaves a seam in a world you already have.

Two built-in resource packs can be switched off in the *Resource Packs* screen:

- **Hearthwild Materials** redraws vanilla's natural and building blocks to match the mod's own.
- **Hearthwild Living World** replaces the terrain shader for wind and wet surfaces.

All materials include LabPBR normal and specular maps. Plain Minecraft ignores them; shader packs that read LabPBR use them.

Wind and wet surfaces depend on Minecraft's own terrain shader. A mod that replaces the terrain renderer, such as Sodium or a shader loader, replaces that shader too, so expect
those two effects to be missing there; this combination has not been tested.

## Performance

- Decoration is made of blocks, not entities. Only containers have block entities.
- Leaf faces that nothing can look at are not drawn.
- Landscape and buildings are pure functions of seed and position. They are computed on the generation threads and cached; no chunk waits for another.
- On a small machine such as a MacBook Air M1, start with a render distance of 10 to 12 chunks and *Fancy* graphics. If you need more headroom, lower `vegetationDensity` before creating the world.

Measured with the benchmark in `src/gametest` (4 shared server cores, 867 full chunks per world, seed 4): **17.5 to 19.6 ms per chunk** for Hearthwild, 36.3 ms for vanilla's default world.
Finding the nearest site of any kind with `/locate` took at most 41 ms.

## For other mods

- Block tags `hearthwild:material/<kind>` sort every block by what it is made of: `asphalt`, `brick`, `ceramic`, `cloth`, `glass`, `gravel`, `leaves`, `metal`, `paper`, `plant`, `plaster`,
  `soil`, `stone`, `thatch`, `wood`. Debris, footsteps or physics can use them without a list of names.
- `hearthwild:holds_puddles` lists ground on which rain collects. Add your own blocks to it.
- `dev.hearthwild.client.Weather` gives the current wind and wetness.
- Structures, biomes, loot tables and the world preset are ordinary data-pack files.

## Build

```bash
./gradlew build
```

The mod is written to `build/libs/hearthwild-1.0.0.jar`. Gradle needs JDK 21; it downloads everything else.

Other tasks:

| Command | What it does |
| --- | --- |
| `./gradlew runClient` | Start the game with the mod |
| `./gradlew test` | Landscape and building tests (no game window) |
| `./gradlew test --tests '*SketchTest' -Psketch=13@0:5` | Print the floor plans of one building |
| `./gradlew runGameTest` | Checks on a dedicated server: every block state, loot, puddles, world data |
| `./gradlew releaseClient` | Run the finished JAR in an ordinary Fabric client, outside the development environment, with the same photo test |
| `./gradlew runClientGameTest` | Create a world in the real client and photograph it; `HW_SHOTS=<file>` names a shot list, described in `Photographer` |
| `HW_BENCH=1 ./gradlew runClientGameTest` | Generation benchmark against vanilla, and `/locate` times |
| `HW_REOPEN=1 ./gradlew runClientGameTest` | Save a world, change the options, open it again and compare; check the end portal, and that normal worlds stay normal |

### Assets

Textures, PBR maps, models, block states, loot tables, tags, recipes and sounds are generated by the Python scripts in `tools/assetgen`, and the results are committed, so a normal build
does not need Python. To change them you need Python 3 with NumPy and Pillow, plus ffmpeg for sounds:

```bash
MC_ASSETS=/path/to/extracted/client-jar python3 tools/assetgen/catalog.py
MC_ASSETS=/path/to/extracted/client-jar python3 tools/assetgen/worlddata.py
python3 tools/assetgen/vanilla.py
python3 tools/assetgen/sounds.py
```

`MC_ASSETS` is an unpacked 1.21.11 client jar. It is only read to check names; no vanilla artwork is copied.

## How it is put together

```
src/main/java/dev/hearthwild/
  landscape/        Terrain, rivers, climate, regions, roads and sites. No Minecraft classes; a pure function of the seed.
  worldgen/         Chunk generator, biome source, surface, and the features for rocks, trees, undergrowth and details.
  worldgen/tree/    Tree growth.
  worldgen/build/   Buildings. Draft draws into a Blueprint in local coordinates; Houses, Institutions, Industry and
                    Commerce design them; Furnish and Fitout furnish rooms; Decay ages them; Journal writes the notes.
  block/            Block behaviour. The list of blocks is data: resources/hearthwild/catalog.json.
src/client/java/    Wind, wetness, ambience and render layers.
tools/assetgen/     Everything drawn or synthesised.
src/test/           Determinism, seams, water, reachability and furnishing of rooms.
src/gametest/       Photographer and generation benchmark in the real client, save-and-reopen check, checks on a dedicated server.
```

A site is chosen by `Sites`, levelled into the terrain by `Landscape`, and registered as a normal Minecraft structure so that `/locate` works. Its blueprint is drawn once in memory and then
cut into chunks, which is why a building crossing twenty chunks still has continuous corridors, pipes and stairs.

## License

MIT, see [LICENSE](LICENSE).
