# Jericho, 8000 BC

A first-person walk through Neolithic Jericho: a crowded town of round mudbrick houses and granaries, the stone tower and wall, the spring, rain, night, torchlight. Runs in the browser with WebGL2. No build step and no libraries.

## Run it

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Chrome or Safari on a MacBook Air M1 is the machine it was designed around.

## Controls

| Key | Action |
|---|---|
| W A S D, mouse | Walk, look |
| Shift, C | Hurry, crouch |
| T, F | Torch, flashlight |
| R | Next weather |
| [ and ] | Time back, forward |
| M or Esc | Menu: time, weather, moon, places, quality, notes |
| F3 | Frame rate and resolution |

On a phone: left thumb walks, right thumb looks.

If the notebook runs warm, choose "30, cooler" or the Battery quality in Settings.

## What is real and what is guessed

See [docs/RECONSTRUCTION.md](docs/RECONSTRUCTION.md). Asset credits are in [assets/CREDITS.md](assets/CREDITS.md).

## Code

- `tools/plan_town.mjs` grows the town plan from the rules in docs/RECONSTRUCTION.md and writes `src/world/plan.js`.
- `src/world/` generates the geometry, and the footpaths from simulated walking. `tools/build_world.mjs` writes it to `assets/world.*`.
- `tools/bake_gi.mjs` bakes bounced light (needs a C++ compiler). Run it again after every world build.
- `src/render/` is the renderer, `src/game/` holds walking, weather, sound and loading, `src/main.js` ties them together.
- `node tools/playtest.mjs` walks into and out of every house and up and down the tower, and checks that every door, yard and granary can be reached on foot. `node tools/uitest.mjs <outdir> play` drives the page in a browser (needs Playwright).
