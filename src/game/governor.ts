import type { Preset } from './settings';

/** Longest frame that still counts as smooth, ms. */
const TARGET = 1000 / 60;

/** GPU time per frame where the browser offers timer queries, else null. */
export class GpuTimer {
  private readonly ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private readonly open: WebGLQuery[] = [];
  private active: WebGLQuery | null = null;
  ms: number | null = null;
  constructor(private readonly gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.ext;
  }
  begin(): void {
    const { gl, ext } = this;
    if (!ext || this.open.length > 3) return;
    this.active = gl.createQuery();
    if (this.active) gl.beginQuery(ext.TIME_ELAPSED_EXT, this.active);
  }
  end(): void {
    const { gl, ext } = this;
    if (!ext) return;
    if (this.active) {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      this.open.push(this.active);
      this.active = null;
    }
    while (this.open.length && gl.getQueryParameter(this.open[0]!, gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.open.shift()!,
        t = Number(gl.getQueryParameter(q, gl.QUERY_RESULT)) / 1e6;
      gl.deleteQuery(q);
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && t > 0 && t < 500)
        this.ms = this.ms === null ? t : this.ms + (t - this.ms) * 0.12;
    }
  }
}

/**
 * Keeps the picture smooth. Resolution reacts first because it is the cheapest thing to
 * give up; particle and simulation budgets follow when it is not enough, and come back last.
 */
export class Governor {
  /** Internal resolution relative to the output, and share of effects to emit. */
  scale: number;
  fx = 1;
  enabled = true;
  /** Smoothed frame time and share of frames that came late. */
  frame = TARGET;
  late = 0;
  cpu = 5;
  private calm = 0;
  private since = 0;
  private skip = 40;
  constructor(private readonly p: Preset) {
    this.scale = p.maxScale;
  }
  /** Ignore the next frames, for example after a pause or a load. */
  forgive(frames = 30): void {
    this.skip = Math.max(this.skip, frames);
    this.late = 0;
    this.frame = TARGET;
    this.calm = 0;
  }

  /** `interval`: time since the last frame, `cpu`: main-thread work in it, `gpu`: measured GPU time. Returns true when the resolution changed. */
  update(interval: number, cpu: number, gpu: number | null): boolean {
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    const x = Math.min(interval, 120);
    this.frame += (x - this.frame) * 0.08;
    this.late += ((x > TARGET * 1.28 ? 1 : 0) - this.late) * 0.06;
    this.cpu += (cpu - this.cpu) * 0.08;
    this.since += x;
    if (!this.enabled) {
      const was = this.scale;
      this.scale = this.p.maxScale;
      this.fx = 1;
      return was !== this.scale;
    }
    if (this.since < 260) return false;
    const { minScale: lo, maxScale: hi } = this.p,
      load = gpu !== null ? gpu / TARGET : null,
      slow = this.late > 0.3 || this.frame > TARGET * 1.16,
      was = this.scale;
    if (slow) {
      this.calm = 0;
      const cpuBound = this.cpu > TARGET * 0.82,
        over = Math.min(1.6, load ?? this.frame / TARGET);
      if (!cpuBound && this.scale > lo)
        this.scale = Math.max(lo, this.scale * Math.max(0.86, 1 / Math.sqrt(Math.max(1.04, over))));
      else this.fx = Math.max(0.3, this.fx * 0.85);
      this.late *= 0.5;
      this.since = 0;
    } else if (this.late < 0.06 && (load === null || load < 0.8)) {
      // Without a timer the only way to find headroom is to try, so try rarely.
      this.calm += this.since;
      this.since = 0;
      const wait = load !== null ? (load < 0.62 ? 500 : 1500) : 4000;
      if (this.calm > wait) {
        this.calm = 0;
        if (this.fx < 1) this.fx = Math.min(1, this.fx + 0.12);
        else if (this.scale < hi) this.scale = Math.min(hi, this.scale * (load !== null && load < 0.62 ? 1.07 : 1.035));
      }
    } else this.since = 0;
    return Math.abs(was - this.scale) > 1e-4;
  }
}
