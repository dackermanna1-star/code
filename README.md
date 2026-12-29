# Terraphonic

Environmental audio and 3D acoustics for **Minecraft 1.21.11** (Fabric Loader 0.19.2 or newer, client only).

Terraphonic replaces Minecraft's looping weather and per-material block sounds with a soundscape that is built from the
blocks around you: wind in the actual trees, rain on the actual roof, birds that sit in a particular tree and leave when
you walk up to them. Everything you hear, vanilla and modded sounds included, then passes through an acoustics engine
that traces rays through the world.

It works on any server and does not need to be installed there.

## Install

1. Install [Fabric Loader](https://fabricmc.net/use/) 0.19.2 or newer for Minecraft 1.21.11.
2. Put these into your `mods` folder:
   - `terraphonic-1.0.0+1.21.11.jar`
   - [Fabric API](https://modrinth.com/mod/fabric-api) for 1.21.11
   - optional: [Mod Menu](https://modrinth.com/mod/modmenu), which adds a settings button
3. With headphones, turn on **Directional Audio** (in Terraphonic's settings or Minecraft's own sound settings). It
   enables HRTF, which is what makes above, below and behind audible.

Settings open from Mod Menu, or from the *Open settings* key under Options > Controls > Terraphonic (unbound by default).

## What it does

**Acoustics**
- *Occlusion*: up to five rays per sound; each block on the way takes away low and high frequencies according to its
  material and thickness. Leaves soften, planks muffle, three blocks of stone leave a dull trace.
- *Propagation*: a shortest-path field through open air finds how sound gets around corners. A source behind a wall is
  heard from the doorway it comes through, at the distance it really travelled.
- *Reverb*: bounced rays measure the size, openness and materials of the space, and Eyring's formula turns that into a
  decay time per frequency band. A wool room is dead, a stone hall rings, a tunnel flutters, and cliffs echo.
- *Distance*: air absorption, a natural loudness curve, and sound that takes time to arrive (thunder, explosions).

**Weather**: layered wind driven by a gust field that travels across the land, so you hear a gust come; rain on leaves,
soil, stone, wood, metal, glass and water, placed where those surfaces are; drips from eaves and branches that go on
after the rain; thunder in three distances; blizzards; wind howling through narrow openings. Roofs and depth filter all
of it.

**Life**: 22 species with their own habitats, hours, perches, song lengths and shyness, plus crickets, grasshoppers,
cicadas, flies and frog choruses tied to actual grass and water. Loud noises silence them.

**Below ground**: air tone that depends on the size of the cavern, drafts along the longest passage, water dripping at
fixed spots with their own rhythm, pebbles and shifting rock somewhere down the actual tunnel. Mines, vaults and old
houses creak and clank according to what they are built of.

**You**: footsteps by material, wetness, vegetation and water depth; landings; clothing, leather, mail and plate;
picks, axes and shovels; rubble that falls to the floor below; collapses when many blocks go at once; explosions near and
far, with muffled hearing after a close one.

## Settings

All settings are in the game and in `config/terraphonic.json`. Changes apply at once.

| Setting | Values | Default | What it does |
|---|---|---|---|
| `occlusionQuality` | OFF, FAST, FULL | FULL | Rays per sound: 0, 1 or 5 |
| `propagation` | on/off | on | Sound around corners |
| `reverbQuality` | OFF, LOW, MEDIUM, HIGH | HIGH | Number of reverb units: 0 to 3 |
| `reverbStrength` | 0 to 150 % | 80 % | How strongly spaces ring |
| `environmentalDetail` | LOW, MEDIUM, HIGH, ULTRA | HIGH | Ambience sources, animals, tracing range. **The performance setting** |
| `soundDensity` | 0 to 200 % | 100 % | How often things happen |
| Volumes | 0 to 150 % | 100 % | Wind, rain, thunder, water, fire, wildlife, insects, caves, structures, footsteps, blocks, gear |
| `soundDelay` | 0 to 6x | 2.5x | Stretches the travel time of thunder and explosions; 1x is physical |
| `wildlifeReacts` | on/off | on | Animals flee and fall silent |
| `blastDeafening` | on/off | on | Dulled hearing after close explosions |
| `vanillaCaveSounds` | on/off | on | Keep Minecraft's eerie cave noises |
| `debugOverlay` | on/off | off | Shows what the engine knows and what it costs |

Minecraft's own sliders still apply: wind, rain and thunder are under *Weather*, animals and caves under *Ambient*.

**On a slower machine** set Environmental detail to MEDIUM or LOW first, then Reverb quality to MEDIUM.

Resource packs can replace any sound (`assets/terraphonic/sounds/...`) and the whole wildlife table
(`assets/terraphonic/wildlife.json`).

## Other mods

- **Sound Physics Remastered**: Terraphonic leaves occlusion and reverb to it.
- **Presence Footsteps**: Terraphonic leaves footsteps to it.
- **AmbientSounds** and similar: both would play; use one.
- Unknown sounds pass through untouched and still get occlusion and reverb.

## Build

You need JDK 21 or newer; Gradle is included.

```bash
./gradlew build
```

The mod is written to `build/libs/terraphonic-1.0.0+1.21.11.jar`. `./gradlew runClient` starts a development client, `./gradlew prodClient`
the finished JAR in a production client.

## Tests

- `./gradlew test`: the acoustics engine against textbook values and brute force, without Minecraft.
- `tools/stage/run.sh OUT_DIR acoustics,interaction,ambience`: starts the real client headless, builds rooms and visits
  biomes, and records OpenAL's output to a WAV file; `python3 tools/stage/measure.py OUT_DIR --sheet` measures it. With
  `VANILLA=true` it records plain Minecraft for comparison; the scene `settings` checks switching things while playing.
  Needs Linux with Xvfb and Mesa.

## How the code is organised

| Package | Job |
|---|---|
| `acoustics` | Block materials, immutable world snapshots, ray casting, propagation field, room estimation, per-source solver. No OpenAL, no game state |
| `openal` | EFX reverb units and filters, tracked voices, threading |
| `sound` | Sound catalogue (generated), mixer with voice limits, loops and one-shots |
| `ambience` | One class per phenomenon, all reading the same `Surroundings` |
| `interaction` | Rewrites footsteps, digging, breaking and explosions at the entrance of the sound engine |
| `client`, `compat`, `config`, `mixin` | Settings screen, overlay, Mod Menu, storage, five small mixins |

The client thread takes snapshots of changed chunk sections, a single background thread does the tracing, and
Minecraft's sound thread only applies finished numbers. Nothing blocks a frame.

## The sounds

488 files in 108 families, 17 MB, all derived from public-domain and CC0 recordings: the Yellowstone sound library of the
US National Park Service, contributors to radio aporee, and the USC / Sunset Editorial effects archive. Every source is
listed in [CREDITS.md](src/main/resources/assets/terraphonic/CREDITS.md).

The pipeline is in `tools/audio` (Python 3 with `requirements.txt`, and ffmpeg):

```bash
export TERRAPHONIC_RAW=~/terraphonic-raw
cd tools/audio
python3 fetch.py            # about 850 MB of source recordings
python3 recipes_nature.py   # cut, clean, level and loop
python3 recipes_foley.py
python3 validate.py         # loudness, clipping, loop seams, duplicates
python3 build_sounds_json.py
```

`families.py` is the single list of sounds; `sounds.json`, `SoundFamily.java` and the credits are generated from it.

## Licence

Code: [MIT](LICENSE). Sounds: public domain.
