import * as T from '../vendor/three.module.js';
const flipOK = (async () => { try { const c = document.createElement('canvas'); c.width = 1; c.height = 2; const g = c.getContext('2d'); g.fillStyle = '#f00'; g.fillRect(0, 0, 1, 1); g.fillStyle = '#00f'; g.fillRect(0, 1, 1, 1); const b = await createImageBitmap(c, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); const d = document.createElement('canvas').getContext('2d'); d.drawImage(b, 0, 0); return d.getImageData(0, 0, 1, 1).data[2] > 200; } catch { return false; } })();
export class Loader {
  constructor(onProgress) { this.total = 0; this.done = 0; this.cb = onProgress; this.q = []; this.live = 0; }
  _run(job) { return new Promise((ok, no) => { this.q.push(() => job().then(ok, no)); this._pump(); }); }
  _pump() { while (this.live < 10 && this.q.length) { this.live++; this.q.shift()().finally(() => { this.live--; this._pump(); }); } }
  add(kb) { this.total += kb; }
  tick(kb, what) { this.done += kb; this.cb?.(this.done / Math.max(this.total, 1), what); }
  async blob(url) { for (let i = 0; ; i++) { try { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return await r.blob(); } catch (e) { if (i > 2) throw e; await new Promise(r => setTimeout(r, 300 * (i + 1))); } } }
  image(url, kb = 1, max = 0, what = 'textures') {
    this.add(kb); return this._run(async () => {
      const b = await this.blob(url), flip = await flipOK; let im;
      if (flip) { im = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (max && im.width > max) { const k = max / im.width, s = await createImageBitmap(im, { resizeWidth: max, resizeHeight: Math.max(1, Math.round(im.height * k)), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); im.close(); im = s; } }
      else { im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); im.needsFlip = true; }
      this.tick(kb, what); return im; });
  }
  pixels(url, kb = 1) { this.add(kb); return this._run(async () => { const b = await this.blob(url); let im; try { im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); } const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); this.tick(kb, 'light'); return g.getImageData(0, 0, c.width, c.height).data; }); }
  json(url) { this.add(40); return this._run(async () => { const r = JSON.parse(await (await this.blob(url)).text()); this.tick(40, 'plans'); return r; }); }
  gz(url, kb) { this.add(kb); return this._run(async () => { const b = await this.blob(url); const h = new Uint8Array(await b.slice(0, 2).arrayBuffer()); const r = h[0] === 0x1f && h[1] === 0x8b ? await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : await b.arrayBuffer(); this.tick(kb, 'geometry'); return r; }); }
}
export class Textures {
  constructor(loader, man, base, renderer, q) { this.L = loader; this.man = man; this.base = base; this.r = renderer; this.q = q; this.m = {}; this.aniso = Math.min(q.aniso, renderer.capabilities.getMaxAnisotropy()); this.bytes = 0; }
  tex(im, { srgb, repeat = true, mips = true } = {}) { const t = new T.Texture(im); t.flipY = !!im.needsFlip; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.generateMipmaps = mips; t.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter; t.anisotropy = mips ? this.aniso : 1; t.premultiplyAlpha = false; t.needsUpdate = true; this.bytes += im.width * im.height * 4 * (mips ? 1.33 : 1); return t; }
  async loadAll() {
    const jobs = [], q = this.q, up = [];
    for (const n in this.man) {
      const [d, nn, kb] = this.man[n], data = n[0] === '#', atlas = ['print', 'products', 'foliage'].includes(n), prop = n.startsWith('p_'); const max = atlas ? q.atlas : (prop ? q.prop : (data ? q.data : q.tile));
      jobs.push((async () => { const im = await this.L.image(`${this.base}/${d}`, nn ? kb * .5 : kb, max); this.m[n] = this.m[n] || {}; this.m[n].d = this.tex(im, { srgb: !data, repeat: !atlas && !/splat|macro/.test(n) }); if (n === 'chain' || n === 'foliage') this.m[n].d.anisotropy = 4; up.push(this.m[n].d); })());
      if (nn) jobs.push((async () => { const im = await this.L.image(`${this.base}/${nn}`, kb * .5, prop ? q.propN : q.tileN); this.m[n] = this.m[n] || {}; this.m[n].n = this.tex(im, { srgb: false }); up.push(this.m[n].n); })());
    }
    const lay = async k => { const s = q.ground, ims = await Promise.all([0, 1, 2, 3, 4, 5].map(i => this.L.image(`${this.base}/g${i}_${k}.jpg`, 400, s))); const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d', { willReadFrequently: true }), buf = new Uint8Array(s * s * 4 * 6); ims.forEach((im, i) => { g.save(); if (im.needsFlip) { g.translate(0, s); g.scale(1, -1); } g.drawImage(im, 0, 0, s, s); g.restore(); buf.set(g.getImageData(0, 0, s, s).data, i * s * s * 4); im.close?.(); }); const t = new T.DataArrayTexture(buf, s, s, 6); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.colorSpace = k === 'd' ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = this.aniso; t.needsUpdate = true; this.bytes += s * s * 32; return t; };
    this.ground = {}; jobs.push(lay('d').then(t => this.ground.d = t), lay('n').then(t => this.ground.n = t)); await Promise.all(jobs); this.uploads = up;
  }
  get(n) { return (this.m['#' + n] || this.m[n]).d; }
  pair(n) { return this.m[n]; }
}
