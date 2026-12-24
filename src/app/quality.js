// Quality presets. scale = internal resolution relative to the canvas (temporal upsampling fills in the rest).
const base = { scale: 1, tex: 1024, aniso: 8, lod: 1, bias: 0, shadowRes: 2048, splits: [9, 30, 92], shTaps: 12, contact: 0.8, ao: 1, ssr: 1, shafts: 1, taa: 1, gi: 1, giLayers: 2, giRays: 8, giConv: 96, giSp: 1, giBox: '', probeFaces: 1, probeRes: 256, grass: 1, dpr: 1.5, rainK: 1, rainRes: 1024, beamSh: 2, air: 'high' };
export const PRESETS = {
  low: { ...base, scale: 0.62, tex: 512, bigB: 512, aniso: 4, lod: 0.55, bias: -0.5, shadowRes: 1024, splits: [8, 26, 80], shTaps: 6, giSp: 1.6, ssr: 0, grass: 0.55, rainK: 0.45, rainRes: 768, giLayers: 1, giRays: 6, probeRes: 128, dpr: 1, beamSh: 0, air: 'low' },
  medium: { ...base, scale: 0.75, bigB: 1024, lod: 0.8, bias: -0.4, shadowRes: 1536, shTaps: 9, giSp: 1.25, grass: 0.8, rainK: 0.7, giLayers: 1, probeRes: 192, dpr: 1.25, beamSh: 1, air: 'medium' },
  high: { ...base, scale: 0.87, bias: -0.25 },
  ultra: { ...base, scale: 1, lod: 1.45, aniso: 16, shadowRes: 3072, splits: [10, 36, 110], shTaps: 18, grass: 1.5, rainK: 1.35, rainRes: 1536, giLayers: 4, giConv: 160, dpr: 2, beamSh: 3, air: 'ultra' },
  test: { ...base, tex: 512, raw: 1, shTaps: 8, giLayers: 4, giRays: 16, giConv: 6, probeFaces: 2, probeRes: 128, oneProbePass: 1, probeNear: 16, aniso: 4, air: 'medium' },
};
// what can change while the scene is running; the rest is fixed when textures and grids are built
export const LIVE = ['scale', 'lod', 'bias', 'shadowRes', 'splits', 'shTaps', 'contact', 'ssr', 'shafts', 'grass', 'rainK', 'rainRes', 'giLayers', 'giRays', 'dpr', 'beamSh'];
// a first guess from the name of the graphics card; the frame-time governor corrects it afterwards
export function guess(name) {
  const n = name.toLowerCase(), m = matchMedia('(pointer:coarse)').matches; if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 'low'; if (/rtx\s?(30[789]|40[789]|50[789])|rx\s?(68|69|78|79|90)\d\d|apple m\d+ (max|ultra)/.test(n)) return 'ultra'; if (/rtx|gtx\s?(1[06][678]0|980)|rx\s?(5[67]00|6[67]|7[67]|580|590)|arc|apple m[2-9]|apple m1 pro|radeon pro/.test(n)) return 'high';
  if (m) return /apple gpu|adreno.*(7[34]\d|8\d\d)|mali-g7[1-9]\d/.test(n) ? 'medium' : 'low'; if (/apple|gtx|radeon|quadro|iris|geforce/.test(n)) return 'medium'; if (/intel/.test(n)) return /arc|iris/.test(n) ? 'medium' : 'low'; return 'medium';
}
export const quality = (n) => ({ name: n, ...PRESETS[n] });
