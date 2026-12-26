# WARD

A dark, side-on 3D game for the browser. A girl crosses a decaying prison city in ten connected places. There is no text and no dialogue; the only on-screen words are the title, one line of controls and the pause menu.

WebGL2, no build step, no framework.

## Run it

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. It needs a real graphics card and a current Chrome, Edge, Firefox or Safari.

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Move | A D or arrows | Left stick | Left thumb |
| Sprint | Shift | Right trigger | Push further |
| Crouch | S | Stick down | Thumb down |
| Jump, climb | Space | A | Tap right side |
| Hold, use | E | X | Hold right side |
| Pause | Esc | Start | Top right |

Detail (Low, Medium, High) is in the pause menu. The game also lowers its own resolution to hold the frame rate.

## Layout

- `src/levels/` the ten places, in order
- `src/player.js` movement; `src/anim.js` clips, foot placement, reaching, looking
- `src/renderer.js`, `src/shaders.js` deferred renderer: shadows, ambient occlusion, reflections, volumetric light, temporal anti-aliasing
- `src/audio.js` spatial sound and reverb
- `tools/` scripts that build the characters, textures, clips and sounds

## Checks

`node dev/bot.mjs` plays the whole game without a screen and reports each chapter. `SEED=11` changes its timing; `node dev/bot.mjs 3 3 -v` plays only the fourth chapter.

`node dev/respawn.mjs` wakes at every checkpoint, in a fresh world and again after a death, and finishes the chapter from there. `node dev/stealth.mjs` checks that every light, guard and dog is fair.

`node dev/gauntlet.mjs` runs her through eighteen moves and measures foot sliding, sinking, joint pops, hip jumps, knees and grip. `node dev/motion.mjs` looks for the same snaps while the bot plays the real chapters. `node dev/frame.mjs` checks that she never leaves the picture.

`node dev/page.cjs <outdir>` drives the real page: title, play, pause, chapter select, ending, restart. It needs Playwright.

Credits are in [CREDITS.md](CREDITS.md).
