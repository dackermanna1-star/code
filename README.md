# Reality Test: Dirty Bathroom

A walkable first-person simulation of one filthy, vandalised public bathroom and of the abandoned pump factory it belongs to. No objectives, no HUD, no map.

You are a 24-year-old with long ginger hair, a black leather jacket, crop top, pleated skirt, sheer tights and knee-high boots. Look down and you see yourself; stand in front of the long mirror on the end wall and you see all of it.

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
| V | watch her over the shoulder, and back. There W A S D walk her wherever the view points, the wheel sets the distance, the right mouse button closes in and X swaps shoulders. The marker, the phone and P go back to her own eyes |
| Click or E | use what is in front of you: doors, taps, flushes, switches, machines, things lying about. Loose things can be kicked |
| Right mouse, wheel | lean in for a close look |
| M | black marker. Move the mouse to steer the pen, hold click to write on any surface, scroll for a thicker line |
| G | cigarette. Hold click to inhale, let go to exhale, G again drops it |
| P (hold) | pee, aimed at the middle of the view |
| Q | put away what you are holding (the phone is set down where you look) |
| Esc | let go of the mouse |

With the phone in your hand, click switches its torch on and off.

## How it works

- **The works.** The bathroom is the staff washroom of Harrow & Pike, Pumps & Valves, shut since October 1997. Its door is chained; the chain is not what it was. Behind it lie a locker corridor, the canteen, the pump hall with its crane and flooded test tank, the works office up the stairs, the stores, the switch room and a walled yard. The factory streams in after the bathroom is up, so the first view does not wait for it. What happened there is told only by what was left behind.
- **Light.** `tools/bake.py` renders global illumination with Blender Cycles into light maps, per-vertex light and an ambient-cube volume. Tubes are split into two groups so the faulty one can flicker and take its bounce light with it. Direct highlights from the tubes are evaluated analytically at runtime.
- **Outside the bathroom.** `src/site.js` draws only the rooms you can see through open doors and windows. Skylight, bounced sun and lamps are baked (`tools/site/bake.py`); direct sun is a shadow map with a second layer for the dirty glass, so it falls through broken panes onto the floor, the machines and her. The lamps come on for real when the breaker is thrown. Every room has its own echo.
- **Reflections.** The mirrors over the sinks, the full-length one on the end wall and the wet floor are real planar reflections, and only the part of the view the glass covers is drawn. Everything else samples room-shaped probes captured when the page loads.
- **Surfaces.** Scanned PBR materials under layered paint, grime, mould, rust and limescale. Most graffiti is cut out of photographs of real walls and re-applied as paint with its own thickness and wear.
- **Her.** One skinned body (143 bones) seen from her own eyes, in the mirror, in the wet floor and as a shadow. Her head is where the camera is; `src/her.js` solves the rest of the body under it every frame.
  - *Gait:* torso, arms and foot timing come from motion capture. Each planted foot is locked to the floor until it lifts, then flies to where the next step will land, so feet do not skate. She steps to turn on the spot, side-steps, backs up, jogs and squats.
  - *Over the shoulder:* `src/moves.js` does motion matching. About fifteen minutes of captured walking, turning, starting, stopping and jogging (`assets/moves.bin`, made by `tools/her/moves.py`) are searched ten times a second for the moment that best continues her current step and leads where you steer. Joins are blended with momentum, planted feet are pinned to the floor, and the camera picks the shoulder with more room and never goes through a wall.
  - *Hands:* whatever she holds is held by her own right hand. The arm reaches for the object and the fingers close in a grip solved for that object.
  - *Cloth and hair:* the skirt, hair and jacket fronts are short chains that lag, swing and rest on her legs, back and shoulders. Every turn and speed is limited, so nothing can snap.
  - *Face:* she blinks, her eyes lead her head, and her mouth closes around a cigarette.
  - *Shading:* skin, eyes, hair, leather, knit, tartan and sheer nylon each have their own model, lit by the same baked light as the room.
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
| `tools/` | the offline pipeline that made `assets/` (`tools/her/` made her, `tools/site/` made the factory) |

## Rebuilding the assets

You only need this to change the room itself. It needs Python with `bpy`, `numpy`, `scipy` and Pillow, KTX-Software (`toktx`), Node with `meshoptimizer`, and the source material listed in [CREDITS.md](CREDITS.md). The order is `textures.py`, `build_all.py`, `trim.py`, `bake.py`, `pack.py`, `encode.mjs`. A full bake takes roughly half an hour on four cores. `tools/her/build.sh` rebuilds the protagonist on her own. `tools/site/build.sh` rebuilds the factory from its ground plan, `tools/site/plan.py`.

## Credits

See [CREDITS.md](CREDITS.md).
