// The recordings: a few long sheets, a table of what is where. A click at the head of every sheet
// tells how late this browser's decoder starts.
import { assets } from '../core/assets.js';

export class Bank {
  constructor() { this.t = {}; this.buf = {}; this.off = {}; this.last = new Map(); this.ready = false; }
  async load(ctx, onStep) {
    this.t = { ...(await assets.json('audio/audio.json')) }; const one = async (key, file, rate) => {
      const u = await assets.bytes(file), ab = u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); let b = null; if (rate) try { b = await new OfflineAudioContext(1, 1, rate).decodeAudioData(ab.slice(0)); } catch { b = null; } if (!b) b = await ctx.decodeAudioData(ab);
      const d = b.getChannelData(0), n = Math.min(d.length, (b.sampleRate * 0.33) | 0); let m = 0, at = 0; for (let i = 0; i < n; i++) { const a = Math.abs(d[i]); if (a > m) { m = a; at = i; } } let e = at; while (e > 1 && Math.abs(d[e - 1]) > m * 0.35) e--; this.off[key] = e / b.sampleRate - 0.1; this.buf[key] = b; onStep && onStep(key);
    };
    await Promise.all([one('near', 'audio/near.mp3'), one('far', 'audio/far.mp3'), one('foley', 'audio/foley.mp3'), one('vox', 'audio/vox.mp3', 24000), one('amb', 'audio/amb.mp3', 24000)]);
    try { if (assets.has('private/voxp.mp3')) { const q = await assets.json('private/audiop.json'); await one('voxp', 'private/voxp.mp3', 24000); Object.assign(this.t, q); } } catch { /* the public build has fewer voices */ }
    this.ready = true;
  }
  // sounds made here: f(t) for t in 0..d seconds
  make(ctx, n, d, f) { const r = 22050, b = ctx.createBuffer(1, Math.ceil(d * r), r), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) { const t = i / r; a[i] = f(t) * Math.min(1, t * 200, (d - t) * 200); } this.buf['#' + n] = b; this.off['#' + n] = 0; (this.t[n] ||= []).push(['#' + n, 0, d]); }
  has(n) { return !!this.t[n]; }
  // a take that is not the one you just heard
  pick(n, i) { const L = this.t[n]; if (!L) return null; if (i === undefined) { const p = this.last.get(n); i = (Math.random() * L.length) | 0; if (L.length > 1 && i === p) i = (i + 1 + ((Math.random() * (L.length - 1)) | 0)) % L.length; this.last.set(n, i); } const [s, at, d] = L[i % L.length]; return { buf: this.buf[s], at: Math.max(0, at + this.off[s]), d }; }
}
