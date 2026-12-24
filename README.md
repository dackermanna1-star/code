# The glass house at the edge of reality

A first-person walk through a large glass mansion that stands between a desert, a mountain and an ocean that comes and goes. It runs in the browser with WebGL 2. There is no build step.

```bash
npm start
```

Then open <http://localhost:8000>. Any static file server works; the page only needs to be served over HTTP.

## Controls

| Input | Action |
| --- | --- |
| W A S D, mouse | Walk, look |
| Shift | Run |
| Space / C | Jump, swim up / crouch, dive |
| E or click | Use, pick up, put down |
| G | Throw what you hold |
| Right mouse button | Look closer |
| 1 to 8 | Clear day, golden hour, night, storm, impossible sky, endless sunset, fog, soft rain |
| N | Bring on the next event |
| H / F / M | Hide the interface / full screen / mute |
| Esc | Menu: sky, ocean level, impossible things, places, settings |

Touch (left thumb walks, right thumb looks, tap to use) and gamepads also work.

## What happens if you just wait

The house starts out plausible. Over about half an hour `src/director.js` lets things slip one at a time: an ocean behind the dunes, a moon that is too close, an island in the air, a pool with no end, a sunset that stays, several moons, a horizon that folds up, and finally the sea at the windows. Everything on that list can also be switched by hand in the menu, or stepped through with the brass orrery in the library.

## How it is put together

| Folder | Contents |
| --- | --- |
| `src/app.js` | Loading, frame loop, quality tiers, culling, light selection |
| `src/core` | Shader library, material factory, HDR pipeline, reflection probes, baked light, scanned models |
| `src/sky` | Atmosphere, volumetric clouds, stars and moons |
| `src/house` | Floor plan as data, architecture, furniture, appliances, terraces and garden |
| `src/world` | Terrain, water, vegetation, forest, portals, floating things, animals, weather |
| `src/sim` | Player, collision, loose objects, environment state |
| `src/audio.js` | All sound, synthesised at run time |
| `tools` | Offline pipeline: textures, models, terrain erosion, light baking, screenshots |

Light inside the house is path traced offline into a small volume with separate channels for sky, sun position and each lamp group, and mixed at run time, so time of day, weather and every light switch affect the bounce light. Reflections come from room probes, refreshed a face at a time, plus one planar mirror per frame for whichever pool or bathroom mirror matters most.

## Performance

The target is an Apple M1 MacBook Air. **It has not been measured on one**: development happened on a machine with no GPU, so the numbers below are a budget to compare against, not a benchmark.

| Per frame | Budget |
| --- | --- |
| Draw calls, shadows and mirror included | under 1,500 |
| Triangles, shadows and mirror included | under 4 million |
| Textures sampled by any one material | 16 or fewer (the limit on Apple GPUs) |
| Download | about 61 MB |

The app picks a tier from the graphics chip (`low`, `mid`, `high`, `ultra`; an M1 gets `mid`) and then trades render resolution to hold 60 frames a second. The settings menu shows live frame rate, resolution, draw calls and triangles, and lets you force a tier. `?q=low` in the address does the same.

## Screenshots without a screen

```bash
node tools/shot.mjs /tmp/view_ '[{"n":"terrace","p":[-9,1.6,12.2],"t":[4,1,20]}]' 1280x720
```

`p` is the camera, `t` what it looks at, `s` the sky (`day`, `golden`, `night`, `storm`, `impossible`, `endless`, `fog`, `rain`), `x` overrides such as `{"sea":2.2,"island":1}`.

## Credits

* Models and textures: [Poly Haven](https://polyhaven.com), CC0
* Moon and star maps: NASA Scientific Visualization Studio, public domain
* [three.js](https://threejs.org), MIT licence, bundled in `vendor`
