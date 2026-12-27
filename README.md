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
| Esc | Menu: time, season, weather, picture quality, sound |

Touch screens get a stick and buttons. A gamepad works as well. The address bar always holds the present position, so a link brings you back to the same spot.

## What is real and what is filled in

Surveyed or mapped: building outlines, heights and roof shapes, road surfaces, pavements, centre lines, names, crossings, signals, elevation, water, parks, trees where recorded, railways, stations, shop names and positions, address blocks, roof colours.

Placed by rule, because nobody publishes it for a whole city: façade patterns, window layouts, air conditioners, water tanks, balconies, wires between poles, most poles, vending machines, bicycles, parked cars, bins, shop interiors, sign colours and advert pictures. The rules follow building use, age class, fire zone, road width and ward (for example, no overhead wires in the wards' cable-free areas). [docs/RESEARCH.md](docs/RESEARCH.md) lists both sides and every source.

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

`test` covers projection, collision, walking physics and the data files. `test:page` plays the real page in Chromium (needs Playwright). `verify` compares the shipped world with published heights, elevations and positions.

Frame rate on an M1 MacBook Air has not been measured: it was developed on a machine without a graphics card. The game watches its own frame time and lowers the picture resolution to stay smooth; the menu also has fixed settings.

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
