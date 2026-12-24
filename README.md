# No Outlet

A top-down zombie survival shooter on Halloween night. Hold out for twelve waves until sunrise, then keep going for as long as you can. After every second wave armed raiders turn up as well, and they use cover.

Pick where on the title screen:

- **Maple Hollow**: a suburban dead end of wooden houses, yards and garages.
- **Brooklyn**: Knickerbocker Avenue under the elevated line. Brick tenements over shops, brownstones, a diner, a gas station and a ball court.

Every building on both maps can be shot, burnt and blown apart.

It runs in the browser on WebGL 2 with no build step and no dependencies to install.

## Run it

Serve the folder with any static web server and open it in Chrome or Safari:

```bash
python3 -m http.server 8000
```

Then go to <http://localhost:8000>. Opening `index.html` straight from disk does not work, because browsers block module loading from `file://`.

On a Mac you can also double-click `play.command`, which starts the server and opens the game.

## Controls

| Key | Action |
| --- | --- |
| WASD, Shift, C | Move, sprint, crouch |
| Mouse, left, right | Aim, fire, aim down sights |
| Space | Dodge, or vault a low obstacle |
| R, V | Reload, quick melee |
| 1 2 3, Q | Switch weapon |
| G, H | Throw, switch grenade type |
| E | Doors, boards, searching, breaker boxes, picking up guns |
| 4 | Wrap a bandage: takes a few seconds, stops bleeding, eases a limp |
| B | Workbench, anywhere between waves, in your garage (or Halsey Hardware in Brooklyn) during one |
| X, Z | Set down a sentry gun or a boombox |
| T, wheel, Esc | Flashlight, zoom, pause |

A gamepad works too.

## Performance

The game picks its render resolution on the fly to hold 60 frames a second. If a Mac runs hot or drops frames, choose Medium or Low under Settings. The frame rate counter is there as well.

## Layout

- `src/engine` renderer, light field, skinned crowd, asset loading
- `src/world` the street: houses, props, foliage, physics and navigation
- `src/game` player, injuries, weapons, zombies, raiders, ragdolls, waves, perks
- `src/audio`, `src/ui` sound, menus, HUD, input
- `assets` models, textures, animation, audio
- `tools` the scripts that built the assets, plus a headless playtest harness in `tools/dev`

Models, sounds and motion capture come from other people. See [CREDITS.md](CREDITS.md).
