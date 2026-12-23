# Night Shift: Last Stop

A first-person night at a gas station in rural Pennsylvania, October 1999. You ring up customers, brew coffee, stock shelves, mop floors and run the pumps. Then the same man buys the same thing twice, a phone rings that isn't connected, and the cameras stop agreeing with the room.

One night, four endings, eight papers to find. A full shift is about an hour and a quarter; the short one is about half an hour.

## Play

```bash
npm start
```

Then open http://localhost:8080 in Chrome or Safari on a computer with a mouse. There is no build step and nothing to install. Use headphones.

| | |
| --- | --- |
| Walk, look, run | W A S D, mouse, Shift |
| Use, talk, pick up | E |
| Use what you're holding (mop, spray, pump) | Left mouse |
| Put down | Q |
| Flashlight | F |
| Pockets | Tab |
| Journal | J |
| Pause | Esc |

The game saves on its own at every story beat, in the browser's local storage. Continue is on the title screen. Settings has Low to Ultra graphics, brightness, field of view, sound levels, subtitles, mouse sensitivity and head bob. Resolution drops on its own when the frame rate does.

## Test

```bash
npm test
```

This plays the whole game headless, using the same hotspots a player uses: one full shift, then every other ending from a late save. It needs Playwright with Chromium. Run one part with `npm test -- full`, or `truth`, `missing`, `road`, `trapped`.

## Where things are

| Path | What |
| --- | --- |
| `src/main.js` | Builds the game and runs a step |
| `src/core` | Assets, clock, input, settings, and the scene scheduler (`co.js`) every scripted moment runs on |
| `src/render` | Renderer, baked and live lighting, wet ground, reflections, post effects |
| `src/world` | Station, products, forest, sky, weather, vehicles |
| `src/player` | Movement, stamina, collision, camera |
| `src/npc` | Animation, characters, pathfinding, customers |
| `src/systems` | Interaction, checkout, chores, pumps, phones, cameras, radio, horror director, tasks, inventory, saves |
| `src/story` | The night in five phases, and the endings |
| `src/data` | Cast, dialogue, documents, products |
| `src/ui`, `css` | HUD, register, menus, journal |
| `tools` | The Blender, Python and Node scripts that made the assets |

Dialogue lives in `src/data/dialogue.js`. Changing a line there also means rebuilding its voice clip with `tools/audio/build_voices.py`.

See [CREDITS.md](CREDITS.md) for models, sounds, fonts and licences.
