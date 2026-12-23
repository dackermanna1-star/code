// Quality presets. scale = internal resolution relative to the canvas (temporal upsampling fills in the rest).
const base = { scale: 1, tex: 1024, aniso: 8, lod: 1, bias: 0, shadowRes: 2048, splits: [9, 30, 92], shTaps: 12, contact: 0.8, ao: 1, ssr: 1, shafts: 1, taa: 1, gi: 1, giLayers: 2, giRays: 8, giConv: 96, giSp: 1, giBox: '', stage: '', probeFaces: 1, probeRes: 256, grass: 1, dpr: 1.5 };
export const PRESETS = {
  low: { ...base, scale: 0.62, tex: 512, aniso: 4, lod: 0.55, bias: -0.5, shadowRes: 1024, splits: [8, 26, 80], shTaps: 6, giSp: 1.6, ssr: 0, grass: 0.55, giLayers: 1, giRays: 6, probeRes: 128, dpr: 1 },
  medium: { ...base, scale: 0.75, lod: 0.8, bias: -0.4, shadowRes: 1536, shTaps: 9, giSp: 1.25, grass: 0.8, giLayers: 1, probeRes: 192, dpr: 1.25 },
  high: { ...base, scale: 0.87, bias: -0.25 },
  ultra: { ...base, scale: 1, lod: 1.45, aniso: 16, shadowRes: 3072, splits: [10, 36, 110], shTaps: 18, grass: 1.5, giLayers: 4, giConv: 160, dpr: 2 },
  test: { ...base, tex: 512, shTaps: 8, giLayers: 4, giRays: 16, giConv: 6, probeFaces: 2, probeRes: 128, oneProbePass: 1, probeNear: 16, aniso: 4 },
};
export const quality = (n) => ({ name: n, ...PRESETS[n] });
