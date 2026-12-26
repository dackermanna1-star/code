# WARD

A dark, side-on 3D game for the browser. A girl who ran away from home sleeps in a drained swimming bath in Carcer City and dreams of a hole in a forest. Eighteen connected chapters take her there and back. There is no dialogue and nothing is explained; the only on-screen words are the title, one line of controls and the pause menu.

WebGL2, no build step, no framework.

## Run it

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. It needs a real graphics card and a current Chrome, Edge, Firefox or Safari.

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Move | A D or arrows | Left stick | Left thumb |
| Run faster | Shift | Right trigger | Push further |
| Crouch | S | Stick down | Thumb down |
| Jump, climb | Space | A | Tap right side |
| Hold, use, later: lift | E | X | Hold right side |
| Pause | Esc | Start | Top right |

Detail (Low, Medium, High) is in the pause menu. The game also lowers its own resolution to hold the frame rate.

## Layout

- `src/levels/` the eighteen chapters, in order; `cNN.js` is what happens there, `cNN_dress.js` what it looks like; `index.js` puts them in a row
- `src/player.js` movement; `src/gait.js`, `src/body.js`, `src/anim.js` how she walks, runs, balances, reaches and looks
- `src/threat.js` people, dogs and other things that hunt; `src/power.js` what she can do later
- `src/renderer.js`, `src/shaders.js` deferred renderer: shadows, ambient occlusion, reflections, volumetric light, temporal anti-aliasing
- `src/audio.js` spatial sound, occlusion, room acoustics, steps, cloth and breath
- `tools/` scripts that build the characters, textures, clips and sounds

## Design

[docs/DESIGN.md](docs/DESIGN.md) has the story and the rules, [docs/BEATS.md](docs/BEATS.md) every chapter beat by beat (both give the plot away), [docs/BUILDING.md](docs/BUILDING.md) how a chapter is made.

## Checks

`node dev/check.mjs 5` runs everything below for one chapter.

`node dev/bot.mjs` plays the whole game without a screen and reports each chapter. `SEED=11` changes its timing; `node dev/bot.mjs 3 3 -v` plays only the fourth chapter.

`node dev/respawn.mjs` wakes at every checkpoint, in a fresh world and again after a death, and finishes the chapter from there. `node dev/stealth.mjs` checks that every light, guard and dog is fair.

`node dev/gauntlet.mjs` runs her through eighteen moves and measures foot sliding, sinking, joint pops, hip jumps, knees and grip. `node dev/motion.mjs` looks for the same snaps while the bot plays the real chapters. `node dev/frame.mjs` checks that she never leaves the picture.

`node dev/page.cjs <outdir>` drives the real page: title, play, pause, chapter select, ending, restart. It needs Playwright.

Credits are in [CREDITS.md](CREDITS.md).
