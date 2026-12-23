import { clamp } from '../shared/vec';

/** Milliseconds per step above which detail is cut, and below which it may grow again. */
const SLOW = 11.5,
  FAST = 7.5;

/**
 * How much the simulation has on its plate. Everything that creates moving parts asks here
 * first, so a huge collapse gets fewer and larger pieces instead of a slower game.
 */
export class Load {
  /** Moving bodies relative to what is allowed: 0 = idle, 1 = full. */
  busy = 0;
  /** Share of the preset's budget that this computer turned out to manage. */
  scale = 1;
  /** Follow the time steps really take. Off for repeatable runs. */
  adaptive = true;
  private cost = 0;
  private limit: number;

  constructor(private max: number) {
    this.limit = max;
  }
  setMax(max: number): void {
    this.max = max;
    this.limit = max * this.scale;
  }
  /** Start a step with `active` bodies moving; `ms` is what the previous step took. */
  begin(active: number, ms: number): void {
    this.cost += (ms - this.cost) * 0.07;
    if (this.adaptive) {
      if (this.cost > SLOW) this.scale = Math.max(0.4, this.scale * 0.985);
      else if (this.cost < FAST) this.scale = Math.min(1.25, this.scale + 0.0025);
      this.limit = this.max * this.scale;
    }
    this.busy = active / this.limit;
  }
  /** Count a body that was just set in motion. */
  add(): void {
    this.busy += 1 / this.limit;
  }
  /** Share of the full detail to use: 1 up to half load, falling to `least` when overloaded. */
  detail(least = 0.2): number {
    return clamp(1.5 - this.busy, least, 1);
  }
}
