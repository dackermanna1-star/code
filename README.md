# Stratus: Living Atmosphere

A client-side weather and atmosphere mod for **Minecraft 1.21.11** on **Fabric Loader 0.19.2** or newer.

![Thunderstorm over a village](docs/screenshots/village_storm.jpg)

| | |
|---|---|
| ![Puddles after rain](docs/screenshots/after_rain.jpg) | ![Lightning strike at night](docs/screenshots/lightning.jpg) |
| ![Morning fog in a forest](docs/screenshots/forest_fog.jpg) | ![Lantern in night fog](docs/screenshots/night_fog.jpg) |

The pictures come from the automated client tests (software renderer, 854×480, *Reflections* set to *Sky and Blocks*).

## Install

1. Install [Fabric Loader](https://fabricmc.net/use/) 0.19.2+ for Minecraft 1.21.11.
2. Put [Fabric API](https://modrinth.com/mod/fabric-api) 0.141.0+1.21.11 or newer into `mods`.
3. Put `stratus-1.0.0.jar` into `mods`.

[Mod Menu](https://modrinth.com/mod/modmenu) is optional and adds a settings button. The server does not need the mod.
If a server has it, clients learn when the weather will change and clouds can build up *before* the rain.

## What it does

- **Weather.** Fronts move in over a minute (configurable): clouds close up, wind rises, drizzle becomes rain. Rain cells
  drift past, so intensity varies by place. Wet ground, puddles and mud build up and dry out on their own schedule.
  Drizzle, rain, thunderstorm, snow, mist and fog depend on biome, time of day, humidity and recent rain.
- **Wind.** One wind field with travelling gusts drives leaves, grass, flowers, crops, vines, water, rain, snow, fog banks,
  clouds, particles and sound.
- **Rain on surfaces.** Drops stop at roofs and splash on what they hit first. Ground gets darker and glossier by material,
  puddles fill low spots first, mirror the sky (optionally blocks too) and show rings. Roof edges and trees drip, water
  runs down walls and window panes.
- **Fog and clouds.** Ray-marched through a 3D density field, lit by sun, sky, lamps and lightning. Terrain and trees cast
  shafts of shadow into the fog. Valleys collect ground fog, interiors stay clear, caves have a thin mist of their own.
- **Lightning.** Branched and flickering. It lights terrain, clouds, fog and rain. Thunder arrives after the flash.
- **Details.** Footprints in mud, sand and snow, wet prints on dry floors, leaves and dust in gusts, and rain sounds that
  depend on the material around you (ground, stone, roof, glass, leaves, water).

Everything is visual and audible only. Game mechanics, blocks and the server's weather are untouched.

## What is approximated

This is a real-time game effect, not a physical simulation.

- **Fog and clouds** are true ray marches through a volume, but with single scattering, a constant ambient term, few steps
  and low resolution, smoothed over several frames. Shadows in fog come from a height map: they follow terrain and trees as
  seen from above and do not know about overhangs. Beyond the marched distance the remaining haze is calculated analytically.
- **Lamp glow in fog** uses block light sampled near the ground, not each lamp's position.
- **Puddles** follow a height and noise model. Water does not flow from block to block. Reflectance at steep angles is
  higher than that of real water because the game has no high dynamic range.
- **Runoff** on walls and glass, and drips, are animated patterns, not simulated droplets.
- **Reflections** mirror a model of the sky. *Sky and Blocks* adds only what is visible on screen.
- **Wind** is layered noise that moves with the wind direction. It does not flow around buildings.
- **Sounds** are synthesised from noise. They were made and tested on a machine without audio output, so their loudness and
  character have not been judged by ear yet.
- **Weather** follows the game's rain and thunder state. There is no pressure or temperature simulation.

## Settings

Open them with Mod Menu, `/stratus options`, or a key (Options → Controls → *Miscellaneous*, unbound by default).
They are stored in `config/stratus.json`.

| Key | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Whole mod; off is vanilla weather |
| `preset` | `BALANCED` | `BATTERY_SAVER`, `BALANCED`, `HIGH`, `CUSTOM` |
| `transitionSeconds` | `60` | Time a front needs to arrive (5–300) |
| `windStrength` | `1.0` | 0–2 |
| `localizedWeather` | `true` | Drifting rain cells |
| `precipitationDensity` | `1.0` | Drops and flakes, 0–2 |
| `splashes` | `true` | |
| `fogQuality` | `MEDIUM` | `OFF`, `LOW`, `MEDIUM`, `HIGH`; the most expensive setting |
| `fogDensity` | `1.0` | 0–2 |
| `lightShafts` | `true` | |
| `clouds` | `VOLUMETRIC` | or `VANILLA` |
| `vegetationMotion` | `1.0` | 0–2 |
| `vegetationDistance` | `96` | Blocks, 16–256 |
| `waterMotion` | `true` | |
| `wetSurfaces` | `true` | |
| `puddleAmount` | `1.0` | 0–1.5 |
| `reflections` | `SKY` | `OFF`, `SKY`, `SCREEN_SPACE` |
| `snowDusting` | `true` | Whitens block tops during snowfall |
| `effectDistance` | `96` | Range of per-block wetness, puddles and shelter, 32–112 |
| `detailDensity` | `0.8` | Leaves, dust and drips, 0–2 |
| `windParticles`, `drips`, `footprints` | `true` | |
| `lightning` | `true` | Replaces the vanilla bolt |
| `lightningFlash` | `1.0` | 0–1; the vanilla *Hide Lightning Flashes* option is respected too |
| `delayedThunder` | `true` | |
| `soundscapeVolume` | `1.0` | On top of the vanilla sliders |
| `adaptiveQuality` | `true` | Lowers detail when the frame rate drops below the target or the window is in the background |
| `targetFps` | `60` | 30–240 |

Commands: `/stratus options`, `/stratus status`, `/stratus reload` and
`/stratus preview <auto|clear|drizzle|rain|storm|fog|after_rain>`, which shows a kind of weather on your screen only.

## Performance

The mod is designed for integrated GPUs such as the Apple M1: rain, snow and splashes are generated on the GPU without
particle entities, fog runs at a sixteenth of the pixels (*Medium*), plants move in the vertex shader, and the surface map
is refreshed a few chunks per tick.

**It has not been measured on an M1 or any other real GPU.** 60 FPS is the target of the adaptive quality, not a tested
result. What was measured, on a 4-core machine without a GPU:

- Simulation and surface map: about 0.07 ms per game tick.
- Thunderstorm at 1600×900, software rendering, time per frame: Battery Saver 77–84 ms, Balanced 92–96 ms, High 161–163 ms.
  Only the ratio between presets is of interest here.

If the laptop gets warm: choose *Battery Saver*, limit the frame rate to 60, and lower *Fog Quality* first.

## Compatibility

- **Sodium** (tested with 0.8.15): starts and runs, but Sodium draws terrain with its own shaders. Plant motion, wet
  ground, puddles and snow dusting are switched off; fog, clouds, precipitation, lightning, particles and sound still work.
  For the full effect, play without Sodium.
- **Iris** and shader packs: not tested. Expect conflicts.
- **Resource packs that replace the terrain shader** switch off the same effects as Sodium.
- The Nether and the End are left as they are.

## Build

Needs JDK 21.

```bash
./gradlew build
```

The mod is written to `build/libs/stratus-1.0.0.jar`.

Tests start the real client, walk through weather scenes and save screenshots under `build/run/*/screenshots`:

```bash
./gradlew runClientGameTest
```

```bash
./gradlew testReleaseJar -Pstratus.scenes=stage
```

`testReleaseJar` runs the finished JAR in an unmodified game. `-Pstratus.scenes` picks scenes by name (`village`, `forest`,
`snow`, `desert`, `cave`, `stage`, `systems`), `-Pstratus.sodium` adds Sodium.

Two checks need a dedicated server: the first runs the JAR on one, the second also joins it with a real client and checks
the forecast. They only start with `-Pstratus.acceptEula`, by which you accept the
[Minecraft EULA](https://aka.ms/MinecraftEULA).

```bash
./gradlew testReleaseJarServer -Pstratus.acceptEula
```

```bash
./gradlew testReleaseJar -Pstratus.scenes=systems_server -Pstratus.acceptEula
```

## Source layout

| Path | Content |
|---|---|
| `src/main` | Mod entry point and the weather forecast sent by servers |
| `src/client/java/.../sim` | Weather and wind simulation |
| `src/client/java/.../surface` | Map of the ground around the player, tags for chunk meshes |
| `src/client/java/.../render` | Pipelines, uniforms and render passes |
| `src/client/java/.../{lightning,detail,audio,config}` | Bolts, particles and footprints, sound, settings |
| `src/client/java/.../mixin` | Hooks into the game |
| `src/client/resources/assets` | Shaders, sounds, texts |
| `src/gametest` | Client and server tests |
| `tools/generate_sounds.py` | Creates all sounds from noise; no recordings are used |

Dependencies: Fabric Loader and Fabric API. Mod Menu is needed at compile time only.
