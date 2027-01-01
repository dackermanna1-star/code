# Winter courtyard

One Russian apartment courtyard in winter, in first person, in the browser. Two five-storey and two nine-storey blocks stand around a playground. There is a ПРОДУКТЫ shop, a transformer booth, parked Ladas and everything that collects around an entrance door.

## Run it

Any static file server works, for example:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in a current Chrome, Edge, Safari or Firefox. Opening `index.html` straight from disk will not work, because browsers block module and data loading from `file://`.

| Control | Action |
| --- | --- |
| W A S D, arrows | walk (Shift to hurry) |
| mouse | look |
| right mouse, Z, scroll | look closer |
| C | crouch |
| E | push a swing |
| 1 2 3, T | overcast day, blue hour, night |
| M / P | mute / frame statistics |
| Esc | panel with time, sound and quality |

Phones and tablets: left thumb walks, right thumb looks.

## How it is built

`pipeline/` generates the whole yard in Python and bakes its light in Blender Cycles. `src/` is the runtime: three.js with hand-written shaders and no build step.

- **Light is baked in two layers.** One is an even white overcast dome, the other is every lamp, lit window and sign. The time slider only changes how much of each is used, so day, dusk and night all have real bounce light and soft shadows without any real-time shadow maps.
- **Snow is a 2 cm height field** with trodden paths, ruts, ploughed banks, ice and prints. It is drawn with nested grids that follow the walker. Your own footprints are pressed into it and stay until you reload.
- **Walls** share one atlas for light and weathering. Close-up detail comes from a 23-layer tiling texture array.
- **Windows** ray-trace a small rendered room behind each pane, with curtains, condensation and frost.
- **Trees** are tubes down to finger-thick branches, then ribbons that never get thinner than a pixel.
- **Frame time is governed.** Render resolution follows the measured frame time, small objects are dropped with distance, and twigs are thinned.

### Rebuild the assets

The pipeline needs `bpy`, `numpy`, `scipy`, `opencv-python`, ffmpeg, Node with Playwright for the signage, and the source files listed in `CREDITS.md`. Set `BUILD` to a working folder and `OIDN` to an Open Image Denoise 1.4 library folder.

```bash
cd pipeline && python3 ground.py && python3 world.py && python3 paint.py && ./bakeall.sh && python3 export.py
```

Some static hosts refuse raw binary files. For those, run `python3 pack_json.py ../assets/geometry.json` and leave out `assets/world.bin`; the page picks up the JSON by itself.

Credits and licences are in [CREDITS.md](CREDITS.md).
