import type { ElementStore } from '../shared/elements';
import type { Quat, Vec3 } from '../shared/vec';

export type GroupKind = 'furniture' | 'prop' | 'door' | 'hanging';

/** Movable set of elements that starts as one resting rigid body. */
export interface GroupDef {
  id: number;
  kind: GroupKind;
  first: number;
  count: number;
  /** Hanging bodies: anchor in the world and rope length. */
  hang?: { anchor: Vec3; length: number };
}

export interface DoorDef {
  group: number;
  /** Hinge axis position (vertical axis) and swing range relative to the closed pose. */
  hinge: Vec3;
  min: number;
  max: number;
  /** Centre used for the interaction prompt. */
  centre: Vec3;
  name: string;
}

export interface LightDef {
  kind: 'torch' | 'candle' | 'hearth' | 'chandelier' | 'brazier' | 'forge' | 'electric' | 'gas';
  /** Element that carries the flame; the light follows it. */
  elem: number;
  offset: Vec3;
  color: Vec3;
  intensity: number;
  radius: number;
  /** Flame size, 0 = no visible flame. */
  flame: number;
  /** Additional flame offsets for chandeliers and candelabra. */
  flames?: Vec3[];
}

/** Plain modern fabrics; smaller numbers are the woven designs of the castle. */
export const Drape = { sheer: 8, blue: 9, sand: 10, wine: 11 } as const;

export interface ClothDef {
  pos: Vec3;
  /** Horizontal direction the cloth faces. */
  out: [number, number];
  w: number;
  h: number;
  design: number;
  kind: 'banner' | 'tapestry' | 'curtain' | 'flag' | 'rug' | 'awning';
  /** Rod or pole element that holds it. */
  elem?: number;
}

export interface WindowDef {
  id: number;
  centre: Vec3;
  quat: Quat;
  half: [number, number];
  design: number;
  first: number;
  count: number;
  shape: 'rect' | 'round' | 'pointed' | 'circle';
}

export interface RoomDef {
  name: string;
  lo: Vec3;
  hi: Vec3;
  /** Acoustic character. */
  kind: 'hall' | 'chapel' | 'chamber' | 'cellar' | 'tower' | 'passage' | 'court';
}

/** Gap in the masonry one can see through, as a box through the whole wall. */
export interface HoleDef {
  pos: Vec3;
  quat: Quat;
  half: Vec3;
}

/** Everything a thread needs to know about the undamaged castle. */
/** Water in a basin: its extent, and where it falls over into the next one. */
export interface PoolDef {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  floor: number;
  level: number;
  fall?: { x0: number; x1: number; z: number; lip: number };
}

export interface WorldDef {
  store: ElementStore;
  groups: GroupDef[];
  lights: LightDef[];
  cloths: ClothDef[];
  windows: WindowDef[];
  rooms: RoomDef[];
  doors: DoorDef[];
  holes: HoleDef[];
  /** The first one is the deepest; things swim in it. */
  pools: PoolDef[];
  spawn: { pos: Vec3; yaw: number };
}
