# PURSUIT: WANTED

A police chase, vehicle physics and destruction simulator that runs in the browser. Three.js for rendering, Rapier for rigid bodies, and purpose-built tyre, drivetrain, crash, traffic and police systems on top.

## Play

```bash
npm install
npm run dev
```

Open the printed address in Chrome, Edge, Firefox or Safari with WebGL 2. `npm run build` writes a static site to `dist/` that can be hosted from any folder.

| Mode | What it is |
| --- | --- |
| Free roam | The whole city. Patrol cars react to what they see: speeding, red lights, collisions. |
| Police pursuit | Start at any of five response levels, from one patrol car to roadblocks and spike strips. |
| Challenges | Clean getaway, Red line, Rush hour, Limping home, Storm front and Not a scratch, each with three medals. |
| Crash sandbox | Pick the car, speed, road surface, weather, collision and traffic, then study the result. |

## Controls

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Accelerate, brake or reverse | W, S or arrows | RT, LT |
| Steer | A, D or arrows | Left stick |
| Handbrake | Space | A |
| Shift up, down (manual gearbox) | E, Q | RB, LB |
| Camera: chase, far, hood, bumper, cockpit, orbit | C | Y |
| Look back | V | Right stick click |
| Horn, headlights | H, L | Left stick click, D-pad up |
| Turn signals | , and . | D-pad left, right |
| Crash replay | B | X |
| Plow weight on or off | G | Pause menu |
| Recover the car | Hold R | Hold View |
| Skip the crash camera | Enter | B |
| Enlarge map | M | D-pad down |
| Pause | Esc | Menu |

Keys can be rebound under Settings, Controls. Touch controls appear on phones and tablets.

Damage stays until you repair it: stop in a repair bay (the yellow marker on the map), or use Repair in the pause menu.

## Vehicle weight

Pick Normal, Heavy (x4), Tank (x15) or Freight train (x60) before a drive, under Settings, Driving, or in the pause menu. Press G to switch while driving. Speed, grip and braking stay the same; only what you hit can tell. Traffic and police cars get thrown aside, while buildings still stop you. Challenges always use normal weight.

## Graphics presets

The first launch picks a preset from the reported GPU. Dynamic resolution then holds the frame rate, and if it runs out of room the game steps down one preset, unless you have chosen one yourself.

| Preset | Aimed at |
| --- | --- |
| Low | Older or integrated graphics |
| Medium | Thin laptops |
| High | Apple silicon |
| Ultra | Dedicated graphics cards |

## How it is put together

| Folder | Contents |
| --- | --- |
| `src/world` | City plan (roads, blocks, buildings, props), ground heights and surfaces, weather, city meshes |
| `src/sim` | Rapier world, breakable props and debris, crash solver, spilled fluids, small fragments |
| `src/vehicle` | Car specifications, tyres, suspension, drivetrain, assists, crumple structure, damage |
| `src/ai` | Road graph, driver model, traffic, police, pedestrians, parked cars |
| `src/render` | Materials, sky, post-processing, reflections, particles, props, and `car/` for vehicles |
| `src/audio` | Synthesised engines, tyres, impacts, sirens, ambience, radio playback |
| `src/game` | Main loop, modes, input, cameras, replay, quality presets, saves |
| `src/ui` | Menus, HUD, map, touch controls |
| `tools` | Scripts that produced the textures and radio voices |

The simulation runs at a fixed 120 Hz with AI at 30 Hz, and rendering interpolates between steps. Each car carries a grid of crush nodes. The crash solver turns contact speed and stiffness into permanent crush, the visible mesh follows those nodes, and damage to steering, cooling, wheels, lights and doors is read back from them.

## What a crash leaves behind

- **Fluids** (`src/sim/Fluids.ts`). Each car carries oil, coolant, fuel and washer fluid. A crash decides what leaks, the fluid falls from the damaged part, pools on the road, runs downhill along the camber and stops at the kerb. Tyres carry it down the street, oil reduces grip, and an engine that has lost its oil wears out. Rain washes it away.
- **Fragments** (`src/sim/Fragments.ts`). Twenty-one kinds of small piece, including tempered glass cubes, windscreen shards, lamp lenses, painted panel and bumper pieces, clips, bolts, springs, hoses and tyre rubber. Each one flies, bounces, tumbles and settles on its own, and tyres crush or kick it.
- **Recipes** (`src/sim/Wreckage.ts`). Turns impacts, broken windows, lost parts and burst tyres into the right mix of the two above.
- **Drawing.** `src/render/fx/SpillMap.ts` paints fluid into a map that the road shader reads, so pools reflect the scene. `src/render/fx/Shards.ts` draws the fragments with instancing.

Both are recorded, so crash replays show pieces in flight and pools shrinking as you rewind. The graphics preset sets how many pieces appear.

## Tests

```bash
npm test
npm run typecheck
```

The suite drives the real simulation without a browser: acceleration and braking of every car, crush against speed, damage building up, side impacts, breakaway street lamps, twenty seconds of traffic, a police arrest, key bindings, crash aftermath (fluid volumes, flow and grip, fragments settling on the road, replay), and vehicle weight.

## Credits

- Surface textures: [Poly Haven](https://polyhaven.com), CC0. `tools/fetch_textures.py` lists each one.
- Police radio voices: generated with Kokoro-82M, Apache 2.0. `tools/make_voice.py` has the script.
- Typeface: Overpass, SIL Open Font License.
- Libraries: three.js (MIT), Rapier (Apache 2.0).

Cars, brands, places and agencies in the game are fictional.
