// The palette. Every surface in the facility comes from this table, so every room
// can be drawn with one shader, one texture array and one draw call.
//
// layer : slice of the procedural texture array (see render/textures.js)
// tint  : linear albedo. Also what the light baker sees.
// scale : metres covered by one texture tile
// rough : [base, amount the texture's roughness channel adds]
// bump  : normal strength
// panel : formwork panel [w, h] in metres (0 = none), seam half-width, tie holes
// stain, wear, metal, gloss (gloss > 0 takes planar reflections on floors)

const M = (o) => Object.assign({ layer: 0, tint: [.4, .4, .4], scale: 2.4, rough: [.55, .4], bump: 1, panel: [0, 0], seam: 0, ties: 0, metal: 0, stain: .5, wear: .6, gloss: 0, step: 'concrete' }, o);

export const MATS = {
  cast:     M({ layer: 0, tint: [.395, .395, .385], panel: [2.4, 2.4], seam: .006, ties: 1, stain: .7 }),
  castwide: M({ layer: 0, tint: [.415, .418, .415], panel: [4.8, 2.4], seam: .008, stain: .6 }),
  castyel:  M({ layer: 0, tint: [.455, .425, .345], panel: [2.4, 2.4], seam: .006, ties: 1, stain: .9 }),
  board:    M({ layer: 1, tint: [.345, .345, .335], panel: [0, 2.4], seam: .008, stain: 1, bump: 1.25 }),
  boardyel: M({ layer: 1, tint: [.42, .385, .305], panel: [0, 2.4], seam: .008, stain: .8, bump: 1.2 }),
  rib:      M({ layer: 2, tint: [.37, .375, .38], scale: 1.2, panel: [0, 2.4], seam: .008, stain: .6, bump: 1.5 }),
  hammered: M({ layer: 9, tint: [.345, .34, .325], scale: 1.8, stain: .8, bump: 1.3 }),
  smooth:   M({ layer: 0, tint: [.50, .50, .485], scale: 3.6, panel: [0, 0], stain: .35, bump: .6 }),
  floor:    M({ layer: 3, tint: [.315, .315, .305], scale: 3.6, rough: [.20, .5], bump: .35, panel: [4.8, 4.8], seam: .004, stain: .5, gloss: .8 }),
  floorlt:  M({ layer: 3, tint: [.43, .425, .40], scale: 3.6, rough: [.17, .45], bump: .3, panel: [3.6, 3.6], seam: .004, stain: .35, gloss: 1 }),
  floorraw: M({ layer: 0, tint: [.315, .31, .30], scale: 3.0, rough: [.5, .4], bump: .7, panel: [4.8, 4.8], seam: .006, stain: .9, gloss: .15 }),
  rubber:   M({ layer: 7, tint: [.040, .042, .043], scale: 1.2, rough: [.42, .3], bump: 1.1, stain: .2, wear: .2, gloss: .12, step: 'rubber' }),
  plaster:  M({ layer: 4, tint: [.66, .655, .625], scale: 2.4, rough: [.7, .2], bump: .5, stain: .35, wear: .5 }),
  plastery: M({ layer: 4, tint: [.62, .575, .44], scale: 2.4, rough: [.68, .2], bump: .5, stain: .5, wear: .5 }),
  tile:     M({ layer: 8, tint: [.60, .615, .58], scale: 1.2, rough: [.16, .5], bump: 1, stain: .5, wear: .2, gloss: .5, step: 'tile' }),
  steel:    M({ layer: 5, tint: [.56, .57, .575], scale: 1.0, rough: [.26, .3], bump: .5, metal: 1, stain: .15, wear: .2, step: 'metal' }),
  dull:     M({ layer: 6, tint: [.29, .30, .30], scale: 1.4, rough: [.46, .3], bump: .6, metal: .75, stain: .35, wear: .6, step: 'metal' }),
  paintgrn: M({ layer: 6, tint: [.205, .245, .215], scale: 1.6, rough: [.38, .35], bump: .6, stain: .4, wear: .9, step: 'metal' }),
  paintgry: M({ layer: 6, tint: [.345, .36, .365], scale: 1.6, rough: [.38, .35], bump: .6, stain: .4, wear: .9, step: 'metal' }),
  paintyel: M({ layer: 6, tint: [.52, .42, .17], scale: 1.6, rough: [.45, .35], bump: .6, stain: .5, wear: 1, step: 'metal' }),
  black:    M({ layer: 6, tint: [.030, .031, .033], scale: 1.6, rough: [.5, .3], bump: .5, stain: .1, wear: .2 }),
  null:     M({ layer: 4, tint: [.80, .80, .79], scale: 2.4, rough: [.9, .05], bump: .12, stain: 0, wear: 0 }),
  water:    M({ layer: 3, tint: [.012, .015, .015], scale: 3.6, rough: [.02, .0], bump: 0, stain: 0, wear: 0, gloss: 1, step: 'water' }),
  light:    M({ layer: 4, tint: [.85, .85, .85], stain: 0, wear: 0 }),   // luminous diffuser
  ink:      M({ layer: 6, tint: [.055, .058, .060], stain: 0, wear: 0 }),  // painted signage (decal)
  inkyel:   M({ layer: 6, tint: [.55, .43, .15], stain: 0, wear: 0 }),
  inkpale:  M({ layer: 6, tint: [.60, .60, .57], stain: 0, wear: 0 }),
  glass:    M({ layer: 5, tint: [.5, .55, .55], rough: [.05, .0], stain: 0, wear: 0 }),
};
export const MAT_NAMES = Object.keys(MATS);
export const MAT_ID = Object.fromEntries(MAT_NAMES.map((k, i) => [k, i]));

// Packed for the shader: 4 vec4 per material
export function packMaterials() {
  const n = MAT_NAMES.length, a = new Float32Array(n * 16);
  MAT_NAMES.forEach((k, i) => {
    const m = MATS[k];
    a.set([...m.tint, m.layer, 1 / m.scale, m.rough[0], m.rough[1], m.bump, m.panel[0], m.panel[1], m.seam, m.ties, m.metal, m.stain, m.wear, m.gloss], i * 16);
  });
  return a;
}
