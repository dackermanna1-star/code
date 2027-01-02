// Frame graph. Forward HDR (MSAA) -> AO -> volumetric light -> composite -> particles -> bloom -> exposure -> AgX.
import { gl, caps, UNIT, Program, texture, bind, target, msaaTarget, to, tri, FS_VS, freeTex } from './gl.js';
import * as S from './shaders.js';
import * as I from './instances.js';
import { buildMaterialTable, M } from './materials.js';
import { buildTextures, buildNoise } from './textures.js';
import { buildGeometry } from './geometry.js';
import { atlasFlush, AT } from '../world/panels.js';
import { W, roomAt, zoneOfRoom, EXT } from '../world/world.js';
import { G, gi, BX, BZ, H, LEVELS } from '../world/plan.js';
import { A, bindAtmos } from '../sim/atmos.js';
import { DS } from '../sim/destruction.js';
import { drawBits } from '../sim/debris.js';
import { bindWater } from '../sim/water.js';
import * as FX from '../sim/particles.js';
import { m4, mul, perspective, ortho, lookDir, invert, fromQT, frustum, boxInFrustum, clamp, norm, cross, qrot } from './math.js';

export const TIERS = {
  low: { msaa: 2, px: .95e6, min: .55, shadow: 1024, steps: 9, ssr: 0, tex: 256, soft: .5, aniso: 2 },
  medium: { msaa: 4, px: 1.75e6, min: .6, shadow: 2048, steps: 14, ssr: 1, tex: 512, soft: 1, aniso: 4 },
  high: { msaa: 4, px: 3.2e6, min: .7, shadow: 3072, steps: 22, ssr: 1, tex: 512, soft: 1, aniso: 8 },
  test: { msaa: 2, px: .6e6, min: 1, shadow: 1024, steps: 12, ssr: 1, tex: 256, soft: 1, aniso: 2 },
};
export const Rn = { q: TIERS.medium, scale: 1, w: 0, h: 0, env: null, seen: null, stats: { panels: 0, draws: 0, tris: 0, rooms: 0 }, fx: [0, 0, 0, 1], tone: [1, 1.05], vm: [], city: null, decals: null, frame: 0, fov: 64, snap: true, flash: [0, 0, 0, 0, 0, -1, 0, .9], particles: true };
const VP = m4(), V = m4(), Pm = m4(), IVP = m4(), PVP = m4(), SVP = m4(), DVP = m4(), TM = m4(), T2 = m4(), FR = new Float32Array(24), SFR = new Float32Array(24), ubo = new Float32Array(212); let ub, canvas, T = {}, pr = {}, tex, shadowTex, shadowFb, dynTex, dynFb, expo = [], ei = 0, cur = 0, lastShadow = -9;
const PRE = `#define PSCALE 2.\n`;
export async function initRenderer(cv, tier, step) {
  canvas = cv; Rn.q = TIERS[tier]; const q = Rn.q; buildGeometry();
  const mk = (n, v, f, d) => pr[n] = new Program(n, v, f, d);
  mk('panel', S.PANEL_VS, S.PANEL_FS); mk('panelCut', S.PANEL_VS, S.PANEL_FS, '#define CUT'); mk('box', S.INST_VS, S.INST_FS, '#define BOX'); mk('hex', S.INST_VS, S.INST_FS, '#define HEX'); mk('geo', S.INST_VS, S.INST_FS); mk('geoCut', S.INST_VS, S.INST_FS, '#define CUT');
  mk('gbox', S.INST_VS, S.GLASS_FS, '#define BOX'); mk('ghex', S.INST_VS, S.GLASS_FS, '#define HEX'); mk('ggeo', S.INST_VS, S.GLASS_FS); mk('bit', S.BIT_VS, S.BIT_FS); mk('decal', S.DECAL_VS, S.DECAL_FS); mk('sky', S.SKY_VS, S.SKY_FS); mk('city', S.CITY_VS, S.CITY_FS);
  mk('spanel', S.SH_PANEL_VS, S.NULL_FS); mk('sbox', S.SH_INST_VS, S.NULL_FS, '#define BOX'); mk('shex', S.SH_INST_VS, S.NULL_FS, '#define HEX'); mk('sgeo', S.SH_INST_VS, S.NULL_FS);
  mk('ao', FS_VS, S.AO_FS); mk('aob', FS_VS, S.AOBLUR_FS); mk('vol', FS_VS, S.VOL_FS, `#define STEPS ${q.steps}`); mk('vb', FS_VS, S.VBLUR_FS); mk('layer', FS_VS, S.LAYER_FS); mk('comp', FS_VS, S.COMP_FS); mk('down', FS_VS, S.DOWN_FS); mk('up', FS_VS, S.UP_FS); mk('expo', FS_VS, S.EXPO_FS); mk('final', FS_VS, S.FINAL_FS);
  mk('part', S.PART_VS, S.PART_FS, PRE); mk('spark', S.PART_VS, S.PART_FS, '#define PSCALE 1.'); mk('dist', S.PART_VS, S.DIST_FS);
  tex = await buildTextures(q.tex, q.tex, p => step?.(p * .7)); const nz = buildNoise(); Object.assign(tex, nz, { mats: buildMaterialTable() });
  ub = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ub); gl.bufferData(gl.UNIFORM_BUFFER, 848, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ub);
  shadowTex = texture({ w: q.shadow, h: q.shadow, fmt: 'depth24', compare: true }); shadowFb = target([], shadowTex); dynTex = texture({ w: 1024, h: 1024, fmt: 'depth24', compare: true }); dynFb = target([], dynTex);
  for (let i = 0; i < 2; i++) { const t = texture({ w: 1, h: 1, fmt: 'r16f', filter: 'nearest' }); expo.push({ t, f: target([t]) }); gl.clearColor(1, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  const P_ = Object.values(pr); for (let i = 0; i < P_.length; i++) { P_[i].ready(); step?.(.7 + .3 * (i + 1) / P_.length); if (i % 3 === 0) await new Promise(r => setTimeout(r)); }
  bindStatic(); return tex;
}
export function setExtraTextures(o) { Object.assign(tex, o); bindStatic(); }
function bindStatic() { const B = (k, t) => t && bind(UNIT[k], t); B('uAlb', tex.alb); B('uNrm', tex.nrm); B('uMats', tex.mats); B('uGrunge', tex.grunge); B('uNoise3', tex.noise3); B('uShadow', shadowTex); B('uShadowDyn', dynTex); B('uFire', tex.fire); B('uBlast', tex.blast); B('uPuff', tex.puff); B('uDecals', tex.decals); B('uDamage', AT.tex); }
const half2 = v => Math.max(1, v >> 1);
export function resize(force) {
  const dpr = Math.min(devicePixelRatio || 1, 2), cw = Math.max(320, Math.round(canvas.clientWidth * dpr)), ch = Math.max(200, Math.round(canvas.clientHeight * dpr)); const base = Math.min(1, Math.sqrt(Rn.q.px / (cw * ch))), w = Math.round(cw * base * Rn.scale / 2) * 2, h = Math.round(ch * base * Rn.scale / 2) * 2;
  if (!force && canvas.width === cw && canvas.height === ch && Rn.w === w && Rn.h === h) return false; canvas.width = cw; canvas.height = ch; Rn.w = w; Rn.h = h;
  if (T.ms) { T.ms.free(); for (const t of T.all) freeTex(t); for (const f of T.fb) gl.deleteFramebuffer(f.f); } T = { all: [], fb: [] }; const tx = (w, h, fmt, filter) => { const t = texture({ w, h, fmt, filter }); T.all.push(t); return t; }, fb = (c, d) => { const f = target(c, d); T.fb.push(f); return f; };
  T.ms = msaaTarget(w, h, Math.min(Rn.q.msaa, caps.maxSamples), 'rgba16f'); T.hdr = [0, 1].map(() => { const c = tx(w, h, 'rgba16f'), d = tx(w, h, 'depth', 'nearest'); return { c, d, f: fb([c], d) }; });
  const hw = half2(w), hh = half2(h); T.ao = [0, 1].map(() => { const c = tx(hw, hh, 'rg16f'); return { c, f: fb([c]) }; }); T.vol = [0, 1].map(() => { const c = tx(hw, hh, 'rgba16f'); return { c, f: fb([c]) }; }); const c = tx(w, h, 'rgba16f'); T.comp = { c, f: fb([c]) }; const p = tx(hw, hh, 'rgba16f'); T.part = { c: p, f: fb([p]) }; const ds = tx(half2(hw), half2(hh), 'rgba16f'); T.dist = { c: ds, f: fb([ds]) };
  T.down = []; T.up = []; let bw = hw, bh = hh; for (let i = 0; i < 6 && bw > 6 && bh > 6; i++) { for (const k of ['down', 'up']) { const c = tx(bw, bh, 'r11'); T[k].push({ c, f: fb([c]) }); } bw = half2(bw); bh = half2(bh); } Rn.fresh = 2; return true;
}
export function freeRenderer() { }

// ---- visibility: rays through the lattice decide which rooms can be seen -------------------------------------------
let cellRoom = null; const seenT = new Float32Array(2048).fill(-99); let extT = -99, seed = 1; const rf = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function initVisibility() { cellRoom = new Int16Array(G.nx * G.ny * G.nz); for (let k = 0, o = 0; k < G.nz; k++) for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) cellRoom[o++] = roomAt(G.ox + (i + .5) * .5, G.oy + (j + .5) * .56, G.oz + (k + .5) * .5); seenT.fill(-99); }
function rays(now, n, cam, fwd, right, up, spread) {
  const [X, Y, Z] = W.light, x0 = (cam[0] - G.ox) / G.cx, y0 = (cam[1] - G.oy) / G.cy, z0 = (cam[2] - G.oz) / G.cz; const inG = x0 > 0 && y0 > 0 && z0 > 0 && x0 < G.nx && y0 < G.ny && z0 < G.nz;
  for (let r = 0; r < n; r++) {
    let dx, dy, dz; if (spread) { const a = (rf() * 2 - 1) * spread[0], b = (rf() * 2 - 1) * spread[1]; dx = fwd[0] + right[0] * a + up[0] * b; dy = fwd[1] + right[1] * a + up[1] * b; dz = fwd[2] + right[2] * a + up[2] * b; } else { const z = rf() * 2 - 1, a = rf() * 6.2832, s = Math.sqrt(1 - z * z); dx = Math.cos(a) * s; dy = z; dz = Math.sin(a) * s; }
    dx /= G.cx; dy /= G.cy; dz /= G.cz; let x = x0, y = y0, z = z0; if (!inG) { let t0 = 0, t1 = 1e9; for (const [o, d, m] of [[x, dx, G.nx], [y, dy, G.ny], [z, dz, G.nz]]) { const a = (0 - o) / d, b = (m - o) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } extT = now; if (t0 >= t1) continue; t0 += 1e-4; x += dx * t0; y += dy * t0; z += dz * t0; }
    let i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); const si = dx > 0 ? 1 : -1, sj = dy > 0 ? 1 : -1, sk = dz > 0 ? 1 : -1, tx = Math.abs(1 / dx), ty = Math.abs(1 / dy), tz = Math.abs(1 / dz); let ax = (dx > 0 ? i + 1 - x : x - i) * tx, ay = (dy > 0 ? j + 1 - y : y - j) * ty, az = (dz > 0 ? k + 1 - z : z - k) * tz, v = 255;
    for (let s = 0; s < 110; s++) { if (i < 0 || j < 0 || k < 0 || i >= G.nx || j >= G.ny || k >= G.nz) { extT = now; break; } const m = cellRoom[i + G.nx * (j + G.ny * k)]; if (m >= 0) seenT[m] = now; else extT = now; let f; if (ax < ay && ax < az) { f = X[gi(si > 0 ? i + 1 : i, j, k)]; i += si; ax += tx; } else if (ay < az) { f = Y[gi(i, sj > 0 ? j + 1 : j, k)]; j += sj; ay += ty; } else { f = Z[gi(i, j, sk > 0 ? k + 1 : k)]; k += sk; az += tz; } v *= f / 255; if (v < 2.5) break; }
  }
}
export const roomSeen = (r, now) => now - seenT[r] < 1.4;

// ---- shadow maps ------------------------------------------------------------------------------------------------------
function sunMatrix(o, ctr, rx, ry, rz) { const d = Rn.env.sun.d, up = Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0]; lookDir(V, [ctr[0] + d[0] * rz, ctr[1] + d[1] * rz, ctr[2] + d[2] * rz], [-d[0], -d[1], -d[2]], up); ortho(Pm, -rx, rx, -ry, ry, 0, rz * 2); return mul(o, Pm, V); }
function drawShadow(mat, zones, panels) {
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.colorMask(false, false, false, false); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); gl.disable(gl.CULL_FACE);
  if (panels) { const p = pr.spanel.use().mat('uS', mat); for (const q of W.panels) if (!q.dead && q.mesh && q.level >= 0) { p.mat('uM', q.M); q.mesh.draw(); } }
  const p = pr.spanel.use().mat('uS', mat); for (const c of DS.chunks) { chunkM(c); p.mat('uM', c.M); c.mesh.draw(); }
  for (const k of ['sbox', 'shex', 'sgeo']) pr[k].use().mat('uS', mat); I.draw(zones, 'shadow', { box: pr.sbox, hex: pr.shex, geo: pr.sgeo }); gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.disable(gl.CULL_FACE);
}
function chunkM(c) { const q = c.mq || [c.r1[3], c.r1[4], c.r1[5], c.r1[6]], t = c.mt || c.r1, o = qrot(q, ...c.ctr); c.M ||= m4(); fromQT(c.M, q[0], q[1], q[2], q[3], t[0] - o[0], t[1] - o[1], t[2] - o[2]); }

// ---- frame ------------------------------------------------------------------------------------------------------------
function panelUniforms(p, q, M) { p.mat('uM', M); const a = q.atlA, b = q.atlB; p.f4('uAtl', a.x, a.y, b.x, b.y); q.slab ? p.f2('uOff', q.z0, q.x0) : p.f2('uOff', q.a0, 0); gl.uniform4i(p.u.get('uIds'), q.finA, q.finB, q.core, q.reveal ??= q.kind !== 'ext' && !q.slab ? M.ceilOld : q.bare[0] ? q.finB : q.finA); q.brick ? p.f2('uCore', 1 / (8 * q.bw), 1 / (16 * q.rh)) : p.f2('uCore', 0, 0); p.f2('uBare', q.bare[0] ? 1 : 0, q.bare[1] ? 1 : 0); }
/** cam: {p:[x,y,z], f:[..], u:[..]} */
export function render(cam, dt, now) {
  resize(); const env = Rn.env, w = Rn.w, h = Rn.h, st = Rn.stats; Rn.frame++; cur ^= 1; const C = T.hdr[cur], Pv = T.hdr[cur ^ 1];
  const right = norm(cross(cam.f, cam.u)), up = cross(right, cam.f), th = Math.tan(Rn.fov * Math.PI / 360), asp = canvas.width / canvas.height;
  // shadows first: they reuse the scratch matrices
  I.flush(); bind(UNIT.uInst, I.flush()); atlasFlush(); bind(UNIT.uDamage, AT.tex);
  if (env.sun.on) { if (W.shadowDirty && now - lastShadow > .09 || Rn.snap) { W.shadowDirty = false; lastShadow = now; sunMatrix(SVP, [11, 5, 5.5], 19, 15, 34); to(shadowFb); const z = [EXT, 0]; for (const r of W.rooms) z.push(zoneOfRoom(r.id), 0); for (const q of W.zones2) z.push(q.id, 0); drawShadow(SVP, z, true); } const q = 9, tx = q * 2 / 1024, c = cam.p.map((v, i) => Math.round((v + cam.f[i] * 4) / .5) * .5); sunMatrix(DVP, c, q, q, 22); to(dynFb); drawShadow(DVP, [0, 0], false); }
  PVP.set(VP); perspective(Pm, Rn.fov * Math.PI / 180, asp, .04, 420); lookDir(V, cam.p, cam.f, cam.u); mul(VP, Pm, V); invert(IVP, VP); if (Rn.snap) PVP.set(VP); frustum(FR, VP);
  // visibility
  if (Rn.snap) rays(now, 9000, cam.p); rays(now, 110, cam.p); rays(now, 170, cam.p, cam.f, right, up, [th * asp * 1.08, th * 1.08]); const here = roomAt(...cam.p); if (here >= 0) seenT[here] = now;
  const ext = now - extT < 1.4, vis = ext ? [EXT, 1, 0, 1] : [0, 1]; st.rooms = 0; for (const r of W.rooms) if (now - seenT[r.id] < 1.4 && boxInFrustum(FR, r.x0 - .4, r.y0 - .4, r.z0 - .4, r.x1 + .4, r.y1 + .3, r.z1 + .4)) { const d = Math.hypot(Math.max(r.x0 - cam.p[0], 0, cam.p[0] - r.x1), Math.max(r.y0 - cam.p[1], 0, cam.p[1] - r.y1), Math.max(r.z0 - cam.p[2], 0, cam.p[2] - r.z1)); vis.push(zoneOfRoom(r.id), d < 9 ? 1 : 0); st.rooms++; }
  for (const z of W.zones2) if ((z.ext && ext || z.rooms.some(r => now - seenT[r] < 1.4)) && boxInFrustum(FR, ...z.box)) { const d = Math.hypot((z.box[0] + z.box[3]) / 2 - cam.p[0], (z.box[1] + z.box[4]) / 2 - cam.p[1], (z.box[2] + z.box[5]) / 2 - cam.p[2]); vis.push(z.id, d < 11 ? 1 : 0); }
  // frame constants
  const U = ubo; U.set(VP, 0); U.set(V, 16); U.set(IVP, 32); U.set(PVP, 48); U.set(SVP, 64); U.set(DVP, 80); U.set([...cam.p, now % 1000], 96); U.set([...env.sun.d, env.sun.on ? 1 : 0], 100); U.set(env.sun.c, 104); U.set(env.sky.z, 108); U.set(env.sky.h, 112); U.set(env.sky.g, 116); U.set([w, h, 1 / w, 1 / h], 120); U.set([G.ox, G.oy, G.oz, 0], 124); U.set([1 / G.cx, 1 / G.cy, 1 / G.cz, 0], 128); U.set([G.nx, G.ny, G.nz, env.night ? 1 : 0], 132); U.set(Rn.flash, 136); U.set([0, Rn.frame % 64, Rn.q.ssr && !Rn.fresh ? 1 : 0, .00052], 144); U.set(A.lp, 148); U.set(A.lc, 180); gl.bindBuffer(gl.UNIFORM_BUFFER, ub); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, U); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ub);
  bindAtmos(); bindWater(); bind(UNIT.uPrev, Pv.c); bind(UNIT.uPrevDepth, Pv.d);
  // ---- opaque ----
  to(T.ms); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); I.stats.draws = I.stats.inst = I.stats.tris = 0;
  if (Rn.vm.length) { gl.depthRange(0, .06); I.draw(Rn.vm, 'opaque', { box: pr.box, hex: pr.hex, geo: pr.geo, cut: pr.geo }); gl.depthRange(0, 1); }
  const list = [], c = cam.p; for (const p of W.panels) { if (p.dead || !p.mesh || !p.mesh.n || !boxInFrustum(FR, ...p.min, ...p.max)) continue; const rs = r => r >= 0 && now - seenT[r] < 1.4; let ok; if (p.slab) ok = rs(p.room) || p.belowRooms.some(rs) || (ext && p.level === LEVELS); else { ok = rs(p.rA) || rs(p.rB); if (!ok && ext && (p.rA < 0 || p.rB < 0)) { const d = p.axis === 0 ? p.line - c[0] : p.line - c[2], o = p.line < 5 ? d > 0 : d < 0; ok = o || p.kind === 'parapet'; } } if (!ok) continue; const dx = Math.max(p.min[0] - c[0], 0, c[0] - p.max[0]), dy = Math.max(p.min[1] - c[1], 0, c[1] - p.max[1]), dz = Math.max(p.min[2] - c[2], 0, c[2] - p.max[2]); p.dist = dx * dx + dy * dy + dz * dz; list.push(p); }
  list.sort((a, b) => a.dist - b.dist); gl.enable(gl.CULL_FACE); let n = 0, tr = 0; for (const cut of [0, 1]) { const P = pr[cut ? 'panelCut' : 'panel'].use(); for (const p of list) if (!!p.cells == !!cut) { panelUniforms(P, p, p.M); p.mesh.draw(); n++; tr += p.mesh.n / 3; } if (cut) for (const k of DS.chunks) { chunkM(k); panelUniforms(P, k.panel, k.M); k.mesh.draw(); n++; tr += k.mesh.n / 3; } }
  I.draw(vis, 'opaque', { box: pr.box, hex: pr.hex, geo: pr.geo, cut: pr.geoCut }); gl.disable(gl.CULL_FACE); drawBits(pr.bit);
  if (Rn.decals) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); pr.decal.use(); Rn.decals.draw(); gl.depthMask(true); gl.disable(gl.BLEND); }
  if (ext) { if (Rn.city) { pr.city.use(); gl.enable(gl.CULL_FACE); Rn.city.draw(); gl.disable(gl.CULL_FACE); } pr.sky.use(); tri(); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); I.draw(vis, 'glass', { box: pr.gbox, hex: pr.ghex, geo: pr.ggeo }); if (Rn.vm.length) { gl.depthRange(0, .06); I.draw(Rn.vm, 'glass', { box: pr.gbox, hex: pr.ghex, geo: pr.ggeo }); gl.depthRange(0, 1); } gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); st.panels = n; st.draws = n + I.stats.draws; st.tris = tr + I.stats.tris;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, C.f.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  // ---- screen space ----
  gl.disable(gl.DEPTH_TEST); bind(UNIT.uDepth, C.d); const hw = half2(w), hh = half2(h);
  to(T.ao[0].f); pr.ao.use(); tri(); for (const i of [0, 1]) { to(T.ao[i ^ 1].f); bind(UNIT.uTex, T.ao[i].c); pr.aob.use().f2('uDir', i ? 0 : 1 / hw, i ? 1 / hh : 0); tri(); } bind(UNIT.uAO, T.ao[0].c);
  to(T.vol[0].f); pr.vol.use(); tri(); to(T.vol[1].f); bind(UNIT.uTex, T.vol[0].c); pr.vb.use().f2('uPx', 1 / hw, 1 / hh); tri(); bind(UNIT.uVol, T.vol[1].c);
  to(T.comp.f); bind(UNIT.uTex, C.c); pr.comp.use(); tri();
  let heat = 0; if (Rn.particles) {
    to(T.part.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); pr.part.use(); const m = FX.drawSoft(...cam.p, ...cam.f); if (m) { to(T.comp.f); bind(UNIT.uTex, T.part.c); pr.layer.use(); tri(); }
    to(T.comp.f); pr.spark.use(); FX.drawSparks(); to(T.dist.f); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE); pr.dist.use(); heat = FX.drawFlamesOnly(); gl.disable(gl.BLEND);
  } bind(UNIT.uDistort, T.dist.c);
  // ---- bloom, exposure, tone mapping ----
  let src = T.comp.c; pr.down.use(); T.down.forEach((d, i) => { to(d.f); bind(UNIT.uTex, src); pr.down.f2('uPx', 1 / src.w, 1 / src.h).f1('uFirst', i ? 0 : 1); tri(); src = d.c; }); pr.up.use(); for (let i = T.down.length - 2; i >= 0; i--) { const lo = i === T.down.length - 2 ? T.down[i + 1].c : T.up[i + 1].c; to(T.up[i].f); bind(UNIT.uTex, lo); bind(UNIT.uTex2, T.down[i].c); pr.up.f2('uPx', .5 / lo.w, .5 / lo.h).f1('uMixK', .62); tri(); } bind(UNIT.uBloom, T.up[0].c);
  const a = expo[ei], b = expo[ei ^= 1]; to(b.f); bind(UNIT.uTex, T.down[Math.min(3, T.down.length - 1)].c); bind(UNIT.uTex2, a.t); pr.expo.use().f1('uDt', dt).f1('uSnap', Rn.snap || Rn.frame < 6 ? 1 : 0); tri(); bind(UNIT.uExpo, b.t);
  to(null, canvas.width, canvas.height); bind(UNIT.uTex, T.comp.c); pr.final.use().f4('uFx', Rn.fx[0], Rn.fx[1], 0, heat ? 1 : 0).f3('uTone', Rn.tone[0], Rn.tone[1], 0); tri(); Rn.snap = false; if (Rn.fresh) Rn.fresh--;
}
export const view = { VP, FR, project(x, y, z) { const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; return [(VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w, (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w, w]; } };
