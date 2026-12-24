# The glass house at the edge of reality

A first-person walk through a large glass mansion that stands between a desert, a mountain and an ocean that comes and goes. It runs in the browser with WebGL 2. There is no build step.

![The terrace late in the day](docs/terrace.jpg)

```bash
npm start
```

Then open <http://localhost:8000>. Any static file server works; the page only needs to be served over HTTP.

| | |
| --- | --- |
| ![The sea standing against the living room glass](docs/sea-at-the-glass.jpg) | ![The living room at night](docs/living-room-at-night.jpg) |
| ![The impossible sky](docs/impossible-sky.jpg) | ![The forest behind the garden gate](docs/forest.jpg) |

All pictures are straight from the renderer.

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

The target is an Apple M1 MacBook Air. **It has not been measured on one**: development happened on a machine with no GPU, so the numbers below are a measured amount of work per frame, not a frame rate.

Average per frame at the `mid` tier, shadows and mirror included, from `tools/budget.js`:

| Spot | Draw calls | Triangles |
| --- | --- | --- |
| Terrace, along the house | 871 | 3.1 M |
| Living room, looking out | 560 | 2.7 M |
| Kitchen | 849 | 2.9 M |
| Library | 683 | 3.2 M |
| Garden, looking at the house | 1,152 | 3.3 M |
| Desert, looking back | 1,236 | 3.4 M |
| Living room at night | 842 | 3.1 M |
| Library at night | 888 | 4.0 M |
| Garden at night | 1,446 | 3.8 M |

Target: about 1,500 calls and 4 million triangles on average (the garden at night peaks at 1,816 calls on frames that redraw a far shadow), at most 16 textures in any one material (the limit on Apple GPUs), and about 61 MB to download.

What keeps it there: three levels of detail plus photographed billboards for plants, instancing, rooms skipped when a few rays per frame say no part of them can be seen, near shadows redrawn every frame but far ones every 4th and 18th, one mirror at a time at reduced size, clouds and room reflections refreshed in slices, and textures that stream in by importance.

The app picks a tier from the graphics chip (`low`, `mid`, `high`, `ultra`; an M1 gets `mid`) and then trades render resolution to hold 60 frames a second. The settings menu shows live frame rate, resolution, draw calls and triangles, and lets you force a tier. `?q=low` in the address does the same.

## Checks

```bash
node tools/check.mjs
```

Loads the world without drawing it, uses every interactive thing twice, walks a route through every room, swims, dives, rides the lift, climbs the cloud stair, steps through both portals and runs the mountain path. `node tools/check.mjs tools/sound.js` plays every sound and checks the level; `Q=mid node tools/check.mjs tools/budget.js` prints the table above. All of these need Playwright with Chromium.

`node tools/play.mjs out_ 1000x625` opens the page the way a visitor does, steps inside and photographs it; `KEYS='w:2500,Shift+w:1500'` holds real keys for that many milliseconds.

Some hosts refuse `.bin` files. `python3 tools/hosted.py out_dir` makes a copy with the same data as text.

## Screenshots without a screen

```bash
node tools/shot.mjs /tmp/view_ '[{"n":"terrace","p":[-9,1.6,12.2],"t":[4,1,20]}]' 1280x720
```

`p` is the camera, `t` what it looks at, `s` the sky (`day`, `golden`, `night`, `storm`, `impossible`, `endless`, `fog`, `rain`), `x` overrides such as `{"sea":2.2,"island":1}`.

## Credits

* Models and textures: [Poly Haven](https://polyhaven.com), CC0
* Moon and star maps: NASA Scientific Visualization Studio, public domain
* [three.js](https://threejs.org), MIT licence, bundled in `vendor`
