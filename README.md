# The House of Infinite Universes

A first-person house you can walk through in the browser. Twenty-four furnished rooms, a garden, a pool and thirty-three doors. Eleven of those doors, and the cinema screen, open straight onto somewhere else. There is no loading screen: the other place is already there when the door swings back, and the house is still there when you turn round.

## Run it

```bash
npm start
```

Then open <http://localhost:8080>. There is nothing to install or build. Any static file server works too, but the page has to be served over HTTP rather than opened as a file.

Chrome or Edge is the best choice on a Mac. Safari works if it supports WebGL2.

| Key | Action |
| --- | --- |
| W A S D, mouse | walk, look |
| Shift / Space / C | run / jump and swim up / crouch and dive |
| E or click | open, switch, pick up, push, get in |
| F, or click while holding something | throw |
| F in the dark | torch, where there is one |
| R while holding something | turn it over |
| P | frame rate and draw statistics |
| Esc | menu, with a list of the doors |

## Where the doors go

| Door | Room | Leads to |
| --- | --- | --- |
| Front door | Foyer | An endless city whose streets fold up over the skyline |
| Linen cupboard | Powder room | Rainforest |
| Utility cupboard | Laundry | A garden seen from the height of an ant |
| Pantry | Kitchen | A space station galley in orbit |
| Coat room | Living room | A house on the sea bed |
| Hall cupboard | Gallery | A desert under an impossible sky |
| Attic stairs | Gallery | An upside-down town |
| Dressing room | Primary bedroom | A beach |
| Back of the closet | Walk-in closet | Snowy mountains |
| Storage | Upper hall | A cabin in the same mountains |
| Ensuite | East bedroom | The station's observation deck |
| Cinema screen | Home theater | The desert again, through an abandoned drive-in |

## Performance

The target is an M1 MacBook Air. The picture scales its own resolution to hold the frame rate, and the menu offers Smooth, Balanced and Maximum. Development happened on a machine without a GPU, so **frame rate on a real M1 has not been measured**. Press P to see it. What was measured is the workload:

- 0.6 to 3 million triangles in a typical steady view, in roughly 50 to 950 draw calls.
- Shadow maps are cached and only redrawn when you move or something changes. Those frames cost more, up to about 17 million triangles in the rainforest.
- House textures take about 470 MB at rest and 500 to 850 MB as you walk. Rooms keep half-size copies, and full detail loads around you.

If it struggles, choose Smooth, or add `?worlds=1` to the address to keep only one other universe in memory.

## How it works

Plain ES modules and [three.js](https://threejs.org) r180, vendored in `vendor/`. No bundler.

- `src/engine/view.js` draws each doorway by rendering the other world through a stencil mask into the same HDR frame, with the near plane tilted to match the door. Mirrors use the same path.
- `src/engine/world.js` holds doors, portals, collision and shadows. `player.js` is the body: walking, swimming, tilted gravity and crossing thresholds.
- `src/engine/materials.js` is one physically based material with baked light, room reflections, foliage and world bending as options.
- `src/engine/nature.js`, `flora.js`, `facade.js`, `cars.js` and `people.js` make terrain, plants, buildings, traffic and pedestrians, with levels of detail and instancing.
- `src/engine/audio.js` synthesises every sound. There are no audio files.
- `src/worlds/` has one file per universe, plus `house.js`.

`node tools/pack_web.mjs` writes `dist/`, a copy for static hosting with the assets gathered into one pack per universe.

`tools/` also rebuilds the assets from source: download, model and texture packing, the villa's geometry, and its light, path-traced in Blender Cycles. You only need it to change the house itself.

## Credits

- Models, textures and skies: [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), both CC0.
- Pedestrian base mesh: [MakeHuman](http://www.makehumancommunity.org), CC0.
- three.js: MIT, licence in `vendor/three/LICENSE`.
