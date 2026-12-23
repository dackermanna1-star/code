import * as THREE from 'three';
import { genMesh } from '../src/render/genmeshes';
import { HERO, DETAIL, layerAlbedo } from '../src/shared/layers';
import { GEN } from '../src/shared/gen';
const q = new URLSearchParams(location.search), ids = (q.get('ids') ?? '').split(',').filter(Boolean), list = ids.length ? ids : GEN.slice(12).map((g) => g.id);
const cols = Number(q.get('cols') ?? 12), S = Number(q.get('size') ?? 150), rows = Math.ceil(list.length / cols);
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(cols * S, rows * S); r.setScissorTest(true); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
const name = (c: number) => (c >= 64 ? DETAIL[c - 64] : HERO[c])!.id;
list.forEach((id, k) => {
  const m = genMesh(id), g = new THREE.BufferGeometry(), n = m.pos.length / 3, col = new Float32Array(n * 3);
  let R = 0;
  for (let i = 0; i < n; i++) { const a = layerAlbedo(name(m.layer[i]!)); for (let c = 0; c < 3; c++) col[i * 3 + c] = Math.min(1.5, (a[c]! * m.tint[i * 4 + c]!) / 127.5) * (m.node![i] === 2 ? 3 : 1); R = Math.max(R, Math.hypot(m.pos[i * 3]!, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]!)); }
  g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nrm, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1));
  const s = new THREE.Scene(); s.background = new THREE.Color(0x9aa4ad); s.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })), new THREE.HemisphereLight(0xffffff, 0x807060, 1.6));
  const d = new THREE.DirectionalLight(0xffffff, 2.6); d.position.set(2, 3, 2.5); s.add(d);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.01, 50); cam.position.set(0.55, 0.5, 1).normalize().multiplyScalar(R * 4.4); cam.lookAt(0, 0, 0);
  const x = (k % cols) * S, y = (rows - 1 - ((k / cols) | 0)) * S; r.setViewport(x, y, S, S); r.setScissor(x, y, S, S); r.render(s, cam);
});
document.title = 'done';
