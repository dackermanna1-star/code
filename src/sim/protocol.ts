import type { ElementPacket } from '../shared/packets';
import type { Vec3 } from '../shared/vec';

/** Messages between the game (main thread) and the simulation worker. */
export interface SimQuality {
  /** Bodies allowed to move at the same time and in total. */
  maxActive: number;
  maxBodies: number;
  /** Smallest fragment (m^3) that becomes a rigid body; the rest is particles. */
  minFragment: number;
  cloth: boolean;
  maxFires: number;
}
export interface MoveInput {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  jump: boolean;
  crouch: boolean;
  sprint: boolean;
  fly: boolean;
  up: number;
}

export type Shot = 'rocket' | 'shell' | 'frag' | 'sticky' | 'purple';
export const SHOTS: readonly Shot[] = ['rocket', 'shell', 'frag', 'sticky', 'purple'];

export type SimIn =
  | { t: 'init'; seed: number; props: ArrayBuffer; structure: ArrayBuffer | null; quality: SimQuality }
  | { t: 'tick'; dt: number; scale: number; move: MoveInput }
  | { t: 'shot'; kind: Shot; pos: Vec3; vel: Vec3; fuse: number }
  | { t: 'detonate' }
  /** Let every Hollow Purple in flight fall into itself. */
  | { t: 'implode' }
  | { t: 'use'; pos: Vec3; dir: Vec3 }
  | { t: 'boom'; pos: Vec3; kg: number }
  | { t: 'quality'; quality: SimQuality }
  | { t: 'godmode'; on: boolean }
  | { t: 'reset' };

/** Particle bursts: kind, position, size, velocity, material, amount. */
export const PUFF = 11;
export const Puff = { Break: 0, Impact: 1, Crush: 2, Glass: 3, Splinter: 4, Slide: 5 } as const;

export type SimEvent =
  | {
      k: 'boom';
      pos: Vec3;
      kg: number;
      kind: Shot | 'keg';
      normal: Vec3;
      mat: number;
      confined: number;
      ground: boolean;
    }
  | { k: 'hit'; pos: Vec3; speed: number; mass: number; a: number; b: number }
  | { k: 'break'; pos: Vec3; mat: number; volume: number; speed: number }
  | { k: 'glass'; pos: Vec3; area: number }
  | { k: 'creak'; pos: Vec3; load: number; wood: boolean }
  | { k: 'collapse'; pos: Vec3; mass: number; count: number }
  | { k: 'crater'; pos: Vec3; r: number; depth: number }
  /** Ground taken away by a sphere on its way from `pos` to `to`. */
  | { k: 'cut'; pos: Vec3; to: Vec3; r: number }
  /** The Hollow Purple erased this much around `pos`. */
  | { k: 'bore'; pos: Vec3; dir: Vec3; r: number; count: number; mass: number; mat: number }
  | { k: 'scorch'; pos: Vec3; r: number; amount: number }
  | { k: 'door'; pos: Vec3; open: boolean; elems: number[]; shut: boolean }
  | { k: 'stick'; id: number; pos: Vec3; mat: number }
  | { k: 'bounce'; pos: Vec3; speed: number; mat: number; shot: Shot }
  | { k: 'arm'; id: number }
  | { k: 'ignite'; pos: Vec3 }
  | { k: 'hurt'; amount: number; from: Vec3; blast: number }
  /** `loose`: on something that is not part of the building any more. */
  | { k: 'step'; pos: Vec3; mat: number; loud: number; loose: boolean }
  | { k: 'land'; speed: number; mat: number }
  | { k: 'dead' }
  | { k: 'snap'; pos: Vec3 }
  | { k: 'reset' };

/** Player: position (feet), velocity, eye height, grounded, health, focus (interaction id). */
export const PLAYER = 12;
/** Projectile: id, kind, position, quaternion, age, state (radius of a Hollow Purple, negative while it implodes). */
export const PROJ = 11;
/** Fire point: element, position, size, strength. */
export const FIRE = 6;

export interface StepMsg {
  t: 'step';
  step: number;
  time: number;
  ms: number;
  /** slot, position, quaternion for every body that moved. */
  bodies: Float32Array;
  player: Float32Array;
  proj: Float32Array;
  born: ElementPacket | null;
  gone: Int32Array | null;
  /** Structural elements that left the static castle, for light and sound. */
  lost: Int32Array | null;
  lostAt: Float32Array | null;
  /** id, soot, damage, burn, heat for elements whose surface changed. */
  look: Int32Array | null;
  puffs: Float32Array | null;
  fires: Float32Array | null;
  cloth: Float32Array | null;
  events: SimEvent[];
  active: number;
  total: number;
  solving: number;
  loose: number;
}
export type SimOut = { t: 'ready'; ms: number; cloth: ClothLayout } | { t: 'idle' } | StepMsg;
/** Grid sizes of every cloth, in the order of WorldDef.cloths. */
export type ClothLayout = { nx: number; ny: number }[];
