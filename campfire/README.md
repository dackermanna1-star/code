# Campfire path tracer

A real-time path tracer that runs on the GPU in WebGL 2, driven by three.js. The scene is a voxel, pixel-art forest with a campfire, a pond, a tent and a fox.

ES modules need a web server, so opening `index.html` directly from disk won't work:

```bash
npx serve campfire
```

## How a frame is made

| Pass | What it does |
| --- | --- |
| G-buffer | Traces one primary ray per pixel through a 256 × 96 × 256 voxel volume. A distance field lets rays leap over empty space. |
| Light | Follows one path per pixel with up to 5 bounces. Samples the fire as a volume, the sun or moon as a disc, and the small lights by resampling. Water gets Fresnel reflection, refraction and absorption. Mist gets shadowed single scattering. |
| Accumulate | Reprojects last frame's samples into the new camera view and averages them. |
| À-trous | A variance-guided filter, four times over. It narrows as samples build up, so a still image converges. |
| Composite | Albedo, sky, mist, ray-marched voxel flames, embers and fireflies, then bloom and ACES tone mapping. |

Firelight is stored as two flame lobes and flickers after denoising, so the light can dance without disturbing the accumulated samples.

## Files

- `js/world.js`: the voxel forest, its palette and the distance field
- `js/shaders.js`: the GLSL for every pass
- `js/main.js`: passes, camera, sky, controls and automatic pixel size
- `js/sound.js`: synthesised crackle and crickets

`window.campfire` exposes the engine, settings and camera in the console.
