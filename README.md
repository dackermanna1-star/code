# Reality Test: Dirty Bathroom

A walkable first-person simulation of one filthy, vandalised public bathroom. No objectives, no HUD, no way out.

It is a static web page: three.js for the plumbing, its own shaders for everything you see, and light that was path-traced offline and baked into the room.

## Run it

Any static file server works (the page uses ES modules, so opening `index.html` from disk does not).

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in Chrome, Edge or Safari and click the page. The first load is large (see `assets/`); after that it is cached by the browser.

## Controls

| Input | What it does |
| --- | --- |
| W A S D, mouse | walk, look |
| Shift, C | hurry, crouch |
| Click or E | use what is in front of you: doors, taps, flushes, the hand dryer, things lying about |
| Right mouse, wheel | lean in for a close look |
| M | black marker. Move the mouse to steer the pen, hold click to write on any surface, scroll for a thicker line |
| G | cigarette. Hold click to inhale, let go to exhale, G again drops it |
| P (hold) | pee, aimed at the middle of the view |
| Q | put away what you are holding (the phone is set down where you look) |
| Esc | let go of the mouse |

With the phone in your hand, click switches its torch on and off.

## How it works

- **Light.** `tools/bake.py` renders global illumination with Blender Cycles into light maps, per-vertex light and an ambient-cube volume. Tubes are split into two groups so the faulty one can flicker and take its bounce light with it. Direct highlights from the tubes are evaluated analytically at runtime.
- **Reflections.** The mirror and the wet floor are real planar reflections. Everything else samples room-shaped probes captured when the page loads.
- **Surfaces.** Scanned PBR materials under layered paint, grime, mould, rust and limescale. Most graffiti is cut out of photographs of real walls and re-applied as paint with its own thickness and wear.
- **Marker.** A stroke is a dense run of nib prints laid on the actual triangles, so it follows curves and stays sharp at any distance. Strokes on doors move with the door. The line thins when you hurry, bleeds when you hesitate and eventually runs.
- **Liquid.** The stream is ballistic, beads up and breaks as it falls, splashes, runs down whatever it meets, and spreads across the floor as a height-field film that is held back by grout lines.
- **Smoke.** A worker solves the airflow around you on a 4 cm grid (advection, buoyancy, vorticity confinement, pressure projection). Thousands of tracers follow it. Breathing and walking push it around.
- **Sound.** Everything is synthesised at runtime and placed in the room. There are no audio files.
- **Speed.** Picture resolution and reflection quality follow the frame rate, so there is no settings page.

## Layout

| Path | Contents |
| --- | --- |
| `index.html`, `src/` | the page and its code |
| `vendor/` | three.js, meshoptimizer decoder, Basis transcoder |
| `assets/` | packed geometry, light and textures |
| `tools/` | the offline pipeline that made `assets/` |

## Rebuilding the assets

You only need this to change the room itself. It needs Python with `bpy`, `numpy`, `scipy` and Pillow, KTX-Software (`toktx`), Node with `meshoptimizer`, and the source material listed in [CREDITS.md](CREDITS.md). The order is `textures.py`, `build_all.py`, `trim.py`, `bake.py`, `pack.py`, `encode.mjs`. A full bake takes roughly half an hour on four cores.

## Credits

See [CREDITS.md](CREDITS.md).
