# Extreme Tornado Chaser

A first-person storm chasing and driving simulator that runs in the browser. Three.js and WebGL2, no build step.

![Driving toward a violent tornado at golden hour](docs/cabin.jpg)
![A tornado crossing a farmstead ahead of the parked chase car](docs/farm.jpg)

## Run it

It is a static site, but browsers will not load modules from `file://`, so serve the folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in Chrome, Edge or Safari. Nothing needs installing. Headphones help.

## What you choose

Tornado intensity (EF0 to EF5), shape, storm type (classic, low precipitation, rain-wrapped), storm stage, starting distance, time of day and region. After that you drive wherever you like.

## Controls

| Key | Action |
| --- | --- |
| W / S, A / D, Space | Throttle / brake and reverse, steer, handbrake |
| Mouse, C | Look around, look back |
| V, wheel | Driver seat or outside view, outside distance |
| L, O, Q / E, X, B | Headlights, wipers, turn signals, hazards, roof beacon |
| M, G | Radar range, window |
| F | Get out and walk, get back in |
| Hold T | Speed up time while parked |
| R | Recover to the nearest road |
| H, Esc | Key reminder, pause |

A gamepad works too.

## Performance

The default preset, Balanced, is aimed at a MacBook Air M1. Resolution drops automatically when the frame rate falls below the target, and if that is not enough the quality preset steps down. Settings has manual control over both.

## How it is put together

| File | Job |
| --- | --- |
| `src/storm.js` | Supercell life cycle, wind field, rain and hail fields, lightning |
| `src/volumetrics.js` | Ray-marched clouds, wall cloud, funnel, dust and rain curtains; sky capture used for reflections |
| `src/pipeline.js` | Frame graph: world, clouds, effects, glass, exposure, bloom, tone mapping |
| `src/light.js` | Sun, sky, lightning, headlights and the shared material hooks |
| `src/land.js`, `terrain.js`, `world.js` | Endless survey-grid countryside, streamed terrain, farms and towns |
| `src/vegetation.js`, `structures.js`, `utilities.js`, `debris.js`, `traffic.js` | Trees, buildings, power lines, loose debris and vehicles, and how wind breaks them |
| `src/car.js`, `carbody.js`, `cabin.js` | Vehicle physics, bodywork, interior, instruments, radar and wet glass |
| `src/fx.js`, `audio.js` | Rain, hail, dust, sparks, bolts; spatial sound |
| `src/ui.js`, `main.js` | Menus, input, camera and the game loop |

Buildings are kits of parts, each with its own anchorage strength in metres per second. Wind load decides what fails and when, broken parts become physical debris, and damage stays where it happened.

Assets and licences are listed in [CREDITS.md](CREDITS.md).
