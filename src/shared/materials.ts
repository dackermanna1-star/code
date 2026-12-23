import { layer, layerAlbedo } from './layers';

/** Physical + visual description of everything the castle is made of. */
export const Mat = {
  Limestone: 0,
  Sandstone: 1,
  Darkstone: 2,
  Slab: 3,
  Marble: 4,
  Plaster: 5,
  Oak: 6,
  Plank: 7,
  Furniture: 8,
  Slate: 9,
  Iron: 10,
  Brass: 11,
  Leather: 12,
  Cloth: 13,
  Velvet: 14,
  Straw: 15,
  Ceramic: 16,
  Books: 17,
  Wax: 18,
  Glass: 19,
  Wicker: 20,
  Log: 21,
  Statue: 22,
  Earth: 23,
  Powder: 24,
} as const;
export type MatId = (typeof Mat)[keyof typeof Mat];

export type SoundClass = 'stone' | 'wood' | 'metal' | 'ceramic' | 'glass' | 'soft' | 'earth';
export type FractureKind = 'stone' | 'wood' | 'shards' | 'none';

export interface MaterialDef {
  name: string;
  /** Texture layer codes for sides, top face (+y), ends (±x) and broken faces. */
  side: number;
  top: number;
  end: number;
  inner: number;
  tint: [number, number, number];
  /** Tint variation between elements. */
  vary: number;
  rough: number; // multiplier
  bevel: number; // metres
  density: number;
  friction: number;
  restitution: number;
  /** Quasi-static joint strengths in Pa, used by the stress solver. */
  tensile: number;
  shear: number;
  compressive: number;
  /** Lattice stiffness relative to stone. */
  stiffness: number;
  /** Peak overpressure in kPa that opens joints, fractures and pulverises. */
  pJoint: number;
  pBreak: number;
  pCrush: number;
  /** Impact speed (m/s, against something solid) that fractures. */
  vBreak: number;
  fracture: FractureKind;
  sound: SoundClass;
  /** Seconds of flame per element at reference thickness; 0 = does not burn. */
  burn: number;
  /** Ignition temperature in C. */
  ignite: number;
  albedo: [number, number, number];
}

type Spec = Partial<Omit<MaterialDef, 'name' | 'side' | 'top' | 'end' | 'inner' | 'albedo'>> & {
  side: string;
  top?: string;
  end?: string;
  inner?: string;
};

const STONE = {
  vary: 0.16,
  rough: 1,
  bevel: 0.022,
  friction: 0.72,
  restitution: 0.06,
  density: 2350,
  tensile: 1.3e5,
  shear: 2.4e5,
  compressive: 7e6,
  stiffness: 1,
  pJoint: 420,
  pBreak: 2200,
  pCrush: 7500,
  vBreak: 9.5,
  fracture: 'stone',
  sound: 'stone',
  burn: 0,
  ignite: 1e9,
} satisfies Partial<Spec>;
const WOOD = {
  vary: 0.14,
  rough: 1,
  bevel: 0.006,
  friction: 0.55,
  restitution: 0.12,
  density: 640,
  tensile: 1.6e6,
  shear: 9e5,
  compressive: 9e6,
  stiffness: 2.2,
  pJoint: 170,
  pBreak: 420,
  pCrush: 6000,
  vBreak: 10,
  fracture: 'wood',
  sound: 'wood',
  burn: 26,
  ignite: 290,
} satisfies Partial<Spec>;
const METAL = {
  vary: 0.05,
  rough: 1,
  bevel: 0.004,
  friction: 0.45,
  restitution: 0.22,
  density: 5200,
  tensile: 6e6,
  shear: 5e6,
  compressive: 5e7,
  stiffness: 4,
  pJoint: 520,
  pBreak: 1e9,
  pCrush: 1e9,
  vBreak: 1e9,
  fracture: 'none',
  sound: 'metal',
  burn: 0,
  ignite: 1e9,
} satisfies Partial<Spec>;

const def = (name: string, s: Spec): MaterialDef => {
  const side = layer(s.side),
    a = layerAlbedo(s.side),
    t = s.tint ?? [1, 1, 1];
  return {
    name,
    side,
    top: s.top ? layer(s.top) : side,
    end: s.end ? layer(s.end) : side,
    inner: s.inner ? layer(s.inner) : side,
    tint: t,
    vary: s.vary ?? 0.1,
    rough: s.rough ?? 1,
    bevel: s.bevel ?? 0.005,
    density: s.density ?? 1000,
    friction: s.friction ?? 0.6,
    restitution: s.restitution ?? 0.1,
    tensile: s.tensile ?? 1e5,
    shear: s.shear ?? 1e5,
    compressive: s.compressive ?? 1e6,
    stiffness: s.stiffness ?? 1,
    pJoint: s.pJoint ?? 100,
    pBreak: s.pBreak ?? 200,
    pCrush: s.pCrush ?? 1e4,
    vBreak: s.vBreak ?? 6,
    fracture: s.fracture ?? 'none',
    sound: s.sound ?? 'soft',
    burn: s.burn ?? 0,
    ignite: s.ignite ?? 1e9,
    albedo: [a[0] * t[0], a[1] * t[1], a[2] * t[2]],
  };
};

export const MATERIALS: readonly MaterialDef[] = [
  def('limestone', { ...STONE, side: 'limestone', inner: 'freshstone', tint: [1.0, 1.0, 1.02] }),
  def('sandstone', {
    ...STONE,
    side: 'sandstone',
    inner: 'freshstone',
    tint: [1.32, 1.42, 1.6],
    vary: 0.1,
    bevel: 0.016,
  }),
  def('darkstone', {
    ...STONE,
    side: 'wornstone',
    inner: 'freshstone',
    tint: [0.62, 0.74, 0.98],
    vary: 0.18,
    bevel: 0.028,
  }),
  def('slab', {
    ...STONE,
    side: 'slab',
    inner: 'freshstone',
    tint: [1.55, 1.7, 1.85],
    vary: 0.2,
    rough: 0.62,
    bevel: 0.012,
    pBreak: 1500,
  }),
  def('marble', {
    ...STONE,
    side: 'marble',
    inner: 'freshstone',
    tint: [0.95, 0.98, 1.05],
    vary: 0.06,
    rough: 0.42,
    bevel: 0.006,
    pBreak: 1300,
  }),
  def('plaster', { ...STONE, side: 'plaster', inner: 'freshstone', tint: [1.7, 1.7, 1.65], vary: 0.05, bevel: 0.002 }),
  def('oak', { ...WOOD, side: 'beam', end: 'endgrain', inner: 'beam', tint: [0.82, 0.64, 0.47], burn: 60 }),
  def('plank', {
    ...WOOD,
    side: 'plank',
    end: 'endgrain',
    inner: 'plank',
    tint: [1.0, 0.86, 0.72],
    pBreak: 300,
    pJoint: 120,
    burn: 24,
  }),
  def('furniture', {
    ...WOOD,
    side: 'furniture',
    end: 'endgrain',
    inner: 'furniture',
    tint: [1.25, 1.35, 1.5],
    rough: 0.72,
    pBreak: 260,
    pJoint: 80,
    burn: 22,
  }),
  def('slate', {
    ...STONE,
    side: 'plank',
    top: 'slate',
    inner: 'plank',
    tint: [0.86, 0.95, 1.12],
    density: 900,
    stiffness: 0.8,
    pJoint: 90,
    pBreak: 260,
    vBreak: 5,
    fracture: 'wood',
    sound: 'ceramic',
    burn: 30,
    ignite: 340,
    bevel: 0.008,
  }),
  def('iron', { ...METAL, side: 'iron', tint: [0.8, 0.82, 0.88] }),
  def('brass', { ...METAL, side: 'metal', tint: [1.25, 0.86, 0.36], density: 6500 }),
  def('leather', {
    side: 'leather',
    tint: [0.36, 0.2, 0.11],
    density: 420,
    friction: 0.7,
    fracture: 'none',
    sound: 'soft',
    burn: 12,
    ignite: 260,
    vary: 0.4,
  }),
  def('cloth', {
    side: 'cloth',
    tint: [0.8, 0.74, 0.62],
    density: 180,
    friction: 0.8,
    sound: 'soft',
    burn: 7,
    ignite: 230,
    vary: 0.2,
  }),
  def('velvet', {
    side: 'velvet',
    tint: [0.62, 0.05, 0.07],
    density: 160,
    friction: 0.8,
    sound: 'soft',
    burn: 7,
    ignite: 230,
  }),
  def('straw', {
    side: 'straw',
    tint: [1.1, 1.0, 0.72],
    density: 110,
    friction: 0.9,
    fracture: 'wood',
    sound: 'soft',
    burn: 18,
    ignite: 200,
    vBreak: 7,
    pBreak: 60,
    pJoint: 20,
    bevel: 0.05,
  }),
  def('ceramic', {
    side: 'clay',
    inner: 'clay',
    tint: [1.5, 1.2, 0.95],
    density: 1500,
    friction: 0.5,
    fracture: 'shards',
    sound: 'ceramic',
    vBreak: 2.4,
    pBreak: 26,
    pJoint: 26,
  }),
  def('books', {
    side: 'leather',
    end: 'paper',
    inner: 'paper',
    tint: [0.5, 0.3, 0.16],
    density: 520,
    friction: 0.7,
    fracture: 'none',
    sound: 'soft',
    burn: 20,
    ignite: 235,
    vary: 0.6,
    bevel: 0.004,
  }),
  def('wax', { side: 'wax', density: 900, friction: 0.5, sound: 'soft', burn: 0 }),
  def('glass', {
    side: 'wax',
    density: 2500,
    friction: 0.3,
    restitution: 0.05,
    fracture: 'shards',
    sound: 'glass',
    vBreak: 1.6,
    pBreak: 9,
    pJoint: 9,
    tensile: 1e6,
    shear: 1e6,
    compressive: 1e7,
    stiffness: 0.05,
    bevel: 0,
  }),
  def('wicker', {
    side: 'straw',
    density: 120,
    friction: 0.8,
    sound: 'wood',
    burn: 12,
    ignite: 240,
    vBreak: 12,
    pBreak: 90,
  }),
  def('log', { ...WOOD, side: 'bark', end: 'endgrain', inner: 'beam', burn: 70 }),
  def('statue', { ...STONE, side: 'limestone', inner: 'freshstone', pBreak: 260, vBreak: 5, density: 2500 }),
  def('earth', { side: 'mud', density: 1700, friction: 0.9, restitution: 0, sound: 'earth', vary: 0.1 }),
  def('powder', {
    ...WOOD,
    side: 'beam',
    end: 'endgrain',
    inner: 'beam',
    tint: [0.7, 0.42, 0.34],
    ignite: 170,
    burn: 3,
    pBreak: 90,
    vBreak: 9,
  }),
];

/** Names used by the scanned prop table. */
export const PROP_MATERIAL: Record<string, MatId> = {
  oak: Mat.Oak,
  marble: Mat.Statue,
  ceramic: Mat.Ceramic,
  brass: Mat.Brass,
  iron: Mat.Iron,
  wicker: Mat.Wicker,
};
