# Upheaval

Physical destruction for Minecraft: rigid-body debris, structural collapse, rockslides, volumetric dust and
material-accurate audio.

Built for **Minecraft 1.21.11** and **Fabric Loader 0.19.2**.

![A house collapsing after two blasts](docs/images/collapse.jpg)

| Blast on open ground | Rockslide |
| --- | --- |
| ![Blast](docs/images/blast.jpg) | ![Rockslide](docs/images/rockslide.jpg) |
| **At night, in the rain** | **In a tunnel** |
| ![Blast at night](docs/images/storm.jpg) | ![Dust filling a tunnel](docs/images/tunnel.jpg) |

All pictures are frames from the automated client scenes in this repository, at the default *Balanced* preset.

## What it does

**Explosions** throw what they hit. Every block belongs to one of 15 materials with its own density, bounce, friction,
fragment shapes, dust and sound. Turf breaks into clods, blades and soil, planks into splinters, rock into angular rubble.
Ejecta leave in random rays, so no two blasts look the same. Fire cools into soot, soil dust rises around it, a ring of dust
runs along the ground, and in tunnels the dust is driven along the passage.

**Structures** are held up by something, or they come down. After an explosion the connected blocks are checked for support
and load, by material: planks span further than sand, and a hall on its last pillar crushes it. Failures are released in
sequence as rigid chunks of several blocks that fall, spin, collide, break apart on impact and settle back onto the block
grid as blocks or rubble. Felled trees topple.

**Terrain** follows the same rules near an event. Undermined cliffs, overhangs and cave roofs shear off and slide. Untouched
ground is never re-evaluated, so existing overhangs stay as they are until something disturbs them.

**Dust and smoke** are lit by the sun, sky and nearby lamps, shade themselves, disperse, drift with the wind, spread along
walls and floors, settle, and are washed out by rain. Standing in a cloud reduces visibility.

**Audio** consists of 168 original samples in 37 groups, layered by material, mass and impact speed. Distant blasts arrive late and dull,
walls muffle, and enclosed spaces echo according to their size and surfaces. Rolling and sliding sounds are triggered by
actual movement, so nothing loops.

## Installing

1. Install [Fabric Loader](https://fabricmc.net/use/) 0.19.2 for Minecraft 1.21.11.
2. Put `upheaval-1.0.0+mc1.21.11.jar` and [Fabric API](https://modrinth.com/mod/fabric-api) for 1.21.11 into the `mods` folder.
3. Optional: [Mod Menu](https://modrinth.com/mod/modmenu) adds a button to the settings.

| Where installed | Result |
| --- | --- |
| Singleplayer | Everything |
| Server and client | Everything |
| Client only, on a normal server | Visual and audio effects; the world behaves normally |
| Server only | Not supported: the mod adds rubble blocks, so clients need it as well |

> [!WARNING]
> With default settings, explosions damage far more than in the normal game, and part of what falls is lost for good.
> Back up worlds you care about, or set *World Damage* to *Visual Only* to keep block damage exactly as in vanilla.

## Trying it out

These need operator rights or cheats:

| Command | Effect |
| --- | --- |
| `/upheaval blast <power> [position]` | Explosion; TNT has power 4 |
| `/upheaval collapse <radius> [position]` | Breaks rock or masonry loose without an explosion |
| `/upheaval status` | Moving chunks, pending work and server time per tick |
| `/upheaval clear` | Removes moving chunks and cancels pending collapses |
| `/upheaval reload` | Reads the config file again |

On the client, without any rights: `/upheavalclient settings`, `/upheavalclient stats` and `/upheavalclient clear`.
Settings and clear can also be bound to keys under *Options → Controls → Upheaval*.

## Settings

Open them through Mod Menu, the command or a key. Everything is stored in `config/upheaval.json`; the `world` section belongs to the
server, the `client` section to each player.

### Performance

| Preset | Fragments | Grit | Dust | Range | Meant for |
| --- | --- | --- | --- | --- | --- |
| Low | 350 | 900 | 260 | 56 | Old or integrated graphics, battery use |
| **Balanced** | 900 | 2600 | 620 | 96 | M1 MacBook Air and similar |
| High | 1800 | 5000 | 1100 | 144 | Dedicated graphics |
| Cinematic | 4000 | 12000 | 2200 | 224 | Recording |

The numbers are hard limits. *Adaptive Quality* additionally spawns less and simplifies more while the frame rate is below the target
or physics exceeds its time budget.

If frames drop on an M1 Air, try these in order: lower *Max Dust Puffs*, turn off *Soft Particles*, reduce the Retina
resolution, choose *Low*.

Editing `preset` in the JSON file has no effect by itself. Presets are applied by the settings screen.

### World protection

| Setting | Default | |
| --- | --- | --- |
| `worldDamage` | `FULL` | `NO_RUBBLE` leaves nothing where debris lands; `VISUAL_ONLY` changes blocks exactly as vanilla would |
| `structuralCollapse`, `terrainCollapse` | on | Buildings and natural ground, separately |
| `structuralStrength` | 1 | Higher values make everything sturdier |
| `miningCollapse` | `TREES` | `NONE`, `TREES`, or `ALL` to let any mined block bring things down |
| `maxCollapseBlocks` | 1500 | Most blocks one event can bring down |
| `maxHeavyBodies` | 96 | Most chunks moving at once. Larger collapses wait for free ones and simply take longer |
| `blockRetention` | 0.55 | Share of fallen blocks that stay whole |
| `keepContainersInPlace` | off | When off, containers that lose support break and drop their contents |
| `protectSpawnRadius` | 0 | Blocks around spawn that are never touched |
| `protectedDimensions`, `protectedBlocks` | empty | Ids, for example `"minecraft:the_nether"` |
| `materialOverrides` | empty | For modded blocks, for example `"somemod:slate_wall": "MASONRY"` |

Data packs can use the block tags `#upheaval:protected` and `#upheaval:natural_ground`. Other mods can veto single blocks:

```java
DestructionCallback.EVENT.register((level, pos, state) -> !claims.isProtected(level, pos));
```

## Building

Requires JDK 21.

```bash
./gradlew build
```

The mod is written to `build/libs/upheaval-1.0.0+mc1.21.11.jar`. The build also runs the unit tests and the in-game server tests.

| Task | Purpose |
| --- | --- |
| `./gradlew runClient` | Development client |
| `./gradlew test` | Physics, structure and shape tests, without the game |
| `./gradlew runGameTest` | Destruction tests on a real server |
| `./gradlew runClientGameTest -Pscenes=blast,house` | Films scenes in the real client. Also: `cliff`, `cave`, `storm`, `settings`, `bench` |
| `./gradlew runProductionClient -Pscenes=blast` | The same with the finished jar in an unmodified client |

Textures, models and sounds are generated. After changing `tools/generate_assets.py` or `tools/generate_sounds.py`, run them with
Python 3, NumPy, SciPy, Pillow and ffmpeg.

## How it is put together

```
src/main/java/dev/upheaval/
  core/        No Minecraft classes. Materials, rigid-body solver, structural analysis, fragment shapes. Unit tested.
  server/      Decides what happens to the world: explosions, collapses, falling chunks, rubble, protection.
  net/         Payloads: events, chunk spawn, chunk sync, chunk end.
  config/ registry/ world/ api/
src/client/java/dev/upheaval/client/
  sim/         Fragments, grit, dust and chunk views. Purely visual; never touches the world.
  fx/          Turns events into effects, keeps quality within budget, camera shake, fog.
  render/      Debris and dust, each drawn as one batch.
  audio/       Voice management, room acoustics, reverb.
  config/ mixin/
src/gametest/  Server tests and filmed client scenes.
tools/         Generators for textures, models, sounds and language file.
```

- **Simulation, rendering and world changes are separate.** The server owns heavy chunks and blocks. Clients receive compact
  events and simulate all small debris themselves, so none of it costs bandwidth or server time.
- **Nothing is an entity.** Debris lives in fixed-size arrays sized by the settings. Memory use does not grow with play time.
- **No scanning.** Physics looks blocks up through a small cache around moving objects. Support is analysed only after an event, spread over ticks
  within a time budget.
- **Collisions** use boxes or convex hulls against the block grid, with substeps for fast pieces. Resting pieces sleep.

## Tested, and not tested

Measured with every fragment slot in use at the Balanced preset, on one core of a cloud VM:

| | |
| --- | --- |
| Debris physics, client | 0.4–1.4 ms per tick, 20 times a second |
| Preparing debris and dust for drawing | about 1 ms per frame |
| Whole server, two large blasts bringing down a 21×21×17 building, no players online | 2.2 ms per tick on average, 15 ms at the 99th percentile |
| The same as the very first collapse after starting the server | 5 ms on average, single ticks of 70–140 ms while Java warms up |
| Share of memory allocations caused by the mod | 1.5 % |

Automated checks cover the physics core, collapse behaviour, protection and containers. The finished jar was run in an unmodified
client and on a standalone server with Loader 0.19.2. Rendering was also checked with OpenGL limited to version 4.1 without the
extensions macOS lacks.

What has **not** been verified:

- **Frame rate and heat on an M1 MacBook Air.** The numbers above are processor time. The test machine has no graphics chip, so GPU
  load is unmeasured, and 60 FPS is a design target rather than a result.
- **How it sounds.** Levels, frequency balance, clipping and reverb were measured on recordings of the game's audio output. Nobody has
  listened to them yet.
- **Shader packs.** With Iris the mod switches to the game's own particle pipeline. That pipeline was tested, but not together with Iris.
- **Multiplayer with several real players.**

## License

MIT. All textures, models and sounds were made for this mod and are covered by the same license.
