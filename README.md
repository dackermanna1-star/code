# After Hours

A first-person browser game set in an empty warehouse club at night. More than 70,000 products are stacked on the
floor and the racking. You can pick them up, throw them, stack them, knock them over, load them into a cart and burn them.
The fire spreads by itself, and the game records data you can use in a lesson.

## Play

Open `dist/index.html` in Chrome (tested in Chromium only; Safari and Firefox are untested). It is one self-contained file: no server, install or
internet connection needed. Build it with:

```bash
npm install
```

```bash
npm run build
```

| Key | Action |
| --- | --- |
| W A S D, mouse | Walk, look |
| Shift / Space / C | Run / jump / crouch (the air is clearer near the floor) |
| 1 2 3 4 or wheel | Hands, torch, flares, extinguisher |
| Click | Pick up or use the tool. With an item in hand: tap to put it down, hold to throw |
| Right click | Put down, or let go |
| R / T | Turn the held item |
| E | Open a cooler or freezer door, take or leave a cart |
| F / L / K | Flashlight / store lights / arm the sprinklers |
| Tab / Esc | Fire data panel / menu, settings and fire report |

## Using it in a class

- The **fire data panel** shows heat release rate, hottest surface, smoke layer height and items burning, live.
- The **fire report** (Esc menu) charts the whole run and exports it as CSV.
- Aim at anything to see its material and ignition temperature.
- Good comparisons: the same fire with and without sprinklers; a pallet of snacks against a pallet of water; the
  bottom of a rack against the top; a dry tree against a single carton.
- **Fire speed** in Settings slows the fire down for explaining or speeds it up for a demo.

**This is a teaching game, not a fire model.** Materials follow real ordering (what lights first, what burns hottest,
how smoke banks down), but times are compressed and the numbers are tuned for play. Do not use it for safety decisions.

## How it works

| Part | Where |
| --- | --- |
| Items: struct-of-arrays, instanced drawing, rigid bodies only for what is moving | `src/world/items.js` |
| Store layout, generated packaging, geometry | `src/world/` |
| Heat, ignition, burning, collapse, steel failure, sprinklers | `src/sim/fire.js` |
| Smoke and air flow: 128 x 16 x 96 Navier-Stokes grid in a worker | `src/sim/fluid.worker.js` |
| Voxel global illumination, fire lights, reflections, AO, tone mapping | `src/render/` |
| Resolution scaling to hold the frame rate | `src/render/governor.js` |
| Synthesised spatial audio | `src/audio.js` |

Built on Three.js and Rapier. All product brands are invented.

## Performance

Designed for 60 FPS on a MacBook Air M1. **That has not been measured on an M1**: development ran on a machine with no
GPU. In Auto mode the game lowers its resolution, then its effects, whenever it misses the target. Turn on the frame
rate display in Settings to see what you get, and choose Low if a very large fire still stutters.

## Tests

```bash
npm test
```

Builds the game and plays it in headless Chromium: movement, handling, carts, doors, breakage, fire growth, rack
failure, extinguishing, sprinklers and the menus. Needs Playwright (`npm i -D playwright && npx playwright install chromium`).
Run one group with `npm test -- fire`.
