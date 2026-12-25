# Last Block

A first-person delivery driving game set in Seattle. You reserve a block, drive your own car to a pickup station, scan and load the packages, then carry each one to a porch, locker, front desk, shop counter or unit door.

The game runs in a browser with WebGL2. It has no build step: `game/` is the finished site.

```bash
python3 -m http.server 8000 --directory game
```

Then open http://localhost:8000 and press Start. A keyboard and mouse work best. Gamepads and touch also work.

## The company is made up

"Heron" is an invented delivery company with its own app, logo and colours. It follows the usual gig-driver workflow (reserve, check in, scan, load, deliver, take a photo, return what you couldn't deliver) but is not affiliated with or modelled on the branding of any real one. People, shops, building names and house numbers are invented too. Streets, hills, building footprints and heights, shoreline and street trees come from open data.

## Layout

| Path | What it holds |
| --- | --- |
| `game/index.html` | Page, menus, styles |
| `game/js/main.js` | Boot, frame loop, quality scaling |
| `game/js/city.js`, `plan.js`, `route.js` | Map data, deterministic facts about each building, how blocks and stops are chosen |
| `game/js/tile.js`, `build.js`, `street.js`, `veg.js`, `worker.js` | Turn map data into geometry, 256 m at a time, in workers |
| `game/js/interior.js`, `station.js` | Lobbies, lifts, stairs, halls, lockers, shops, foyers and pickup stations |
| `game/js/car.js`, `traffic.js`, `cargo.js`, `player.js`, `arms.js` | Driving, other traffic, package physics, walking, hands |
| `game/js/phone.js`, `map.js`, `game.js` | The driver app, its live map, and the rules of the job |
| `game/js/gfx.js`, `render.js` | Shaders, sky, rain, reflections, post-processing |
| `game/js/audio.js` | All sound, synthesised while you play |
| `game/data`, `game/tex` | Packed city, models and textures made by `tools/` |

`?dev` in the address exposes the running game as `window.G`.

## Rebuilding the data

The numbered scripts in `tools/` run in order and write to `game/data` and `game/tex`. They download several gigabytes of source data first. `cars.py`, `people.py`, `hands.py`, `dog.py` and `props.py` build the models.

## Sources and licences

- Streets, footprints, shoreline: © OpenStreetMap contributors, ODbL
- Building heights: Overture Maps Foundation, ODbL
- Street trees and city layers: City of Seattle Open Data
- Tree canopy: University of Vermont Spatial Analysis Lab and City of Seattle
- Elevation: USGS 3DEP, through Terrain Tiles on AWS
- Surface textures and props: Poly Haven, CC0
- Human body base mesh: MakeHuman, CC0
- three.js (MIT), Rapier (Apache 2.0)
- Figtree and Overpass typefaces, SIL Open Font License
