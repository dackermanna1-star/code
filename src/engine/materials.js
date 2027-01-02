// Material registry. Visual parameters go to the GPU as a small table; physical parameters drive
// destruction, debris, fire and sound.
import { texture, upload } from './gl.js';
import { LAYER } from './textures.js';
import { srgb } from './math.js';

const WP = 1, SPLIT = 2, GLOSS = 4, LACE = 8, CLOTH = 16, GRAIN = 32, UNIQ = 64, EMIT = 128, ATLAS = 256, BOARDS = 512;
export const FLAG = { WP, SPLIT, GLOSS, LACE, CLOTH, GRAIN, UNIQ, EMIT, ATLAS };

/** Physical classes. tough: damage units to break; dens kg/m3; fuel: burn seconds (0 = inert); ign: ignition heat. */
export const PHYS = {
  concrete: { tough: 230, dens: 2300, fric: .9, rest: .05, fuel: 0, dust: [.58, .56, .53], dustAmt: 1.2, bit: 0, snd: 'concrete', frag: 'chunk' },
  brick: { tough: 118, dens: 1800, fric: .9, rest: .08, fuel: 0, dust: [.56, .41, .33], dustAmt: 1.0, bit: 0, snd: 'brick', frag: 'chunk' },
  silicate: { tough: 125, dens: 1850, fric: .9, rest: .08, fuel: 0, dust: [.66, .63, .57], dustAmt: 1.1, bit: 0, snd: 'brick', frag: 'chunk' },
  gypsum: { tough: 42, dens: 1100, fric: .9, rest: .04, fuel: 0, dust: [.80, .78, .74], dustAmt: 1.6, bit: 0, snd: 'plaster', frag: 'chunk' },
  plaster: { tough: 20, dens: 1300, fric: .9, rest: .04, fuel: 0, dust: [.80, .78, .73], dustAmt: 1.3, bit: 1, snd: 'plaster', frag: 'chunk' },
  wood: { tough: 55, dens: 620, fric: .55, rest: .18, fuel: 46, ign: 1, dust: [.55, .42, .28], dustAmt: .25, bit: 2, snd: 'wood', frag: 'splinter' },
  board: { tough: 34, dens: 680, fric: .55, rest: .15, fuel: 40, ign: .9, dust: [.60, .48, .34], dustAmt: .35, bit: 2, snd: 'wood', frag: 'splinter' },
  glass: { tough: 6, dens: 2500, fric: .35, rest: .12, fuel: 0, dust: [.8, .85, .85], dustAmt: .05, bit: 3, snd: 'glass', frag: 'shatter' },
  ceramic: { tough: 24, dens: 2200, fric: .5, rest: .15, fuel: 0, dust: [.85, .84, .82], dustAmt: .3, bit: 1, snd: 'ceramic', frag: 'shatter' },
  steel: { tough: 420, dens: 2600, fric: .5, rest: .22, fuel: 0, dust: [.3, .25, .2], dustAmt: 0, bit: 4, snd: 'metal', frag: 'bend' },
  castiron: { tough: 330, dens: 3800, fric: .6, rest: .12, fuel: 0, dust: [.3, .25, .2], dustAmt: .05, bit: 4, snd: 'metal', frag: 'chunk' },
  tin: { tough: 95, dens: 900, fric: .45, rest: .25, fuel: 0, dust: [.3, .3, .3], dustAmt: 0, bit: 4, snd: 'tin', frag: 'bend' },
  plastic: { tough: 24, dens: 700, fric: .4, rest: .32, fuel: 30, ign: .8, dust: [.4, .4, .4], dustAmt: 0, bit: 1, snd: 'plastic', frag: 'shatter' },
  fabric: { tough: 90, dens: 190, fric: .9, rest: .02, fuel: 24, ign: .5, dust: [.5, .48, .45], dustAmt: .5, bit: 1, snd: 'cloth', frag: 'tear' },
  paper: { tough: 9, dens: 450, fric: .7, rest: .05, fuel: 12, ign: .35, dust: [.7, .66, .58], dustAmt: .1, bit: 1, snd: 'paper', frag: 'tear' },
  earth: { tough: 1e9, dens: 1600, fric: 1, rest: 0, fuel: 0, dust: [.36, .30, .23], dustAmt: .8, bit: 0, snd: 'earth', frag: 'none' },
};
for (const k in PHYS) PHYS[k].name = k;

export const MATS = [];
export const M = {};
/** def(name, layer, tile metres, {tint, t2, t3, r: roughness gain, m: metal, n: normal gain, f: flags, split, phys}) */
function def(name, layer, tile, o = {}) {
  const c = h => h === undefined ? [1, 1, 1] : Array.isArray(h) ? h : srgb(h).map(v => v * 1.18);
  const e = { id: MATS.length, name, layer: LAYER[layer], scale: 1 / tile, tint: c(o.tint), t2: c(o.t2), t3: c(o.t3), r: o.r ?? 1, m: o.m ?? 0, n: o.n ?? 1, f: o.f ?? 0, split: o.split ?? 0, phys: PHYS[o.phys || 'plaster'] };
  if (e.layer === undefined) throw new Error('layer ' + layer);
  MATS.push(e); M[name] = e.id; return e.id;
}
// Structural cores: each core id is followed by its freshly broken interior.
def('mortar', 'plaster', .7, { tint: 0x9b958a, phys: 'brick', n: 2 });
def('brick', 'brick', 2, { phys: 'brick' }); def('brickRaw', 'gypsum', .5, { tint: 0xb4583a, phys: 'brick' });
def('silicate', 'silicate', 2, { phys: 'silicate' }); def('silicateRaw', 'gypsum', .5, { tint: 0xd8d2c4, phys: 'silicate' });
def('concrete', 'concreteRough', 1, { phys: 'concrete' }); def('concreteRaw', 'concreteRough', .8, { phys: 'concrete' });
def('gypsum', 'gypsum', .8, { phys: 'gypsum' }); def('gypsumRaw', 'gypsum', .6, { phys: 'gypsum' });
// Finishes
def('white', 'plaster', 1.5, { tint: 0xf2efe8 }); def('ceiling', 'plaster', 1.9, { tint: 0xf4f1ea }); def('ceilOld', 'plaster', 1.9, { tint: 0xd9cfb8 });
const split = (n, c, h = 1.45) => def(n, 'oilpaint', 1.4, { tint: c, t2: 0xefeade, split: h, f: SPLIT });
split('stairGreen', 0x6d9262, 1.5); split('stairTeal', 0x4f8a80, 1.5); split('kitBlue', 0x4a6c86, 1.55); split('kitGreen', 0x6f9a86, 1.7); split('bathBlue', 0x6c9bb0, 1.7); split('kitOchre', 0xb08a4a, 1.5); split('basementW', 0x77776e, 1.1);
def('paintMint', 'oilpaint', 1.5, { tint: 0x9cbfae }); def('paintRose', 'oilpaint', 1.5, { tint: 0xc9a096 }); def('paintBlue', 'oilpaint', 1.5, { tint: 0x8fa9bd }); def('paintYellow', 'plaster', 1.5, { tint: 0xe2c98c }); def('euroWhite', 'plaster', 1.8, { tint: 0xf6f4f0, n: .5 }); def('euroGrey', 'plaster', 1.8, { tint: 0x9b9c9e, n: .5 }); def('euroTerra', 'plaster', 1.8, { tint: 0xb06d4e, n: .6 });
const wp = (n, l, a, b, c, t = 1.06) => def(n, l, t, { tint: a, t2: b, t3: c, f: WP });
wp('wpCream', 'wpDamask', 0xd8c6a2, 0xbf9f6e, 0xe8dcc0); wp('wpBurg', 'wpDamask', 0x7a4a40, 0x9a6a58, 0xc0a078); wp('wpGreenD', 'wpDamask', 0x7c8f6e, 0x9fae88, 0xd2caa0); wp('wpGold', 'wpDamask', 0xb8924c, 0xd6b878, 0xe8d8a8);
wp('wpFlower', 'wpFloral', 0xe2d6c2, 0x7f9468, 0xb86a66, .95); wp('wpBlueF', 'wpFloral', 0xbccad2, 0x6d8a7a, 0x5a6fa4, .95); wp('wpPinkF', 'wpFloral', 0xe6cfc6, 0x8fa07c, 0xc0607a, .9); wp('wpKids', 'wpFloral', 0xe9dc9c, 0x69a35e, 0xd06a3a, .7);
wp('wpStripeG', 'wpStripe', 0xd6ccb0, 0xa9b08c, 0x7d6a48); wp('wpStripeR', 'wpStripe', 0xdcc7ac, 0xb98a72, 0x7e3c34); wp('wpStripeB', 'wpStripe', 0xc8ccd0, 0x93a3b4, 0x56657c);
wp('wp70s', 'wpGeo', 0xc98f45, 0x8a4a22, 0xe3c68a); wp('wp70g', 'wpGeo', 0x8f9a58, 0x54652e, 0xd5cf98); wp('wp70b', 'wpGeo', 0x9db0ad, 0x4f7476, 0xdad3bd);
def('tileWhite', 'walltile', 1.2, { tint: 0xf2f2ee, f: GLOSS, phys: 'ceramic' }); def('tileBlue', 'walltile', 1.2, { tint: 0x9cc3d4, f: GLOSS, phys: 'ceramic' }); def('tilePink', 'walltile', 1.2, { tint: 0xdcb0a8, f: GLOSS, phys: 'ceramic' }); def('tileGreen', 'walltile', 1.2, { tint: 0x93bd9c, f: GLOSS, phys: 'ceramic' }); def('tileBlack', 'walltile', 2.4, { tint: 0x3a3a3e, f: GLOSS, phys: 'ceramic' });
def('metlakh', 'metlakh', 1.1, { f: GLOSS, phys: 'ceramic' }); def('floorTile', 'floortile', .9, { f: GLOSS, phys: 'ceramic' }); def('floorTileG', 'floortile', .9, { tint: 0x9db4b8, f: GLOSS, phys: 'ceramic' });
def('planksRed', 'planks', 2, { tint: 0x6e2d1e, f: GLOSS | BOARDS, phys: 'wood' }); def('planksOchre', 'planks', 2, { tint: 0x9a5f2c, f: GLOSS | BOARDS, phys: 'wood' }); def('planksGrey', 'planks', 2, { tint: 0x8e887c, f: GLOSS | BOARDS, phys: 'wood' });
def('parquet', 'parquet', 1.2, { f: GLOSS | BOARDS, phys: 'wood' }); def('parquetDk', 'parquet', 1.2, { tint: 0xa88a72, f: GLOSS | BOARDS, phys: 'wood' }); def('laminate', 'birch', 1.1, { tint: 0xcbb594, f: GLOSS | BOARDS, r: .7, phys: 'board' });
def('lino', 'lino', 1.5, { f: GLOSS, phys: 'plastic' }); def('linoGreen', 'lino', 1.5, { tint: 0x9fb08c, f: GLOSS, phys: 'plastic' }); def('linoGrey', 'lino', 1.8, { tint: 0xa8b0b4, f: GLOSS, phys: 'plastic' });
def('screed', 'concrete', 2, { tint: 0xd0cbc0, phys: 'concrete' }); def('stairConc', 'stair', 1.6, { f: GLOSS, r: 1.05, phys: 'concrete' }); def('stairPaint', 'oilpaint', 1, { tint: 0x5a241c, r: .9, phys: 'concrete' });
def('facade', 'silicate', 2, { phys: 'silicate' }); def('facadePlaster', 'plaster', 1.4, { tint: 0xb8a88c, phys: 'plaster' }); def('bitumen', 'bitumen', 2.2, { phys: 'plaster' });
// Object materials
def('veneer', 'veneer', .9, { f: GLOSS | GRAIN, r: .95, phys: 'board' }); def('veneerLt', 'veneer', .9, { tint: 0xffc89a, f: GLOSS | GRAIN, phys: 'board' }); def('birch', 'birch', .8, { f: GRAIN, phys: 'wood' }); def('ply', 'birch', .7, { tint: 0xe2cfae, f: GRAIN, phys: 'board' }); def('rawWood', 'birch', .6, { tint: 0xd9bd92, r: 1.8, n: 1.5, f: GRAIN, phys: 'wood' });
def('paintWood', 'paintwood', .9, { f: GRAIN, phys: 'wood' }); def('fabric', 'fabric', .28, { phys: 'fabric' }); def('plush', 'pile', .35, { phys: 'fabric' }); def('leather', 'leather', .62, { f: 0, phys: 'fabric' });
def('curtain', 'fabric', .3, { f: CLOTH, phys: 'fabric' }); def('lace', 'lace', .5, { f: CLOTH | LACE, phys: 'fabric' });
def('rugA', 'rugA', 1, { f: UNIQ, phys: 'fabric' }); def('rugB', 'rugB', 1, { f: UNIQ, phys: 'fabric' }); def('rugC', 'rugC', 1, { f: UNIQ, phys: 'fabric' });
def('enamel', 'enamel', .9, { f: GLOSS, phys: 'tin' }); def('porcelain', 'enamel', 1.4, { f: GLOSS, r: .7, n: .2, phys: 'ceramic' }); def('tinPaint', 'rust', 1.3, { phys: 'tin' }); def('steelPaint', 'rust', 1.1, { phys: 'steel' }); def('ironPaint', 'oilpaint', .6, { phys: 'castiron', r: 1.1 }); def('ironRust', 'rust', .6, { phys: 'castiron' }); def('railPaint', 'oilpaint', .5, { phys: 'steel' });
def('steel', 'steel', .5, { m: 1, f: GLOSS, phys: 'steel' }); def('chrome', 'steel', .5, { m: 1, r: .35, n: .3, f: GLOSS, phys: 'steel' }); def('alu', 'steel', .5, { m: 1, tint: 0xd9dbdd, f: GLOSS, phys: 'tin' }); def('brass', 'steel', .5, { m: 1, tint: 0xc99a4a, f: GLOSS, phys: 'steel' });
def('plastic', 'dial', 1, { r: .7, f: 0, phys: 'plastic' }); def('plasticGl', 'dial', 1, { r: .28, f: GLOSS, phys: 'plastic' }); def('rubber', 'dial', 1, { r: 1.7, phys: 'plastic' });
def('glass', 'dial', 1, { r: .1, phys: 'glass' }); def('glassDk', 'dial', 1, { r: .16, tint: 0x0a0d0e, f: GLOSS, phys: 'glass' }); def('mirror', 'dial', 1, { r: .06, m: 1, tint: 0xe4ecea, f: GLOSS, phys: 'glass' });
def('glow', 'dial', 1, { f: EMIT, phys: 'glass' }); def('glowCloth', 'fabric', .2, { f: EMIT, phys: 'fabric' }); def('screen', 'dial', 1, { r: .2, tint: 0x15181a, f: EMIT | GLOSS, phys: 'glass' });
def('paper', 'paper', .4, { phys: 'paper' }); def('book', 'fabric', .12, { phys: 'paper' }); def('cardboard', 'cardboard', .6, { phys: 'paper' }); def('ceramic', 'dial', 1, { r: .3, f: GLOSS, phys: 'ceramic' });
def('ceramRaw', 'gypsum', .4, { tint: 0xe6ddcb, phys: 'ceramic' }); def('pic', 'dial', 1, { f: UNIQ | ATLAS, r: 1.1, phys: 'paper' }); def('picGl', 'dial', 1, { f: UNIQ | ATLAS | GLOSS, r: .3, phys: 'board' }); def('tv', 'dial', 1, { f: UNIQ | ATLAS | GLOSS, r: .18, phys: 'glass' });
def('concObj', 'concrete', 1.5, { phys: 'concrete' }); def('stairObj', 'stair', 1.5, { f: GLOSS, phys: 'concrete' }); def('brickObj', 'gypsum', .5, { tint: 0xb4583a, phys: 'brick' });
def('asphalt', 'asphalt', 3, { phys: 'earth' }); def('ground', 'ground', 4, { phys: 'earth' }); def('bark', 'bark', .9, { phys: 'wood' }); def('leaf', 'dial', 1, { r: 1.2, f: CLOTH, phys: 'paper' }); def('soil', 'ground', 1, { phys: 'earth' }); def('food', 'plaster', .4, { phys: 'paper' });

/** Average linear albedo of a finish, used by the light-transport worker. */
const LAVG = { plaster: [.66, .65, .62], oilpaint: [.68, .68, .68], brick: [.34, .14, .09], silicate: [.42, .40, .34], concreteRough: [.34, .33, .31], concrete: [.36, .35, .33], metlakh: [.38, .28, .14], planks: [.58, .57, .55], parquet: [.28, .14, .06], lino: [.44, .37, .28], walltile: [.72, .72, .72], floortile: [.30, .20, .13], veneer: [.15, .06, .03], birch: [.50, .33, .17], stair: [.33, .31, .28], gypsum: [.60, .58, .54], bitumen: [.10, .10, .09], asphalt: [.14, .14, .13], ground: [.16, .13, .07] };
const LNAME = Object.fromEntries(Object.entries(LAYER).map(([k, v]) => [v, k]));
export function avgAlbedo(id) { const m = MATS[id]; if (m.f & WP) return m.tint.map((v, i) => v * .62 + m.t2[i] * .25 + m.t3[i] * .1); const a = LAVG[LNAME[m.layer]] || [.5, .5, .5]; if (m.f & SPLIT) return a.map((v, i) => v * (m.tint[i] * .55 + m.t2[i] * .45)); return a.map((v, i) => v * m.tint[i]); }

export function buildMaterialTable() {
  const h = MATS.length, d = new Float32Array(h * 16);
  for (const m of MATS) d.set([m.layer, m.scale, m.r, m.m, ...m.tint, m.f, ...m.t2, m.n, ...m.t3, m.split], m.id * 16);
  return texture({ w: 4, h, fmt: 'rgba32f', filter: 'nearest', data: d });
}
