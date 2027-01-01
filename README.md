# PODYEZD

A first-person destruction sandbox in a five-storey Russian apartment block. Every wall, floor, door, window and piece of furniture can be broken, and the rubble stays where it falls. It runs in the browser and needs no install: open `dist/index.html`.

There are 20 flats, each with its own layout, furniture and state of repair, plus the stairwell, cellar, roof and yard. Start on the street, in the stairwell, in a flat, in the cellar or on the roof, by day, in the evening or at night.

## Controls

| Key | Action |
| --- | --- |
| W A S D, Shift, Space, C | walk, run, jump, crouch |
| Mouse | look; left and right buttons use the tool |
| 1 to 9, wheel | change tool |
| R | reload the shotgun |
| E | doors, switches, pick things up |
| F | torch |
| T | day, evening, night |
| Esc | pause, settings, rebuild the building |

Tools: hands, sledgehammer, rotary hammer, shotgun, Molotov, grenade, sticky charge (right button detonates), pulse ram, fire extinguisher.

## Building and testing

```bash
npm install
npm run build
npm test
```

`npm run dev` rebuilds on change and serves http://localhost:5173. The browser tests need Playwright with Chromium. They drive the real game: walking every floor, breaking walls with each tool, bringing down a corner of the building, burning a flat, and rebuilding. Run one group with `node test/browser.mjs fire` (also `walk`, `melee`, `blast`, `life`).

Useful URL parameters: `?q=low|medium|high`, `?time=day|evening|night`, `?spawn=street|stairs|…`, and `?debug` to expose `window.game` in the console.

## How it works

| Path | What it does |
| --- | --- |
| `src/world` | floor plan, walls and slabs as cell lattices, furniture as bonded parts, exterior |
| `src/sim/destruction.js`, `structure.js` | damage, cracks, fragments, explosions, load paths and collapse |
| `src/sim/fire.js`, `air.worker.js` | fire spread by material, and a smoke and heat solver in a worker |
| `src/sim/gi.worker.js` | bounced light, updated when walls open up |
| `src/engine` | WebGL2 renderer, procedural materials and meshes |
| `src/audio` | synthesised sounds, occlusion, and reverb by room |
| `src/game` | player and tools |
| `tools` | scripts that baked the fire and smoke flipbooks in `assets` |

Physics is [Rapier](https://rapier.rs). Everything is bundled into one HTML file.

## Performance

Resolution adapts to hold the frame rate, and the Quality setting changes shadows, volumetrics, particles and debris limits. The Apple M1 is set to start on Medium. It has so far been tested only in headless Chromium with software rendering, so frame rate on a real M1 is unmeasured; turn on "Show frame rate" in the menu to check it.
