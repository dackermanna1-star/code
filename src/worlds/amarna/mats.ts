/** Surfaces. Hex values: dossier §3 (pigments) and §11 (tints). 16 scans. */
import type { SurfaceDef } from '../../render/MaterialSet.ts';
export const materials: Record<string, SurfaceDef> = {
  mud: { tex: 'mud_plaster', tint: '#b0967b', recolor: true, normal: 1.5, macro: 0.5, dirt: 0.55 },          // mud-and-straw plaster, hand smeared
  brick: { tex: 'mudbrick', tint: '#a38a70', recolor: true, normal: 1.3, macro: 0.5, dirt: 0.5 },             // sun-dried brick where the plaster has gone
  white: { tex: 'plaster_fine', tint: '#e9e1d0', recolor: true, normal: 0.9, macro: 0.3, dirt: 0.5 },         // gypsum whitewash
  paint: { tex: 'plaster_fine', tint: '#ffffff', recolor: true, normal: 0.35, macro: 0.25, dirt: 0.15 },      // neutral base for painted wood and plaster: colour comes from the tint
  floor: { tex: 'packed_earth', tint: '#a7947a', recolor: true, normal: 0.8, macro: 0.45, dirt: 0 },          // beaten mud floor
  lime: { tex: 'limestone_tile', tint: '#d9cdb2', recolor: true, normal: 0.7, macro: 0.3, dirt: 0.3 },        // fine local limestone
  quartzite: { tex: 'limestone_rock', tint: '#93563f', recolor: true, normal: 0.8, dirt: 0, tile: 1.1 },      // brown-red quartzite for royal heads
  granite: { tex: 'limestone_rock', tint: '#4e4848', recolor: true, normal: 0.8, dirt: 0, tile: 0.8 },        // granodiorite, granite
  cliff: { tex: 'limestone_rock', tint: '#d5c3a5', recolor: true, normal: 0.6, macro: 0.5, dirt: 0, tile: 140 },
  wood: { tex: 'timber', tint: '#85705a', recolor: true, macro: 0.3, dirt: 0.1 },                              // acacia, sycomore fig
  planks: { tex: 'planks', tint: '#8f7757', recolor: true, macro: 0.3, dirt: 0.25 },
  bark: { tex: 'bark', tint: '#8b7660', recolor: true, dirt: 0 },
  palmbark: { tex: 'bark_palm', tint: '#948571', recolor: true, dirt: 0, normal: 1.4 },
  reed: { tex: 'straw', tint: '#b8a578', recolor: true, dirt: 0.1, grain: 'v', tile: 1.6 },                   // palm-rib and reed mats, awnings
  weave: { tex: 'linen', tint: '#b8995f', recolor: true, dirt: 0, tile: 0.34, normal: 1.6 },                  // baskets, floor mats
  linen: { tex: 'linen', tint: '#ebe3d2', recolor: true, dirt: 0, tile: 0.3, macro: 0.15 },
  street: { tex: 'packed_earth', tint: '#b2a083', recolor: true, normal: 0.9, macro: 0.5, dirt: 0 },
  sand: { tex: 'sand', tint: '#d0bf9e', recolor: true, macro: 0.45, dirt: 0 },
  gravel: { tex: 'gravel', tint: '#bdae97', recolor: true, macro: 0.5, dirt: 0 },
  silt: { tex: 'mud_cracked', tint: '#72675a', recolor: true, macro: 0.5, dirt: 0 },
  wetmud: { tex: 'mud_wet', tint: '#564a3d', recolor: true, rough: 0.7, macro: 0.4, dirt: 0 },
  pot: { tex: 'plaster_fine', tint: '#a2694a', recolor: true, normal: 0.4, macro: 0.5, dirt: 0.05, tile: 0.9 }, // Nile silt ware
  marl: { tex: 'plaster_fine', tint: '#cfb78e', recolor: true, normal: 0.4, macro: 0.4, dirt: 0.05, tile: 0.9 },
  faience: { tint: '#4f9f98', rough: 0.28, dirt: 0 },
  blue: { tint: '#2f5d8c', rough: 0.5, dirt: 0 },
  bronze: { tint: '#9a7440', metal: 1, rough: 0.42, dirt: 0 },
  char: { tint: '#26211d', rough: 0.95, dirt: 0 },
  bread: { tex: 'plaster_fine', tint: '#b0813f', recolor: true, normal: 1, macro: 0.6, dirt: 0, tile: 0.5 },
  green: { tint: '#5f7a35', rough: 0.7, dirt: 0 },
  ash: { tint: '#8d877c', rough: 1, dirt: 0 },
};
