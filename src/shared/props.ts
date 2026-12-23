import castle from './props.json';
import penthouse from './props-penthouse.json';
import type { Vec3 } from './vec';

export interface MeshRange {
  v0: number;
  vc: number;
  i0: number;
  ic: number;
  lods: { i0: number; ic: number; err: number }[];
}
export interface PieceDef extends MeshRange {
  c: Vec3;
  half: Vec3;
  vol: number;
  hull: [number, number];
}
/** Scanned object: measures, how it collides and what it breaks into. */
export interface PropDef {
  id: string;
  half: Vec3;
  ground: number;
  mat: string;
  density: number;
  collider: string;
  boxes?: number[][];
  /** Has leaves cut out by a mask. */
  cut?: boolean;
  volume: number;
  whole: MeshRange;
  hull: [number, number];
  pieces: PieceDef[];
}
export interface PropTable {
  list: readonly PropDef[];
  index: ReadonlyMap<string, number>;
  /** Global index of the first piece of every prop. */
  base: readonly number[];
  pieces: readonly PieceDef[];
}
const table = (raw: unknown): PropTable => {
  const list = (raw as { props: PropDef[] }).props,
    base: number[] = [];
  let n = 0;
  for (const p of list) {
    base.push(n);
    n += p.pieces.length;
  }
  return { list, index: new Map(list.map((p, i) => [p.id, i])), base, pieces: list.flatMap((p) => p.pieces) };
};
export const PROP_TABLES = { castle: table(castle), penthouse: table(penthouse) };

let active: PropTable = PROP_TABLES.castle;
export const useProps = (t: PropTable): void => {
  active = t;
};
/** Scanned objects of the map this thread works with. */
export const props = (): PropTable => active;
