import { GEN } from '../shared/gen';
import { Shape, type ElementStore } from '../shared/elements';
import { FRAGS } from '../shared/fraglib';
import { props } from '../shared/props';
import { MATERIALS } from '../shared/materials';
import { BondGraph, buildBonds, ElementGrid } from './bonds';

/** Mass of an element in kg. */
export function elementMass(e: ElementStore, i: number): number {
  const h = e.half,
    v = 8 * h[i * 3]! * h[i * 3 + 1]! * h[i * 3 + 2]!,
    s = e.sub[i]!,
    d = MATERIALS[e.mat[i]!]!.density;
  switch (e.shape[i]) {
    case Shape.Cyl:
      return v * 0.785 * d;
    case Shape.Frag:
      return Math.max(0.05, v * FRAGS[s]!.vol * d);
    case Shape.Prop: {
      const p = props().list[s]!;
      return Math.max(0.15, p.volume * p.density * (h[i * 3]! / p.half[0]) ** 3);
    }
    case Shape.Piece: {
      const t = props();
      let p = t.base.length - 1;
      while (t.base[p]! > s || !t.list[p]!.pieces.length) p--;
      return Math.max(0.05, t.pieces[s]!.vol * t.list[p]!.density * 1.6);
    }
    case Shape.Gen:
      return v * GEN[s]!.density * 0.6;
    default:
      return v * d;
  }
}

export interface Structure {
  graph: BondGraph;
  grid: ElementGrid;
  ids: number[];
}
/** Joints of the standing castle. */
export function buildStructure(e: ElementStore): Structure {
  const grid = new ElementGrid(e),
    ids: number[] = [];
  for (let i = 0; i < e.n; i++)
    if (e.group[i] === 0) {
      grid.add(i);
      ids.push(i);
    }
  const graph = new BondGraph(120000, e.cap);
  buildBonds(e, graph, grid, ids);
  return { graph, grid, ids };
}
