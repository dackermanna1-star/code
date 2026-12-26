// Ties simulation, renderer, particles and audio together. No UI in here.
import { Renderer } from './renderer.js';
import { Game } from './game.js';
import { decodeChar, decodeClips } from './rig.js';
import { Fx } from './fx.js';
import { atlas } from './atlas.js';
import { buildWorld } from './levels/index.js';
const J = async u => (await fetch(u)).json(), bmp = async u => createImageBitmap(await (await fetch(u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), tick = () => new Promise(r => setTimeout(r, 0));
// a sky with lightning behind it: the air and everything open to it brighten, the lamps do not
const lit = (E, f) => { const m = (c, k) => c.map((x, i) => x * (1 + f * k * (.92 + i * .08))); return { ...E, fogA: m(E.fogA, .9), fogB: m(E.fogB, 1.5), ambLo: m(E.ambLo, .7), ambHi: m(E.ambHi, 1.3) }; };
export class App {
  constructor(canvas, opt = {}) { this.R = new Renderer(canvas, opt); this.opt = opt; this.base = opt.base || './assets/'; }
  async load(prog = () => { }) {
    const R = this.R, B = this.base; let n = 0; const N = 32 + 13, d = p => p.then(x => (prog(.6 * ++n / N), x)); const seq = [...Array(16).keys()];
    const [A, M, gj, mj, aj, ga, gn, ma, mn, dj, da, dn, tj, ta, tn] = await Promise.all([Promise.all(seq.map(i => d(bmp(`${B}tex/a${i}.webp`)))), Promise.all(seq.map(i => d(bmp(`${B}tex/n${i}.jpg`)))), d(J(B + 'char/girl.json')), d(J(B + 'char/man.json')), d(J(B + 'char/anim.json')), d(bmp(B + 'char/girl_a.webp')), d(bmp(B + 'char/girl_n.webp')), d(bmp(B + 'char/man_a.webp')), d(bmp(B + 'char/man_n.webp')), ...['dog', 'thing'].flatMap(k => [d(J(`${B}char/${k}.json`)), d(bmp(`${B}char/${k}_a.webp`)), d(bmp(`${B}char/${k}_n.webp`))])]);
    R.tAlb = R.imageArray(A, 1024); R.tNrm = R.imageArray(M, 1024); R.tGraf = R.image(atlas()); [...A, ...M].forEach(b => b.close && b.close()); await tick();
    const girl = decodeChar(gj), man = decodeChar(mj), dog = decodeChar(dj), thing = decodeChar(tj); this.who = [{ mesh: R.skinMesh(girl), tA: R.image(ga), tN: R.image(gn), bones: girl.bones.length }, { mesh: R.skinMesh(man), tA: R.image(ma), tN: R.image(mn), bones: man.bones.length }, { mesh: R.skinMesh(dog), tA: R.image(da), tN: R.image(dn), bones: dog.bones.length }, { mesh: R.skinMesh(thing), tA: R.image(ta), tN: R.image(tn), bones: thing.bones.length }];
    const g = this.g = new Game({ girl, man, dog, thing, clips: decodeClips(aj) }); await buildWorld(g, async f => { prog(.6 + .22 * f); await tick(); }); g.finish();
    this.chunks = []; this.decals = []; const L = g.kits.length; for (let i = 0; i < L; i++) { for (const q of g.kits[i].geos()) { const m = { ...R.mesh(q), wet: q.wet, noShadow: q.stream === 'a', ch: i }; (q.stream === 'd' ? this.decals : this.chunks).push(m); } g.kits[i].bufs = null; prog(.82 + .08 * i / L); await tick(); }
    const cache = new Map(), me = q => { let m = cache.get(q); if (!m) cache.set(q, m = R.mesh(q)); return m; }; for (const x of g.dyn) x.mesh = me(x.geo); for (const w of g.surf) w.mesh = me(w.geo);
    let k = 0; for (const [name] of Renderer.PROGS) { R.use(name); prog(.9 + .1 * ++k / Renderer.PROGS.length); await tick(); }
    this.fx = new Fx(g); this.sc = { chunks: this.chunks, decals: this.decals, dyn: [], water: [], lights: g.lights, skins: [], ripples: g.ripples, fx: this.fx.a, fxN: 0, fade: g.fade, cut: true }; return this;
  }
  step(dt, I) { this.g.update(dt, I); }
  draw(dt) {
    const g = this.g, R = this.R, sc = this.sc, ci = g.ci || 0, near = o => Math.abs(o.ch - ci) < 2; sc.dyn = g.dyn.filter(near); sc.water = g.surf; sc.env = g.flash > .004 ? lit(g.env, g.flash) : g.env; sc.cam = g.cam; sc.fade = g.fade; if (g.cut) { sc.cut = true; g.cut = false; }
    sc.skins = g.skins.map((s, i) => { const w = this.who[s.who]; R.setBones(i, s.M); return { mesh: w.mesh, row: i, bones: w.bones, tA: w.tA, tN: w.tN, c: s.c, tint: s.tint, sk: s.sk }; }); sc.fxN = this.fx.update(dt, g.t, g.cam, g.env, this.opt.fx ?? 1); sc.fxR = this.fx.nR; R.render(sc, g.t, dt);
  }
}
