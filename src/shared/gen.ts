import { Mat, type MatId } from './materials';
import { MODERN_GEN } from './gen-modern';
import sizes from './gen-sizes.json';
import type { Vec3 } from './vec';

/** Props whose meshes are generated in code (render/genmeshes.ts). Sizes are shared with physics. */
export interface GenDef {
  id: string;
  half: Vec3;
  mat: MatId;
  collider: 'box' | 'cyl' | 'hull';
  density: number;
}

export const GEN: readonly GenDef[] = [
  { id: 'torch', half: [0.07, 0.36, 0.17], mat: Mat.Iron, collider: 'box', density: 900 },
  { id: 'brazier', half: [0.38, 0.52, 0.38], mat: Mat.Iron, collider: 'cyl', density: 300 },
  { id: 'cauldron', half: [0.36, 0.3, 0.36], mat: Mat.Iron, collider: 'cyl', density: 700 },
  { id: 'anvil', half: [0.36, 0.17, 0.12], mat: Mat.Iron, collider: 'box', density: 4200 },
  { id: 'bell', half: [0.52, 0.55, 0.52], mat: Mat.Brass, collider: 'cyl', density: 1600 },
  { id: 'wheel', half: [0.58, 0.58, 0.07], mat: Mat.Oak, collider: 'box', density: 320 },
  { id: 'sack', half: [0.3, 0.36, 0.22], mat: Mat.Cloth, collider: 'box', density: 620 },
  { id: 'cross', half: [0.28, 0.5, 0.05], mat: Mat.Brass, collider: 'box', density: 1800 },
  { id: 'chandelier', half: [1.05, 0.2, 1.05], mat: Mat.Iron, collider: 'cyl', density: 120 },
  { id: 'candle', half: [0.035, 0.13, 0.035], mat: Mat.Wax, collider: 'box', density: 900 },
  { id: 'link', half: [0.04, 0.09, 0.02], mat: Mat.Iron, collider: 'box', density: 5000 },
  { id: 'cannonball', half: [0.07, 0.07, 0.07], mat: Mat.Iron, collider: 'hull', density: 7000 },
  ...Object.entries(MODERN_GEN).map(([id, [mat, collider, density]]) => ({
    id,
    half: ((sizes as Record<string, number[]>)[id] ?? [0.1, 0.1, 0.1]) as Vec3,
    mat,
    collider,
    density,
  })),
];

export const Gen = Object.fromEntries(GEN.map((g, i) => [g.id, i])) as Record<string, number>;
