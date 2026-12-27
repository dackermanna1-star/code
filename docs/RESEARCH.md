# Research, sources and method

## Sources

| Source | Used for | Edition | Licence |
|---|---|---|---|
| [Project PLATEAU](https://www.mlit.go.jp/plateau/) CityGML, [catalogue API](https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets) | Footprints, measured heights, LOD2 and LOD3 shapes, use, fire class, storeys, road and pavement surfaces, street furniture, trees, bridges | 2025 where available, otherwise the newest per municipality | CC BY 4.0 (PLATEAU site policy) |
| [OpenStreetMap](https://www.openstreetmap.org/copyright), [Kanto extract](https://download.openstreetmap.fr/extracts/asia/japan/) | Road network and names, lanes, one-way streets, crossings, signals, railways, stations, water, parks, shops, trees, recent towers | 27 December 2026 | ODbL 1.0 |
| [GSI Tiles](https://maps.gsi.go.jp/development/ichiran.html) `dem5a_png`, `dem_png` | Elevation, 5 m survey with 10 m behind it | December 2026 | GSI content terms, credit required |
| GSI Tiles `seamlessphoto` | Median roof and ground colour. No photograph is shipped | December 2026 | GSI content terms, credit required |
| [MLIT position reference](https://nlftp.mlit.go.jp/isj/) 24.0a | Address plates and the address search | 2025 | MLIT terms, credit required |
| [Overture Maps](https://overturemaps.org/) buildings | Municipalities without PLATEAU data, plots PLATEAU leaves empty, towers newer than the survey | 2026-12-16.0 | ODbL 1.0 |

`pipeline/fetch.sh` downloads all of it. About 75 GB of CityGML is read as a stream and never stored.

## Co-ordinates

Everything is in EPSG:6677 (JGD2011, Japan Plane Rectangular CS IX), in metres. One unit in the game is one metre. `web/src/geo.js` agrees with PROJ to within a millimetre. Scale error of the projection inside the grid stays below 0.01 %.

## From sources to world

1. `extract/` streams each CityGML file and keeps outlines, attributes and roof surfaces.
2. `stage_buildings.py` joins outlines with roof shape, use and roof colour. Of the buildings, 235,383 keep their surveyed roof shape and 943 their full surveyed geometry.
3. `stage_overture.py` fills municipalities without a survey, and empty plots of 45 m² or more inside surveyed ones.
4. `stage_newtowers.py` looks for buildings of 60 m or more in OpenStreetMap that the survey does not have yet and replaces what stood there. This added 21 towers, among them the TODA Building, the Harumi Flag towers and World Tower Residence.
5. `stage_network.py`, `stage_partition.py` and `stage_water.py` build roads, rails, bridges, land use, address blocks and water levels.
6. `stage_tiles.py` and `stage_pack.py` write 1 km tiles, the skyline and the overview map.

## Surveyed, and placed by rule

| Element | Origin |
|---|---|
| Outline, position, height, storeys, use | Surveyed or mapped. Where neither source has a height, it is estimated from storeys, use and area |
| Façade pattern, colours, windows, doors | Rule: use, fire class, storeys, area and ward |
| Road surface, pavement, kerbs | PLATEAU surfaces, else width from OpenStreetMap lanes and class |
| Lane lines, arrows, stop lines, 止まれ | Rule on the real network: lanes, direction, priority, crossings |
| Crossings, signals, stops, hydrants, post boxes | OpenStreetMap and PLATEAU points, with rule-based ones at signalled junctions that lack them |
| Poles and wires | Rule: a pole about every 30 m on streets without a separate pavement, except in cable-free areas |
| Shops and their names | OpenStreetMap, placed on the nearest front. Unnamed fronts in shopping streets get generic words such as 居酒屋 |
| Adverts, posters, screens | Invented artwork with names of nearby mapped shops |
| Interiors | Invented, sized to fit the real footprint |
| Trains, traffic, people | Simulated on the real tracks, lanes and pavements |
| Lanes, turns, signal timing | Built from mapped lanes, one-way streets and signals. Junction curves and an 80-second cycle are rules |
| Structure inside buildings | Rule: columns, bearing walls, core and floors from use, fire class, height and area |
| Sounds | Made in the browser from noise and tones. No recordings |

## Hand-built landmarks

Position from OpenStreetMap or PLATEAU, main dimensions as published:

| Landmark | Dimensions used |
|---|---|
| Tokyo Tower | 333 m, decks at 150 m and 250 m |
| Tokyo Skytree | 634 m, decks at 350 m and 450 m |
| Rainbow Bridge | 798 m overall, main span 570 m, towers 126 m, deck 60.5 m at centre |
| Tokyo Gate Bridge | main span 440 m, 87.8 m high, clearance 54.6 m |
| Senso-ji | Kaminarimon 11.7 m, Hozomon 22.7 m, pagoda 53.3 m |
| Tokyo Dome | 56 m high |
| National Diet Building | 206 × 89 m, tower 65.45 m |
| Tokyo Big Sight | conference tower 58 m, on the surveyed 93 m square |
| Kasai Rinkai Ferris wheel | 117 m high, 111 m across |

The others (Budokan, Fuji TV sphere, Asahi flame, Liberty replica, Hachiko, Wako clock, shrine gates, pagodas, Kabukicho gate, thirteen Sumida bridges) are in `web/src/landmarks.js`. Landmarks that PLATEAU already surveys in detail, such as the Metropolitan Government towers, Tokyo Station, the Cocoon Tower and the National Stadium, use that geometry.

## Destruction model

| Part | How it works | File |
|---|---|---|
| Buildings | The drawn mesh is cut along a lattice of cells 1.5 to 5.6 m wide, one or more to a storey. Each cell has strength, mass and a path to the ground. Loads run down the shortest path, bending of the whole section is added, and columns without side support buckle. A cell fails when its load passes its reserve | `wreck.js` |
| Collapse and debris | Groups that lose their support become rigid bodies with their real mass and crash into what is below. Broken cells become up to 900 moving pieces, then resting litter and rubble heaps you can climb | `quake.js`, `quake.worker.js` (own thread) |
| Blast | Overpressure from the Kinney-Graham curve for TNT in free air, reduced by the parts of a building still standing in the way. People behind a wall are shielded | `raze.js`, `quake.js` |
| Fire | Each cell has fuel by material, warms its neighbours and loses strength as it burns. Rain and hoses cool it | `quake.js` |
| Smoke, dust, sparks | Particles lit by the sun, lamps and flames, carried by the wind | `fx.js` |
| People, vehicles, services | Fright by distance and sight, ragdolls, wrecks that burn, closed roads, crews routed backwards from the incident | `mayhem.js`, `traffic.js`, `roads.js` |
| Damage between visits | One record in the browser's IndexedDB: broken cells, rubble, litter, craters, removed objects, wrecks. Fires, smoke and people are not kept | `vault.js` |

### The nuclear event

Half the yield goes into the blast. A burst on the ground counts 1.7 times, one in the air five times, because the reflected front joins the first. With that, 5 psi and 1 psi reach 0.6 and 1.8 km for 1 kiloton at 200 m, and 1.6 and 4.9 km for 20 kilotons at 540 m. The table in [Effects of nuclear explosions](https://en.wikipedia.org/wiki/Effects_of_nuclear_explosions) gives 0.6 and 1.7 km, and 1.7 and 4.7 km. `tests/destroy.test.mjs` checks this within 10 %.

The front's speed follows from its pressure, so it outruns sound near the burst and slows to 343 m/s. Windows, sound, shaking and collapse all wait for it. Buildings at your position get the full structural model; the rest of the city is lowered by a rule that the shaders and the collision share (`raze.js`), so what you see is what you can walk on. Radiation, fallout and burns are not modelled.

Reference for the pressure curve: G. F. Kinney and K. J. Graham, *Explosive Shocks in Air*, 2nd edition, Springer, 1985.

## Verification

`npm run verify` compares the shipped files with independent references. Result of the present build: 25 of 25 checks within tolerance.

- 811 of the 839 OpenStreetMap buildings with a height of 60 m or more stand at that place. The median height difference is 1.4 %, and three quarters differ by about 5 % or less. The larger differences are mostly podiums tagged separately from their tower.
- Ground elevation at eight known points, from the zero-metre area in Kameido to the summit of Mount Takao, is within 4 m. Small summits come out low, because the ground grid has one point every 10 m (Hakoneyama: 42 m, official 44.6 m).
- Landmark positions differ from the published co-ordinates by 2 to 5 m, the centre of the Tokyo Dome by 15 m.

## Known gaps

- 28 tall buildings of OpenStreetMap are missing or lower in the survey.
- Underground malls, station concourses and platforms below ground are not modelled. Entrances are.
- The islands are left out.
- Façades are plausible for each building's type and are not copies of the real ones.
- Tunnels and basements do not exist below ground, so they cannot collapse.
- Beyond the surroundings of the player, nuclear damage is a rule and not a simulation of each building.
- The sounds have been checked for timing, position and errors, not by ear.
- Overpasses and ramps follow OpenStreetMap layers. Heights between known points are interpolated.
