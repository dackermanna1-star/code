// Decides when to trade resolution for frame time. Remembers which scale held and which proved too expensive, and waits twice as long
// before each new attempt at a higher one, so it settles instead of oscillating.
export const FLOOR = 0.6;

export class Governor {
  constructor() {
    this.reset();
  }
  reset() {
    this.scale = 1;
    this.avg = undefined;
    this.hold = 90; // frames to ignore: shader compiles and uploads right after a change are not representative
    this.good = 0;
    this.limit = 1; // highest scale currently believed affordable
    this.limitAge = 0;
    this.bottom = 0;
    this.safe = 0; // highest scale that has actually held the target
    this.retry = 3600; // frames until a higher scale is tried again
  }
  // feed one frame time in ms; returns 'scale' when this.scale changed, 'lower' when even the floor is too slow, else null
  push(ms) {
    if (this.hold-- > 0) return null;
    const m = Math.min(ms, 60);
    this.avg = this.avg === undefined ? m : this.avg + (m - this.avg) * 0.06;
    if (++this.limitAge > this.retry && this.limit < 1) {
      this.limit = Math.min(1, this.limit + 0.08);
      this.retry = Math.min(this.retry * 2, 60000);
      this.limitAge = 0;
    }
    if (this.avg > 18.6) {
      this.good = 0;
      if (this.scale > FLOOR + 1e-3) {
        this.limit = Math.max(FLOOR, this.scale * 0.95);
        this.limitAge = 0;
        // fall back to the scale known to hold; if that is the one now failing, the scene got heavier, so step down from it
        const known = this.safe && this.safe < this.scale - 1e-3 ? this.safe : 0;
        if (!known) this.safe = 0;
        this.scale = known || Math.max(FLOOR, this.scale * (this.avg > 26 ? 0.78 : 0.88));
        return this.settle('scale');
      }
      if (++this.bottom > 120) return this.settle('lower');
    } else {
      this.bottom = 0;
      if (this.avg < 17.2 && ++this.good > 150) {
        this.safe = Math.max(this.safe, this.scale);
        if (this.scale >= this.limit - 0.02) return null;
        this.scale = Math.min(this.limit, this.scale * 1.08);
        return this.settle('scale');
      }
    }
    return null;
  }
  settle(r) {
    this.hold = 20;
    this.avg = undefined;
    this.good = 0;
    this.bottom = 0;
    return r;
  }
}
