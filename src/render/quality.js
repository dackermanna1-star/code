// Keeps the frame rate steady: watches real frame times and trades resolution first, then expensive effects.
const LEVELS = {
  high: { scale: 1, max: 1920, ao: 1, vol: 1, ssr: 1, bloom: 1 },
  medium: { scale: 0.85, max: 1512, ao: 1, vol: 1, ssr: 1, bloom: 1 },
  low: { scale: 0.66, max: 1100, ao: 0, vol: 0, ssr: 0, bloom: 1 },
};
const AUTO = [
  { s: 1, ...LEVELS.high },
  { ...LEVELS.high, scale: 0.88 },
  { ...LEVELS.medium, scale: 0.77 },
  { ...LEVELS.medium, scale: 0.67, ssr: 0 },
  { ...LEVELS.low, scale: 0.58, vol: 1 },
  { ...LEVELS.low, scale: 0.5 },
];

export class Quality {
  constructor(g) {
    this.g = g;
    this.mode = 'auto';
    this.i = 1;
    this.acc = 0;
    this.n = 0;
    this.slow = 0;
    this.good = 0;
    this.scale = 1;
    this.fps = 60;
    this.box = null;
  }
  set(mode) {
    this.mode = mode;
    this.apply(mode === 'auto' ? AUTO[this.i] : LEVELS[mode] || LEVELS.high);
  }
  apply(l) {
    const w = innerWidth || 1280,
      dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.scale = Math.min(l.scale * dpr, (l.max / w) * Math.max(1, l.scale));
    Object.assign(this.g.pl.opt, { ao: l.ao, vol: l.vol, ssr: l.ssr, bloom: l.bloom });
    this.g.resize();
  }
  frame(dt) {
    if (dt <= 0 || dt > 0.25) return;
    this.acc += dt;
    this.n++;
    if (this.acc < 1) return;
    const ms = (this.acc / this.n) * 1000;
    this.fps = 1000 / ms;
    this.acc = 0;
    this.n = 0;
    this.show();
    if (this.mode !== 'auto' || this.g.manual || document.hidden) return;
    this.wait = Math.max(0, (this.wait || 0) - 1);
    if (ms > 18.6) {
      this.good = 0;
      if (++this.slow >= 2 && !this.wait && this.i < AUTO.length - 1) {
        this.i++;
        this.slow = 0;
        this.wait = 4;
        this.failed = this.i;
        this.apply(AUTO[this.i]);
      }
    } else {
      this.slow = 0;
      if (ms < 17.2 && ++this.good > 25 && this.i > 0 && this.i > (this.failed ?? 0)) {
        this.i--;
        this.good = 0;
        this.wait = 4;
        this.apply(AUTO[this.i]);
      }
    }
  }
  show() {
    if (!this.g.options.fps) {
      this.box?.remove();
      this.box = null;
      return;
    }
    if (!this.box) {
      this.box = document.createElement('div');
      this.box.style.cssText = 'position:absolute;right:12px;top:10px;font-variant-numeric:tabular-nums';
      document.getElementById('ui').append(this.box);
    }
    this.box.textContent = `${this.fps.toFixed(0)} fps, ${this.g.pl.w}×${this.g.pl.h}`;
  }
}
