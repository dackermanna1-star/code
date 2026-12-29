# Architecture

## What Minecraft allows, and what follows from it

| Limitation in 1.21.11 | Decision |
|---|---|
| Vanilla particles are simulated on the CPU, one object each, and capped at 16384 per type. A mushroom cloud made of them is either thin or slow | The cloud is a volume: a fragment shader marches through an analytic density field. Its cost depends on the pixels it covers, not on its size |
| The world is 384 blocks high and rarely loaded beyond 200 to 500 blocks, clouds are up to 1200 blocks high | Nothing about a cloud is stored in the world. It is a function of time, position and seed, so it can stand anywhere and be of any height |
| macOS stops at OpenGL 4.1: no compute shaders, no storage buffers | Only vertex and fragment shaders (GLSL 330), uniform buffers and textures. Particles are computed from their index in the vertex shader |
| Rendering goes through `RenderPipeline` and `RenderPass`; direct OpenGL calls break with other mods and future backends | The mod draws only through that API. The one exception is `HdrTexture`: Minecraft has no half float texture format, so the storage of these textures is respecified once after creation |
| Fabric's world render events end before particles, clouds and weather are drawn | One wrapped call around `LevelRenderer.renderLevel`, and one injection for the camera shake. These are all the mixins |
| A server tick has 50 ms. Vanilla explosions of this radius would freeze it for minutes | Destruction is a list of chunks sorted by distance, processed column by column behind the blast front until the tick's time budget is used up |
| Sounds are limited to 16 blocks of attenuation per unit of volume and start immediately | The mod computes loudness, filtering stage and arrival time itself, from the same shock front function the server uses |

## Overview

```
server                                             client
------                                             ------
NuclearDeviceBlock ── arm ──► NuclearDeviceEntity
/criticality, detonator             │
                                    ▼
DetonationManager (saved with the world)
   │  one DetonationInfo packet  ────────────────► ClientDetonations
   ▼                                                  │
Detonation                                            ├─ CloudModel ──► DetonationRenderer
   ├─ flash damage, line of sight                     ├─ SoundDirector
   ├─ blast damage behind the front                   └─ camera shake
   └─ BlastJob: crater, buildings, fires
```

Exactly one small packet describes a detonation: profile, scale, position, start tick, seed, wind and ground. Server and clients derive everything else from it with the same code (`ShockFront`, `DetonationProfile.resolve`). That is why the wall of dust, the bang, the collapsing houses and the damage arrive together, and why a player who joins later sees the cloud at the right age.

| Package | Content |
|---|---|
| `profile` | data driven devices, scaling laws |
| `detonation` | shock front, server side detonation, persistence, line of sight |
| `destruction` | `BlastJob`, block strength rules, shielding by terrain |
| `block`, `entity`, `item`, `command`, `network`, `config` | what the names say |
| `client.sim` | `CloudModel`: closed form motion of fireball, vortex ring, stem, skirt, condensation; ground scan |
| `client.render` | frame graph, targets, particles, adaptive quality |
| `client.sound` | layers, composition of a detonation, director |
| `client.device`, `client.gui` | device models, screens |

## One frame

1. `CloudModel` evaluates the state of every detonation: 17 vectors each.
2. **Volume pass**, at 22 to 55 % of the screen resolution into RGBA16F. The ray march skips empty space with a distance bound, steps finely at the visible surface, and stops when the ray is opaque. The rolling motion comes from a vortex ring flow field that advects the noise.
3. **Ground smoke** is drawn into the same buffer, in front of and behind the volume.
4. **Bloom** down and up again.
5. **Composite** at full resolution: depth aware upsampling, refraction at the shock front, heat shimmer, light and contact shadows of the fireball on the terrain, flash, glare, haze.
6. **Debris, embers, dust, ash** at full resolution with depth test.

The world is lit from the depth buffer, so any block, including those of other mods, reacts to the flash.

If half float targets are missing, everything is packed into RGBA8. If a driver rejects a shader, the visuals switch off with a message in the log and the game goes on.

## Performance

**Where the time goes.** The volume pass depends on covered pixels × steps. The presets limit all factors, with a hard ceiling on the pixels, so a Retina display does not cost more than a small one.

| Preset | Volume resolution | Pixel limit | Steps | Light samples | Particles | Fires |
|---|---|---|---|---|---|---|
| Low | 22 % | 110 000 | 36 | 2 | 35 % | 16 |
| Medium (default) | 32 % | 230 000 | 48 | 3 | 70 % | 32 |
| High | 42 % | 480 000 | 64 | 4 | 100 % | 48 |
| Cinematic | 55 % | 1 200 000 | 96 | 5 | 160 % | 64 |

**Adaptive quality** watches the frame time while a cloud is visible, and lowers the cost to as little as a quarter of the preset. It tries to go back up after six calm seconds and remembers for 45 seconds which level was too much.

**Distance** reduces the noise octaves once they would be smaller than a pixel. Clouds outside the view are skipped, at most four detonations are drawn, and all GPU memory is released some time after the last cloud is gone.

### Measured

There was no Mac available during development. All rendering was measured with Mesa's software renderer on four CPU cores, which says nothing about absolute frame rates on an M1, but shows the relation between the presets. Little Boy at 20 seconds from 240 blocks, 1280 × 720:

| | Frame time | Added by the mod |
|---|---|---|
| No detonation | 33.5 ms | |
| Low | 58.4 ms | 25 ms |
| Medium | 69.1 ms | 36 ms |
| High | 89.9 ms | 56 ms |
| Cinematic | 111.4 ms | 78 ms |

Server, with the released JAR on a dedicated server, 9 ms budget, Tsar Bomba at 100 % on natural terrain that had never been generated, while a second one was still working:

| | |
|---|---|
| Work of the mod per tick | 1.8 to 2.9 ms on average, 39 ms in the worst tick |
| Whole server tick, median | 6 to 12 ms |
| Whole server tick, 99th percentile | 24 to 88 ms, mostly generating chunks |

120 detonations created and removed in a row left no detonations or GPU buffers behind.

## Tests

| | Count | Covers |
|---|---|---|
| `src/test` | 9 | shock front and its inverse, continuity of every cloud over its whole life, the mushroom toggle, configuration limits, adaptive quality, completeness of translations and assets |
| `src/gametest` `ServerTests` | 9 | destruction with range and bedrock limits, configuration switches, shelter and arrival time, single flash, saving and resuming, redstone, remote detonator in unloaded areas, burst height of air drops, tick budget |
| `src/gametest` `ClientTests` | 1 run | all six devices rendered and compared pixel by pixel with the empty scene, toggle, settings screen, dedicated server, late join, crater arriving at the client |

`Studio` is not a test but a tool. `./gradlew runClientGameTest -Pstudio=<directory>` keeps a client open and runs scripts from that directory, which place detonations of any age and take pictures. All visuals were tuned with it.

## Extending

- **New device**: a JSON file, see the README.
- **New casing model**: add a value to `DeviceBody`, a mesh in `models/device` and a block in `ModBlocks`.
- **New sound layer**: a `SoundEvent` in `ModSounds`, an entry in `tools/gen_sounds.py`, and a line in `DetonationScore`.
- **Another trigger**: call `DetonationManager.of(level).detonate(level, profile, position, scale, source)`.
