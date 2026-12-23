import type { Engine } from '../game/engine';
import type { Vec3 } from '../shared/vec';

export class AudioWorld {
  volume = 1; muted = false;
  attach(e: Engine): void { void e; }
  cue(name: string, at?: Vec3): void { void name; void at; }
  resume(): void {}
  suspend(): void {}
  duck(on: boolean): void { void on; }
  preview(): void {}
  reset(): void {}
  time(id: string): void { void id; }
  update(dt: number, pace: number): void { void dt; void pace; }
}
