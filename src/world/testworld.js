import { MB, T_PAINT, T_WINDOW } from './mb.js';
import { M, loadMaterials } from './materials.js';
import { StaticLayer, InstLayer, Model, paint } from '../render/layers.js';
import { trs } from '../core/math.js';
export async function build(R, q, say) {
  const mats = await loadMaterials(q, () => 0); const L = new StaticLayer(mats.std), I = new InstLayer(); const b = new MB();
  b.grade = 0; b.mat(M.concrete, { color: [0.9, 0.9, 0.9] }).quad([-60, 0, 60], [60, 0, 60], [60, 0, -60], [-60, 0, -60]);
  b.mat(M.stucco, { color: '#efe2c6', streak: 0.6 }); b.box(-8, 0, -12, 0, 5, -4); b.mat(M.shingle, { color: [0.8, 0.8, 0.8] }); b.quad([-8.5, 4.8, -3.5], [0.5, 4.8, -3.5], [0.5, 7, -8], [-8.5, 7, -8]); b.quad([0.5, 4.8, -12.5], [-8.5, 4.8, -12.5], [-8.5, 7, -8], [0.5, 7, -8]);
  b.mat(0, { type: T_WINDOW }); b.c = [1.6 / 8 * 255, 1.3 / 8 * 255, 90, 255]; b.quad([-6, 1, -3.98], [-4.4, 1, -3.98], [-4.4, 2.3, -3.98], [-6, 2.3, -3.98], [[0, 0], [1.6, 0], [1.6, 1.3], [0, 1.3]]);
  b.setColor([1, 1, 1], 1).mat(M.brick).box(3, 0, -9, 6, 3, -8.6, '', 0.02); b.mat(M.fence).box(7, 0, -9, 10, 1.8, -8.95); b.plain('#cc3333', 0.4).box(4, 0, -3, 5, 1, -2, '', 0.04); b.plain('#dddddd', 0.25, 1).box(1, 0, -3, 2, 1, -2, '', 0.04); b.plain('#88aa55', 0.8).box(-3, 0, 2, -2.4, 3, 2.6);
  L.add(b.done()); const s = new MB(); s.grade = 0; s.mat(0, { type: T_PAINT, color: [1, 1, 1] }); s.lathe([...Array(17)].map((_, i) => { const a = -Math.PI / 2 + Math.PI * i / 16; return [Math.cos(a) * 0.8, 0.8 + Math.sin(a) * 0.8]; }), 32);
  const md = new Model('ball', [{ mesh: s.done(), dist: 200 }], { set: mats.std }); md.add(trs(8, 0, -3), paint([0.5, 0.02, 0.02]), [1, 0.2, 0, 0.3]); md.add(trs(-10, 0, -1), paint([0.02, 0.05, 0.3]), [1, 0.6, 0.7, 0.6]); md.add(trs(10.2, 0, -3), paint([0.8, 0.8, 0.8]), [1, 0.1, 0.9, 0.6]); I.add(md);
  const n = [40, 10, 40], N = [80, 20, 80], vox = new Uint8Array(N[0] * N[1] * N[2] * 4), voxN = new Uint8Array(vox.length); const at = (x, y, z) => (x + N[0] * (z + N[2] * y)) * 4; const put = (x, y, z, c, nn) => { const X = Math.floor((x + 20) * 2), Y = Math.floor((y + 1) * 2), Z = Math.floor((z + 20) * 2); if (X < 0 || Y < 0 || Z < 0 || X >= N[0] || Y >= N[1] || Z >= N[2]) return; const i = at(X, Y, Z); vox.set([...c.map((v) => Math.sqrt(v) * 255), 255], i); voxN.set([...nn.map((v) => (v * 0.5 + 0.5) * 255), 0], i); };
  for (let x = -20; x < 20; x += 0.5) for (let z = -20; z < 20; z += 0.5) for (let y = -1; y < 0; y += 0.5) put(x + 0.1, y + 0.1, z + 0.1, [0.4, 0.4, 0.38], [0, 1, 0]);
  for (let x = -8; x < 0; x += 0.5) for (let z = -12; z < -4; z += 0.5) for (let y = 0; y < 5; y += 0.5) put(x + 0.1, y + 0.1, z + 0.1, [0.75, 0.68, 0.5], z > -4.6 ? [0, 0, 1] : z < -11.6 ? [0, 0, -1] : x < -7.6 ? [-1, 0, 0] : x > -0.6 ? [1, 0, 0] : [0, 1, 0]);
  for (let x = 4; x < 5; x += 0.5) for (let z = -3; z < -2; z += 0.5) for (let y = 0; y < 1; y += 0.5) put(x + 0.1, y + 0.1, z + 0.1, [0.6, 0.04, 0.04], [0, 1, 0]);
  const pm = new Uint8Array(4 * 4 * 4); R.layers.push(L, I);
  return { bounds: [-60, -1, -60, 60, 9, 60], gi: { min: [-20, -1, -20], n, spacing: 1, vox, voxN }, probes: [[2, 1.7, 0, 0]], probeMap: { w: 4, h: 4, data: pm, xf: [-20, -20, 1 / 40, 1 / 40] }, spawn: { pos: [2, 1.7, 8], yaw: 0, pitch: -0.05 }, ground: () => 0 };
}
