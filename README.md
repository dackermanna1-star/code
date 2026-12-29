# Umbralight

A lighting engine and a rechargeable flashlight for **Minecraft 1.21.11** on **Fabric**.

Nights are dark, caves are black, and light comes from places: torches, lava, the moon, the thing in your hand. Built for
integrated graphics such as the Apple M1, without a shader pack.

| | |
|---|---|
| ![Flashlight in a tunnel](docs/flashlight.jpg) | ![Lava in a tunnel](docs/lava.jpg) |
| ![Snowy hills under a full moon](docs/night.jpg) | ![Torch in a sealed room](docs/torch.jpg) |

## Install

1. Install [Fabric Loader](https://fabricmc.net/use/) 0.19.2 or newer for Minecraft 1.21.11.
2. Put `umbralight-1.0.1+mc1.21.11.jar` and [Fabric API](https://modrinth.com/mod/fabric-api) (0.141.7+1.21.11) in your `mods` folder.
3. Recommended: [Sodium](https://modrinth.com/mod/sodium) 0.8.15 for speed. [Mod Menu](https://modrinth.com/mod/modmenu) adds a settings button.

Java 21 is required; the Minecraft launcher ships it.

The lighting is client-side. For the flashlight in multiplayer, the server needs the mod too.

## Controls

| Key | Action |
|---|---|
| `G`, or right-click | Flashlight on/off |
| `H`, or sneak + right-click | Brightness: low, medium, high |
| `K` | Settings |
| not assigned | Turn the lighting engine on/off, for comparing |

All keys can be changed under Options > Controls.

## Flashlight

```
Flashlight                     Battery
iron   glass pane      iron    -       iron nugget  -
lever  redstone torch  iron    copper  redstone     copper
copper redstone        copper  copper  redstone     copper
```

A full charge lasts 40, 20 or 10 minutes on low, medium and high. It only drains while the light is on and in your hand,
and not in creative mode. Four ways to get power back:

- Craft it (or a battery) with redstone dust. Each piece restores a quarter.
- Right-click a block of redstone. Each click restores 5 %.
- Right-click a battery onto the flashlight in the inventory to swap charges.
- Switch on an empty flashlight. It takes the fullest battery you carry.

It works in either hand, and you see other players' beams.

## Settings

Press `K`. They are stored in `config/umbralight-client.json`.

| Setting | Default | Meaning |
|---|---|---|
| Realistic Lighting | on | Off gives vanilla lighting |
| Quality | Balanced | See below |
| Adaptive Quality | on | Lowers ray and sample counts while the frame rate is below the target |
| Target FPS | 60 | For adaptive quality |
| Sun and Moon Shadows | on | |
| Moving Lights | on | Held and dropped items, burning mobs, projectiles |
| Moonlight | 100 % | 0 % leaves only artificial light at night |
| Darkness Floor | 100 % | Light that remains in sealed rooms. 0 % is pitch-black |
| Block Light, Exposure, Flame Flicker | 100 % | |
| Eye Adaptation | on | Your view slowly gets used to the dark |
| Night Colour Loss | 75 % | How much colour fades in dim light |
| Beam Haze | 100 % | Visibility of the flashlight beam in the air |
| Sun Path Tilt | 25° | Keeps noon shadows from falling straight down |
| Battery Gauge | on | |

| Quality | Traced area | Reflected light | Sun shadow map | Moving lights | Rays, at most |
|---|---|---|---|---|---|
| Performance | 64 × 64 × 64 | no | 512 | 4 | 28 steps |
| Balanced | 128 × 64 × 128 | yes | 1024 | 8 | 44 steps |
| High | 128 × 128 × 128 | yes | 2048 | 10 | 64 steps |
| Ultra | 256 × 128 × 256 | yes | 2048 | 12 | 96 steps |

`config/umbralight-gameplay.json` holds the rules for flashlights: `batteryDrain` (true or false) and `batteryLife` (a
multiplier). On a server, the server's file applies. Changes take effect after a restart.

Resource packs can change the colour, strength and flicker of every light source, including those of other mods, in
[`assets/umbralight/light_sources.json`](src/client/resources/assets/umbralight/light_sources.json).

### On a MacBook Air M1

Start with Sodium, Balanced, and a render distance of 8 to 12. Limit the frame rate to 60 in the video settings; without
a limit, the fanless machine draws as many frames as it can and gets hot. If that is not enough, use Performance.

## How it works

### Limits of the game's own lighting

Vanilla stores two numbers from 0 to 15 per block. They have no direction, no colour and no shadow, fall off in a
straight line, and go through a 16 × 16 table to become brightness. No setting of that table gives a beam, a shadow or a
convincing cave. The renderer uses OpenGL, which on macOS ends at version 4.1: no compute shaders and no hardware ray
tracing.

So Umbralight adds its own light data and evaluates it in the game's existing shaders. Everything needs only OpenGL 3.3.

### The pieces

- **Voxel volume** (`engine/volume`). Three small 3D textures around the camera hold block shapes, light colour and light
  direction. Sections are read when they come into range or change. There are no scans per frame.
- **Light baker** (`LightBaker`). One low-priority thread traces rays from each voxel to nearby light sources, with an
  inverse-square falloff, and then solves one bounce off surfaces. Only what a change can reach is redone. Changes that
  do not affect light, such as growing grass, cost nothing.
- **Sun and moon** (`SkyShadowMap`, `SkyModel`). A shadow map is traced through the voxels, a strip per frame, and
  reused until something moves. Time, moon phase, weather and dimension set the energies, and exposure adapts slowly.
- **Moving lights and flashlights** (`engine/dynamic`). Up to 12 lights and 4 beams. Flashlight shadows are ray-marched
  through the voxels per pixel, and haze is one full-screen pass that only runs while a beam is on.
- **Shader patcher** (`shader/ShaderPatcher`). Changes two places in each world shader, in vanilla and in Sodium, instead
  of replacing shaders. That keeps resource packs working.

### If something goes wrong

| Case | Result |
|---|---|
| A world shader is changed by another mod or a resource pack, or the driver rejects it | Vanilla lighting |
| The engine throws an error | Vanilla lighting |
| An Iris shader pack is active | The engine turns itself off. Flashlights then give no light |
| A place is outside of the traced area | Vanilla's light level with Umbralight's curve and colours |

In the first three cases, a message in the chat says why the lighting is off.

The weather mod Stratus 1.0.0 brings its own terrain shader too, but Umbralight knows it: wet ground, puddles, snow and
lightning are drawn on top of Umbralight's light, and the sun fades together with Stratus's clouds. The distant land of
Where Space Exists 0.1.0 gets as dark at night as the land around you.

## Approximations

This is not physically accurate ray tracing, and it does not use ray tracing hardware. In particular:

- Light from blocks is computed per voxel, one per block, and blended in between. Shadows of torches are therefore soft.
- Block shapes are reduced to at most two boxes. Entities do not cast shadows of this kind; vanilla's round ones remain.
- Reflected light is one coarse bounce on a grid of 2-block cells, with one colour per block type.
- What a flashlight reflects back is one soft light in front of the spot it hits.
- Only the more important half of the moving lights casts shadows. The others can shine through walls.
- The brightness gap between sun and moon is about 600 to 1 instead of 400000 to 1, because no display can show that.
- Light on water and glass is diffuse. There are no reflections.
- Changes to light sources appear after a short delay, because they are traced in the background.

## Tests, and what has not been tested

Checked in the real game, on Linux with a software renderer:

- vanilla, Sodium 0.8.15, and Sodium with Iris 1.10.8, both without a shader pack and with MakeUp Ultra Fast 9.6c active
- an OpenGL 4.1 context, as on macOS
- overworld by day, night, dusk and in rain, under water, Nether and End
- all quality presets, crafting, battery, recharging, both hands and third person
- a dedicated server, up to the point where it asks for the EULA

**Not tested: a real Mac, a real graphics card, and multiplayer with several players.** The frame rate on an M1 is
therefore unknown; 60 FPS is the design target, not a measurement.

The software renderer needed about 37 ms per frame for vanilla, 51 ms with Performance and 55 ms with Balanced (960 × 540,
render distance 8, noon, no Sodium). That is a processor doing a graphics card's work, so it only shows that the extra
shading is not free. Preparing a frame took 0.2 to 1 ms of processor time.

LambDynamicLights does the same job as the moving lights here, so the two mods refuse to run together.

## Build

Needs a JDK 21. Gradle downloads everything else.

```
./gradlew build
```

The mod is `build/libs/umbralight-1.0.1+mc1.21.11.jar`.

| Command | What it does |
|---|---|
| `./gradlew runClient` | Starts the game with the mod |
| `./gradlew test` | Tests the light baker and the shader patcher |
| `./gradlew runClientGameTest` | Plays [`tour.txt`](src/gametest/resources/tour.txt) in the real game, checks results, takes screenshots |
| `./gradlew runReleaseClientTest` | The same with the finished JAR. Add `-Psodium` or `-Piris` to include those mods, or `-PextraMods=<folder>` for any others |

| Dependency | Version | |
|---|---|---|
| Minecraft | 1.21.11 | official Mojang mappings |
| Fabric Loader | 0.19.2 | |
| Fabric API | 0.141.7+1.21.11 | |
| Fabric Loom | 1.14.10 | build only |
| Mod Menu | 17.0.1 | optional, compile only |

```
src/main        items, recipes, battery rules, networking (client and server)
src/client      lighting engine, shaders, flashlight visuals, settings
src/test        unit tests
src/gametest    scripted tour through the real game
tools           generates the item models and textures
```

## License

[MIT](LICENSE)
