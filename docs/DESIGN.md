# THE BACKROOMS II — WHEN THE HUM STOPS
Sequel to *The Backrooms — Endless Descent* (single-file browser FPS). This file is the contract the code follows.

## Pillars
1. **Light is life.** Every fixture is a real light: ray-traced bounce, soft shadows, its own hum. It can be shot out.
   Dark places are dangerous (Smilers) and useful (gunmen see less).
2. **Everything breaks.** Drywall opens up, ceiling tiles drop, glass, lamps, furniture, water all react.
3. **Guns feel real.** Recorded firearms, real ADS on every gun, spring recoil, weight, penetration.
4. **They think.** Squads suppress, flank, breach, search. The Hollowed hunt by sound. Something else hunts by light.
5. **Descend.** Kept from the original: waves, cash, shop, attachments, upgrades, perks, hired merc, bodycam look,
   gore and ragdolls, "the floor gives way". Added: objectives, set pieces, bosses, a finale.

## Target
M1 MacBook, Chrome/Safari, 60 fps. WebGL2 (works from file://). One HTML file, opened by double click.
Internal render ~1.0-1.3 MP with TAA upscaling to ~2.3 MP, governed by frame time.
Metal/ANGLE rules: <= 16 samplers per shader; never LINEAR on 32F textures; no blending on 32F; `textureLod` /
`texelFetch` inside loops; highp everywhere; avoid sampling a depth texture that is attached.

## Conventions
Metres, y up, right handed, yaw 0 looks down -z. Level occupies x in [0,W], z in [0,D], floor y=0, ceiling y=H.
Simulation is fixed 60 Hz (`SIM_DT`), rendering interpolates. Time in seconds.
Light units: exposure 1 shows a mid-grey wall under a Level 0 panel at about 0.35.

## Renderer (src/render) - deferred, three.js as scene graph / GL state only
G-buffer (MRT): 0 RGBA8 sqrt(albedo), cavity AO | 1 RGB10_A2 oct normal.xy, roughness, class (0 std, 1 skin/cloth wrap,
2 emissive, 3 unlit) | 2 RGBA8 metal, emissive code, wetness, sss | 3 RG16F velocity | depth 24.
Emission = albedo * decode(code). Decals are blended quads into 0..2 with separate alpha (ZERO, ONE).
Frame: cull -> shadow tiles -> G-buffer -> decals -> viewmodel -> half depth -> GTAO -> GI probes -> lighting ->
reflections -> fog -> transparents -> TAAU -> bloom -> exposure -> bodycam grade.
* **Voxel scene** RGBA8 3D texture, 0.2 m, rgb sqrt(albedo), a = Chebyshev distance to the nearest solid voxel
  (0 = solid). Rays skip empty cubes exactly. Opening a wall just writes a=1 (conservative, still correct).
* **GI** DDGI probes on a grid at half a cell (never inside a wall). 8x8 octahedral irradiance + 16x16 distance,
  updated by blending instanced tiles; rays shade hits with real lights + last frame's probes (infinite bounces).
* **Lights** rows in a float texture. Wall shadows: a polar map per light (512 angles; 1/distance of the first full
  height wall, 1/distance and height of the first lintel) from 2D ray casts, soft by angular PCF. Props, people and
  broken walls: cached perspective shadow tiles in an atlas, dynamic casters redrawn for the nearest lights.
* **Reflections** half-res SSR, falling back to the voxel scene + probes + analytic light panels.
* The viewmodel is drawn in the same G-buffer; its FOV and wall clipping are handled by a view-space scale.

## World (src/world)
Square cells; walls live on cell edges (0.2 m thick = one voxel). `ev[(nx+1)*nz]`, `eh[nx*(nz+1)]`:
0 open, 1 wall, 2 doorway, 3 low wall, 4 rack, 5 arch, 6 window. Each wall edge is a destructible segment: a hole mask
(2.5 cm texels) discards the skin, studs show behind, bullets / sight / light / GI / navigation go through the hole.

## Physics
Jolt (WASM). Static boxes for architecture, hulls/boxes for props, swing-twist ragdolls with motors.
Bullets, sight and enemy walking use the level's own grid queries (fast), Jolt for props and bodies.

## Assets
Everything is packed by `tools/pack.mjs`. Surface textures are two images: `*_a` (albedo) and `*_n` (one grey image
with quadrants nx | ny / roughness | AO, repacked on the GPU to RGBA8). Sources and licences: CREDITS.md.
Voice files whose licence forbids redistribution are not in this repository (see CREDITS.md).
