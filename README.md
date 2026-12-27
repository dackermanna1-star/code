# Brooklyn, one to one

A true-scale, walkable and flyable 3D reconstruction of all of Brooklyn, New York City, in the browser.
One unit is one metre. Nothing is a sample block: the same data and engine cover the whole borough.

## Run it

It is a static site with no build step and no dependencies.

```bash
python3 -m http.server 8000 --directory web
```

Then open <http://localhost:8000>. It needs a browser with WebGL 2.

## What is in it

| | |
|---|---|
| Buildings in Brooklyn | 330,084 real footprints with surveyed heights; 291,924 with surveyed roof shapes |
| Skyline beyond the borough | 113,703 more buildings in Manhattan, Queens and along the harbor |
| Ground | about 183 km² of surveyed roadbed, sidewalk, park, beach, pier and yard polygons on lidar terrain |
| Street trees and park trees | 426,290 (241,366 from the city's inventories, the rest found in lidar) |
| Elevated and open-cut rail | structure, stations and running trains on the real alignments |
| Shopfronts | 24,062 real business names from OpenStreetMap |

## Layout

- `pipeline/` turns public survey data into compact tiles (`web/data`). Stages, in order:
  `fetch`, `gml`, `dem`, `ortho`, `orthogrid`, `osm`, `lidar`, `buildings`, `style`, `ground`, `surface`, `rail`, `props`, `landmarks`, `places`, `trains`, `pack`, `groundmap`.
  Every stage works per 256 m tile, so another borough can be added by widening the bounds in `dem.py` and re-running.
- `buildings/` holds the photo-matched buildings: one record each with source, date, confidence and guessed flags. See [buildings/README.md](buildings/README.md).
- `web/js/` is the engine: `world.js` (streaming, level of detail, drawing), `worker.js` and `geom/` (tiles to meshes, off the main thread), `shaders.js`, `tex.js` (all textures are painted in code), `models.js`, `player.js`, `landmarks.js`, `post.js` (reflections, occlusion, glow, exposure, hot air).
- City life: `net.js` (lane graph), `traffic.js`, `cars.js`, `people.js`, `body.js`, `life.js`, `audio.js`.
- Destruction: `wreck.js` (buildings as structural cells, support and collapse), `dmg.js` (damage to the original meshes and ground), `ruin.js` (blasts and everything they touch), `phys.js` (rigid bodies, ragdolls), `piece.js` (falling building sections), `fire.js`, `fx.js` (smoke, dust, sparks), `nuke.js`, `arms.js` (the arsenal), `save.js` (damage kept in the browser).

World frame: metres east and north of EPSG:2263 (1,000,000 ft, 180,000 ft), heights NAVD88, z up.

## Measured, and inferred

**From survey or public record:** building outline, position, orientation, height, floors, year, class; roof form where the city's 3D model or lidar has it; street, sidewalk, curb, park and shoreline geometry; terrain; crosswalk and lane data from the street centreline; trees; hydrants, bus shelters, benches, bike racks, subway entrances; rail alignments; landmark positions, spans and heights; Belgian block streets tagged in OpenStreetMap.

**Inferred, and only plausible:** everything about a facade that the city does not record. Window rhythm, brick and stone, cornices, stoops, fire escapes, awnings and air conditioners follow each building's class, year, floors, historic district and neighborhood. Roof and wall colors come from aerial photos, or a palette where those are unclear. Shop signs that name only a trade, parked cars, traffic, people, lamp spacing between surveyed points, bridge member layout and roller coaster profiles are generated. Business names come from records of different dates, so some have changed.

**How the build year shapes a front.** Walk-ups and brick rows of 1918-41 get tapestry brick, mostly weathered tan and olive, with a stepped parapet, cast-stone blocks and low steps; earlier ones keep the metal cornice, stone lintels and stoop. Apartment blocks of 1998-2016 are mostly brick-faced with nearly blank lot-line walls. Rows of the 1890s and 1900s often have projecting bays. Bays and bow fronts that appear in the surveyed outline are drawn where they are; the others are placed by rule. These are rules about a period, not observations of a particular building, so a single house can differ from the real one.

**Also from city records:** parking signs, catch basins, speed humps (which streets have them; their exact spacing is not recorded, so they are spread evenly), fire alarm boxes, bus lanes and active sidewalk sheds.

**Also inferred:** manholes, street clutter, every interior, and everything the people do.

**Clearing the air.** "Clear smoke" (shown on screen while there is smoke, also in the Arsenal panel and on the B key) removes smoke, dust, haze and mushroom clouds and puts fires out. Damage, rubble and a blast front still on its way are left alone.

**Destruction is a model for play, not engineering.** Buildings are divided into cells of a metre or more, usually three to a storey, with strengths typical of their type and age. No structural drawings are used. Loads are traced to the ground and unsupported cells fall as sections. A nuclear front travels at the shock speed its overpressure gives (Rankine–Hugoniot) and thins with distance by a standard fit, but fires that would last hours burn out in minutes. Nothing here predicts what would happen to a real building.

**Photo-matched buildings.** The 41 buildings of tax block 5423 are drawn from measurements on 1980s tax photos and the 2024 aerial. Every detail that is guessed is marked so in its record, and the line at the bottom of the screen tells matched fronts from guessed ones.

## Sources and licences

- NYC Open Data: building footprints, 3D building model, planimetric database, street centreline, PLUTO, street and park trees, LPC landmarks and historic districts, NTA boundaries.
- NYC 2024 orthophotography; USGS 3DEP lidar and 1 m elevation.
- Shape of the pilot block: tax photographs 1983-88, NYC Municipal Archives (measured from, not included).
- OpenStreetMap, © OpenStreetMap contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright). The derived tiles in `web/data` that contain OSM data are offered under the same licence.
- `web/vendor`: earcut (ISC), Overpass font (SIL OFL 1.1).
