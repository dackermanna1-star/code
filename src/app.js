// Ties simulation, renderer, particles and audio together. No UI in here.
import { Renderer } from './renderer.js';
import { Game, Kit } from './game.js'; import { picture } from './ghost.js';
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
    const R = this.R, B = this.base; let n = 0; const N = 48 + 13, d = p => p.then(x => (prog(.6 * ++n / N), x)); const seq = [...Array(24).keys()];
    const [A, M, gj, mj, aj, ga, gn, ma, mn, dj, da, dn, tj, ta, tn] = await Promise.all([Promise.all(seq.map(i => d(bmp(`${B}tex/a${i}.webp`)))), Promise.all(seq.map(i => d(bmp(`${B}tex/n${i}.jpg`)))), d(J(B + 'char/girl.json')), d(J(B + 'char/man.json')), d(J(B + 'char/anim.json')), d(bmp(B + 'char/girl_a.webp')), d(bmp(B + 'char/girl_n.webp')), d(bmp(B + 'char/man_a.webp')), d(bmp(B + 'char/man_n.webp')), ...['dog', 'thing'].flatMap(k => [d(J(`${B}char/${k}.json`)), d(bmp(`${B}char/${k}_a.webp`)), d(bmp(`${B}char/${k}_n.webp`))])]);
    R.tAlb = R.imageArray(A, 1024); R.tNrm = R.imageArray(M, 1024); R.tGraf = R.image(atlas()); [...A, ...M].forEach(b => b.close && b.close()); await tick();
    const girl = decodeChar(gj), man = decodeChar(mj), dog = decodeChar(dj), thing = decodeChar(tj); this.who = [{ mesh: R.skinMesh(girl), tA: R.image(ga), tN: R.image(gn), bones: girl.bones.length }, { mesh: R.skinMesh(man), tA: R.image(ma), tN: R.image(mn), bones: man.bones.length }, { mesh: R.skinMesh(dog), tA: R.image(da), tN: R.image(dn), bones: dog.bones.length }, { mesh: R.skinMesh(thing), tA: R.image(ta), tN: R.image(tn), bones: thing.bones.length }];
    const g = this.g = new Game({ girl, man, dog, thing, clips: decodeClips(aj) }); Kit.dry = true; await buildWorld(g, async f => { prog(.6 + .12 * f); await tick(); }); g.finish(); g.kits.forEach(q => q.bufs = null);
    this.chunks = []; this.decals = []; this.pics = new Map(); this.busy = new Map(); this.geoN = new Map(); this.crew(); const i0 = Math.max(0, g.checks[this.opt.cp || 0]?.ch ?? 0); await this.near(i0, f => prog(.72 + .18 * f));
    let k = 0; for (const [name] of Renderer.PROGS) { R.use(name); prog(.9 + .1 * ++k / Renderer.PROGS.length); await tick(); }
    this.fx = new Fx(g); this.sc = { chunks: this.chunks, decals: this.decals, dyn: [], water: [], lights: g.lights, skins: [], ripples: g.ripples, fx: this.fx.a, fxN: 0, fade: g.fade, cut: true }; return this;
  }
  // a second pair of hands that builds chapters while the game runs; without one the game does it itself, in one breath
  crew() { if (this.opt.solo) return; try { const w = new Worker(new URL('./ghostwork.js', import.meta.url), { type: 'module' }); w.onmessage = e => { const d = e.data; if (d.up) { this.hand = w; return; } const r = this.busy.get(d.i); this.busy.delete(d.i); if (r) r(d.q || picture(d.i)); }; w.onerror = () => { this.hand = null; for (const [i, r] of [...this.busy]) { this.busy.delete(i); r(picture(i)); } }; } catch { this.hand = null; } }
  async pic(i) { if (this.pics.has(i)) return; this.pics.set(i, null); await tick(); const q = this.hand ? await new Promise(r => { this.busy.set(i, r); this.hand.postMessage(i); }) : picture(i); if (!this.pics.has(i)) return; const R = this.R, o = { c: [], d: [] }, my = this.turn = (this.turn || 0) + 1; this.pics.my = this.pics.my || {}; this.pics.my[i] = my; let mb = 0; for (const m of q) { const x = { ...R.mesh(m), wet: m.wet, noShadow: m.stream === 'a', two: m.stream === 'f', ch: i }; (m.stream === 'd' ? o.d : o.c).push(x);
    // a chapter she is not in yet goes to the card a little per frame, so that nothing stutters
    if (i !== this.at && (mb += m.v.byteLength + m.i.byteLength) > 2.5e6) { mb = 0; await new Promise(r => setTimeout(r, 12)); if (this.pics.my[i] !== my || !this.pics.has(i) || this.pics.get(i)) { for (const y of [...o.c, ...o.d]) R.free(y); return; } } } this.pics.set(i, o); this.gather(); }
  // things that move keep their shapes in memory and only lend them to the graphics card near her
  things(i, on) { const g = this.g, L = [...g.dyn, ...g.surf].filter(d => (d.ch ?? 0) === i); for (const d of L) { const q = d.geo; let m = this.geoN.get(q); if (on) { if (d.mesh) continue; if (!m) { m = this.R.mesh(q); m.use = 0; this.geoN.set(q, m); } m.use++; d.mesh = m; d.two = q.two; } else if (d.mesh) { m = d.mesh; d.mesh = null; if (--m.use <= 0) { this.R.free(m); this.geoN.delete(q); } } } }
  gather() { this.chunks.length = 0; this.decals.length = 0; const s = this.solo = this.g.solo; /* a picture so wide that the neighbours would show */ for (const [i, o] of this.pics) if (o && (s === undefined || i === s) && !(this.bare = this.g.bare)) { this.chunks.push(...o.c); this.decals.push(...o.d); } }
  // everything within one chapter of i is on the card, everything else is not
  async near(i, prog) { this.at = i; const n = this.g.chap.length, want = [i, i + 1, i - 1].filter(k => k >= 0 && k < n); for (const k of [...this.pics.keys()]) if (!want.includes(k)) { const o = this.pics.get(k); this.pics.delete(k); if (o) for (const m of [...o.c, ...o.d]) this.R.free(m); this.things(k, false); } this.gather(); let f = 0; for (const k of want) this.things(k, true); for (const k of want) { await this.pic(k); prog && prog(++f / want.length); } }
  ready(i) { return !!this.pics.get(i); }
  step(dt, I) { const g = this.g, c = g.ci = g.chapAt(g.player.x); /* the picture is asked for by this one number, or a far jump would make step and draw send for two chapters in turn */ if (c !== this.at) this.near(c); if (!this.ready(c)) return; /* the world waits until there is something to see */ g.update(dt, I); }
  draw(dt) {
    const g = this.g, R = this.R, sc = this.sc, ci = g.ci || 0, near = o => o.mesh && Math.abs((o.ch ?? 0) - ci) < 2 && (g.solo === undefined || (o.ch ?? 0) === g.solo); if (ci !== this.at) this.near(ci); if (this.solo !== g.solo || !this.bare !== !g.bare) this.gather(); sc.dyn = g.dyn.filter(near); sc.water = g.surf.filter(near); sc.lights = g.lit(); sc.env = g.flash > .004 ? lit(g.env, g.flash) : g.env; sc.cam = g.cam; sc.fade = this.ready(ci) ? g.fade : [0, 0, 0, 1]; { const P = g.player; sc.feet = [P.x, P.y, P.z || 0, P.st === 'ground' || P.st === 'push' ? 1 : .25]; } sc.lay = g.lay; if (g.cut) { sc.cut = true; g.cut = false; }
    sc.skins = g.skins.map((s, i) => { const w = this.who[s.who]; R.setBones(i, s.M); return { mesh: w.mesh, row: i, bones: w.bones, tA: w.tA, tN: w.tN, c: s.c, tint: s.tint, sk: s.sk }; }); sc.fxN = this.fx.update(dt, g.t, g.cam, g.env, this.opt.fx ?? 1); sc.fxR = this.fx.nR; R.render(sc, g.t, dt);
  }
}
