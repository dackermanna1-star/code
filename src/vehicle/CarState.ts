import type { Quaternion, Vector3 } from 'three';
import type { CrushBody } from './Crush';
import type { PartId, PaneId, LampId, PartState } from './DamageState';

export interface WheelView { x: number; z: number; steer: number; comp: number; angle: number; spin: number }
export interface DamageView {
  version: number; parts: Record<PartId, PartState>; glass: Record<PaneId, number>; lamps: Record<LampId, boolean>; swing: Partial<Record<PartId, number>>;
  wheels: { flat: number; toe: number; camber: number; sus: number; off: boolean }[]; scrape: { front: number; rear: number; left: number; right: number };
}
/** What the renderer needs to draw a car: a live simulation, an on-rails traffic car and a replay ghost all provide it. */
export interface CarState {
  pos: Vector3; quat: Quaternion; prevPos: Vector3; prevQuat: Quaternion; crush: CrushBody; dmg: DamageView; wheels: WheelView[];
  lights: { head: boolean; brake: number; reverse: boolean; turnL: boolean; turnR: boolean; hazard: boolean }; steerAngle: number; driverless: boolean; siren: boolean;
}
