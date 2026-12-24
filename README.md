# Chicxulub, from the ground

A first-person forest you can walk through in a browser, and a 12 km asteroid you can bring down beyond the hills.
It is written as plain ES modules on three.js and WebGL 2. There is no build step.

## Run it

Browsers will not load ES modules from `file://`, so serve the folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. The assets are about 28 MB.

## Controls

| Input | Action |
| --- | --- |
| Mouse, or drag | Look. Arrow keys also work |
| `W` `A` `S` `D`, `Shift`, `Space` | Walk, run, jump |
| Scroll | Zoom |
| `Enter` | Begin the impact |
| `P` | Pause. You can still walk and look around |
| `,` `.` | Slower, faster |
| `F` | Fly. `Space` or `E` goes up, `C` or `Q` goes down |
| `R` | Back to calm |
| `O` `H` `M` | Settings, hide interface, mute |

The timeline can be dragged to any moment. The settings panel sets impact distance (25–150 km), time until impact
(15–240 s), asteroid diameter (10–15 km), entry speed and entry angle, along with picture quality, sound and camera shake. *Let the blast knock me down* can be switched off if the fall is uncomfortable.

## What is real and what is not

Real:

- The impact energy is computed from diameter, speed and a density of 2650 kg/m³. The defaults give about 4.8 × 10²³ J.
- The asteroid is drawn at its true size and distance, so its apparent size in the sky is correct.
- Effects arrive in the right order: light and heat, then the wave through the ground, then the air blast, then the ejecta.

Changed so that it can be watched:

- **Time is compressed.** At 55 km the air blast arrives after 26 s and the ejecta after 48 s. Really it would take minutes.
- **The approach slows near the end**, so there is time to see the asteroid's size. The speed on screen is the entry
  speed used for the energy.
- **The crater is smaller than the real one.** Chicxulub is about 180 km across, so anywhere this close would be inside
  it. Here the crater is limited to stay short of where you stand.
- **You survive.** The blast throws you about 10 m, and you get up after some twelve seconds. Nobody really would.

## Performance

It is designed around the base Apple M1, but **it has not been measured on one**. Development used a software renderer
with no GPU, which can confirm that the picture and the logic are right but says nothing about frame rate on real hardware.
Turn on *Show performance figures* in the settings to see what your machine does.

What was measured: about 0.5 ms of JavaScript per frame, roughly 500–620 draw calls, 1.1–2.0 million triangles
depending on quality, and a flat heap over repeated impacts.

How the cost is kept down:

- Full trees are drawn only near the camera (46–110 m by tier). Beyond that, about 60,000 trees are baked impostors.
- Grass, plants, rocks and logs are instanced and culled per patch.
- Clouds, fireball and dust are marched at a quarter to a half of the resolution and accumulated over frames.
- Far shadow cascades are redrawn only when they need to be.
- A governor lowers internal resolution first and vegetation detail second to hold the frame rate, and raises them again
  when there is room. Temporal upscaling hides most of the change.
- Rendering stops when the tab is hidden.

A base M1 starts on *Medium*. If it runs hot or slow, choose *Low*.

## Layout

| Path | Contents |
| --- | --- |
| `src/sim.js` | The event. Every quantity is a function of time, which is why pausing and scrubbing are exact |
| `src/pipeline.js` | Shadows, HDR passes, temporal upscaling, exposure, governor |
| `src/sky.js`, `src/fx.js` | Sky, clouds, asteroid, fireball, plume, dust, fire, debris |
| `src/terrain.js`, `src/trees.js`, `src/ground.js` | Terrain, forest, grass and props |
| `src/audio.js` | Mixes the recordings: distance, delay, hearing loss. Nothing is synthesised |
| `src/player.js`, `src/ui.js`, `src/main.js` | Movement, the fall, interface, start-up |
| `tools/` | Scripts that baked `assets/`. Not needed to run |

## Credits

- Textures and scanned plants: [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), CC0
- Forest, wind and fire recordings: National Park Service, public domain
- Impact sounds: real cannon, mortar, blasting, thunder, landslide and tree-fall recordings, CC0 or public domain, listed in `tools/pack_events.py`
- [three.js](https://threejs.org), MIT (`vendor/THREE-LICENSE`)
- Barlow typeface by Jeremy Tribby, SIL Open Font License (`fonts/OFL.txt`)

The event includes very bright flashes and sudden, extremely loud sound. Set a moderate volume before you start.
