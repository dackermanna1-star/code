// Turns level data into something to see, light, hear and bump into.
import * as THREE from 'three';
import { assets } from '../core/assets.js';
import { V } from '../render/pass.js';
import { surface, Boxes, shared } from '../render/surface.js';
import { Voxels } from '../render/voxels.js';
import { Lights } from '../render/lights.js';
import { GI } from '../render/gi.js';
import { THEMES, avg } from './themes.js';
import { genLobby } from './gen_lobby.js';
import { T } from './level.js';
import { PROPS, propGeo, propMat } from './props.js';
import { PropField } from './propfield.js';
import { Physics, LAYER } from '../physics/jolt.js';
import { Nav } from './nav.js';
import { Walls } from './walls.js';
import { planExit } from './door.js';

const GENS = { lobby: genLobby };

export class World {
  constructor(renderer) { this.R = renderer; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; renderer.scene.add(this.group); this.phys = new Physics(); this.props = new PropField(this, this.phys); this.walls_ = new Walls(this); }
  // generator: yields [progress 0..1, message]
  *load(themeId, seed) {
    this.clear(); const th = this.theme = THEMES[themeId]; yield [0.02, 'drawing the floor plan']; const L = this.level = GENS[th.gen](th, seed); planExit(L);
    yield [0.08, 'raising walls']; this.voxelise(); this.architecture(); this.walls_.build(); this.bodies(); yield [0.14, 'moving the furniture in'];
    yield [0.2, 'wiring the lamps']; for (const f of L.fixtures) { f.power = f.power || th.lamp.power; f.tint = f.tint || th.lamp.tint; } this.lights = new Lights(L, L.fixtures); for (const p of this.lights.bake()) yield [0.2 + p * 0.35, 'wiring the lamps']; this.lights.update(0.1); this.lamps(); this.furnish();
    this.gi = new GI(L, this.vox, this.lights, { rays: this.R.preset.rays, perFrame: this.R.preset.gi }); this.R.setLevel({ level: L, vox: this.vox, lights: this.lights, gi: this.gi, fog: th.fog }); this.R.expoRange = th.expo; this.R.pPost.u.uGrade.value.set(...th.grade);
    for (const p of this.gi.converge(this.R.gl, this.rounds || 24)) yield [0.55 + p * 0.45, 'letting the light settle'];
  }
  mesh(m) { m.matrixAutoUpdate = false; this.group.add(m); return m; }
  mat(def, o = {}) {
    const m = surface({ name: def.tex, tint: def.tint, tile: def.tile, rough: def.rough, bump: def.bump, metal: def.metal, grime: def.grime, sss: def.matte || 0, flat: def.flat, avg: avg(def.tex), ...o, defines: { ARCH: 1, ...(o.defines || {}) } });
    m.uniforms.uMasks = shared.uMasks; const p = assets.material(def.tex).then(({ a, n }) => { m.uniforms.uMap.value = a; m.uniforms.uNra.value = n; }); this.pending.push(p); return m;
  }
  voxelise() {
    const L = this.level, th = this.theme, v = this.vox = new Voxels(L.W, L.D, L.H); const base = th.base ? avg(th.base.tex, th.base.tint) : null;
    for (const o of L.boxes) { const b = o.b; v.box(b[0], b[1], b[2], b[3], b[4], b[5], o.col || th.wallCol); } void base;
    // furniture big enough to matter for bounce light and reflections
    for (const p of L.props) { const d = PROPS[p.type]; if (!d) continue; const sx = d.max[0] - d.min[0], sy = d.max[1] - d.min[1], sz = d.max[2] - d.min[2]; if (Math.min(sx, sz) < 0.28 || sy < 0.38 || p.tipped) continue; const col = d.parts[0].col; p.vox = []; for (const b of d.boxes) v.obb(p, b, col, p.vox); }
    v.finish();
  }
  bodies() { const L = this.level, P = this.phys; P.clear(); const m = 3; P.staticBox([-m, -1, -m, L.W + m, 0, L.D + m], { surf: L.theme.step || 'carpet' }); P.staticBox([-m, L.H, -m, L.W + m, L.H + 1, L.D + m], { surf: 'ceiling' }); for (const o of L.boxes) o.body = P.staticBox(o.b, o, 'concrete'); }
  furnish() {
    const L = this.level, F = this.props; this.nav = new Nav(L); F.reserve(L.props); for (const p of L.props) { const q = F.spawn(p.type, p.x, p.y, p.z, p.yaw, p); if (!q) continue; p.ref = q; const d = q.def, h = d.max[1] - d.min[1]; if (p.y < 0.4 && h > 0.34 && (d.m > 12 || d.fix) && !p.tipped) { q.nav = [p.x, p.z, (d.max[0] - d.min[0]) / 2, (d.max[2] - d.min[2]) / 2, p.yaw]; this.nav.prop(...q.nav, 1); } }
    this.pending.push(...[...F.batches.values()].flatMap((b) => b.meshes.map((m) => m.material.ready)));
  }
  // furniture left its place: light, rays and paths stop seeing it there
  propLeft(p) { if (p.o && p.o.vox) { const v = this.vox; for (const q of p.o.vox) if (v.data[q * 4 + 3] === 0) v.data[q * 4 + 3] = 1; v.touch(p.z - 2, p.z + 2); p.o.vox = null; if (this.gi) this.gi.boost = Math.max(this.gi.boost, 0.6); } if (p.nav) { this.nav.prop(...p.nav, -1); p.nav = null; } }
  propRested(p) { if (!p.alive || p.y > 0.6 || p.def.m < 12 || !this.nav) return; const up = 1 - 2 * (p.qx * p.qx + p.qz * p.qz), yaw = Math.atan2(2 * (p.qw * p.qy + p.qx * p.qz), 1 - 2 * (p.qx * p.qx + p.qy * p.qy)); const d = p.def; p.nav = up > 0.8 ? [p.x, p.z, (d.max[0] - d.min[0]) / 2, (d.max[2] - d.min[2]) / 2, yaw] : [p.x, p.z, p.r * 0.7, p.r * 0.7, 0]; this.nav.prop(...p.nav, 1); }
  architecture() {
    const L = this.level, th = this.theme; this.pending = this.pending || []; if (!shared.uMasks.value) this.pending.push(assets.tex('tex/masks.webp', { linear: true }).then((t) => { shared.uMasks.value = t; }));
    this.mWall = this.mat(th.wall); this.walls = new Boxes(this.mWall); for (const o of L.boxes) if (o.mat === 'wall') o.inst = this.walls.addAABB(o.b, 0.5); this.mesh(this.walls.build());
    if (th.base) { const m = this.mat(th.base), B = new Boxes(m, { bevel: 0.006 }), d = th.base.d; for (const o of L.boxes) { if (o.mat !== 'wall' || o.b[1] > 0.01) continue; const b = o.b; o.base = B.addAABB([b[0] - d, 0, b[2] - d, b[3] + d, th.base.h, b[5] + d], 0.5); } this.base = B; this.mesh(B.build()); }
    // floor and ceiling: single planes, everything else is in the material
    const plane = (y, up, mat) => { const g = new THREE.BufferGeometry(), W = L.W, D = L.D; g.setAttribute('position', new THREE.Float32BufferAttribute([0, y, 0, W, y, 0, W, y, D, 0, y, D], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, up, 0, 0, up, 0, 0, up, 0, 0, up, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex(up > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return this.mesh(m); };
    this.mFloor = this.mat(th.floor, { defines: th.floor.wet ? { FLOORWET: 1 } : {} }); this.floor = plane(0, 1, this.mFloor);
    if (th.ceil.drop) { const n = this.tilesX = Math.ceil(L.W / 0.6), k = this.tilesZ = Math.ceil(L.D / 0.6); this.tileMask = new Uint8Array(n * k); const t = this.tileTex = new THREE.DataTexture(this.tileMask, n, k, THREE.RedFormat, THREE.UnsignedByteType); t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; this.mCeil = this.mat(th.ceil, { uniforms: { uTiles: V(t) }, code: { fdecl: 'uniform sampler2D uTiles;', fuv: 'if (texelFetch(uTiles, ivec2(vP.xz / 0.6), 0).r > 0.5) discard;' } }); }
    else this.mCeil = this.mat(th.ceil); this.ceil = plane(L.H, -1, this.mCeil); if (th.ceil.drop) plane(L.H + 0.45, -1, this.mat({ tex: 'concrete_rough', tile: 2, tint: [0.32, 0.30, 0.28], rough: [0.2, 0.8] }));
  }
  lampAt(x, z) { const l = this.lights, i = Math.floor(x / 0.2), k = Math.floor(z / 0.2); return i < 0 || k < 0 || i >= l.mapW || k >= l.mapH ? -1 : l.lampMap[k * l.mapW + i] - 1; }
  dropTile(i, k) { if (!this.tileMask || i < 0 || k < 0 || i >= this.tilesX || k >= this.tilesZ || this.lampAt((i + 0.5) * 0.6, (k + 0.5) * 0.6) >= 0) return false; const q = k * this.tilesX + i; if (this.tileMask[q] || !this.level.free((i + 0.5) * 0.6, (k + 0.5) * 0.6, 0.02)) return false; this.tileMask[q] = 255; this.tileTex.needsUpdate = true; return true; }
  lamps() {
    const L = this.level, D = new Boxes(surface({ name: 'lamp', defines: { LAMP: 1 }, tint: [1, 1, 1] }), { data: true }), F = new Boxes(surface({ name: 'lamp-frame', defines: { ARCH: 1 }, tint: [0.62, 0.61, 0.57], rough: [0, 0.45] }), { bevel: 0.003 });
    this.lights.list.forEach((l, i) => { if (l.type !== 'panel') return; const y = L.H, w = 0.028; D.add(l.x, y - 0.006, l.z, 0, l.hx - w, 0.004, l.hz - w, 0, [i, l.hx - w, l.hz - w, 0]); for (const s of [-1, 1]) { F.add(l.x + s * (l.hx - w / 2), y - 0.008, l.z, 0, w / 2, 0.012, l.hz); F.add(l.x, y - 0.008, l.z + s * (l.hz - w / 2), 0, l.hx - w, 0.012, w / 2); } });
    if (D.items.length) { this.diffusers = D; this.mesh(D.build()); this.mesh(F.build()); }
  }
  async ready() { await Promise.all(this.pending || []); this.pending = []; }
  update(dt) { this.lights && this.lights.update(dt); this.walls_.update(); }
  step(dt) { this.phys.step(dt); const ev = this.phys.drain(); this.props.scan(ev); this.props.step(); return ev; }
  clear() {
    this.props.clear(); this.phys.clear();
    for (const c of [...this.group.children]) { this.group.remove(c); c.geometry && c.geometry.dispose(); if (c.material && c.material.dispose) c.material.dispose(); }
    this.vox && this.vox.dispose(); this.lights && this.lights.dispose(); this.gi && this.gi.dispose(); this.vox = this.lights = this.gi = null; this.R.shadows.reset(); this.pending = [];
  }
}
export { T };
