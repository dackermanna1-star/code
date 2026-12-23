import table from './layers.json';
import props from './props.json';
import stats from './layer-stats.json';

/** Layer codes: hero layers are 0..63, detail layers 64..127. Must match tools/assets/bake-props.mjs. */
export const DETAIL_BIT = 64;

export interface LayerInfo {
  id: string;
  scale: number;
}
export const HERO: LayerInfo[] = [
  ...table.hero.map((l) => ({ id: l.id, scale: l.scale })),
  ...props.hero.map((id) => ({ id, scale: 1 })),
];
export const DETAIL: LayerInfo[] = [
  ...table.detail.map((l) => ({ id: l.id, scale: l.scale })),
  ...props.detail.map((id) => ({ id, scale: 1 })),
];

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
  return (stats as unknown as Record<string, { albedo: [number, number, number] }>)[id]!.albedo;
}
