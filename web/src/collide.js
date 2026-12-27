// Triangle soup on a square grid for first-person collision (positions in 1/Q m).
import { TS } from './build.js';
import { clamp } from './math.js';
export function collider(meshes, Q = TS, half = 512, G = 64, skip = null) { // skip: index ranges of the first mesh that never block
  let nv = 0, ni = 0; for (const m of meshes) { nv += m.v.byteLength / 24; ni += m.ni; } const pos = new Int16Array(nv * 3), idx = new Uint32Array(ni); let o = 0, q = 0;
  for (const m of meshes) { const a = new Int16Array(m.v), n = m.v.byteLength / 24, ix = m.w === 2 ? new Uint16Array(m.i) : new Uint32Array(m.i); for (let i = 0; i < n; i++) { pos[(o + i) * 3] = a[i * 12]; pos[(o + i) * 3 + 1] = a[i * 12 + 1]; pos[(o + i) * 3 + 2] = a[i * 12 + 2]; } let k = 0; for (let i = 0; i < m.ni; i++) { if (skip && m === meshes[0]) { while (k < skip.length && skip[k][1] <= i) k++; if (k < skip.length && i >= skip[k][0]) continue; } idx[q++] = ix[i] + o; } o += n; }
  const S = 2 * half * Q / G, cnt = new Uint32Array(G * G + 1), cell = v => clamp(Math.floor((v + half * Q) / S), 0, G - 1), nt = q / 3 | 0, span = t => { const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3; return [cell(Math.min(pos[a], pos[b], pos[c])), cell(Math.max(pos[a], pos[b], pos[c])), cell(Math.min(pos[a + 2], pos[b + 2], pos[c + 2])), cell(Math.max(pos[a + 2], pos[b + 2], pos[c + 2]))]; };
  for (let t = 0; t < nt; t++) { const [a, b, c, d] = span(t); for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) cnt[z * G + x + 1]++; } for (let i = 0; i < G * G; i++) cnt[i + 1] += cnt[i];
  const list = new Uint32Array(cnt[G * G]), at2 = cnt.slice(); for (let t = 0; t < nt; t++) { const [a, b, c, d] = span(t); for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) list[at2[z * G + x]++] = t; } return { pos, idx: idx.slice(0, q), start: cnt, list, q: Q, half, G };
}
