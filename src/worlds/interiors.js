// Baked interiors that hang off the apartment: the house in the wardrobe, the turned-over dining room, the brick tunnel and the hallway without an end.
import * as THREE from 'three';
import { World } from '../world.js';
import { link, quadFrame, Portal } from '../engine.js';
import { makeSky } from '../sky.js';
import { shade } from '../materials.js';
const V = THREE.Vector3, C = (r, g, b) => new THREE.Color(r, g, b), U = v => ({ value: v });
const box = (a, b) => new THREE.Box3(new V(...a), new V(...b));
export const doorOpen = n => () => n.cur || 0;
/** window from a room to the outside, axis aligned; k: constant axis */
export function windowTo(w, r, a, b, to = 'ext') { const q = a[0] === b[0] ? [new V(a[0], a[1], a[2]), new V(a[0], a[1], b[2]), new V(a[0], b[1], b[2]), new V(a[0], b[1], a[2])] : a[1] === b[1] ? [new V(a[0], a[1], a[2]), new V(b[0], a[1], a[2]), new V(b[0], a[1], b[2]), new V(a[0], a[1], b[2])] : [new V(a[0], a[1], a[2]), new V(b[0], a[1], a[2]), new V(b[0], b[1], a[2]), new V(a[0], b[1], a[2])]; w.rooms[r].opens.push({ q, to: w.rooms[to] }); }
const probeOf = (w, r, size = 256) => { const b = w.rooms[r].box, c = b.getCenter(new V()); return { rooms: [r], pos: [c.x, b.min.y + 1.5, c.z], box: [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z], size }; };
export function switches(w, map = {}) { w.on = { ...(w.on || {}), switch(n) { const t = n.ia.target; if (w.rooms[t]) { w.rooms[t].lampOn = n.goal ?? 1; w.sim.dirtyProbe(w, t); } else w.lamp?.(t, n); } }; }

export async function house(sim) {
  const w = new World(sim, 'house', { sunOn: true, spill: true, noSun: ['hall', 'bath'], key: .15 }); await w.load(); w.room('ext'); w.env.uSunDir.value.set(-.5, .6, .62).normalize();
  windowTo(w, 'living', [1, .75, 0], [2.5, 2.25, 0]); windowTo(w, 'living', [3.3, .75, 0], [4.8, 2.25, 0]); windowTo(w, 'kitchen', [6.7, 1.05, 0], [8.7, 2.2, 0]); windowTo(w, 'bed1', [1.1, .75, -10.6], [2.7, 2.2, -10.6]); windowTo(w, 'bed2', [7, .75, -10.6], [8.6, 2.2, -10.6]); windowTo(w, 'bath', [4.6, 1.25, -10.6], [5.4, 2.2, -10.6]); windowTo(w, 'hall', [9.6, .9, -6.35], [9.6, 2.1, -5.65]);
  w.sky = makeSky(w, { sky: 'hills', gain: 1.5, keepEl: true, sunC: [0, 0, 0], ground: [.1, .1, .06] }); w.sky.mesh.material.fragmentShader = w.sky.mesh.material.fragmentShader.replace('c=mix(c,uGround,smoothstep(.012,-.06,d.y));', ''); w.shadowBox = box([-.4, -.3, -11.2], [10, 3, .5]); w.shSize = 2048;
  w.light = { sky: C(6.5, 6.2, 5.8), sun: C(4.5, 4.3, 4), sunI: C(5.4, 3.9, 2.5), lamp: .8 }; w.probes = ['living', 'kitchen', 'hall', 'bed1', 'bed2', 'bath'].map(r => probeOf(w, r)); switches(w); w.omniRooms = [];
  w.link = () => { const a = sim.ap, L = a.nodes.house_door_l, R = a.nodes.house_door_r; const [p] = link({ world: a, frame: a.frame('house', { rz: -90 }), room: 'closet' }, { world: w, frame: w.frame('entry'), room: 'living' }, { w: 1.26, h: 2.38, open: () => Math.max(L.cur || 0, R.cur || 0), doorKey: 'house', glow: [.5, .42, .3], back: { glow: [.35, .28, .2] } }); p.pass = o => o.node === L || o.node === R; p.twin.pass = p.pass; };
  w.fire = w.marks.fire; return w;
}
export async function inverted(sim) {
  const w = new World(sim, 'inverted', { sunOn: true, spill: true, key: .15 }); await w.load(); w.room('ext'); w.env.uSunDir.value.set(-.42, -.62, .66).normalize(); const R = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationX(Math.PI));
  windowTo(w, 'inv', [.9, .55, -5.6], [2.5, 2.55, -5.6]); windowTo(w, 'inv', [4.5, .55, -5.6], [6.1, 2.55, -5.6]); const sd = w.env.uSunDir.value.clone().applyMatrix3(R); w.sky = makeSky(w, { sky: 'day', rot: R, sun: sd, sunC: [1, .82, .58], hazeK: .9 }); w.shadowBox = box([-.4, -.3, -6], [7.4, 3.4, .4]);
  w.light = { sky: C(6, 6.1, 6.5), sun: C(4, 4, 4), sunI: C(5.2, 4.16, 3), lamp: .7 }; w.probes = [probeOf(w, 'inv')]; switches(w);
  w.link = () => { const a = sim.ap, d = a.nodes.inverted_door; const [p] = link({ world: a, frame: a.frame('inverted'), room: 'storage' }, { world: w, frame: w.frame('door', { rz: 180 }), room: 'inv' }, { w: .88, h: 2.28, open: doorOpen(d), door: d, doorKey: 'inverted', glow: [.4, .36, .3], back: { glow: [.12, .1, .07] } }); w.toApt = p.twin; };
  return w;
}
export async function tunnel(sim) {
  const w = new World(sim, 'tunnel', { key: .11, base: .9 }); await w.load(); const N = 11, L = 6; w.light = { sky: C(0, 0, 0), sun: C(0, 0, 0), sunI: C(0, 0, 0), lamp: 1 };
  // repeat the six metre module; each copy is its own cell so that far ones stay cheap
  const t = w.rooms.tun, cl = w.cols.filter(c => c.r === 'tun'); const items = [...t.items]; for (let k = 1; k < N; k++) for (const it of items) { const m = new THREE.Mesh(it.mesh.geometry, it.mesh.material); m.matrixAutoUpdate = false; m.position.z = -L * k; m.updateMatrix(); m.userData = { ...it.mesh.userData }; delete m.userData.it; w.addItem(t, m); } for (let k = 1; k < N; k++) for (const c of cl) w.cols.push({ ...c, c: [c.c[0], c.c[1], c.c[2] - L * k] });
  const e = w.rooms.tend, dx = -20, dz = -(2 + L * N); e.group.position.set(dx, 0, dz); e.group.updateMatrix(); e.group.updateMatrixWorld(true); for (const it of e.items) w._sphere(it); for (const c of w.cols) if (c.r === 'tend') c.c = [c.c[0] + dx, c.c[1], c.c[2] + dz]; t.box.min.z = -(2 + L * N); e.box.translate(new V(dx, 0, dz));
  const n = w.nodes.tunnel_exit; const z = dz; const q = [new V(-.75, 0, z), new V(.75, 0, z), new V(.75, 2.25, z), new V(-.75, 2.25, z)]; t.opens.push({ q, to: e }); e.opens.push({ q, to: t }); w.probes = [{ rooms: ['mouth', 'tun', 'tend'], pos: [0, 1.4, -5.2], box: null, size: 256 }];
  w.link = () => {
    const a = sim.ap, d = a.nodes.tunnel_door; link({ world: a, frame: a.frame('tunnel', { rz: -90 }), room: 'kitchen' }, { world: w, frame: w.frame('mouth', { rz: 180 }), room: 'mouth' }, { w: .75, h: 2.3, open: doorOpen(d), door: d, doorKey: 'tunnel', glow: [.05, .035, .02], back: { glow: [.3, .28, .25] } });
    const f = a.nodes.front_door, ex = w.marks.exit; link({ world: w, frame: quadFrame([0, 0, dz - 2.275], 0), room: 'tend' }, { world: a, frame: quadFrame([1.65, 0, -12.6], 0), room: 'foyer' }, { w: .9, h: 2.05, open: doorOpen(n), door: n, oneWay: true, glow: [.3, .26, .2] }); w.portals.at(-1).onCross = () => { sim.ui.note('tunnel_exit'); sim.hands.set(n, 0, true); };
  }; return w;
}
export async function hall(sim) {
  const bend = U(0), bx = U(0); const parts = { VERT_PARS: 'uniform float uBend,uBx;', VERT_WORLD: 'float bd_=max(uBx-5.-w.x,0.);w.z+=uBend*bd_*bd_;' };
  const w = new World(sim, 'hall', { key: .13 }); w.env.uBend = bend; w.env.uBx = bx; const mf = w.matFor.bind(w); w.matFor = (name, d, room, lm, shell, node) => { const m = mf(name, d, room, lm, shell, node); if (!m.userData.bent && room.name !== 'inv') { m.userData.bent = 1; m.vertexShader = m.vertexShader.replace('uniform float uT;', 'uniform float uT;' + parts.VERT_PARS).replace('vW=w.xyz;', parts.VERT_WORLD + 'vW=w.xyz;'); m.needsUpdate = true; } return m; };
  await w.load(); w.light = { sky: C(0, 0, 0), sun: C(0, 0, 0), sunI: C(0, 0, 0), lamp: 1 }; w.noFrustum = true; const P = 12, NC = 7, p = w.rooms.p; const items = [...p.items], cols = w.cols.filter(c => c.r === 'p'); const clones = [];
  for (let k = 1; k < NC; k++) for (const it of items) { const s = it.mesh, m = s.isInstancedMesh ? s.clone() : new THREE.Mesh(s.geometry, s.material); m.userData = { ...s.userData }; delete m.userData.it; delete m.userData.node; m.matrixAutoUpdate = false; m.position.x = -P * k; const nd = s.userData.node; if (nd) { clones.push([m, nd, -P * k]); } m.updateMatrix(); w.addItem(p, m, null, { dyn: !!nd }); if (nd) { const c = clones.at(-1); c[0].matrix.makeTranslation(-P * k, 0, 0).multiply(nd.g.matrix); m.updateMatrixWorld(true); w._sphere(m.userData.it); } }
  for (let k = 1; k < 4; k++) for (const c of cols) w.cols.push({ ...c, c: [c.c[0] - P * k, c.c[1], c.c[2]] }); p.box.min.x = -26 - P * (NC - 1);
  const e = w.rooms.end; e.box = null; const glow = shade({ key: 'glow', def: {}, uni: { uEmis: U(C(5.5, 6.2, 7)), uTint: U(C(0, 0, 0)) }, env: w.env }); glow.vertexShader = glow.vertexShader.replace('uniform float uT;', 'uniform float uT;' + parts.VERT_PARS).replace('vW=w.xyz;', parts.VERT_WORLD + 'vW=w.xyz;'); const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6).rotateY(Math.PI / 2).translate(39.78, 1.55, -6.9), glow); w.addItem(e, pl, null, { always: true });
  w.rooms.p.opens.push({ q: [], to: e }); w.probes = [{ rooms: ['a'], pos: [2, 1.5, -6.9], box: [-2, 0, -7.65, 8.2, 2.7, -6.15] }, { rooms: ['b', 'st'], pos: [-8, 1.6, -6.9], box: [-14, 0, -7.65, -2, 11, -6.15] }, { rooms: ['p', 'end'], pos: [-20, 1.5, -6.9], box: [-60, 0, -7.65, -14, 2.7, -6.15] }, probeOf(w, 'inv')]; w.loops = 0; let endX = -50;
  w.updaters.push(dt => {
    const pl = sim.player, x = pl.pos.x; if (sim.world !== w) return; bx.value = x; const deep = THREE.MathUtils.smoothstep(-x, 13, 26); bend.value = deep * .0085 * Math.sin(sim.time * .021 + 1.2); endX = Math.max(-26 - P * (NC - 1) + 2, Math.min(-44, x - 31)); e.group.position.x = endX - 40; e.group.updateMatrix(); e.group.updateMatrixWorld(true); for (const it of e.items) w._sphere(it);
    for (const [m, nd, o] of clones) { if (!nd.dirty) continue; m.matrix.makeTranslation(o, 0, 0).multiply(nd.g.matrix); m.updateMatrixWorld(true); } for (const n of w.nodeList) n.dirty = false; const f = pl.forward(new V()).x; const on = pl.pos.z > -7.7 && pl.pos.z < -6.1; if (on && x < -32 && (f < -.3 || x < -43)) { pl.pos.x += P; w.loops++; sim.audio?.shift?.(P, 0, 0); if (sim.held && sim.held.w === w) { sim.held.g.position.x += P; } if (w.loops === 2) sim.ui.note('hall_long'); } else if (on && w.loops > 0 && x > -20 && x < -15 && f > .3) { pl.pos.x -= P; w.loops--; } pl.head.x += 0;
    for (const n of ['h_exit', 'h_exit2', 'h_back', 'h_brick', 'h_linen', 'h_inv']) { const d = w.nodes[n]; if (d.goal && Math.abs(d.g.position.x - x) > 5.5) sim.hands.set(d, 0); }
  });
  w.link = () => {
    const a = sim.ap; w.long = 0; const F = (m, rz) => ({ world: w, frame: w.frame(m, rz === undefined ? {} : { rz }), room: 'a' }); const [s] = link({ world: a, frame: quadFrame([8.2, 0, -6.9], Math.PI / 2), room: 'hall' }, { world: w, frame: quadFrame([8.2, 0, -6.9], -Math.PI / 2), room: 'a' }, { w: 1.5, h: 2.7, open: () => w.long, maxDist: 60, thick: .02, noClip: true }); s.twin.open = () => 1; w.seam = s; s.onCross = () => { sim.ui.note('hall'); w.loops = 0; };
    const nb = w.nodes; const one = (m, room, node, dst, k = {}) => { const q = new Portal({ src: { world: w, frame: w.frame(m), room }, dst, w: .88, h: 2.28, open: doorOpen(nb[node]), door: nb[node], ...k }); w.portals.push(q); return q; };
    one('h_back', 'a', 'h_back', { world: w, frame: quadFrame([-3.2, 0, -7.65], 0), room: 'b' }).onCross = () => { sim.ui.note('hall_same'); sim.hands.set(nb.h_back, 0, true); };
    const out = () => { w.long = 0; w.loops = 0; w.rest = sim.time; sim.ui.note('hall_out'); }; one('h_exit', 'p', 'h_exit', { world: a, frame: quadFrame([10.35, 0, -7.65], 0), room: 'hall' }, { glow: [.12, .09, .06] }).onCross = () => { out(); sim.hands.set(nb.h_exit, 0, true); }; one('h_exit2', 'p', 'h_exit2', { world: a, frame: quadFrame([21.95, 0, -7.65], 0), room: 'primary' }, { glow: [.3, .28, .25] }).onCross = () => { out(); sim.hands.set(nb.h_exit2, 0, true); };
    const [st] = link({ world: w, frame: w.frame('st_top'), room: 'st' }, { world: w, frame: w.frame('st_out'), room: 'b' }, { w: 1.2, h: 2.3 }); st.onCross = () => sim.ui.note('hall_stairs');
    a.seenRooms = new Set(); sim.listen('room', (r, wd) => { if (wd !== a) return; a.seenRooms.add(r); const pl = sim.player; if (!w.long && ['primary', 'bedroom2', 'office', 'bath', 'closet'].includes(r) && a.seenRooms.size > 4 && (!w.rest || sim.time - w.rest > 90)) w.long = 1; else if (w.long && ['living', 'foyer', 'dining', 'kitchen', 'laundry', 'storage'].includes(r)) w.long = 0; }); sim.listen('enter', (wd, from) => { if (wd === a && from === w && sim.player.pos.x > 8) { /* walked back out: leave it long until another room is visited */ } });
  }; return w;
}
