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
import { genHotel } from './gen_hotel.js';
import { genOffice } from './gen_office.js';
import { genPool } from './gen_pool.js';
import { genPipes } from './gen_pipes.js';
import { genWarehouse } from './gen_warehouse.js';
import { T } from './level.js';
import { PROPS, propGeo, propMat } from './props.js';
import { PropField } from './propfield.js';
import { Physics, LAYER } from '../physics/jolt.js';
import { Nav } from './nav.js';
import { Walls } from './walls.js';
import { Glass } from './glass.js';
import { Water } from './water.js';
import { Geo } from './kit.js';
import { planExit } from './door.js';
import { Doors } from './doors.js';
import { signs } from './signs.js';
import { Sight, cellsOf } from './sight.js';
import './gear.js';
import './stock.js';
import './plant.js';

export const GENS = { lobby: genLobby, hotel: genHotel, office: genOffice, warehouse: genWarehouse, pipes: genPipes, pool: genPool };
// panelling on the lower part of a wall: stiles and rails with raised fields between them
const PAPER_DECL = 'uniform sampler2D uPaper; uniform vec4 uPaperS; ', PAPER = '{ vec4 zp = texelFetch(uPaper, ivec2(clamp((vP.xz + Ng.xz * 0.4) / uPaperS.x, vec2(0.0), uPaperS.yz - 1.0)), 0); alb = mix(alb, zp.rgb * zp.rgb * (lum(alb) * uPaperS.w), zp.a); } ';
const DADO_DECL = 'uniform sampler2D uMap2, uNra2; uniform vec4 uDado, uDadoR; uniform vec3 uDadoT; float gDado = 1.0; ', BARE = 'if (zp.a > 0.97) gDado = 0.0; } ';
const DADO = `{ vec2 q2 = uv * uTile; vec4 a2 = texture(uMap2, q2 / uDado.y), t2 = texture(uNra2, q2 / uDado.y); if (abs(Ng.y) < 0.5 && vP.y < uDado.x * gDado) {
  float pw = uDado.z, ln = floor(dot(abs(Ng), vP) * 5.0 + 0.5) * 3.7, k = floor(q2.x / pw), u = (q2.x / pw - k - 0.5) * pw, dirt = texture(uMasks, vec2(q2.x + ln, vP.y) / 1.7).g; vec2 hs = vec2(pw * 0.5 - 0.055, (uDado.x - 0.33) * 0.5), c = vec2(u, vP.y - 0.19 - hs.y), d2 = abs(c) - hs; float d = max(d2.x, d2.y);
  alb = toLin(a2.rgb) * uDadoT * (0.86 + 0.26 * hash12(vec2(k, ln))); rough = clamp(t2.z * uDadoR.x + uDadoR.y, 0.04, 1.0); ao = t2.w; metal = 0.0; sss = 0.0; nx = (t2.xy * 2.0 - 1.0) * uDadoR.z;
  if (uDado.w > 0.5) { float gr = 1.0 - smoothstep(0.0, 0.005, abs(d)), bv = smoothstep(0.001, 0.005, -d) * (1.0 - smoothstep(0.032, 0.037, -d)), ov = smoothstep(0.0, 0.003, d) * (1.0 - smoothstep(0.009, 0.013, d)); vec2 dr = d2.x > d2.y ? vec2(sign(c.x), 0.0) : vec2(0.0, sign(c.y)); nx += dr * (bv * 0.42 - ov * 0.5); ao *= 1.0 - 0.55 * gr; alb *= 1.0 - 0.5 * gr; float st = smoothstep(0.0, 0.0025, abs(abs(u) - pw * 0.5 + 0.0)); alb *= mix(0.55, 1.0, d > 0.02 ? st : 1.0); }
  alb *= 1.0 - 0.35 * dirt * smoothstep(0.5, 0.0, vP.y); alb = mix(alb, alb * 1.6 + 0.02, smoothstep(0.62, 0.8, texture(uMasks, q2 / 0.83 + 0.3).r) * 0.25); rough = mix(rough, 0.75, 0.5 * dirt); alb *= mix(0.72, 1.0, smoothstep(0.0, 0.16, vP.y)); } }
`;

export class World {
  constructor(renderer) { this.R = renderer; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; renderer.scene.add(this.group); this.phys = new Physics(); this.props = new PropField(this, this.phys); this.walls_ = new Walls(this); this.glass = new Glass(this); this.water = new Water(this); }
  // generator: yields [progress 0..1, message]
  *load(themeId, seed) {
    this.clear(); const th = this.theme = THEMES[themeId]; yield [0.02, 'drawing the floor plan']; const L = this.level = GENS[th.gen](th, seed); planExit(L); Doors.plan(L); this.sight = new Sight(L); this.chunks = [];
    yield [0.08, 'raising walls']; this.water.build(); this.voxelise(); this.architecture(); this.walls_.build(); this.glass.build(); this.bodies(); yield [0.14, 'moving the furniture in'];
    yield [0.2, 'wiring the lamps']; for (const f of L.fixtures) { f.power = f.power || th.lamp.power; f.tint = f.tint || th.lamp.tint; } this.lights = new Lights(L, L.fixtures); for (const p of this.lights.bake()) yield [0.2 + p * 0.35, 'wiring the lamps']; this.lights.update(0.1); this.lamps(); this.furnish(); this.casters();
    this.gi = new GI(L, this.vox, this.lights, { rays: this.R.preset.rays, perFrame: this.R.preset.gi }); this.R.setLevel({ level: L, vox: this.vox, lights: this.lights, gi: this.gi, fog: th.fog }); this.R.expoRange = th.expo; this.R.pPost.u.uGrade.value.set(...th.grade);
    for (const p of this.gi.converge(this.R.gl, this.rounds || 24)) yield [0.55 + p * 0.45, 'letting the light settle'];
  }
  mesh(m) { m.matrixAutoUpdate = false; this.group.add(m); return m; }
  // def: see themes.js. mesh: true for shapes that bring their own texture coordinates (in metres)
  mat(def, o = {}) {
    const code = { ...(o.code || {}) }, uni = { ...(o.uniforms || {}) }; if (def.dado && !o.mesh) { const d = def.dado; code.fdecl = DADO_DECL + (code.fdecl || ''); code.fsurf = DADO + (code.fsurf || ''); Object.assign(uni, { uMap2: V(null), uNra2: V(null), uDado: V(new THREE.Vector4(d.h, d.tile, d.pw || 0.62, d.flat ? 0 : 1)), uDadoT: V(new THREE.Vector3(...d.tint)), uDadoR: V(new THREE.Vector4(d.rough[0], d.rough[1], d.bump ?? 0.6, 0)) }); }
    if (def === this.theme.wall && this.level.paint) { code.fdecl = PAPER_DECL + (code.fdecl || ''); code.fsurf = (def.dado && def.dado.bare ? PAPER.slice(0, -2) + BARE : PAPER) + (code.fsurf || ''); uni.uPaper = V(this.paper()); const a = this.theme.wallCol; uni.uPaperS = V(new THREE.Vector4(this.level.cs, this.level.nx, this.level.nz, 1 / Math.max(0.01, a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722))); }
    if (def.code) for (const k in def.code) code[k] = def.code[k] + (code[k] || ''); if (def.water) Object.assign(uni, this.water.u); const arch = !o.mesh || def.arch;
    const m = surface({ name: def.tex, tint: def.tint, tile: arch ? def.tile : 1 / def.tile, rough: def.rough, bump: def.bump, metal: def.metal, grime: def.grime, sss: def.matte || 0, flat: def.flat, avg: avg(def.tex), side: o.side || (def.twoSided ? THREE.DoubleSide : undefined), ...o, code, uniforms: uni, defines: { ...(arch ? { ARCH: 1 } : {}), ...(o.defines || {}) } });
    m.uniforms.uMasks = shared.uMasks; const p = assets.material(def.tex).then(({ a, n }) => { m.uniforms.uMap.value = a; m.uniforms.uNra.value = n; }); this.pending.push(p); if (uni.uMap2) this.pending.push(assets.material(def.dado.tex).then(({ a, n }) => { m.uniforms.uMap2.value = a; m.uniforms.uNra2.value = n; })); return m;
  }
  paper() { if (this.paperT) return this.paperT; const L = this.level, t = (this.paperT = new THREE.DataTexture(L.paint, L.nx, L.nz, THREE.RGBAFormat)); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
  // what a wall looks like on average: both of its sides count
  wallCol(b) { const L = this.level, th = this.theme, c = th.wallCol; if (!L.paint) return c; const o = [0, 0, 0], x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2, ax = b[3] - b[0] > b[5] - b[2]; let n = 0; for (const s of [-0.4, 0.4]) { const k = L.cellOf(ax ? x : x + s, ax ? z + s : z); if (k < 0) continue; const a = L.paint[k * 4 + 3] / 255; for (let i = 0; i < 3; i++) { const p = L.paint[k * 4 + i] / 255; o[i] += c[i] + (p * p - c[i]) * a; } n++; } return n ? o.map((v) => v / n) : c; }
  // how many sides of a wall are covered by a colour of their own: 0, 0.5 or 1
  painted(b) { const L = this.level; if (!L.paint) return 0; const x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2, ax = b[3] - b[0] > b[5] - b[2]; let n = 0, m = 0; for (const s of [-0.4, 0.4]) { const k = L.cellOf(ax ? x : x + s, ax ? z + s : z); if (k < 0) continue; m++; if (L.paint[k * 4 + 3] > 247) n++; } return m ? n / m : 0; }
  def(n) { const th = this.theme; return n === 'wall' ? th.wall : n === 'floor' ? th.floor : n === 'ceil' ? th.ceil : n === 'base' ? th.base : (th.mats || {})[n]; }
  colOf(n) { const d = this.def(n); return d ? d.col || avg(d.tex, d.tint) : this.theme.wallCol; }
  // boxes of one material share a batch; the turned ones carry their texture with them
  set(n, turned = false) { const k = n + (turned ? '|r' : ''); let B = this.sets.get(k); if (!B) { const d = this.def(n); if (!d) throw new Error('no material ' + n); B = new Boxes(this.mat(d, turned || d.local ? { defines: { LOCALUV: 1 } } : {}), { bevel: d.bevel ?? (n === 'ceil' || n === 'floor' ? 0 : 0.004), max: d.max || 0 }); B.key = k; this.sets.set(k, B); } return B; }
  // colour and sound of the floor
  floorDef(x, z) { const L = this.level, c = L.cellOf(x, z), k = c < 0 ? 0 : L.floorMat[c]; return L.pit && c >= 0 && L.pit[c] > 0 ? this.theme.pit || this.theme.floor : k ? this.theme.floors[k - 1] : this.theme.floor; }
  stepAt(x, z) { return this.floorDef(x, z).step || this.theme.step || 'carpet'; }
  surfAt(x, z) { return this.floorDef(x, z).surf || (this.theme.surf || {}).floor || 'carpet'; }
  voxelise() {
    const L = this.level, th = this.theme, v = this.vox = new Voxels(L.W, L.D, L.H), dd = th.wall.dado, dc = dd && avg(dd.tex, dd.tint);
    for (const o of L.boxes) { if (o.glass || o.thin) continue; const b = o.b; if (o.veil) { v.box(b[0] - 0.05, b[1], b[2], b[3] + 0.05, b[4], b[5], o.col); continue; } if (o.door) { const m = L.H, a = b[3] - b[0] > b[5] - b[2]; v.box(b[0] - 0.02, 0, a ? b[2] - 0.06 : b[2], b[3] + 0.02, Math.min(m, 2.0), a ? b[5] + 0.06 : b[5] + 0.0, o.col || th.wallCol); if (!a) v.box(b[0] - 0.06, 0, b[2] - 0.02, b[3] + 0.06, 2.0, b[5] + 0.02, o.col || th.wallCol); continue; } v.box(b[0], b[1], b[2], b[3], b[4], b[5], o.col || (o.mat && o.mat !== 'wall' ? this.colOf(o.mat) : this.wallCol(b))); if (dd && o.mat === 'wall' && b[1] < 0.05) { const k = dd.bare ? this.painted(b) : 0; if (k < 1) v.box(b[0], b[1], b[2], b[3], Math.min(b[4], dd.h), b[5], k ? dc.map((q, i) => q * (1 - k) + this.wallCol(b)[i] * k) : dc); } }
    // furniture big enough to matter for bounce light and reflections
    for (const p of L.props) { const d = PROPS[p.type]; if (!d) continue; const sx = d.max[0] - d.min[0], sy = d.max[1] - d.min[1], sz = d.max[2] - d.min[2]; if (Math.min(sx, sz) < 0.28 || sy < 0.38 || p.tipped || p.wake) continue; const col = d.parts[0].col; p.vox = []; for (const b of d.boxes) v.obb(p, b, col, p.vox); }
    const cols = new Map(), of = (d) => { let c = cols.get(d); if (!c) cols.set(d, (c = d.col || avg(d.tex, d.tint))); return c; }; v.finish((x, z) => of(this.floorDef(x, z)), () => th.ceilCol); for (const d of L.doors) if (d.open) v.set(d.vb || (d.vb = this.doorVox(d)), false);
  }
  doorVox(d) { const w = d.w / 2 + 0.03; return d.alongX ? [d.x - w, 0, d.z - 0.1, d.x + w, 2.0, d.z + 0.1] : [d.x - 0.1, 0, d.z - w, d.x + 0.1, 2.0, d.z + w]; }
  bodies() {
    const L = this.level, P = this.phys, th = this.theme, m = 3, cs = L.cs; P.clear(); const kinds = new Set(L.floorMat);
    if (!L.pit && kinds.size === 1) P.staticBox([-m, -1, -m, L.W + m, 0, L.D + m], { surf: this.stepAt(1, 1) });
    else { const c = (i, j) => j * L.nx + i; for (const k of kinds) for (const [a, b, e, f] of L.rects((i, j) => L.floorMat[c(i, j)] === k && !(L.pit && L.pit[c(i, j)] > 0))) P.staticBox([a ? a * cs : -m, -2.6, b ? b * cs : -m, e === L.nx ? L.W + m : e * cs, 0, f === L.nz ? L.D + m : f * cs], { surf: (k ? th.floors[k - 1] : th.floor).step || th.step }); if (L.pit) for (const d of new Set(L.pit)) if (d > 0) for (const [a, b, e, f] of L.rects((i, j) => L.pit[c(i, j)] === d)) P.staticBox([a * cs, -d - 1, b * cs, e * cs, -d, f * cs], { surf: (th.pit || th.floor).step || th.step }); }
    P.staticBox([-m, L.H, -m, L.W + m, L.H + 1, L.D + m], { surf: 'ceiling' }); for (const o of L.boxes) if (!o.door && !o.soft && !o.glass && !o.veil) o.body = P.staticBox(o.b, o, 'concrete');
  }
  furnish() {
    const L = this.level, F = this.props; this.nav = new Nav(L); F.reserve(L.props); for (const p of L.props) { const q = F.spawn(p.type, p.x, p.y, p.z, p.yaw, p); if (!q) continue; p.ref = q; const d = q.def, h = d.max[1] - d.min[1]; if (p.y < 0.4 && h > 0.34 && (d.m > 12 || d.fix) && !p.tipped && !p.hung) { q.nav = [p.x, p.z, (d.max[0] - d.min[0]) / 2, (d.max[2] - d.min[2]) / 2, p.yaw]; this.nav.prop(...q.nav, 1); } if (d.veil && !p.tipped) { const t = Math.abs(Math.sin(p.yaw)) > 0.7, a = (t ? d.max[2] : d.max[0]) - 0.06, c = (t ? d.max[0] : d.max[2]) - 0.06; q.veil = L.addBox({ b: [p.x - a, p.y, p.z - c, p.x + a, p.y + d.max[1] - 0.04, p.z + c], kind: 'veil', mat: null, veil: true, thin: true, nolight: true }); } }
    this.pending.push(...[...F.batches.values()].flatMap((b) => b.meshes.map((m) => m.material.ready)));
  }
  // furniture left its place: light, rays and paths stop seeing it there
  propLeft(p) { if (p.veil) { p.veil.dead = true; p.veil = null; } if (this.onLeft && p.y < 0.2) this.onLeft(p); if (p.o && p.o.lamp !== undefined && this.lampOut) this.lampOut(p.o.lamp); if (p.o && p.o.vox) { const v = this.vox; for (const q of p.o.vox) if (v.data[q * 4 + 3] === 0) v.data[q * 4 + 3] = 1; v.touch(p.z - 2, p.z + 2); p.o.vox = null; if (this.gi) this.gi.boost = Math.max(this.gi.boost, 0.6); } if (p.nav) { this.nav.prop(...p.nav, -1); p.nav = null; } }
  propRested(p) { if (!p.alive || p.y > 0.6 || p.def.m < 12 || !this.nav || p.hinged) return; const up = 1 - 2 * (p.qx * p.qx + p.qz * p.qz), yaw = Math.atan2(2 * (p.qw * p.qy + p.qx * p.qz), 1 - 2 * (p.qx * p.qx + p.qy * p.qy)); const d = p.def; if (up > 0.8 && d.max[1] - d.min[1] < 0.3) return; p.nav = up > 0.8 ? [p.x, p.z, (d.max[0] - d.min[0]) / 2, (d.max[2] - d.min[2]) / 2, yaw] : [p.x, p.z, p.r * 0.7, p.r * 0.7, 0]; this.nav.prop(...p.nav, 1); }
  architecture() {
    const L = this.level, th = this.theme; this.pending = this.pending || []; this.sets = new Map(); if (!shared.uMasks.value) this.pending.push(assets.tex('tex/masks.webp', { linear: true }).then((t) => { shared.uMasks.value = t; }));
    this.mWall = this.mat(th.wall); this.walls = new Boxes(this.mWall); for (const o of L.boxes) { if (o.mat === 'wall') o.inst = this.walls.addAABB(o.b, 0.5); else if (o.mat) { o.set = this.set(o.mat); o.inst = o.set.addAABB(o.b); } } this.mesh(this.walls.build());
    // bands along the walls: skirting, chair rail, cornice
    this.bands = []; for (const q of th.bands || (th.base ? [{ ...th.base, y: 0 }] : [])) { const B = new Boxes(this.mat(q.mat ? { ...this.def(q.mat), ...q } : q), { bevel: q.bevel ?? 0.006, max: 0 }), d = q.d; B.y0 = q.y; B.y1 = q.y + q.h; for (const o of L.boxes) { if (o.mat !== 'wall' || o.b[1] > q.y + 0.01 || o.b[4] < q.y + q.h - 0.01 || (q.tall && !this.tall(o.b))) continue; const b = o.b; (o.bands || (o.bands = [])).push([B, B.addAABB([b[0] - d, q.y, b[2] - d, b[3] + d, q.y + q.h, b[5] + d], 0.5), d]); } B.max = B.items.length + 160; this.bands.push(B); this.mesh(B.build()); }
    for (const t of L.trim) { if (t.b) this.set(t.mat).addAABB(t.b); else this.set(t.mat, true).add(...t.p, t.yaw || 0, ...t.h); } for (const B of this.sets.values()) this.mesh(B.build());
    this.floors(); if (th.ceil.drop) { const n = this.tilesX = Math.ceil(L.W / 0.6), k = this.tilesZ = Math.ceil(L.D / 0.6); this.tileMask = new Uint8Array(n * k); for (const [a, b] of L.missing || []) if (a >= 0 && b >= 0 && a < n && b < k) this.tileMask[b * n + a] = 255; const t = this.tileTex = new THREE.DataTexture(this.tileMask, n, k, THREE.RedFormat, THREE.UnsignedByteType); t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; this.mCeil = this.mat(th.ceil, { uniforms: { uTiles: V(t) }, code: { fdecl: 'uniform sampler2D uTiles;', fuv: 'if (texelFetch(uTiles, ivec2(vP.xz / 0.6), 0).r > 0.5) discard;' } }); }
    else { this.tileMask = null; this.mCeil = this.mat(th.ceil); } this.ceil = this.plane(L.H, -1, this.mCeil); if (th.ceil.drop) this.plane(L.H + 0.45, -1, this.mat({ tex: 'concrete_rough', tile: 2, tint: [0.32, 0.30, 0.28], rough: [0.2, 0.8] }));
    signs(this, L.signs);
    // pipes, arches, mouldings: one mesh per material and chunk
    L.deco.each((g, n) => { const m = this.mats.get('deco:' + n) || this.mat(this.def(n), n === 'wall' ? {} : { mesh: true }); this.mats.set('deco:' + n, m); const geo = g.build(); const o = this.mesh(new THREE.Mesh(geo, m)); o.cells = cellsOf(geo, L); this.chunks.push(o); geo.computeBoundingSphere(); const s = geo.boundingSphere; if (L.deco.cast.has(n)) (this.decoCast || (this.decoCast = [])).push({ geo, matrix: new THREE.Matrix4(), x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius });  });
  }
  // the last thing before a picture: only what the camera can see goes to the GPU
  cull(cam) { const S = this.sight; if (!S) return; S.update(cam); this.props.cull(S); if (this.cullV !== S.ver) { this.cullV = S.ver; this.water.cull(S); for (const m of this.chunks) m.visible = S.any(m.cells); } }
  // does this wall face a room without a lowered ceiling?
  tall(b) { const L = this.level; if (!L.high) return true; const x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2, ax = b[3] - b[0] > b[5] - b[2]; for (const s of [-0.4, 0.4]) { const k = L.cellOf(ax ? x : x + s, ax ? z + s : z); if (k >= 0 && L.high[k]) return true; } return false; }
  plane(y, up, mat) { const L = this.level, g = new THREE.BufferGeometry(), W = L.W, D = L.D; g.setAttribute('position', new THREE.Float32BufferAttribute([0, y, 0, W, y, 0, W, y, D, 0, y, D], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, up, 0, 0, up, 0, 0, up, 0, 0, up, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex(up > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return this.mesh(m); }
  // one grid of vertices, one index list per floor material; sunken cells get a floor and sides of their own
  floors() {
    const L = this.level, th = this.theme, { nx, nz, cs } = L, make = (d) => this.mat(d, { defines: d.wet ? { FLOORWET: 1 } : {} }); this.mFloor = make(th.floor); const kinds = [...new Set(L.floorMat)]; if (kinds.length === 1 && !L.pit && kinds[0] === 0) { this.floor = this.plane(0, 1, this.mFloor); return; }
    const P = new Float32Array((nx + 1) * (nz + 1) * 3), N = new Float32Array(P.length), U = new Float32Array((nx + 1) * (nz + 1) * 2); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const q = j * (nx + 1) + i; P.set([i * cs, 0, j * cs], q * 3); N[q * 3 + 1] = 1; } const pa = new THREE.BufferAttribute(P, 3), na = new THREE.BufferAttribute(N, 3), ua = new THREE.BufferAttribute(U, 2);
    for (const k of kinds) { const I = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i; if (L.floorMat[c] !== k || (L.pit && L.pit[c] > 0)) continue; const a = j * (nx + 1) + i; I.push(a, a + nx + 2, a + 1, a, a + nx + 1, a + nx + 2); } if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('uv', ua); g.setIndex(I); const m = new THREE.Mesh(g, k ? make(th.floors[k - 1]) : this.mFloor); m.frustumCulled = false; this.mesh(m); }
    if (L.pit) { const g = new Geo(), D = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? 0 : L.pit[j * nx + i]); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const d = D(i, j); if (!d) continue; const x0 = i * cs, x1 = x0 + cs, z0 = j * cs, z1 = z0 + cs; g.face([x0, -d, z1], [x1, -d, z1], [x1, -d, z0], [x0, -d, z0]); if (D(i - 1, j) < d) g.face([x0, -d, z1], [x0, -d, z0], [x0, -D(i - 1, j), z0], [x0, -D(i - 1, j), z1]); if (D(i + 1, j) < d) g.face([x1, -d, z0], [x1, -d, z1], [x1, -D(i + 1, j), z1], [x1, -D(i + 1, j), z0]); if (D(i, j - 1) < d) g.face([x0, -d, z0], [x1, -d, z0], [x1, -D(i, j - 1), z0], [x0, -D(i, j - 1), z0]); if (D(i, j + 1) < d) g.face([x1, -d, z1], [x0, -d, z1], [x0, -D(i, j + 1), z1], [x1, -D(i, j + 1), z1]); } this.mPit = make(th.pit || th.floor); const m = new THREE.Mesh(g.build(), this.mPit); m.frustumCulled = false; this.mesh(m); }
  }
  // what throws shadows without being in the lamps' wall maps: low boxes for the lamps, every wall for the weapon light
  casters() {
    const L = this.level, S = this.R.shadows, low = [], tall = []; for (const o of L.boxes) { if (o.nolight || o.door || o.glass || o.soft || o.thin || o.veil) continue; const b = o.b; if (b[4] < L.H - 0.05) { if (b[4] - b[1] > 0.12) low.push(o); } else if (o.mat !== 'wall') tall.push(o); } const mk = (list, key) => { const B = new Boxes({ defines: {} }); for (const o of list) o[key] = B.addAABB(o.b); B.build(); const m = new THREE.Mesh(B.geo, S.mBox); return [B, m]; };
    if (low.length) { const [B, m] = mk(low, 'lowI'); this.low = B; S.keep(m, (l) => { let n = 0; for (const o of low) { const b = o.b; if (Math.hypot(Math.max(b[0] - l.x, 0, l.x - b[3]), Math.max(b[2] - l.z, 0, l.z - b[5])) < l.range) n++; } return n; }); } else this.low = null;
    const walls = [new THREE.Mesh(this.walls.geo, S.mBox)]; if (tall.length) walls.push(mk(tall, 'tallI')[1]); for (const m of walls) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; S.scene.add(m); S.walls.push(m); } for (const c of this.decoCast || []) S.add(c);
  }
  lampAt(x, z) { const l = this.lights, i = Math.floor(x / 0.2), k = Math.floor(z / 0.2); return i < 0 || k < 0 || i >= l.mapW || k >= l.mapH ? -1 : l.lampMap[k * l.mapW + i] - 1; }
  dropTile(i, k) { if (!this.tileMask || i < 0 || k < 0 || i >= this.tilesX || k >= this.tilesZ || this.lampAt((i + 0.5) * 0.6, (k + 0.5) * 0.6) >= 0) return false; const q = k * this.tilesX + i; if (this.tileMask[q] || !this.level.free((i + 0.5) * 0.6, (k + 0.5) * 0.6, 0.02)) return false; this.tileMask[q] = 255; this.tileTex.needsUpdate = true; return true; }
  lamps() {
    const L = this.level, D = new Boxes(surface({ name: 'lamp', defines: { LAMP: 1 }, tint: [1, 1, 1] }), { data: true }), F = new Boxes(surface({ name: 'lamp-frame', defines: { ARCH: 1 }, tint: this.theme.lamp.frame || [0.62, 0.61, 0.57], rough: [0, 0.45] }), { bevel: 0.003 });
    this.lights.list.forEach((l, i) => { if (l.type !== 'panel' || l.bare) return; const y = l.y, w = 0.028; D.add(l.x, y - 0.006, l.z, 0, l.hx - w, 0.004, l.hz - w, 0, [i, l.hx - w, l.hz - w, 0]); for (const s of [-1, 1]) { F.add(l.x + s * (l.hx - w / 2), y - 0.008, l.z, 0, w / 2, 0.012, l.hz); F.add(l.x, y - 0.008, l.z + s * (l.hz - w / 2), 0, l.hx - w, 0.012, w / 2); } });
    if (D.items.length) { this.diffusers = D; this.mesh(D.build()); this.mesh(F.build()); }
    // bulbs and shades glow with their own lamp
    if (L.glow.length) { const g = new Geo([0, 1, 0, 1]); for (const q of L.glow) { g.paint = [q.lamp, q.k ?? 0.4, q.cloth || 0, 1]; q.make(g); } const m = surface({ name: 'bulb', defines: { BULB: 1, VCOLOR: 1 }, tile: 7, rough: [0.4, 0.5], bump: 0.5, side: THREE.DoubleSide }); this.pending.push(assets.material('lobby_wall').then(({ a, n }) => { m.uniforms.uMap.value = a; m.uniforms.uNra.value = n; })); const o = new THREE.Mesh(g.build(), m); o.frustumCulled = false; this.mesh(o); }
  }
  async ready() { await Promise.all(this.pending || []); this.pending = []; }
  update(dt) { if (this.lights) { this.lights.update(dt); this.lights.pump(); } this.walls_.update(); this.glass.update(dt); this.water.frame(dt, this.R.camera); }
  step(dt) { this.phys.step(dt); const ev = this.phys.drain(); this.props.scan(ev); this.props.step(); return ev; }
  clear() {
    this.props.clear(); this.phys.clear();
    for (const c of [...this.group.children]) { this.group.remove(c); c.geometry && c.geometry.dispose(); if (c.material && c.material.dispose) c.material.dispose(); }
    this.vox && this.vox.dispose(); this.lights && this.lights.dispose(); this.gi && this.gi.dispose(); this.vox = this.lights = this.gi = null; this.R.shadows.reset(); this.pending = []; this.mats = new Map(); this.decoCast = null; if (this.paperT) { this.paperT.dispose(); this.paperT = null; } this.glass.clear(); this.water.clear();
  }
}
export { T };
