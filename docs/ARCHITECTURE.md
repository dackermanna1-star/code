# Bastion — architecture

First-person destruction simulator with two maps: a stone castle and a penthouse on the
45th floor in Miami. Three.js (WebGL2) for rendering, Rapier
(WASM SIMD) for rigid bodies, everything else is in this repo. The target machine is a
MacBook M1: 4 fast + 4 efficient CPU cores, a tile-based GPU that is easily limited by
memory bandwidth, and unified memory. The design therefore moves work **off the GPU and
off the main thread** wherever a worker can do it.

## Threads

| Thread | Owns | Talks to |
| --- | --- | --- |
| Main | input, camera, weapons, rendering, particles, audio, UI | all |
| `sim.worker` | Rapier world, player controller, structure graph + stress solver, blast, fracture, fire, projectiles | main |
| `gi.worker` × 2–3 | voxel grid, probe ray tracing, per-light voxel shadow maps | main |

No `SharedArrayBuffer` (it needs COOP/COEP headers that static hosts do not send).
Messages carry transferable buffers that are recycled.

All threads build the map themselves from the same seed (`world/castle.ts` and
`world/penthouse/` are pure data, no three.js), so the world never has to be serialised.

## Maps (`src/world/maps.ts`)

A `MapDef` holds everything that differs: the builder, the ground, times of day, view
distance, picture grading, dust, and the folder of baked light and loads. `game/places.ts`
has the words and camera moves shown to the player.

| | Castle | Penthouse |
| --- | --- | --- |
| Built by | `world/castle.ts` | `world/penthouse/` (`plan` measures, `shell` structure, `floor45/46` rooms, `outside` terraces and roof) |
| Materials, props | `assets/materials/`, `props.bin` | `assets/penthouse/materials.bin`, `props.bin`, generated models in `render/modern.ts` |
| Surroundings | `render/terrain.ts`, `grass.ts` | `render/vista.ts`: Miami from `world/penthouse/miami.ts` |
| Special | torches, stained glass, powder kegs | clear glass (`render/clear.glsl.ts`), lamps that die, pools that drain (`sim/water.ts`, `render/water.ts`) |

After changing a map: `node tools/structure/bake.mjs <map>`, then
`node tools/gi/bake.mjs <map> [times]`.

## Units and conventions

1 unit = 1 m, SI everywhere, +Y up. In the castle +X is east and +Z south (towards the
gate); in the penthouse +Z is west (the bay and the sunset) and -Z east (the ocean).
Quaternions are `x,y,z,w`. Elements are oriented boxes with local axes x = length,
y = height, z = depth.

## Data model (`src/shared`)

An **element** is the smallest rigid part of the world: one stone, plank, beam, slab,
book row or scanned prop. `ElementStore` keeps them as structure-of-arrays:
position, quaternion, half extents, `taper` (x scale along z, used by round towers),
`slantL/slantR` (x offset of each end along y, used by voussoirs, gables and cut stones),
shape, material, seed, flags.

* **Static** elements belong to body 0 and stand because of **bonds** (mortar, nails,
  bearing) stored in the structure graph.
* **Groups** (furniture) start as sleeping dynamic compound bodies.
* When elements lose support they move to a new dynamic body. Rendering, GI, smoke
  obstacles and audio occlusion all react to that one event.

A stone may show 2–4 smaller stones on its face (`pattern`). They are real: a blast
splits the element along exactly those joints before anything Voronoi-fractures.

## Simulation (`src/sim`)

Fixed 60 Hz. Main decides how many steps to run (slow motion, catch-up cap) and sends
`tick`; the worker answers with a transform buffer and an event list. Main renders
between the last two snapshots.

* `structure.ts` — bonds from exact face–face overlap of convex blocks; 6-DoF lattice
  model (axial, shear, bending stiffness per bond) solved by preconditioned conjugate
  gradients, warm-started, time-sliced, restricted to the neighbourhood of damage.
  Bonds fail by tension/bending, shear (Mohr–Coulomb) or crushing, are re-solved, and
  so on: collapse is progressive because the solver re-routes load each round.
  Strength is calibrated against the as-built stress so an undamaged castle is stable.
* `blast.ts` — charge → scaled-distance overpressure/impulse, travel time, voxel
  occlusion, room confinement factor, shaped-charge cone for the RPG.
* `fracture.ts` — joint split → Voronoi stone patterns → dust; timber snaps into jagged
  pieces; pottery and glass shatter into shards.
* `fire.ts` — temperature/fuel per flammable element, radiative + convective spread,
  char weakens bonds.

## Rendering (`src/render`)

Deferred, HDR, temporally upscaled. Frame graph:

1. sun cascades: near (every frame), mid (alternate frames), castle (only when the
   castle or sun changed)
2. G-buffer (MRT): albedo+metal, normal+roughness, AO/emissive/class, motion; depth
3. GTAO (half res)
4. light tiles built on the CPU as 32-bit masks
5. lighting: sun with contact-hardening shadows, stained-glass projection, probe GI,
   tiled lights with voxel-traced visibility, specular occlusion, sky
6. SSR (half res, optional)
7. volumetrics: fog + smoke grid ray-marched at low res, shadowed by the sun cascades
8. particles at half res, sparks/glass at full res
9. temporal upscale to output resolution, motion blur
10. bloom, auto exposure, heat distortion, grade, grain, output

Static elements are drawn as instanced boxes per 12 m cell with three bevel LODs;
dynamic elements read their body transform from a texture in the vertex shader, so
moving 2000 stones costs one small texture upload.

## Global illumination (`src/gi`)

A 0.5 m voxel grid of the castle lives in every GI worker. Probes on a 1.5 m lattice
trace rays through it (brick-accelerated DDA); hits are shaded with sun visibility and
the previous probe solution (multi-bounce), misses read the sky table. Destruction
marks probes dirty by distance, so a new hole floods the room with light within a few
frames of worker time and costs the GPU nothing. The same grid produces a small
octahedral variance shadow map per lamp or explosion.

## Effects (`src/fx`)

* Explosion/smoke/flame sprites are baked offline from a real 3D fluid simulation
  (`tools/fluid`) with six-way lighting.
* A 1 m world-space GPU smoke simulation (semi-Lagrangian + Jacobi) uses the voxel grid
  as obstacles: smoke fills rooms, leaves through breaches, is pushed by blasts.
* Soot is a world-space 3D texture; every blast and fire writes into it.

## Performance governor (`src/core/governor.ts`)

Watches frame time (GPU timer queries when the browser has them). It first moves the
internal resolution, then particle/volumetric budgets, then debris budgets. Presets set
the ceilings.

## Assets (`tools/`)

Everything under `public/assets` is generated by the scripts in `tools/` from CC0
Poly Haven sources or procedurally.
