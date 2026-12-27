# Real buildings, one record each

This folder holds what is known about each building's look, kept apart from the 3D files, so that a better photo can improve a building later without touching the engine.

The pilot is Brooklyn tax block 5423: 41 buildings on Parkville Avenue, Lawrence Avenue and Ocean Parkway.

| File | What it is |
|---|---|
| `records/5423.json` | One record per building number (BIN): address, BBL, size, every facade detail with its source, date, confidence (0-1) and whether it was guessed, plus the geometry in metres |
| `pilot_5423.py` | The measurements themselves, written with the parts kit |
| `kit.py` | The shared parts: windows, doors, steps, cornices, fire escapes, railings, fences, awnings. Knows nothing about any engine |
| `pilot_5423_city.json` | Address, class, year, floors and size per BIN from NYC Open Data (`fetch_city.py`) |
| `cameras_5423.json` | Which 1980s photo shows which lot, and where the photographer stood (solved from known building points). No images |
| `compile.py` | Writes the records and the small files the game loads (`web/data/match/`) |
| `export.mjs` | Saves one building as a GLB for Unreal, Blender and others |

```bash
python3 buildings/compile.py
```

```bash
node --experimental-default-type=module buildings/export.mjs 3127920 house.glb
```

## How a building is made

1. Outline, height and ground level come from the city's footprints and 3D model.
2. The camera of each 1980s tax photo was solved from known points on the building. Windows, doors, steps and cornices were then measured on the flattened facade.
3. Roofs, yards, fences and stairs were checked on the city's 2024 aerial photo.
4. Anything no picture shows was inferred from the class, year, width and matching neighbours. It is marked `"guessed": true`.

The game draws a matched building only from its record. All other buildings, and the backs and side walls no photo shows, are still drawn by the city generator. The line at the bottom of the screen says which it is: "front matched to a photo", "front copied from its twin in the row" or "front guessed from city records", with the number of guessed details.

## Look

Target look is today. No current photo of these fronts could be used: Mapillary has none of this block from a usable angle. So shape and layout are from the 1980s, and paint, doors, blinds and air conditioners may have changed since.

## Sources

- Shape: tax photographs, NYC Department of Finance, 1983-88, courtesy NYC Municipal Archives. Used for measuring only. The images are not in this repository and are not used as textures. Commercial use needs a licence from the Archives.
- Footprints, 3D model, PLUTO, address points, facilities, 2024 aerial: NYC Open Data.
- 154 Lawrence Avenue: Brownstoner, "Building of the Day", with a photo by Kate Leonova for PropertyShark, and the 1902 competition drawing. Used for reference only, not included.
- 140 Lawrence Avenue: measurements from the finished example on branch `claude/loving-newton-omph9z`.
- Current street photos, where they will be used on other blocks: Mapillary contributors, CC BY-SA 4.0, credited by photo ID in each record.
