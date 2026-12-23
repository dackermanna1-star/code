// World dimensions and shared constants (metres, +z is the entrance side)
export const W = { x0: -48, x1: 48, z0: -36, z1: 36, H: 10.4 };
// Volume grid shared by GI, fire visibility and the smoke solver (texture axes: x, z, y)
export const VOL = { nx: 128, nz: 96, ny: 16, cx: 0.75, cz: 0.75, cy: 0.65 };
export const MAX_FIRE_LIGHTS = 8;

export const QUALITY = {
  low: { maxPx: 0.9e6, msaa: 0, refl: 0, ao: false, shadow: 1024, volSteps: 14, sprites: 260, embers: 900, awake: 160, nearLod: 9 },
  medium: {
    maxPx: 1.8e6,
    msaa: 2,
    refl: 0.34,
    ao: true,
    shadow: 1536,
    volSteps: 20,
    sprites: 420,
    embers: 1800,
    awake: 240,
    nearLod: 13,
  },
  high: { maxPx: 2.3e6, msaa: 4, refl: 0.45, ao: true, shadow: 2048, volSteps: 28, sprites: 640, embers: 3000, awake: 320, nearLod: 17 },
};
