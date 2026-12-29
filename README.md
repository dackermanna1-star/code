# Criticality

Cinematic nuclear detonations for Minecraft 1.21.11 (Fabric): raymarched mushroom clouds, a blast front that travels, layered sound that arrives late, and terrain destruction with a fixed time budget.

![Little Boy, 21 seconds after the burst](docs/images/mushroom.jpg)

| | |
|---|---|
| ![Blast front racing ahead of the fireball](docs/images/front.jpg) | ![Condensing cap with incandescent core](docs/images/cap.jpg) |
| ![Castle Bravo at night](docs/images/night.jpg) | ![Tsar Bomba at dusk](docs/images/dusk.jpg) |
| ![Aftermath in a village](docs/images/aftermath.jpg) | ![The devices](docs/images/devices.jpg) |

Pictures: Cinematic preset, unedited.

## Installation

Needs Minecraft **1.21.11**, Java 21, [Fabric Loader](https://fabricmc.net/use/) **0.19.2** or newer and [Fabric API](https://modrinth.com/mod/fabric-api) 0.141.0 or newer. Put the JAR and Fabric API into the `mods` folder. In multiplayer both the server and every player need the mod. [Mod Menu](https://modrinth.com/mod/modmenu) is optional and adds a settings button.

## Using it

![Device control panel](docs/images/panel.jpg)

All devices are in the creative tab **Criticality**. There are no survival recipes; a data pack can add some.

1. Place a device and right-click it to set size (10 % to 300 %) and fuse. The *experimental device* can also load any profile, including your own.
2. Set it off with the red button in that screen, redstone, flint and steel, a fire charge, or the **detonator**: right-click the device to link it, then right-click the air from any distance.
3. Press **K** for the settings. A key for switching mushroom clouds on and off can be assigned under *Options → Controls*.

| Device | Yield | Fireball radius | Blast radius | Cloud height | Character |
|---|---|---|---|---|---|
| Davy Crockett | 20 t | 6 | 34 | 64 | small, sharp crack, dirt fountain |
| Little Boy | 15 kt | 26 | 117 | 277 | air burst, slim stem, billowing cap |
| Fat Man | 21 kt | 29 | 127 | 262 | air burst, wider and more turbulent |
| Trinity | 24.8 kt | 30 | 132 | 304 | tower shot, heavy dust skirt, green glass on sand |
| Castle Bravo | 15 Mt | 134 | 594 | 995 | surface burst, huge crater, condensation rings |
| Tsar Bomba | 50 Mt | 178 | 788 | 1243 | high air burst, flat anvil, ice cap, longest rumble |

Sizes are in blocks at 100 %. Real blast effects grow with the cube root of the yield. The mod keeps the order and proportions but compresses the range, because a true to scale Tsar Bomba fireball would be 8 km wide.

### Commands (operators)

| Command | Effect |
|---|---|
| `/criticality detonate <device> [<pos>] [<scale>] [<burst_height>]` | detonate at once |
| `/criticality drop <device> [<pos>] [<altitude>]` | air drop with falling bomb, bursts at its ideal height |
| `/criticality status` | running detonations, progress, server time per tick |
| `/criticality stop` | end all detonations, including unfinished destruction |
| `/criticality reload` | read the gameplay settings again |

## Settings

**Visuals, sound and performance** belong to each player: press K, or edit `config/criticality-client.json`.

| Group | Options |
|---|---|
| Quality | preset (Low, Medium, High, Cinematic), adaptive quality with target frame rate, resolution scale, render distance |
| Clouds | **mushroom clouds on/off**, cloud detail, smoke density |
| Particles | density, flying debris, falling ash, smoke from fires |
| Light and screen | flash intensity, **reduced flashing** (photosensitivity), terrain light, bloom, distortion, camera shake |
| Sound | separate volumes for blast, shock wave, rumble, debris and ambience; ringing ears on/off |

**Destruction and gameplay** belong to the server: `config/criticality-gameplay.json`, then `/criticality reload`.

| Option | Default | Meaning |
|---|---|---|
| `terrainDestruction` | true | master switch for block changes |
| `destructionScale` | 1.0 | blast strength against blocks, 0 to 4 |
| `craters`, `fires`, `fireDensity` | true, true, 1.0 | what the blast leaves behind |
| `maxDestructionRadius` | 256 | hard limit in blocks, up to 768. Castle Bravo and Tsar Bomba would reach further |
| `destructionBudgetMs` | 9.0 | server time per tick for world changes. A tick has 50 ms |
| `loadChunks` | true | also destroy chunks nobody has loaded |
| `entityDamage`, `damageScale` | true, 1.0 | harm to players and mobs. Walls and hills shelter |
| `soundSpeed` | 120 | speed of the blast wave in blocks per second. Real air: about 343 |
| `visibleRange` | 6000 | players within this distance see and hear it |
| `maxConcurrentDetonations` | 4 | further devices wait for a free slot |
| `redstoneIgnition`, `survivalIgnition`, `everyoneCanConfigure` | true, true, false | who may do what |

**On an Apple M1 MacBook Air**, start with Medium and adaptive quality, which are the defaults. If it is still too slow, Low is the next step, then a lower particle density. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#performance) for where the time goes.

## Your own devices

A device is one JSON file in a data pack: `data/<namespace>/criticality/device/<name>.json`. Only `name` and `yield_kt` are required. Everything else follows from the yield. It appears in the experimental device and in the commands.

```json
{
	"name": "Backyard Special",
	"yield_kt": 2.5,
	"dimensions": {"burst_height": 0, "crater_radius": 30},
	"cloud": {"ring_ratio": 0.7, "stem_ratio": 0.3, "smoke": "#6b4a3a", "rings": 0.5},
	"fire": {"temperature": 4, "tint": "#ffd0a0", "flash": 0.8},
	"blast": {"destruction": 1.5, "fires": 1},
	"sound": {"scale": "kiloton", "pitch": 0.9, "echoes": 4}
}
```

| Section | Keys |
|---|---|
| `dimensions` | `fireball_radius`, `cloud_height`, `cap_radius`, `blast_radius`, `crater_radius`, `burst_height` (blocks), `fireball_seconds`, `rise_seconds`, `linger_seconds` |
| `cloud` | `ring_ratio`, `flattening`, `dome_rise`, `billow`, `billow_scale`, `stem_ratio`, `stem_density`, `skirt`, `condensation`, `pileus`, `rings`, `roll`, `smoke`, `dust` |
| `fire` | `temperature`, `cooling`, `tint`, `flash`, `pulse_dip` |
| `blast` | `destruction`, `crater`, `fires`, `damage`, `shake`, `distortion` |
| `sound` | `scale` (`tactical`, `kiloton`, `megaton`), `pitch`, `rumble`, `echoes`, `aftermath` |

Ranges and meanings are documented in the records of [`dev.criticality.profile`](src/main/java/dev/criticality/profile). Block tags in `data/criticality/tags/block` decide what is blast proof, melts, fuses to glass or counts as soil.

## Building

Needs JDK 21. Everything else is downloaded.

```bash
./gradlew build
```

The JAR ends up in `build/libs/`. The build also runs the unit tests and the server game tests. The client tests open a window:

```bash
./gradlew runClientGameTest
```

Add `-Pcompat=sodium` or `-Pcompat=sodium,iris` to run them together with those mods. `./gradlew runClient` starts a development client.

Textures, models and sounds are generated by the scripts in `tools/` (Python 3 with NumPy, SciPy and Pillow; the sound script also needs `ffmpeg`). Their output is part of the repository, so building does not need them.

## Compatibility and known limits

| | |
|---|---|
| Sodium 0.8.15, Iris 1.10.8 with shaders off | client tests pass |
| Iris **with a shader pack** | not tested. The volumetrics are drawn after the world, so expect wrong lighting or missing depth with some packs |
| Dedicated server | tested, including joining in the middle of a detonation and restarting the server |
| macOS, Apple M1 | not tested on real hardware. The shaders stay within OpenGL 3.3, which macOS supports, and there is a fallback for missing HDR targets |

- Terrain beyond the render distance does not exist for the game. The foot of a distant cloud therefore fades into the haze instead of standing on ground.
- Clouds do not cast shadows on the terrain.
- There is no radiation. This mod is about the explosion and its immediate aftermath.

[MIT licence](LICENSE). [Architecture, performance and test results](docs/ARCHITECTURE.md).
