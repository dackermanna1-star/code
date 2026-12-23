import table from './layers.json';
import castleProps from './props.json';
import modern from './layers-penthouse.json';
import modernProps from './props-penthouse.json';
import stats from './layer-stats.json';

/**
 * Layer codes: hero layers are 0..63, detail layers 64..191. The order must match
 * tools/assets/bake-props.mjs, which writes codes into the vertices of scanned props:
 * castle materials, castle props, penthouse materials, penthouse props.
 */
export const DETAIL_BIT = 64,
  LAYER_CODES = 192;

export type LayerSet = 'castle' | 'penthouse';
export interface LayerInfo {
  id: string;
  scale: number;
  /** Has a mask in its height channel. */
  cut?: boolean;
  /** Maps that load this layer. */
  sets: readonly LayerSet[];
}
const both = new Set<string>(modern.shared);
const list = (kind: 'hero' | 'detail'): LayerInfo[] => [
  ...table[kind].map((l) => ({
    id: l.id,
    scale: l.scale,
    sets: both.has(l.id) ? (['castle', 'penthouse'] as const) : (['castle'] as const),
  })),
  ...(castleProps[kind] as string[]).map((id) => ({ id, scale: 1, sets: ['castle'] as const })),
  ...modern[kind].map((l) => ({ id: l.id, scale: l.scale, sets: ['penthouse'] as const })),
  ...(modernProps[kind] as string[]).map((id) => ({
    id,
    scale: 1,
    cut: (modernProps.cut as string[]).includes(id),
    sets: ['penthouse'] as const,
  })),
];
export const HERO = list('hero');
export const DETAIL = list('detail');
if (HERO.length > DETAIL_BIT || DETAIL.length > LAYER_CODES - DETAIL_BIT) throw new Error('too many texture layers');

const codes = new Map<string, number>();
HERO.forEach((l, i) => codes.set(l.id, i));
DETAIL.forEach((l, i) => codes.set(l.id, DETAIL_BIT + i));

export function layer(id: string): number {
  const c = codes.get(id);
  if (c === undefined) throw new Error(`unknown texture layer ${id}`);
  return c;
}
export const layerScale = (code: number): number =>
  (code >= DETAIL_BIT ? DETAIL[code - DETAIL_BIT] : HERO[code])!.scale;

/** Mean linear albedo of a layer, used by the GI voxels. */
export function layerAlbedo(id: string): [number, number, number] {
  return (stats as unknown as Record<string, { albedo: [number, number, number] }>)[id]?.albedo ?? [0.5, 0.5, 0.5];
}
/** Layers of one map in the order they lie in its texture arrays. */
export const layersOf = (set: LayerSet): { hero: LayerInfo[]; detail: LayerInfo[] } => ({
  hero: HERO.filter((l) => l.sets.includes(set)),
  detail: DETAIL.filter((l) => l.sets.includes(set)),
});
