import * as THREE from '../vendor/three.module.min.js';
import { TIERS, LOGC, IMPACT_AZ } from './config.js';
import { Heightfield } from './heightfield.js';
import { makeNoise, loadVolume, loadTex } from './textures.js';
import { Pipeline } from './pipeline.js';
import { Terrain } from './terrain.js';
import { Forest } from './trees.js';
import { GroundCover, Props } from './ground.js';
import { Sky } from './sky.js';
import { Effects } from './fx.js';

const V = value => ({ value }), v2 = () => V(new THREE.Vector2()), v3 = () => V(new THREE.Vector3()), v4 = () => V(new THREE.Vector4()), m4 = () => V(new THREE.Matrix4());
export const SUN = [7.9, 7.05, 5.75];

export class World {
  constructor(renderer, base) { this.r = renderer; this.base = base; }

  // Download and decode once; everything that depends on the quality tier is created in build().
  async load(onBytes, small) {
    const b = this.base, r = this.r, o = { onBytes, max: small ? 512 : 0 }, seq = (p, n, s) => Array.from({ length: n }, (_, i) => `${b}${p}${i}_${s}.webp`);
    this.noise = makeNoise(); const under = fetch(b + 'under.json').then(x => x.json());
    const [hf, vol, gc, gn, bc, bn, pc, pn, lc, ln, uc, un] = await Promise.all([Heightfield.load(b, onBytes), loadVolume(b + 'noise3d.bin', onBytes), loadTex(r, seq('ground', 8, 'c'), { ...o, aniso: 8 }), loadTex(r, seq('ground', 8, 'n'), o), loadTex(r, seq('bark', 3, 'c'), o), loadTex(r, seq('bark', 3, 'n'), o), loadTex(r, seq('prop', 8, 'c'), o), loadTex(r, seq('prop', 8, 'n'), { ...o, max: small ? 256 : 0 }),
    loadTex(r, [b + 'leaves_c.webp'], { array: false, repeat: false, onBytes }), loadTex(r, [b + 'leaves_n.webp'], { array: false, repeat: false, onBytes }), loadTex(r, [b + 'under_c.webp'], { array: false, repeat: false, onBytes }), loadTex(r, [b + 'under_n.webp'], { array: false, repeat: false, onBytes })]);
    this.hf = hf; this.tex = { pc, pn, uc, un }; this.under = await under; const sd = new THREE.Vector3(...hf.info.sun).normalize();
    this.S = {
      uVP: m4(), uCam: v3(), uLogC: V(LOGC), uTime: V(0), uFrame: V(0), tNoise: V(this.noise.tex), tVol: V(vol), uInvR: m4(), uPrevR: m4(), uResI: v2(), tDepth: V(null),
      uT: V(-1e6), uTb: V(26), uD: V(55e3), uImp: v3(), uBurn: V(0), uHeat: V(0), uHits: V(Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 1, -1))), uHitN: V(0), uCraterR: V(27e3), uCraterG: V(0),
      uSunDir: V(sd), uSunCol: v3(), uImpDir: V(new THREE.Vector3(0, 1, 0)), uImpCol: v3(), uAmbS: v3(), uAmbG: v3(), tShadow: V(null), uSM: V([0, 1, 2].map(() => new THREE.Matrix4())), uSC: V([0, 1, 2].map(() => new THREE.Vector4())), uShFor: V(new THREE.Vector2(1, 0)), uShOn: V(1), uHitDir: V(new THREE.Vector3(0, 1, 0)), uHitCol: v3(), tSky: V(null), uAsh: v4(), uFire: V(0), uDay: V(new THREE.Vector3(1, 1, 1)),
      uWind: V(new THREE.Vector2(3.4, 1.1)), uQuake: V(0), uGust: V(0), uP1: v4(), uP2: v4(), uP3: v4(), uCloud: V(1), uCut: V(0), uGlow: v3(), tVolRT: V(null), uAshSky: V(0), uRe: V(0), uAstDir: V(new THREE.Vector3(0, 1, 0)), uAstGlow: V(0), uAstAng: V(0), uSunVis: V(1),
      uAst: v3(), uAstR: V(6000), uAstQ: v4(), uAstV: V(new THREE.Vector3(0, -1, 0)), uEntry: V(0), uAlt: V(1e6), uTrail: V(1), uAstFade: V(1), uMist: v4(), uSmoke: V(0), uHaze: V(0),
      tGC: V(gc), tGN: V(gn), tBC: V(bc), tBN: V(bn), tLC: V(lc), tLN: V(ln), ...hf.uniforms,
    };
    this.forest = await Forest.load(b, this.S, TIERS.high, hf, onBytes); this.forest.scatter();
  }

  async build(tier) {
    const q = this.q = { ...TIERS[tier] }, S = this.S, r = this.r; this.dispose(); this.tier = tier; r.resetState();
    const pipe = this.pipe = new Pipeline(r, S, q), scenes = this.scenes = { main: new THREE.Scene(), shadow: [0, 1, 2].map(() => new THREE.Scene()), fx: new THREE.Scene(), shadowU: pipe.shadowU }; Object.values(scenes).flat().forEach(s => { if (s.isScene) s.matrixWorldAutoUpdate = false; });
    this.terrain = new Terrain(S, q); scenes.main.add(this.terrain.mesh); this.sky = new Sky(S); this.sky.meshes.forEach(m => scenes.main.add(m)); this.forest.q = q; this.forest.build(r, scenes);
    this.cover = new GroundCover(S, q, this.hf, scenes.main, { meta: this.under, c: this.tex.uc, n: this.tex.un }, this.noise); this.props = await Props.load(this.base, S, q, this.hf, { c: this.tex.pc, n: this.tex.pn }, scenes); this.fx = new Effects(S, q, scenes.fx, this.forest, scenes.main); this.detail = 1;
    const ball = new THREE.Sphere(new THREE.Vector3(), 1); [scenes.main, ...scenes.shadow, scenes.fx].forEach(s => s.traverse(o => { if (o.isMesh) { o.geometry.boundingSphere = ball; o.matrixAutoUpdate = false; } })); // culling is ours
  }
  dispose() { if (!this.scenes) return; for (const s of [this.scenes.main, ...this.scenes.shadow, this.scenes.fx]) s.traverse(o => { if (o.isMesh) { if (!o.geometry.attributes.aT) o.geometry.dispose(); o.material.dispose(); } }); this.forest.atlas?.dispose(); this.pipe.dispose(); }

  // compile everything up front so nothing hitches when the asteroid first appears
  async compile() { const cam = this.pipe.cam, all = [this.scenes.main, ...this.scenes.shadow, this.scenes.fx], hid = []; all.forEach(s => s.traverse(o => { if (o.isMesh && !o.visible) { hid.push(o); o.visible = true; } })); for (const s of all) await this.r.compileAsync(s, cam); hid.forEach(o => o.visible = false); }

  setDetail(d) { this.detail = d; this.forest.scaleLod = .7 + .3 * d; for (const L of this.cover.layers) L.geo.setDrawRange(0, Math.floor(L.geo.index.count / 6 * d) * 6); }

  ground(x, z, sim) { let h = this.hf.height(x, z); if (sim?.t > 0) { h += sim.hitDepth(x, z); const d = Math.hypot(x - sim.imp.x, z - sim.imp.z), s = sim.t * sim.D / (sim.Tb * .30) - d; if (s > -900) { const a = Math.min(1, Math.max(0, (s + 900) / 1200)), e = a * a * (3 - 2 * a) * Math.exp(-Math.max(s - 300, 0) / 7000); h += e * 2.6 * Math.sin(s * .0098) + e * .7 * Math.sin(s * .031 + 1.3); }
    const r = d / Math.max(sim.craterR * sim.v.crater, 1); if (r < 3 && Math.hypot(x, z) > 9000) { const g = sim.v.crater, rim = 2900 * g; h = r < 1 ? Math.max(h * r * r - 3400 * g + (rim + 3400 * g) * r * r * r, -3400 * g) : h + rim * Math.pow(r, -3.2); } } return h; }

  uniforms(sim, time, cam) {
    const S = this.S, v = sim.v, run = sim.running, set = (u, a) => S[u].value.set(...a); S.uTime.value = time; S.uT.value = run ? sim.t : -1e6; S.uTb.value = sim.Tb; S.uD.value = sim.D; S.uImp.value.set(sim.imp.x, sim.imp.y, sim.imp.z); S.uBurn.value = sim.burn; S.uHeat.value = v.heat; S.uCraterR.value = sim.craterR; S.uCraterG.value = v.crater;
    const nh = run && sim.t > sim.tE - 8; S.uHitN.value = nh ? 12 : 0; if (nh) for (let i = 0; i < 12; i++) { const h = sim.hits[i]; S.uHits.value[i].set(h.x, h.z, h.r, sim.t - h.t); }
    S.uSunCol.value.set(SUN[0] * v.sunK, SUN[1] * v.sunK ** 1.25, SUN[2] * v.sunK ** 1.6); S.uSunVis.value = v.sunK; set('uImpCol', v.impCol); set('uImpDir', v.impDir); set('uHitDir', v.hitDir); set('uHitCol', v.hitCol); set('uAmbS', v.ambS); set('uDay', v.day); set('uAmbG', v.ambG); S.uAsh.value.set(v.ash[0], v.ash[1], v.ash[2], v.ashW); S.uFire.value = v.fire; S.uHaze.value = v.haze; S.uQuake.value = sim.quake; S.uGust.value = sim.gust;
    set('uP1', v.p1); set('uP2', v.p2); set('uP3', v.p3); S.uCloud.value = v.cloud; S.uCut.value = v.cut; set('uGlow', v.glow); S.uAshSky.value = v.ashSky; S.uRe.value = v.re; S.uSmoke.value = v.smoke; const inF = this.inForest ?? 0; S.uMist.value.set((.00022 + .00190 * inF) * (run && sim.age > 0 ? .3 : 1), this.hf.height(cam.x, cam.z) - 6, 260, 34);
    if (run) { const t = sim.t, e = sim.p.angle * Math.PI / 180; set('uAst', sim.ast); S.uAstR.value = sim.R; S.uAstV.value.set(-sim.u[0], -sim.u[1], -sim.u[2]); const a = t * .035 + 1.1; S.uAstQ.value.set(.36 * Math.sin(a), .80 * Math.sin(a), .48 * Math.sin(a), Math.cos(a)); S.uEntry.value = sim.entry; S.uAlt.value = Math.max(sim.alt, 0); S.uTrail.value = Math.max(sim.R * 3, (118e3 - sim.alt) / Math.sin(e)); S.uAstFade.value = sim.astFade; }
    set('uAstDir', run ? v.impDir : [0, 1, 0]); S.uAstGlow.value = run ? (sim.t < 0 ? sim.entry : Math.exp(-sim.t / 9)) * (1 - Math.min(1, Math.max(0, sim.age + .2))) : 0;
    // one shadowed key light at a time: the sun, or whatever outshines it
    const L = (a, d) => (a.x * .3 + a.y * .6 + a.z * .1) * Math.max(.05, d.y + .15), si = L(S.uSunCol.value, S.uSunDir.value), ii = L(S.uImpCol.value, S.uImpDir.value), imp = this.keyImp ? ii > si * .7 : ii > si * 1.0; if (imp !== this.keyImp) { this.keyImp = imp; this.keyCut = true; } S.uShFor.value.set(imp ? 0 : 1, imp ? 1 : 0); this.pipe.keyDir = imp ? S.uImpDir.value : S.uSunDir.value; const k = Math.max(si, ii); S.uShOn.value = Math.min(1, Math.max(0, (k - .18) / .3));
  }

  frame(sim, player, time, dt, opt) {
    const cam = player.cam, pipe = this.pipe, [w, h] = pipe.css; this.inForest = (this.inForest ?? 0) + (this.hf.mask(cam.x, cam.z, 0) - (this.inForest ?? 0)) * (1 - Math.exp(-dt / 2)); this.uniforms(sim, time, cam);
    const g = this.ground(cam.x, cam.z, sim), high = cam.y - g > 90; pipe.camera(cam, player.quat, player.fov * Math.PI / 180, w / h); if (this.keyCut) { pipe.casc.forEach(c => c.age = 1e9); this.keyCut = false; } pipe.shadowPlan(sim); if (this.S.uShOn.value <= .01) sim.shDirty.fill(false);
    this.sky.update(sim); this.terrain.update(cam, pipe.fr); this.forest.update(cam, pipe.fr, sim); this.props.update(cam, pipe.fr, sim); this.cover.update(cam, pipe.fr, high); this.fx.update(cam, sim, sim.v); pipe.render(sim, this.scenes, dt, opt);
  }
}
