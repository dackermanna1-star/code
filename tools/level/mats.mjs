// Level materials. t: texture set, s: metres per tile, a: target average albedo (linear), r: roughness scale,
// e: emissive light group (sky|sun|emerg|power) with colour ec, c: flat colour when there is no texture.
import fs from 'fs';
const info = JSON.parse(fs.readFileSync(new URL('../assets/info_s.json', import.meta.url)));
const S = (t, s, a, o = {}) => ({ t, s, a, ...o });
const C = (c, r, m = 0, o = {}) => ({ c, r, m, ...o });
export const MATS = {
  // floors
  marble: S('marble_01', 2.4, [0.4, 0.36, 0.3], { r: 0.62, ssr: 1, step: 'tile' }),
  terrazzo: S('Terrazzo003', 1.6, [0.13, 0.12, 0.12], { r: 0.8, ssr: 1, step: 'tile' }),
  granite: S('granite_tile', 1.8, [0.055, 0.055, 0.06], { r: 0.55, ssr: 1, step: 'tile' }),
  tile_beige: S('interior_tiles', 1.6, [0.4, 0.35, 0.28], { r: 0.6, ssr: 1, step: 'tile' }),
  tile_worn: S('worn_tile_floor', 2, [0.16, 0.15, 0.13], { r: 0.85, ssr: 1, step: 'tile' }),
  wood: S('laminate_floor_02', 2.2, [0.24, 0.16, 0.095], { r: 0.95, ssr: 1, step: 'tile' }),
  parquet: S('herringbone_parquet', 1.6, [0.2, 0.115, 0.055], { r: 1.6, ssr: 1, step: 'tile' }),
  carpet_grey: S('Carpet001', 1.2, [0.09, 0.09, 0.1], { step: 'carpet' }),
  carpet_red: S('Carpet013', 1.4, [0.13, 0.032, 0.032], { step: 'carpet' }),
  carpet_blue: S('Carpet001', 1.2, [0.035, 0.05, 0.085], { step: 'carpet' }),
  concrete: S('concrete_floor_02', 3, [0.19, 0.18, 0.165], { r: 1, ssr: 1, step: 'concrete' }),
  garage: S('garage_floor', 4, [0.15, 0.14, 0.13], { step: 'concrete' }),
  asphalt: S('clean_asphalt', 3, [0.05, 0.05, 0.052], { step: 'concrete' }),
  checker: S('checkered_pavement_tiles', 1.6, [0.12, 0.1, 0.085], { r: 0.7, ssr: 1, step: 'tile' }),
  // walls
  tile_white: S('Tiles107', 1.2, [0.62, 0.63, 0.6], { r: 3, ssr: 1 }),
  tile_long: S('long_white_tiles', 1.2, [0.55, 0.53, 0.47]),
  plaster: S('white_plaster_02', 2.5, [0.52, 0.49, 0.43], { r: 0.9 }),
  plaster_warm: S('beige_wall_001', 2.5, [0.42, 0.33, 0.23]),
  plaster_old: S('worn_plaster_wall', 2.5, [0.33, 0.31, 0.27], { r: 0.9 }),
  plaster_grey: S('grey_plaster_02', 2.5, [0.28, 0.28, 0.28]),
  plaster_sage: S('white_plaster_02', 2.5, [0.22, 0.28, 0.22]),
  plaster_navy: S('grey_plaster_02', 2.5, [0.035, 0.055, 0.1]),
  plaster_plum: S('grey_plaster_02', 2.5, [0.075, 0.035, 0.085]),
  plaster_red: S('grey_plaster_02', 2.5, [0.24, 0.045, 0.035]),
  plaster_dark: S('grey_plaster_02', 2.5, [0.05, 0.05, 0.055]),
  block: S('concrete_block_wall', 2, [0.24, 0.235, 0.22], { r: 0.9 }),
  block_paint: S('painted_concrete', 2.5, [0.2, 0.25, 0.2]),
  brick_paint: S('painted_brick', 2, [0.36, 0.38, 0.38]),
  brick: S('red_brick', 2, [0.22, 0.1, 0.065]),
  conc_wall: S('concrete_wall_008', 3, [0.27, 0.26, 0.24]),
  peel: S('peeling_painted_wall', 2.2, [0.3, 0.22, 0.17]),
  panel: S('wooden_panels', 2, [0.11, 0.055, 0.028], { r: 0.75 }),
  // metal, wood, fabric
  steel: S('Metal032', 1.5, [0.45, 0.46, 0.47], { r: 0.9 }),
  steel_dark: C([0.05, 0.052, 0.056], 0.42, 1),
  alu: C([0.42, 0.43, 0.44], 0.36, 1),
  chrome: C([0.6, 0.6, 0.61], 0.16, 1),
  brass: C([0.55, 0.38, 0.16], 0.3, 1),
  shutter: S('painted_metal_shutter', 2, [0.3, 0.31, 0.32]),
  rust: S('rusty_metal_02', 1.5, [0.22, 0.13, 0.075]),
  bluemetal: S('blue_metal_plate', 1.2, [0.045, 0.085, 0.12]),
  corr: S('corrugated_iron_02', 2, [0.16, 0.155, 0.15]),
  tread: S('metal_plate', 1, [0.2, 0.2, 0.205], { r: 0.75 }),
  white_metal: S('painted_metal_shutter', 8, [0.55, 0.55, 0.53], { r: 0.75 }),
  kwood: S('kitchen_wood', 1.4, [0.2, 0.125, 0.07]),
  ply: S('plywood', 1.6, [0.34, 0.22, 0.12]),
  rose: S('rosewood_veneer1', 1.2, [0.12, 0.042, 0.022], { r: 0.9 }),
  laminate: C([0.52, 0.5, 0.46], 0.35),
  laminate_dark: C([0.028, 0.028, 0.032], 0.3),
  laminate_red: C([0.3, 0.035, 0.03], 0.3),
  laminate_teal: C([0.035, 0.16, 0.17], 0.3),
  fabric: S('Fabric030', 0.6, [0.3, 0.3, 0.3]),
  fabric_red: S('Fabric061', 0.8, [0.22, 0.035, 0.03]),
  fabric_green: S('Fabric061', 0.8, [0.055, 0.075, 0.045]),
  fabric_white: S('Fabric061', 0.8, [0.52, 0.5, 0.46]),
  denim: S('denim_fabric', 0.6, [0.05, 0.075, 0.12]),
  leather: S('leather_white', 1, [0.1, 0.035, 0.022], { r: 0.8 }),
  card: S('Cardboard004', 1, [0.36, 0.235, 0.125]),
  // ceilings
  ceil_a: S('OfficeCeiling001', 1.2, [0.62, 0.61, 0.57]),
  ceil_b: S('OfficeCeiling006', 1.2, [0.55, 0.54, 0.5]),
  ceil_dark: C([0.018, 0.018, 0.02], 0.9),
  ceil_wood: S('ceiling_interior', 2.4, [0.3, 0.22, 0.15]),
  drywall: S('white_plaster_02', 3.5, [0.58, 0.56, 0.52], { r: 0.95 }),
  // misc
  plastic_black: C([0.016, 0.016, 0.018], 0.42),
  plastic_white: C([0.58, 0.57, 0.54], 0.38),
  plastic_red: C([0.4, 0.03, 0.025], 0.32),
  plastic_green: C([0.03, 0.16, 0.06], 0.4),
  plastic_yellow: C([0.55, 0.36, 0.03], 0.35),
  rubber: C([0.012, 0.012, 0.013], 0.75),
  mann: C([0.62, 0.6, 0.57], 0.33),
  gold: C([0.8, 0.52, 0.18], 0.22, 1),
  glass_dark: C([0.01, 0.012, 0.014], 0.08),
  snow: C([0.72, 0.76, 0.82], 0.85, 0, { step: 'carpet' }),
  debris: S('concrete_debris', 2, [0.24, 0.22, 0.2], { step: 'concrete' }),
  fir: { t: 'fir', cut: 1, c: [1, 1, 1], r: 0.8, wind: 1 },
  bark: C([0.06, 0.04, 0.025], 0.9),
  // printed / emissive
  poster: { t: '@signs', c: [0.8, 0.8, 0.8], r: 0.55 },
  sign: { t: '@signs', c: [0.5, 0.5, 0.5], r: 0.4, e: 'power', ec: [5.5, 5.5, 5.5] },
  signw: { t: '@signs', c: [0.7, 0.7, 0.7], r: 0.4, e: 'power', ec: [1.6, 1.6, 1.6] },
  exit: { t: '@signs', c: [0.5, 0.5, 0.5], r: 0.4, e: 'emerg', ec: [6, 6, 6] },
  crt: { t: '@signs', c: [0.05, 0.05, 0.05], r: 0.12, e: 'power', ec: [2.4, 2.4, 2.4] },
  crt_on: { t: '@signs', c: [0.05, 0.05, 0.05], r: 0.12, e: 'emerg', ec: [2.4, 2.4, 2.4] },
  label: { t: '@labels', c: [0.9, 0.9, 0.9], r: 0.5 },
  troffer: { c: [0.7, 0.7, 0.68], r: 0.4, e: 'power', ec: [9, 9.6, 10] },
  lamp_warm: { c: [0.7, 0.6, 0.4], r: 0.4, e: 'power', ec: [18, 11, 4.8] },
  emlamp: { c: [0.7, 0.7, 0.6], r: 0.4, e: 'emerg', ec: [22, 17, 9] },
  neon_pink: { c: [0.3, 0.1, 0.2], r: 0.3, e: 'power', ec: [16, 1.6, 8] },
  neon_cyan: { c: [0.1, 0.3, 0.3], r: 0.3, e: 'power', ec: [1, 11, 14] },
  xmas: { c: [0.4, 0.3, 0.2], r: 0.3, e: 'power', ec: [26, 14, 4.5] },
  fire: { c: [0.1, 0.05, 0.02], r: 0.9, e: 'emerg', ec: [30, 9, 1.8] },
};
for (const [k, m] of Object.entries(MATS)) {
  if (m.a) {
    const av = info[m.t]?.albedo;
    if (!av) console.log('no info', m.t);
    m.c = m.a.map((x, i) => +(x / Math.max(av[i], 0.004)).toFixed(3));
  }
  m.name = k;
  m.alb = m.a || m.c;
}
export const albedo = m => MATS[m].alb;
