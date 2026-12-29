// The clay puppets: geometry, face and limbs. Posed by actor.js.
import * as THREE from '../../vendor/three.module.min.js';
import { clayBump, knit, felt, tex, R, canvas } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), DOWN = V(0, -1, 0);
let bumpTex;
const bump = () => (bumpTex ||= tex(clayBump(), { srgb: false }));
const clay = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .68, bumpMap: bump(), bumpScale: 1.4, ...o });
const cloth = (map, rep = [3, 3], o = {}) => { const t = tex(map, { repeat: rep }); return new THREE.MeshStandardMaterial({ map: t, roughness: .95, bumpMap: t, bumpScale: 2.2, ...o }); };
const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; };

// A limb that hangs down -Y from its origin, slightly lumpy, tapering.
function limb(len, r0, r1, mat, seg = 14) {
  const pts = []; const n = 10;
  for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r0, Math.cos(a) * r0)); }
  for (let i = 1; i < n; i++) { const t = i / n; pts.push(new THREE.Vector2(r0 + (r1 - r0) * t + Math.sin(t * 9) * r0 * .035, -len * t)); }
  for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, -len - Math.sin(a) * r1)); }
  const g = new THREE.LatheGeometry(pts.reverse(), seg); g.computeVertexNormals();
  return mesh(g, mat);
}
function lathe(profile, mat, zs = .7, seg = 28) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg); g.scale(1, 1, zs); g.computeVertexNormals(); return mesh(g, mat);
}

function hand(mat, side) {
  const g = new THREE.Group();
  const palm = mesh(new THREE.SphereGeometry(.036, 16, 12), mat); palm.scale.set(.95, 1.25, .5); palm.position.y = -.035; g.add(palm);
  g.fingers = [];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group(); f.position.set((i - 1.5) * .0165, -.072 + Math.abs(i - 1.4) * .005, 0); f.rotation.z = (i - 1.5) * .09;
    const l = [.030, .035, .034, .027][i];
    const a = limb(l, .0098, .009, mat, 8); f.add(a); const k = new THREE.Group(); k.position.y = -l; k.add(limb(l * .8, .009, .0078, mat, 8)); f.add(k); f.tip = k; g.add(f); g.fingers.push(f);
  }
  const th = new THREE.Group(); th.position.set(-side * .03, -.022, .008); th.rotation.set(.3, 0, -side * .75); th.add(limb(.042, .0115, .0095, mat, 8)); g.add(th); g.thumb = th;
  g.curl = v => { g.fingers.forEach((f, i) => { f.rotation.x = -v * (1 + i * .06); f.tip.rotation.x = -v * 1.1; }); th.rotation.x = .3 - v * .5; };
  g.curl(.35); return g;
}

// ---- heads ----
function headGeometry(s) {
  const g = new THREE.SphereGeometry(1, 72, 56), p = g.attributes.position, v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = headPoint(v, s); p.setXYZ(i, q.x, q.y, q.z); }
  g.computeVertexNormals(); return g;
}
const bumpAt = (v, x, y, w, h) => Math.exp(-(((v.x - x) / w) ** 2) - (((v.y - y) / h) ** 2)) * Math.max(0, v.z);
function headPoint(d, s) {
  const low = Math.max(0, -d.y), hi = Math.max(0, d.y);
  let x = d.x * s.w * (1 - s.jaw * low ** 1.7) * (1 + .03 * hi), y = d.y * s.h, z = d.z * s.d * (1 - .1 * low * low);
  z += .010 * low * Math.max(0, d.z);                                 // chin comes forward
  if (d.z > 0) {
    const e = bumpAt(d, .38, .06, .2, .16) + bumpAt(d, -.38, .06, .2, .16); z -= e * .020;    // sockets
    const b = bumpAt(d, .36, .30, .3, .09) + bumpAt(d, -.36, .30, .3, .09); z += b * .009;     // brow
    const c = bumpAt(d, .50, -.22, .2, .17) + bumpAt(d, -.50, -.22, .2, .17); z += c * s.cheek; x += Math.sign(d.x) * c * s.cheek * .5;
    z += bumpAt(d, 0, -.80, .22, .13) * s.chin;
    z += bumpAt(d, 0, -.42, .33, .12) * .007;                         // muzzle
  } else z *= 1.06;
  return V(x, y, z);
}

function eyeTexture(iris) {
  return tex(canvas(512, 256, g => {
    g.fillStyle = '#f3ecdf'; g.fillRect(0, 0, 512, 256);
    const x = 128, y = 128; // +Z on a three.js sphere
    g.fillStyle = '#1a1310'; g.beginPath(); g.ellipse(x, y, 39, 39, 0, 0, 6.3); g.fill();
    g.fillStyle = iris; g.beginPath(); g.ellipse(x, y, 34, 34, 0, 0, 6.3); g.fill();
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.2)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15); g.lineTo(x + Math.cos(a) * 32, y + Math.sin(a) * 32); g.stroke(); }
    g.fillStyle = '#0d0907'; g.beginPath(); g.arc(x, y, 16, 0, 6.3); g.fill();
  }));
}

// Mouth: a strip of lip clay around an opening, laid on the face each frame.
class Mouth {
  constructor(shape, lipMat, y0) {
    this.s = shape; this.y0 = y0; this.n = 32; const n = this.n;
    this.group = new THREE.Group();
    const strip = rows => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * (n + 1) * 3), 3)); const ix = []; for (let r = 0; r < rows - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } g.setIndex(ix); return g; };
    this.lip = new THREE.Mesh(strip(4), lipMat); this.lip.material.side = THREE.DoubleSide;
    this.inside = new THREE.Mesh(strip(2), new THREE.MeshStandardMaterial({ color: '#2a0d0b', roughness: 1, side: THREE.DoubleSide }));
    this.teeth = new THREE.Mesh(strip(2), new THREE.MeshStandardMaterial({ color: '#efe5cf', roughness: .45, side: THREE.DoubleSide }));
    this.tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: '#a34c43', roughness: .6 }));
    this.group.add(this.lip, this.inside, this.teeth, this.tongue);
    for (const m of [this.lip, this.inside, this.teeth]) m.frustumCulled = false;
  }
  z(x, y) { const s = this.s, dy = y / s.h, k = 1 - s.jaw * Math.max(0, -dy) ** 1.7, dx = x / (s.w * k); const dz = Math.sqrt(Math.max(0, 1 - dy * dy - dx * dx)); return headPoint(V(dx, dy, dz), s).z; }
  set({ open = 0, wide = 0, smile = 0, pucker = 0, skew = 0, press = 0 }) {
    const n = this.n, W = this.s.mouth * (1 + wide * .28 - pucker * .42), O = Math.max(0, open) * .034, T = this.s.lip * (1 - press * .55 + pucker * .25);
    const lp = this.lip.geometry.attributes.position, ip = this.inside.geometry.attributes.position, tp = this.teeth.geometry.attributes.position;
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), up = sn > 0;
      const edge = Math.sqrt(Math.max(0, 1 - c * c));
      const xi = W * c * (.94 - pucker * .1), corner = c * c * (smile * .016) + c * skew * .008, arch = -smile * .003;
      const cy = this.y0 + corner + arch - open * .006;
      const yi = cy + (up ? edge * O * .42 : -edge * O * .72);
      const t = T * (up ? .85 : 1.1) * (.25 + .75 * edge), dip = up ? -Math.exp(-((c / .22) ** 2)) * T * .22 : 0;
      const xo = W * c * 1.05, yo = yi + (up ? t + dip : -t);
      const put = (row, x, y, out) => lp.setXYZ(row * (n + 1) + i, x, y, this.z(x, y) + out);
      const pf = pucker * .007;
      put(0, xo, yo, .0004); put(1, (xo * .55 + xi * .45), yo * .55 + yi * .45, .0062 + pf); put(2, (xo * .15 + xi * .85), yo * .12 + yi * .88, .0058 + pf); put(3, xi * .97, yi, -.004);
      ip.setXYZ(i, xi * .98, yi, this.z(xi, yi) + .0006); ip.setXYZ(n + 1 + i, 0, cy - O * .15, this.z(0, cy) - .004);
      const ty = up ? yi - .0005 : cy + O * .42 * edge - Math.min(O * .55, .0075) * edge;
      tp.setXYZ(i, xi * .86, up ? ty : ty, this.z(xi * .86, yi) + .0014); tp.setXYZ(n + 1 + i, xi * .4, up ? ty : ty, this.z(xi * .4, yi) + .0014);
    }
    for (const m of [this.lip, this.inside, this.teeth]) { m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals(); }
    this.teeth.visible = O > .004; this.inside.visible = O > .0006;
    this.tongue.visible = O > .012; this.tongue.scale.set(W * .5, O * .24, .008); this.tongue.position.set(0, this.y0 - open * .006 - O * .55, this.z(0, this.y0) - .002);
  }
}

function buildHead(spec) {
  const s = spec.head, g = new THREE.Group(), skin = clay(spec.skin);
  skin.bumpMap = bump(); g.add(mesh(headGeometry(s), skin));
  const lidMat = clay(new THREE.Color(spec.skin).multiplyScalar(.9)), face = { lids: [], eyes: [], brows: [] };
  const zAt = (x, y) => { const dy = y / s.h, k = 1 - s.jaw * Math.max(0, -dy) ** 1.7, dx = x / (s.w * k); return headPoint(V(dx, dy, Math.sqrt(Math.max(0, 1 - dy * dy - dx * dx))), s).z; };
  const eT = eyeTexture(spec.iris), eyeMat = new THREE.MeshStandardMaterial({ map: eT, roughness: .16 });
  for (const sd of [-1, 1]) {
    const ex = sd * s.eyeX, ey = s.eyeY, r = s.eyeR, h = new THREE.Group(); h.position.set(ex, ey, zAt(ex, ey) - r * .52);
    const ball = mesh(new THREE.SphereGeometry(r, 28, 20), eyeMat, false); h.add(ball); face.eyes.push(ball);
    const up = mesh(new THREE.SphereGeometry(r * 1.13, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lidMat, false), lo = mesh(new THREE.SphereGeometry(r * 1.10, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidMat, false);
    lidMat.side = THREE.DoubleSide; h.add(up, lo); face.lids.push({ up, lo, sd });
    if (spec.lash) { const l = mesh(new THREE.TorusGeometry(r * 1.13, .0016, 6, 26, Math.PI), new THREE.MeshStandardMaterial({ color: '#1d1512' }), false); l.rotation.x = Math.PI / 2; up.add(l); }
    g.add(h);
    const curve = new THREE.CatmullRomCurve3([V(-sd * .021, -.003, 0), V(-sd * .004, .003, .003), V(sd * .024, -.004, -.006)]);
    const bg = new THREE.TubeGeometry(curve, 14, spec.browR, 8), bp = bg.attributes.position;
    const b = mesh(bg, clay(spec.browColor), false); b.scale.y = 1.15; const by = ey + s.browUp; b.position.set(ex * 1.02, by, zAt(ex, by) + .003); b.userData = { x: ex * 1.02, y: by, z: zAt(ex, by) + .003, sd }; g.add(b); face.brows.push(b); void bp;
    // ear
    const ear = new THREE.Group(); ear.position.set(sd * s.w * .97, -.004, -.006); ear.rotation.set(0, sd * -.35, sd * -.1);
    const o = mesh(new THREE.SphereGeometry(.026, 16, 12), skin); o.scale.set(.42, 1.12, .8); ear.add(o); const inr = mesh(new THREE.TorusGeometry(.013, .0045, 8, 16, 4.6), skin); inr.position.set(sd * .009, .003, .004); inr.rotation.set(0, sd * 1.4, .6); ear.add(inr); g.add(ear);
  }
  // nose: bridge, ball and nostrils pressed on as separate bits of clay
  const nz = zAt(0, s.noseY), nose = new THREE.Group(); nose.position.set(0, s.noseY, nz);
  const br = mesh(new THREE.SphereGeometry(1, 20, 16), skin); br.scale.set(s.nose * .52, s.nose * 1.75, s.nose * .72); br.position.set(0, s.nose * 1.25, -.002); br.rotation.x = -.16; nose.add(br);
  const tip = mesh(new THREE.SphereGeometry(1, 20, 16), skin); tip.scale.set(s.nose * .86, s.nose * .74, s.nose * .95); tip.position.set(0, 0, s.nose * .55); nose.add(tip);
  for (const sd of [-1, 1]) { const n = mesh(new THREE.SphereGeometry(1, 14, 10), skin); n.scale.set(s.nose * .46, s.nose * .42, s.nose * .6); n.position.set(sd * s.nose * .72, -.001, s.nose * .2); nose.add(n); }
  g.add(nose);
  const mouth = new Mouth(s, clay(spec.lipColor, { roughness: .5 }), s.mouthY); g.add(mouth.group); mouth.set({});
  spec.hair(g, s, zAt);
  return { group: g, face, mouth, zAt };
}

// ---- hair: hundreds of pressed-on pieces, instanced ----
function pieces(geo, mat, list) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((l, i) => { o.position.copy(l.p); o.quaternion.copy(l.q || new THREE.Quaternion()); o.scale.copy(l.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(l.c)); });
  m.castShadow = true; m.receiveShadow = true; return m;
}
const onHead = (th, ph, s, lift) => { const d = V(Math.sin(th) * Math.sin(ph), Math.cos(ph), Math.cos(th) * Math.sin(ph)); return { p: headPoint(d, s).add(d.clone().multiplyScalar(lift)), n: d }; };

function silverCrop(g, s) {
  const list = [], cols = ['#c9c6bf', '#b3afa8', '#dedad2', '#9c9993', '#d2cfc8'];
  for (let i = 0; i < 430; i++) {
    const th = R(-Math.PI, Math.PI), front = Math.cos(th), max = front > .55 ? .80 : front > 0 ? 1.18 - front * .2 : 1.95, ph = Math.acos(1 - rndPow() * (1 - Math.cos(max)));
    const { p, n } = onHead(th, ph, s, .008 + (front > .2 ? .010 * (1 - ph) : .003));
    const flow = front > .5 ? V(.85, -.18 - Math.max(0, ph - .6), .35) : front > -.3 ? V(.25, -.75, -.7) : V(.12 * Math.sign(n.x), -1, .15), t = flow.sub(n.clone().multiplyScalar(flow.dot(n))).normalize();
    const m = new THREE.Matrix4().makeBasis(t.clone().cross(n).normalize(), t, n), q = new THREE.Quaternion().setFromRotationMatrix(m), len = front > .3 ? R(.024, .036) : R(.016, .026);
    list.push({ p, q, s: V(R(.007, .011), len, R(.006, .009)), c: cols[Math.floor(R(0, 5))] });
  }
  for (let i = 0; i < 17; i++) { const t = i / 16, x = -.062 + t * .125; list.push({ p: V(x, s.h * .80 - Math.abs(t - .25) * .018, s.d * .66 + .010 - t * .014), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(.55, 0, -1.05 - t * .2)), s: V(.010, R(.030, .040), .009), c: cols[i % 5] }); }
  g.add(pieces(new THREE.SphereGeometry(1, 10, 8), clay('#ffffff', { roughness: .8 }), list)); cap(g, s, '#a19d96', f => (f > .55 ? .72 : f > 0 ? 1.08 - f * .2 : 1.85));
}
// A thin cap of colour under the pieces, so no scalp shows between them.
function cap(g, s, color, reach) {
  const geo = new THREE.SphereGeometry(1, 48, 32), P = geo.attributes.position, d = V(0, 0, 0);
  for (let i = 0; i < P.count; i++) { d.fromBufferAttribute(P, i).normalize(); const front = d.z / (Math.hypot(d.x, d.z) || 1), k = Math.min(1, Math.max(0, (reach(front) - Math.acos(d.y)) / .12)), p = headPoint(d.clone(), s); p.add(d.multiplyScalar(-.012 + .017 * k)); P.setXYZ(i, p.x, p.y, p.z); }
  geo.computeVertexNormals(); g.add(mesh(geo, clay(color, { roughness: .95 })));
}
const rndPow = () => R(0, 1) ** .85;
function curlsAndBeard(g, s) {
  const list = [], cols = ['#2a1d17', '#33241b', '#211611', '#3d2b20'];
  // Laid on in a sunflower spiral, so there are no bald patches, then nudged so it is not neat.
  for (let i = 0, N = 420; i < N; i++) {
    const th = Math.atan2(Math.sin(i * 2.39996), Math.cos(i * 2.39996)) + R(-.09, .09), front = Math.cos(th), max = front > .55 ? .82 : front > 0 ? 1.30 - front * .3 : 1.95, ph = Math.acos(1 - (i + .5) / N * (1 - Math.cos(1.95))) + R(-.05, .05);
    if (ph > max) continue;
    const { p } = onHead(th, ph, s, R(.006, .026)); const r = R(.012, .020);
    list.push({ p, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R(0, 6), R(0, 6), R(0, 6))), s: V(r, r, r), c: cols[Math.floor(R(0, 4))] });
  }
  g.add(pieces(new THREE.TorusGeometry(.72, .42, 8, 14), clay('#ffffff', { roughness: .85 }), list)); cap(g, s, '#241812', f => (f > .55 ? .74 : f > 0 ? 1.20 - f * .3 : 1.92));
  const b = [];
  for (let i = 0; i < 360; i++) {
    const th = R(-1.62, 1.62), y = R(-1.0, -.10), side = Math.abs(th) / 1.62;
    if (y > -.20 - .42 * (1 - side) + .30 * side * side) continue;
    const ph = Math.acos(y), { p, n } = onHead(th, ph, s, .004);
    if (Math.abs(p.x) < s.mouth * 1.22 && p.y > s.mouthY - .019 && p.y < s.mouthY + .019) continue;
    b.push({ p, q: new THREE.Quaternion().setFromUnitVectors(UP, n.clone().add(V(0, -1.1, .2)).normalize()), s: V(R(.0055, .0085), R(.010, .017), R(.0055, .0085)), c: cols[Math.floor(R(0, 4))] });
  }
  for (let i = 0; i < 26; i++) { const t = i / 25 * 2 - 1, x = t * s.mouth * 1.12, y = s.mouthY + .0165 - t * t * .010; b.push({ p: V(x, y, headPoint(V(x / s.w, y / s.h, Math.sqrt(Math.max(0, 1 - (y / s.h) ** 2 - (x / s.w) ** 2))), s).z + .004), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(.3, 0, t * 1.1)), s: V(.0055, .0095, .006), c: cols[i % 4] }); }
  g.add(pieces(new THREE.SphereGeometry(1, 9, 7), clay('#ffffff', { roughness: .9 }), b));
}

export const SPECS = {
  nell: {
    height: 1.0, skin: '#b77f58', iris: '#4f6b4a', lipColor: '#9c4a3f', browColor: '#8f8b84', browR: .0036, lash: true,
    head: { w: .100, h: .146, d: .118, jaw: .42, cheek: .010, chin: .010, eyeX: .042, eyeY: .012, eyeR: .0235, browUp: .046, noseY: -.030, nose: .0150, mouthY: -.076, mouth: .031, lip: .0072 },
    shoulder: .172, build: 'nell', hair: silverCrop,
  },
  dez: {
    height: .965, skin: '#a8704a', iris: '#6a4a2c', lipColor: '#8e4a3e', browColor: '#241812', browR: .0058, lash: false,
    head: { w: .114, h: .136, d: .122, jaw: .26, cheek: .014, chin: .012, eyeX: .044, eyeY: .014, eyeR: .0225, browUp: .043, noseY: -.026, nose: .0195, mouthY: -.069, mouth: .032, lip: .0066 },
    shoulder: .205, build: 'dez', hair: curlsAndBeard,
  },
};

export function buildPuppet(name) {
  const spec = SPECS[name], root = new THREE.Group(), skin = clay(spec.skin), nell = name === 'nell';
  const topMap = nell ? knit('#d49a2e', '#8f6217', '#ffd98a', 4) : knit('#a63d2a', '#6d2417', '#e88a6d', 0);
  const top = cloth(topMap, [5, 5]), topArm = cloth(topMap, [2, 3]), legs = cloth(felt(nell ? '#2c3a3d' : '#38445c'), [2, 3]);
  const pelvis = new THREE.Group(); pelvis.position.y = .90; root.add(pelvis);
  pelvis.add(lathe(nell ? [[0, -.10], [.10, -.09], [.150, -.02], [.142, .05], [.120, .10], [0, .11]] : [[0, -.10], [.12, -.09], [.165, -.02], [.168, .05], [.160, .10], [0, .11]], legs, .74));
  const chest = new THREE.Group(); chest.position.y = .06; pelvis.add(chest);
  if (nell) {
    chest.add(lathe([[0, -.02], [.118, -.02], [.116, .06], [.128, .18], [.150, .28], [.152, .34], [.118, .405], [.060, .435], [.046, .45], [0, .45]], cloth(felt('#ece2cd'), [3, 3]), .68));
    // open cardigan: a lathe with the front left out
    const pr = [[.168, -.24], [.166, -.10], [.140, .02], [.136, .08], [.148, .18], [.168, .28], [.170, .335], [.134, .405], [.078, .440]].map(([r, y]) => new THREE.Vector2(r, y));
    const cg = new THREE.LatheGeometry(pr, 40, .36, Math.PI * 2 - .72); cg.scale(1, 1, .76); cg.computeVertexNormals(); const cm = top.clone(); cm.side = THREE.DoubleSide; chest.add(mesh(cg, cm));
    for (const sd of [-1, 1]) { // button band
      const c = new THREE.CatmullRomCurve3(pr.map(p => V(sd * Math.sin(.36) * p.x, p.y, Math.cos(.36) * p.x * .76))); chest.add(mesh(new THREE.TubeGeometry(c, 30, .0085, 8), top));
      if (sd > 0) for (let i = 1; i < 6; i++) { const p = c.getPoint(i / 6.6); const b = mesh(new THREE.CylinderGeometry(.0085, .0085, .006, 14), clay('#4a2f1c')); b.rotation.x = Math.PI / 2; b.position.copy(p).add(V(.004, 0, .010)); chest.add(b); }
    }
    const pin = mesh(new THREE.SphereGeometry(.013, 14, 10), clay('#1f5c5f', { roughness: .3 })); pin.scale.z = .5; pin.position.set(-.088, .300, .108); chest.add(pin);
  } else {
    chest.add(lathe([[0, -.09], [.172, -.088], [.180, -.05], [.176, .06], [.182, .18], [.198, .28], [.194, .345], [.146, .410], [.082, .440], [0, .445]], top, .72));
    const hem = mesh(new THREE.TorusGeometry(.172, .014, 10, 36), topArm); hem.rotation.x = Math.PI / 2; hem.scale.set(1, .74, 1); hem.position.y = -.082; chest.add(hem);
    const col = mesh(new THREE.TorusGeometry(.070, .017, 10, 28), topArm); col.rotation.x = Math.PI / 2 - .12; col.position.set(0, .436, .004); chest.add(col);
    const hp = new THREE.Group(), blk = new THREE.MeshStandardMaterial({ color: '#25272a', roughness: .5 });
    const band = mesh(new THREE.TorusGeometry(.098, .0085, 10, 30, Math.PI * 1.25), blk); band.rotation.set(-Math.PI / 2 + .25, 0, -Math.PI * .125 + Math.PI); hp.add(band);
    for (const sd of [-1, 1]) { const cup = mesh(new THREE.CylinderGeometry(.036, .036, .026, 22), blk), pad = mesh(new THREE.TorusGeometry(.028, .010, 8, 20), new THREE.MeshStandardMaterial({ color: '#e0a93b', roughness: .9 })); cup.rotation.x = Math.PI / 2 - .3; cup.position.set(sd * .078, -.024, .072); pad.position.set(sd * .078, -.020, .087); pad.rotation.x = -.3; hp.add(cup, pad); }
    hp.position.set(0, .432, .012); chest.add(hp);
  }
  const neck = new THREE.Group(); neck.position.set(0, .425, .002); chest.add(neck);
  const nk = limb(.09, .041, .050, skin); nk.position.y = .075; neck.add(nk);
  const head = buildHead(spec); const hg = new THREE.Group(); hg.position.set(0, .205, .012); hg.add(head.group); neck.add(hg);
  head.group.scale.setScalar(1.12);
  if (nell) {
    const gm = new THREE.MeshStandardMaterial({ color: '#7d2f26', roughness: .35 }), s = spec.head, z = .124;
    for (const sd of [-1, 1]) {
      const rim = mesh(new THREE.TorusGeometry(.0335, .0036, 10, 34), gm); rim.position.set(sd * .0425, .008, z); rim.rotation.y = sd * .16; head.group.add(rim);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(.032, 28), new THREE.MeshStandardMaterial({ color: '#cfe4e0', transparent: true, opacity: .07, roughness: .05, metalness: .2, depthWrite: false })); lens.position.copy(rim.position); lens.rotation.copy(rim.rotation); head.group.add(lens);
      const arm = mesh(new THREE.CylinderGeometry(.0024, .0024, .115, 8), gm); arm.position.set(sd * .088, .014, z - .062); arm.rotation.set(Math.PI / 2, 0, sd * .20); head.group.add(arm);
    }
    const b = mesh(new THREE.TorusGeometry(.0095, .003, 8, 14, Math.PI), gm); b.position.set(0, .010, z + .003); head.group.add(b); void s;
  }
  const arms = [], L1 = .272, L2 = .245;
  for (const sd of [-1, 1]) {
    const sh = V(sd * spec.shoulder, .352, 0), up = new THREE.Group(), lo = new THREE.Group(), hd = hand(skin, sd);
    const r = nell ? .046 : .058;
    up.add(limb(L1, r * 1.12, r * .92, topArm)); lo.add(limb(L2 - .028, r * .94, r * .72, topArm));
    const cuff = mesh(new THREE.TorusGeometry(r * .60, r * .26, 8, 20), topArm); cuff.rotation.x = Math.PI / 2; cuff.position.y = -L2 + .022; lo.add(cuff);
    up.position.copy(sh); chest.add(up, lo, hd); arms.push({ sd, sh, up, lo, hand: hd });
  }
  const legsA = [], K1 = .43, K2 = .42;
  for (const sd of [-1, 1]) {
    const hip = V(sd * (nell ? .070 : .085), -.03, 0), up = new THREE.Group(), lo = new THREE.Group(), ft = new THREE.Group(), r = nell ? .066 : .078;
    up.add(limb(K1, r, r * .78, legs)); lo.add(limb(K2 - .02, r * .80, r * .68, legs));
    const shoe = mesh(new THREE.SphereGeometry(1, 20, 14), clay(nell ? '#5d2c20' : '#3b3a37', { roughness: .45 })); shoe.scale.set(.044, .040, .092); shoe.position.set(0, -.010, .036); ft.add(shoe);
    const sole = mesh(new THREE.CylinderGeometry(1, 1, .016, 22), clay(nell ? '#22160f' : '#d8cfbb')); sole.scale.set(.046, 1, .094); sole.position.set(0, -.042, .036); ft.add(sole);
    pelvis.add(up, lo, ft); legsA.push({ sd, hip, up, lo, foot: ft });
  }
  root.scale.setScalar(spec.height * 1.04);
  const mug = mesh(new THREE.CylinderGeometry(.034, .030, .078, 20), clay('#1f5c5f', { roughness: .35 })); mug.visible = false; arms[1].hand.add(mug); mug.position.set(0, -.066, .045); mug.rotation.x = 0;
  return { name, spec, root, pelvis, chest, neck, head: hg, face: head.face, mouth: head.mouth, arms, legs: legsA, L: [L1, L2], K: [K1, K2], mug, materials: [skin, top, topArm, legs] };
}

const _d = V(0, 0, 0), _p = V(0, 0, 0), _e = V(0, 0, 0), _q = new THREE.Quaternion(), _a = V(0, 0, 0);
// Two-bone reach. Everything in the parent space of the limb.
export function reach(limbs, S, T, a, b, pole) {
  _d.subVectors(T, S); let d = _d.length(); const max = (a + b) * .997; if (d > max) { d = max; } d = Math.max(d, Math.abs(a - b) + .01); _d.normalize();
  const c = (a * a + d * d - b * b) / (2 * a * d), s = Math.sqrt(Math.max(0, 1 - c * c));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  _e.copy(S).addScaledVector(_d, a * c).addScaledVector(_p, a * s);
  limbs.up.position.copy(S); limbs.up.quaternion.setFromUnitVectors(DOWN, _a.subVectors(_e, S).normalize());
  limbs.lo.position.copy(_e); _p.copy(S).addScaledVector(_d, d); limbs.lo.quaternion.setFromUnitVectors(DOWN, _a.subVectors(_p, _e).normalize());
  return _p.clone();
}
void _q;
