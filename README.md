# Mall of the Dead

A third-person survival horror game that runs in the browser. It is snowed in, twelve days before Christmas, and your son was last seen in the Harrow Creek Galleria. Find three fuses, bring the power back, call for help, and stay alive until the truck comes.

## Play

You need Node 20 or later and a desktop browser with WebGL 2 (Chrome, Edge, Safari 17+ or Firefox).

```bash
npm start
```

Then open http://localhost:8080.

| Action | Keys |
| --- | --- |
| Move, sprint, crouch | `W A S D`, `Shift`, `C` or `Ctrl` |
| Aim, fire or strike | Right mouse, left mouse |
| Everything else | Listed in the game under **Controls** |

Progress is saved in your browser each time you rest and at key moments.

## How it is built

There is no bundler: the browser loads the source files as they are.

| Folder | Contents |
| --- | --- |
| `src/core` | Asset loading, input, audio, maths |
| `src/render` | Materials, lighting, post-processing, effects, automatic quality |
| `src/world` | Level data, collision, navigation, physics, doors |
| `src/anim` | Step cycles for walking and running, motion matching for the infected, skeleton, foot placement |
| `src/chars` | Player, infected, shoulder camera |
| `src/combat` | Pistol, melee weapons, throwables |
| `src/systems` | Horde, inventory, looting, story and event director |
| `src/ui` | Heads-up display, menus, map |
| `src/data` | Items, recipes, notes |
| `tools/level` | Builds the mall geometry, props, colliders and navigation graph |
| `tools/bake` | Light baker (C++, Embree) |
| `tools/assets` | Prepares characters, animation, props, textures and sound |

### Changing the mall

1. Edit `tools/level/mall.mjs`, then rebuild the level:

   ```bash
   npm run level
   ```

2. Bake the light. This needs Embree 4 and takes about two minutes on four cores:

   ```bash
   g++ -O3 -march=native -o build/bake tools/bake/bake.cpp -lembree4 -lpthread
   ```

   ```bash
   build/bake build/scene.bin build 220
   ```

   ```bash
   python3 tools/bake/encode.py
   ```

### Tests

```bash
npm test
```

This runs unit tests in Node, then plays the real game in headless Chromium: movement, walking and stairs, combat, infected, survival, the whole story, and three minutes of random play. It needs Playwright. To run one group, pass its name, for example `node tests/run.mjs combat`.

### Building for the web

```bash
npm run pack
```

This writes `dist/`, with the assets merged into a few larger files. Serve it with any static web server.

## Credits

See [CREDITS.md](CREDITS.md).
