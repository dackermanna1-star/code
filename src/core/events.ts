import type { Vector3 } from 'three';
import type { VehicleSim } from '../vehicle/VehicleSim';

/** Everything that crosses system boundaries goes through this typed bus. */
export interface GameEvents {
  /** A vehicle crush contact started. speed = closing speed along the normal (m/s), ebs = equivalent barrier speed. */
  impact: { vehicle: VehicleSim; other: VehicleSim | null; prop: number; pos: Vector3; normal: Vector3; speed: number; ebs: number; material: ImpactMaterial };
  scrape: { vehicle: VehicleSim; pos: Vector3; speed: number; force: number };
  propBreak: { type: string; pos: Vector3; vel: Vector3; index: number };
  propHit: { type: string; pos: Vector3; speed: number };
  glassBreak: { vehicle: VehicleSim | null; pos: Vector3; vel: Vector3; size: number };
  partDetach: { vehicle: VehicleSim; part: string; pos: Vector3; vel: Vector3 };
  tireBlow: { vehicle: VehicleSim; wheel: number };
  engineDead: { vehicle: VehicleSim };
  shift: { vehicle: VehicleSim; gear: number };
  land: { vehicle: VehicleSim; force: number };
  pursuitLevel: { level: number; prev: number };
  pursuitState: { state: string };
  radio: { key: string };
  splash: { pos: Vector3 };
}
export type ImpactMaterial = 'concrete' | 'metal' | 'wood' | 'glass' | 'ground' | 'plastic';
type Handler<K extends keyof GameEvents> = (e: GameEvents[K]) => void;

export class EventBus {
  private map = new Map<string, Set<(e: any) => void>>();
  on<K extends keyof GameEvents>(k: K, fn: Handler<K>) {
    if (!this.map.has(k)) this.map.set(k, new Set());
    this.map.get(k)!.add(fn);
    return () => { this.map.get(k)!.delete(fn); };
  }
  emit<K extends keyof GameEvents>(k: K, e: GameEvents[K]) {
    this.map.get(k)?.forEach(f => f(e));
  }
}
