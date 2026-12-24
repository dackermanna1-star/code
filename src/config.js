// Quality tiers. `scale` is internal render resolution relative to CSS pixels; the temporal
// resolve reconstructs to `out` (device-pixel-ratio cap), so the image stays sharp when the
// dynamic-resolution governor lowers `scale`.
export const TIERS = {
  low:    { scale: .66, out: 1.0, shadow: 1024, lod0: 13, lod1: 46, grass: .45, blade: .8,  vol: 4, cloud: 18, plume: 22, dust: 12, atlas: 128, embers: .4,  taps: 4 },
  medium: { scale: .80, out: 1.25, shadow: 1024, lod0: 18, lod1: 64, grass: .7,  blade: .9,  vol: 3, cloud: 24, plume: 30, dust: 16, atlas: 192, embers: .7,  taps: 5 },
  high:   { scale: .92, out: 1.5, shadow: 1536, lod0: 24, lod1: 82, grass: 1.0, blade: 1.0, vol: 3, cloud: 30, plume: 36, dust: 20, atlas: 256, embers: 1.0, taps: 6 },
  ultra:  { scale: 1.25, out: 2.0, shadow: 2048, lod0: 32, lod1: 110, grass: 1.3, blade: 1.1, vol: 2, cloud: 44, plume: 52, dust: 28, atlas: 288, embers: 1.3, taps: 8 },
};
export const FAR = 4.0e6;                 // metres; depth is logarithmic, so this costs no precision
export const LOGC = 1 / Math.log2(FAR + 1);
export const EARTH = 6.371e6;
export const IMPACT_AZ = -21 * Math.PI / 180;  // bearing of the impact site from the start point (0 = north)
