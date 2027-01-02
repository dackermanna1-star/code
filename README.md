# Igarapé

A first-person walk in the Amazon rainforest that runs in a browser. An *igarapé* is a creek narrow enough to disappear
under the trees; there is one close to where you start.

## Run it

```bash
node tools/serve.mjs
```

Then open http://localhost:8080. There is nothing to install or build. You need a browser with WebGL 2 (Chrome, Edge,
Firefox or Safari, any recent version). Headphones are worth it.

| Key | |
|---|---|
| W A S D, mouse | walk, look |
| Shift / C / Space | hurry / crouch / small hop |
| F / T / Q | flashlight / torch / swap |
| Esc | menu: time of day, weather, sound, graphics |

Touch screens get a thumb stick and buttons.

## On a MacBook Air

Apple M-series Airs start on the *Balanced* preset, which was budgeted for the 7-core M1. The game lowers its internal
resolution when frames take too long and raises it again when there is room. If the laptop gets hot, set **Frame rate** to
30 fps in the menu; if it still stutters, set **Graphics** to *Low*. **Show performance** displays the current frame rate.

## How it works

- `js/terrain.js`, `js/forest.js`, `js/plants.js`: an endless, repeatable world in 16 m chunks. Creeks and trails are the
  zero lines of warped noise. Trees and palms are built in code, small plants are photo scans, everything is instanced.
- `js/renderer.js`, `js/shaders/`: deferred renderer on three.js' WebGL 2 backend. Cached sun, moon and lamp shadows with
  contact-hardening penumbrae, ray-marched light in the air, black-water creeks with refraction and reflections, temporal
  upscaling, eye adaptation. Light levels use real ratios between noon, moonlight, a flashlight and a flame.
- `js/atmosphere.js`: sun and moon for the latitude of Manaus, and weather that drifts from clear to storm.
- `js/audio.js`: no loops. Ambience is made of random overlapping stretches of field recordings pinned to compass
  directions; animals are single recordings with their own perch, pitch and rhythm, chosen by hour and weather.
- `js/animals/`: the residents. `zoo.js` decides who lives where and how they behave, `moves.js` poses them, `rig.js` and
  `herd.js` draw them: one bone texture, instancing, three levels of detail, fur shells up close, motion vectors. Animals
  appear only where a path gives a view of them, out of sight, and walk, fly or climb in when it has been quiet for a while.
  A call you hear comes from the animal you see whenever one of its kind is near.
- `js/fx.js`: rain, splashes, drips, motes, fireflies, falling leaves, the flame.

Useful while developing: `?q=low|balanced|high|ultra`, `?stats`, `?debug` (exposes `window.game`). Run
`node tools/sizes.mjs` after changing anything in `assets/`.

`tools/animals/` bakes animal models from their source files (`npm install` in `tools/` first); the game itself needs no build.

Credits: [pictures](assets/CREDITS.md), [animals](assets/animals/CREDITS.md), [sounds](assets/audio/CREDITS.md). three.js is MIT licensed (`vendor/`).
