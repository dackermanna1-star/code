# Engine guide for world builders (phase 2)

Your world is `src/worlds/<id>/index.ts` exporting `world: WorldModule` (also as default): `{ content, config, build(stage), update? }`.
Working example that uses almost every feature: `src/worlds/_test/index.ts`. Read it, then read the doc comments in
`src/kit/Builder.ts`, `src/kit/arch.ts`, `src/kit/Plants.ts`, `src/core/Stage.ts`. Split a large world into several files in your folder
(`site.ts`, `houses.ts`, `plants.ts`, `objects.ts` …), readable and commented where a choice follows from evidence.

**Frame**: metres, x = east, z = south (north = −z), y = up. `yaw` 0 looks north (−z), +90° looks west, −90° looks east. Visitor eye 1.66 m.

## Seeing your work
Dev server is already running on port 5173 (do not start another). Render stills (software GL, ~15 s load + 2–4 s per view, so put many
views in one call and never run two at once):
```
node scripts/shot.mjs <id> /tmp/claude-0/s/130987482949/scratchpad/<id>/shots name=x,+1.66,z,yawDeg,pitchDeg[,hour[,weather]] … --w 960 --h 540
node /tmp/claude-0/s/130987482949/scratchpad/grid.mjs out.jpg 800 a.png b.png …      # contact sheet
```
`+1.66` = above ground; a plain number = absolute eye height. `--lens` shows the evidence colouring. It prints draw calls, triangles and console
errors. **Look at the pictures** critically at eye level as well as from above (`x,+60,z,0,-60`); iterate until it is convincing. `npx tsc --noEmit` must stay clean.

## Config (see `WorldConfig` in Stage.ts)
`materials` – up to 32 surfaces: `{ tex, tile, tint, recolor, rough, metal, normal, macro, dirt, glow }`. `tex` ids come from `public/tex/manifest.json`
(view: `.cache/tex/*_d.jpg`): limestone_tile, concrete_fine, oak_dark, oak_light, parquet, plaster_fine, linen, leather, granite_dark, mud_plaster, mud_rough,
mud_wet, sand, sand_ripple, silt, dirt, gravel, pebbles, shingle, grass_ground, forest_floor, leaf_litter, wood_old, planks, timber (single old timber, no joints),
floorboards, bark, stone_wall (rubble), ashlar, cobble, brick, rock, limestone_rock, mossy_rock, slates, straw. To add one: add `"id": {"src": "<poly haven id>"}` to
`scripts/textures.json` (keep other entries!) and run `node scripts/build-textures.mjs <id>` (~12 s each; max 5 additions per world).
`recolor: true` replaces the scan's average colour by `tint` and keeps only its variation: right for paint, plaster, mud, cloth, tiles. Omit `tex` for plain glazes, metals.
Keep ≤ 16 distinct textures per world (each 1K pair costs ~1.4 MB of GPU memory).

`volume` – sky light and sun bounce are baked on the GPU at load into a 3D grid. It must cover every building with an interior. `cell` .45–.6 for dense interiors,
.8–1.2 for open sites; keep cells ≤ ~1.5 M in total. Dark interiors, light shafts through doors/roof holes and warm bounce come out automatically, but only if walls and
roofs are closed (walls ≥ .2 m thick, no gaps at corners: use `ext`). `minIndoor` lifts interiors slightly if illegible.

`time` {lat, dayOfYear, hour, daySpeed, range}; `weather` [[state, weight]…] from clear, fair, cloudy, overcast, rain, drizzle, mist, dust, snow – only what your climate
allows; `fog.density` .0003 (desert) … .002 (humid forest), `mist` = ground fog. `grade` small adjustments only. `bounds` keep the visitor in the built area; prefer
real obstacles (walls, water, slopes, fences) and use `inside(x,z)` for irregular limits. `sounds`: see `src/audio/types.ts`. `intro`: 2–3 slow establishing shots (4–7 s each), the last
ending near the visitor's eye position. `spawn` where the first view is the best one.

## Stage helpers
`s.b` Builder · `s.h(x,z)` terrain height · `s.setTerrain({height, layers[4], paint, tint, rings, evidence})` (must come first; height function pure, includes far hills to ~3–4 km)
· `s.addWater({y, rect|outline, color, clarity, flow, mirror})` · `s.point(id, [x,y,z], r)` anchor **every** info point of your content at eye-catching height on the real object
· `s.ladder(bottom, top, stepOff, label, start)` · `s.door(proto, {x,y,z,ry}, {w,h,open,startOpen,locked})` · `s.passage(at, to, yaw, label, note)` · `s.lamp(pos,{power,flame})` (only the 4 nearest are lit) ·
`s.flame`, `s.smoke(pos,width,height)` · `s.cloth(a,b,c,d,surface)` · `s.panel({at,w,h,ry,paint(ctx,W,H),ev,key})` painted/inscribed surfaces drawn on canvas · `s.footing(name, test)` footsteps
· `s.plants.scatter(species, placements, {cell,maxDist})` · `s.actors.add(name, {...})` · `s.add(object3D)` anything custom (keep it rare; call `G`/ShaderChunk-compatible standard materials only)
· `s.onUpdate.push((dt,t)=>…)`.

## Builder essentials
State: `s` surface, `ev` evidence grade, `tint`, `bevel` (edge rounding), `wobble`+`seg` (hand-made irregularity), `lod`, `collide`, `rough`, `ds`, `shadow`. Use `b.with({...}, () => …)` and `b.at({x,y,z,ry}, () => …)`.
- `b.wall([x1,z1],[x2,z2],{h,t,ext,openings:[{at,w,h,sill,arch,lintel}],h2,batter})` is one closed skin with reveals. Right-hand side matters little; `ext` = half the thickness to close corners.
- `box, beam(a,b,w,h), prism(outline,depth), slab(outline,h), quad, lathe(profile), cyl, sphere, tube(points,r), mesh(geometry)`; wood grain follows each piece's length automatically.
- Repeated things: `const p = b.proto(() => …)` then `b.stamp(p, {x,y,z,ry,s,tint})`.
- `arch.ts`: `gableRoof, hipRoof, shedRoof, roofPlane` (kinds roman, lakonian, corinthian, plain, thatch, boards, mud), `gableEnd, column, stairs, ladder, plankDoor, stones, basket, wattle`.
- `lod: 'near'` for anything smaller than ~25 cm or finer than needed at 45 m (pots, tools, joints, bricks); `lod: 'far'` for cheap stand-ins. `collide: false` for small clutter; use `b.blocker(w,h,d,{…})`
  for simple invisible collision instead of colliding with detailed meshes. Stairs and steps ≤ .45 m are walkable; slopes ≤ ~48°.
- **Every piece needs an honest `ev` grade** (A direct evidence, B strongly supported, C reasonable interpretation, D speculation): the visitor's "evidence lens" colours the world by it.

Plants: paint leaves with `leaves.ts` into an `atlas` (1024², one or two per world), build LODs with `tree/palm/clump` or your own `PlantBuilder`, scatter instances. Match real habit, height and leaf
shape of the species in your dossier. Grass must sit in matching ground colour (use terrain `paint`/`tint` with the same noise as the placement) so that it does not look like separate tufts.

Actors: `public/actors/index.json` lists what exists (still growing; `docs/ACTORS.md`). Animals/people missing from it are skipped silently, so place them by the name you
requested. Keep crowds modest (≤ 14 people, ≤ 12 animals, ≤ 8 within 20 m of each other), each doing something attested. Paths must not cross walls.

## Budgets (MacBook Air M1, medium preset)
≤ 300 draw calls and ≤ 900 k triangles in the worst view, ≤ 2.2 M triangles of static geometry in total, build() ≤ 3 s, ≤ 16 textures + ≤ 2 atlases.
Spend detail where people stand and look: doorways, hands-on objects, floors, the first 10 m. Silhouettes and materials matter more than small clutter at 50 m.

## Quality bar
A visitor should believe the place before reading a label: worn thresholds, dirt where walls meet ground, uneven settlement, things in use, clear composition on arrival, readable routes, no empty boxes.
Check every enterable space from inside (looking out as well), every ladder/door, that nothing floats or sinks (sample terrain at each corner), no z-fighting, no see-through gaps, no repeated clones in a row
(vary height, tint, wobble seed). Then check against your anachronism blacklist.
