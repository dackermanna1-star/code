# Tokyo at 1:1

A first-person, open-world Tokyo that runs in a browser. Streets, footprints, heights, terrain, rivers and railways come from survey data at true scale; the drawing style is that of an early-2000s console.

```bash
npm start
```

Then open <http://localhost:8000>. There is nothing to install or build. Any static web server that serves the `web` folder works too.

| | |
|---|---|
| Area | 96 × 48 km grid, 4,200 one-kilometre tiles with content: all 23 wards, the Tama area out to Okutama, and the neighbouring parts of Saitama, Chiba and Kanagawa |
| Buildings | 6,328,679, each at its surveyed or mapped footprint |
| Roads and paths | 64,923 km; railways 3,981 km |
| Named shops and places on fronts | 177,505 |
| Hand-built landmarks | 35 |
| Download | 5 MB before the start screen, 12 MB before you stand in Shibuya; the rest streams in as you move, at most 3.5 MB for each 4 × 4 km block, 227 MB in all |

## Controls

| Key | Action |
|---|---|
| W A S D, mouse | Walk, look |
| Shift, Space | Run, jump |
| F | Start or stop flying. Space climbs, C sinks, the wheel sets the speed |
| E | Enter a shop, take the lift to a roof, go back |
| M | Map: search a station, address or park, click to travel |
| T, R | Next hour, next weather |
| Tab | Arsenal: 25 tools in nine groups, and "Restore the city" |
| 1 – 9, 0 | Next tool of that group, empty hands |
| Click, right click | Use what is in hand, look closer |
| X, G | Change the tool's setting, set off placed charges |
| V | See yourself from behind |
| Esc | Menu: time, season, weather, picture quality, sound |

Touch screens get a stick and buttons. A gamepad works as well. The address bar always holds the present position, so a link brings you back to the same spot.

## Destruction

Every building, bridge deck, landmark, vehicle and street object can be damaged, and nothing in it is a recorded animation. A building that is touched turns into a lattice of cells with its own columns, floors and material. Loads are worked out again after every loss, so what falls depends on where it was hit. Debris has mass, lands on other things, blocks roads and stays. Fire spreads by what there is to burn and weakens what it burns; water puts it out. People run, take cover, are knocked down or killed; children are never killed. Traffic turns back at blocked roads, and fire engines, ambulances and police drive in from streets nearby.

The nuclear device is one event played in order: light first, then a pressure front that crosses the city at its real speed, breaking windows and flattening blocks as it passes, with the sound arriving when it should. Around you the collapse is simulated; farther out it follows a rule from distance, height and material.

Damage is kept in the browser until you choose "Restore the city". The arsenal only affects this copy of the city, on this device.

## What is real and what is filled in

Surveyed or mapped: building outlines, heights and roof shapes, road surfaces, pavements, centre lines, names, crossings, signals, elevation, water, parks, trees where recorded, railways, stations, shop names and positions, address blocks, roof colours.

Placed by rule, because nobody publishes it for a whole city: façade patterns, window layouts, air conditioners, water tanks, balconies, wires between poles, most poles, vending machines, bicycles, parked cars, bins, shop interiors, sign colours, advert pictures, and the columns and floors inside buildings. The rules follow building use, age class, fire zone, road width and ward (for example, no overhead wires in the wards' cable-free areas). [docs/RESEARCH.md](docs/RESEARCH.md) lists both sides and every source.

## Checks

```bash
npm test
```

```bash
npm run test:page
```

```bash
npm run verify
```

`test` covers projection, collision, walking physics, blast pressure, the structural model, debris, fire, emergency routes and the data files. `test:page` plays the real page in Chromium (needs Playwright), including breaking a wall, reloading and restoring. `verify` compares the shipped world with published heights, elevations and positions.

Frame rate on an M1 MacBook Air has not been measured: it was developed on a machine without a graphics card. The game watches its own frame time and lowers the picture resolution to stay smooth; the menu also has fixed settings. On that development machine the game's own script takes about 7 ms of a frame in Shinjuku with 500 people and 100 vehicles about, and 13 to 18 ms with 197 buildings damaged.

## Layout

```
web/            the game: index.html, src/ (plain ES modules), data/ (world files)
pipeline/       sources to world files: fetch.sh, then bake.sh
tests/          unit, data and page tests
docs/           research notes, sources and licences
```

To extend the world, widen the grid in `pipeline/grid.py`, run `fetch.sh` and `bake.sh`, and the game picks up the new tiles from `web/data/index.json`.

## Licences and credits

Map data © OpenStreetMap contributors, available under the [ODbL 1.0](https://www.openstreetmap.org/copyright); the files in `web/data` are a derived database and carry the same licence. 3D city models: [Project PLATEAU](https://www.mlit.go.jp/plateau/), MLIT, CC BY 4.0, processed. Elevation and photographs: [GSI Tiles](https://maps.gsi.go.jp/development/ichiran.html), Geospatial Information Authority of Japan, processed. Addresses: [MLIT block-level position reference](https://nlftp.mlit.go.jp/isj/), processed. Further footprints: [Overture Maps Foundation](https://overturemaps.org/), ODbL. Triangulation: earcut, ISC, © Mapbox.

Business names on signs appear because they are recorded in OpenStreetMap at that place. This project is not connected with any of them.
