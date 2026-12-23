import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FRAGS, FRAG_N, FRAG_OFF, FS, type FragName, type Fragments } from '../../sim/Fragments';
import { RNG } from '../../core/math';
import { patch } from '../shared';

type C3 = [number, number, number];
/** Surface of one part of a piece: tint = takes the piece's own colour, otherwise the baked one. metal < 0 means clear glass or plastic. */
interface Skin { tint?: number; c?: C3; rough: number; metal: number }
const BLACK: Skin = { c: [0.02, 0.021, 0.023], rough: 0.62, metal: 0 }, DARK: Skin = { c: [0.012, 0.012, 0.013], rough: 0.85, metal: 0 }, STEEL: Skin = { c: [0.46, 0.47, 0.49], rough: 0.42, metal: 1 }, PRIMER: Skin = { c: [0.2, 0.2, 0.2], rough: 0.7, metal: 0.1 }, GLASS: Skin = { tint: 1, rough: 0.06, metal: -1 };
const own = (rough: number, metal: number): Skin => ({ tint: 1, rough, metal });
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const small = new Set<FragName>(['cube', 'bolt', 'clod', 'stone', 'clump']), shadowed = new Set<FragName>(['panel', 'chunk', 'sheet', 'slat', 'bracket', 'spring', 'hose', 'fin', 'rubber', 'bowl', 'plate', 'disc', 'clip', 'splinter']);

/** Flat-shaded unless smooth: broken things have hard edges. */
function skin(g: THREE.BufferGeometry, s: Skin, smooth = false) {
  let q = g.index && !smooth ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n); if (!smooth) q.computeVertexNormals(); if (q.index) q = q.toNonIndexed();
  const n = q.getAttribute('position').count, c = new Float32Array(n * 3), k = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c.set(s.c ?? [1, 1, 1], i * 3); k[i * 3] = s.tint ?? 0; k[i * 3 + 1] = s.rough; k[i * 3 + 2] = s.metal; } q.setAttribute('aCol', new THREE.BufferAttribute(c, 3)); q.setAttribute('aK', new THREE.BufferAttribute(k, 3)); return q;
}
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); return g; };
const jitter = (g: THREE.BufferGeometry, r: RNG, k: C3) => { const p = g.getAttribute('position'), m = new Map<string, C3>(); for (let i = 0; i < p.count; i++) { const id = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(5)).join(); let d = m.get(id); if (!d) m.set(id, (d = [(r.next() - 0.5) * 2 * k[0], (r.next() - 0.5) * 2 * k[1], (r.next() - 0.5) * 2 * k[2]])); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]); } return g; };
/** A torn piece of sheet: ragged outline, curved or crumpled, different on each face. */
function torn(r: RNG, hx: number, hz: number, bend: number, crumple: number, thick: number, top: Skin, under: Skin, n = 7) {
  const rim: [number, number][] = [], a0 = r.next() * 6; for (let i = 0; i < n * 2; i++) { const a = a0 + (i / (n * 2)) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.pow(Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2, 1 / 3.2), q = Math.min(sq, 1.25) * (0.7 + r.next() * 0.22) * (r.next() < 0.22 ? 0.72 : 1); rim.push([Math.max(-1, Math.min(1, c * q)) * hx, Math.max(-1, Math.min(1, s * q)) * hz]); } // a rounded slab with bites out of it
  const mid = rim.map(([x, z]) => [x * (0.45 + r.next() * 0.12), z * (0.45 + r.next() * 0.12)] as [number, number]), h = (x: number, z: number, k: number) => bend * (1 - (x / hx) ** 2) - bend * 0.5 + (k ? (r.next() - 0.5) * 2 * crumple : 0), H1 = mid.map(p => h(p[0], p[1], 1)), H0 = rim.map(p => h(p[0], p[1], 1)), hc = h(0, 0, 1);
  const face = (y: number, flip: boolean) => { const t: number[] = [], P = (p: [number, number], hh: number) => [p[0], hh + y, p[1]], tri = (a: number[], b: number[], c: number[]) => t.push(...(flip ? [...a, ...c, ...b] : [...a, ...b, ...c])); for (let i = 0; i < rim.length; i++) { const j = (i + 1) % rim.length; tri([0, hc + y, 0], P(mid[j], H1[j]), P(mid[i], H1[i])); tri(P(mid[i], H1[i]), P(mid[j], H1[j]), P(rim[j], H0[j])); tri(P(mid[i], H1[i]), P(rim[j], H0[j]), P(rim[i], H0[i])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t, 3)); return g; };
  const e: number[] = []; for (let i = 0; i < rim.length; i++) { const j = (i + 1) % rim.length, a = [rim[i][0], H0[i], rim[i][1]], b = [rim[j][0], H0[j], rim[j][1]], y = thick; e.push(a[0], a[1] + y, a[2], b[0], b[1] + y, b[2], b[0], b[1] - y, b[2], a[0], a[1] + y, a[2], b[0], b[1] - y, b[2], a[0], a[1] - y, a[2]); } const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(e, 3));
  return [skin(face(thick, false), top), skin(face(-thick, true), under), skin(eg, under)];
}
/** Seven-segment strokes are enough to read as a number plate from standing height. */
const SEG: Record<string, string> = { '4': 'bcfg', '7': 'abc', '2': 'abged', K: 'efgbc', C: 'afed', 'E': 'afged', '8': 'abcdefg', L: 'fed' };
function plate() {
  const p = [skin(box(0.304, 0.003, 0.152), { c: [0.78, 0.8, 0.8], rough: 0.4, metal: 0 }), skin(box(0.304, 0.0034, 0.024, 0, 0, -0.063), { c: [0.02, 0.09, 0.3], rough: 0.4, metal: 0 })], ink: Skin = { c: [0.015, 0.03, 0.09], rough: 0.5, metal: 0 };
  [...'7KC 482'].forEach((ch, i) => { const s = SEG[ch]; if (!s) return; const x = -0.123 + i * 0.041, z = 0.008, w = 0.024, h = 0.031, t = 0.0062; for (const q of s) { const o: Record<string, [number, number, number, number]> = { a: [0, -h, w, t], g: [0, 0, w, t], d: [0, h, w, t], f: [-w / 2, -h / 2, t, h], b: [w / 2, -h / 2, t, h], e: [-w / 2, h / 2, t, h], c: [w / 2, h / 2, t, h] }; const [dx, dz, sx, sz] = o[q]; p.push(skin(box(sx, 0.0046, sz, x + dx, 0, z + dz), ink)); } }); return p;
}
function build(name: FragName): THREE.BufferGeometry {
  const r = new RNG(name.length * 977 + name.charCodeAt(1) * 31), f = FRAGS.find(q => q.name === name)!, X = f.hx, Y = f.hy, Z = f.hz, u = (a: number, b: number) => a + (b - a) * r.next(); let p: THREE.BufferGeometry[] = [];
  const tube = (pts: THREE.Vector3[], seg: number, rad: number, side: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, rad, side, false), cyl = (r0: number, r1: number, h: number, n: number, x = 0, y = 0, z = 0) => { const g = new THREE.CylinderGeometry(r0, r1, h, n); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return g; };
  switch (name) {
    case 'cube': p = [skin(jitter(box(X * 2, Y * 2, Z * 2), r, [X * 0.32, Y * 0.2, Z * 0.32]), GLASS)]; break;
    case 'clump': for (let i = 0; i < 11; i++) p.push(skin(jitter(box(0.0135, Y * 2, 0.013, ((i % 4) - 1.5) * 0.0145 + u(-0.002, 0.002), u(-0.001, 0.001), (Math.floor(i / 4) - 1) * 0.0145 + u(-0.002, 0.002), 0, u(-0.4, 0.4), 0), r, [0.002, 0.0006, 0.002]), GLASS)); break;
    case 'shard': { const s = new THREE.Shape([new THREE.Vector2(-X, -Z * 0.5), new THREE.Vector2(X * 0.2, -Z), new THREE.Vector2(X, -Z * 0.1), new THREE.Vector2(X * 0.1, Z * 0.35), new THREE.Vector2(-X * 0.35, Z)]), g = new THREE.ExtrudeGeometry(s, { depth: Y * 2, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, Y, 0); p = [skin(g, GLASS)]; break; }
    case 'lens': p = torn(r, X, Z, Y * 1.5, 0.0008, 0.0014, GLASS, GLASS, 4); break;
    case 'panel': p = torn(r, X, Z, Y * 1.5, 0.003, 0.0026, own(0.3, 0), BLACK, 7); break;
    case 'chunk': p = torn(r, X, Z, Y * 1.5, 0.005, 0.0032, own(0.28, 0), BLACK, 10); for (let i = 0; i < 4; i++) p.push(skin(box(0.004, 0.026, Z * 1.15, (i / 3 - 0.5) * X * 1.2, -0.012 + (Math.abs(i - 1.5) < 1 ? 0.012 : -0.004), 0, 0, u(-0.1, 0.1), 0), BLACK)); p.push(skin(box(0.03, 0.018, 0.022, X * 0.25, 0.006, -Z * 0.2), BLACK)); break;
    case 'sheet': p = torn(r, X, Z, Y * 0.8, Y * 0.85, 0.0009, own(0.4, 0.35), PRIMER, 6); break;
    case 'clip': p = [skin(box(X * 1.9, 0.004, Z * 1.3, 0, -0.006), BLACK), skin(box(0.004, 0.018, Z * 1.2, X * 0.7, 0.002, 0, 0, 0, 0.18), BLACK), skin(box(X * 0.7, 0.003, Z * 0.5, -X * 0.75, 0.002, Z * 0.35, 0.3, 0.5, 0.4), BLACK), skin(box(0.012, 0.007, 0.012, -0.006, 0.0), own(0.6, 0))]; break;
    case 'slat': p = [skin(jitter(box(X * 1.5, Y * 1.1, Z * 1.6, -X * 0.22), r, [0.008, 0.001, 0.003]), own(0.35, 0)), skin(jitter(box(X * 0.5, Y * 1.1, Z * 1.5, X * 0.75, 0.004, 0.004, 0.2, 0.22, 0.12), r, [0.01, 0.001, 0.003]), own(0.35, 0)), skin(box(0.006, 0.012, 0.03, -X * 0.3, 0, 0.004), BLACK)]; break;
    case 'bracket': p = [skin(box(X * 1.9, 0.0045, Z * 1.7, 0, -Y * 0.8), own(0.5, 0.75)), skin(box(0.0045, Y * 1.8, Z * 1.6, X * 0.86, 0, 0, 0, 0, -0.14), own(0.5, 0.75)), skin(cyl(0.0068, 0.0068, 0.0052, 9, 0, 0, 0).rotateZ(Math.PI / 2).translate(-X * 0.5, -Y * 0.8, 0), DARK), skin(cyl(0.0068, 0.0068, 0.0052, 9).rotateZ(Math.PI / 2).translate(X * 0.2, -Y * 0.8, 0.005), DARK)]; break;
    case 'bolt': p = [skin(cyl(Y, Y, 0.0085, 6, -X * 0.75), STEEL), skin(cyl(Y * 0.52, Y * 0.48, X * 1.6, 7, X * 0.2), { ...STEEL, rough: 0.55 }), skin(cyl(Y * 0.98, Y * 0.98, 0.0062, 6, X * 0.42), { c: [0.42, 0.34, 0.16], rough: 0.45, metal: 1 })]; break;
    case 'spring': { const c: THREE.Vector3[] = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2 * 4.3; c.push(V((i / 40 - 0.5) * X * 2, Math.cos(a) * (Y - 0.007), Math.sin(a) * (Z - 0.007))); } p = [skin(tube(c, 84, 0.0065, 5), own(0.45, 0.2), true)]; break; }
    case 'hose': { const c = [V(-X, 0, -Z * 0.5), V(-X * 0.4, 0, Z * 0.35), V(X * 0.3, 0, Z * 0.5), V(X * 0.85, 0, -Z * 0.3)]; p = [skin(tube(c, 12, 0.0185, 9), { ...BLACK, rough: 0.7 }, true), skin(tube([c[0], V(-X * 0.93, 0, -Z * 0.36)], 1, 0.0205, 9), STEEL, true), skin(new THREE.CircleGeometry(0.0165, 9).rotateY(-Math.PI / 2 - 0.5).translate(-X * 1.001, 0, -Z * 0.51), DARK)]; break; }
    case 'fin': for (let i = 0; i < 13; i++) { const z = (i / 12 - 0.5) * Z * 1.9; p.push(skin(box(X * u(1.5, 1.95), 0.0016, 0.0062, u(-0.006, 0.006), Math.sin(i * 0.9) * 0.0035, z, u(-0.25, 0.25), 0, u(-0.05, 0.05)), { c: [0.5, 0.51, 0.52], rough: 0.4, metal: 1 })); } for (let i = 0; i < 9; i++) p.push(skin(box(0.0014, 0.014, Z * 1.85, (i / 8 - 0.5) * X * 1.7, 0, 0, u(-0.05, 0.05), u(-0.12, 0.12), u(-0.5, 0.5)), { c: [0.36, 0.37, 0.38], rough: 0.5, metal: 1 })); break;
    case 'rubber': { p = torn(r, X, Z, Y * 1.6, 0.0015, 0.0045, { ...BLACK, rough: 0.92 }, { c: [0.016, 0.016, 0.017], rough: 0.95, metal: 0 }, 5); for (let i = 0; i < 6; i++) p.push(skin(box(0.017, 0.007, 0.02, (i % 3 - 1) * 0.034, 0.011 - Math.abs(i % 3 - 1) * 0.005, i < 3 ? -0.012 : 0.014, 0, 0.2, 0), { ...BLACK, rough: 0.92 })); break; }
    case 'bowl': { const g = new THREE.SphereGeometry(1, 9, 5, 0.3, 4.6, 0.25, 1.25); g.scale(X, Y * 2, Z); g.translate(0, -Y, 0); const q = g.clone().scale(1.05, 1.04, 1.05); p = [skin(g, { c: [0.8, 0.81, 0.83], rough: 0.09, metal: 1 }), skin(q.translate(0, -0.002, 0), BLACK)]; break; }
    case 'plate': p = plate(); break;
    case 'stone': p = [skin(jitter(new THREE.IcosahedronGeometry(1, 0).scale(X, Y, Z), r, [X * 0.24, Y * 0.24, Z * 0.24]), own(0.95, 0))]; break;
    case 'clod': p = [skin(jitter(new THREE.OctahedronGeometry(1, 0).scale(X, Y, Z), r, [X * 0.3, Y * 0.3, Z * 0.3]), own(1, 0))]; break;
    case 'splinter': { const g = box(X * 2, Y * 2, Z * 2), a = g.getAttribute('position'); for (let i = 0; i < a.count; i++) { const x = a.getX(i), k = x > 0 ? 0.18 : 0.7; a.setXYZ(i, x * (a.getZ(i) > 0 ? 1 : 0.72), a.getY(i) * k, a.getZ(i) * k + (x > 0 ? 0.004 : 0)); } p = [skin(g, own(0.85, 0))]; break; }
    case 'disc': { const g = new THREE.LatheGeometry([[0.012, -0.01], [0.03, -0.01], [0.032, -0.004], [0.052, -0.004], [0.054, -0.014], [0.07, -0.014], [0.064, -0.005], [0.07, 0], [0.064, 0.005], [0.07, 0.014], [0.054, 0.014], [0.052, 0.004], [0.032, 0.004], [0.03, 0.012], [0.012, 0.012]].map(q => new THREE.Vector2(q[0], q[1])), 18); p = [skin(g, { c: [0.3, 0.3, 0.31], rough: 0.45, metal: 1 }), skin(cyl(0.012, 0.012, 0.02, 8).rotateZ(Math.PI / 2), DARK)]; break; }
  }
  const g = mergeGeometries(p)!; g.computeBoundingSphere(); return g;
}

/** Draws every fragment: one instanced mesh per shape, one shared material, matrices touched only while a piece moves. */
export class Shards {
  root = new THREE.Group(); private m: THREE.InstancedMesh[] = []; private tint: THREE.InstancedBufferAttribute[] = []; private cullT = 0; private replayed: number[] = []; private p3 = new Float32Array(3); private q4 = new Float32Array(4); private ready = false;
  constructor(parent: THREE.Object3D, private f: Fragments) {
    parent.add(this.root); this.root.matrixAutoUpdate = false; const mat = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), {
      key: 'shards', vertPars: 'attribute vec3 aCol,aK,aTint; attribute float aSm; varying vec3 vCl; varying vec3 vKk; varying float vSd; varying float vDs;',
      vertMain: `vec3 io_=vec3(0.); float ds_=0.;
        #ifdef USE_INSTANCING
          io_=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; ds_=distance(io_,cameraPosition); transformed*=ds_>(aSm>.5?52.:95.)?0.:1.+aSm*clamp(ds_*.035-.12,0.,1.3);
        #endif
        vDs=ds_; vCl=mix(aCol,aTint,aK.x); vKk=aK; vSd=fract(io_.x*7.13+io_.z*3.71);`,
      fragPars: 'varying vec3 vCl; varying vec3 vKk; varying float vSd; varying float vDs;', albedo: 'bool isG=vKk.z<-.5; diffuseColor.rgb=isG?vCl*.32:vCl*(.8+.4*vSd);', rough: 'roughnessFactor=vKk.y;', metal: 'metalnessFactor=max(vKk.z,0.);',
      emissive: `if(isG){ vec3 Vd=normalize(vWPos-cameraPosition), Ng=normalize(cross(dFdx(vWPos),dFdy(vWPos))); float th=pow(1.-abs(dot(Ng,Vd)),2.); totalEmissiveRadiance+=vCl*(uAmb*(.2+.35*th)+uSunCol*.045*(.3+max(0.,uSunDir.y))); // light passing through
        float tw=fract(dot(Vd,vec3(5.,3.,7.))*3.+vSd*17.); totalEmissiveRadiance+=step(.93,tw)*vCl*(uSunCol*.35+uAmb*.8)*smoothstep(38.,6.,vDs); }`,
    });
    FRAGS.forEach(t => { const g = build(t.name), n = g.getAttribute('position').count; g.setAttribute('aSm', new THREE.BufferAttribute(new Float32Array(n).fill(small.has(t.name) ? 1 : 0), 1)); const c = new THREE.InstancedBufferAttribute(new Float32Array(t.cap * 3), 3); c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTint', c); const m = new THREE.InstancedMesh(g, mat, t.cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.castShadow = shadowed.has(t.name); m.receiveShadow = true; m.name = 'frag-' + t.name; this.root.add(m); this.m.push(m); this.tint.push(c); });
  }
  private put(t: number, k: number, x: number, y: number, z: number, a: number, b: number, c: number, d: number, s: number) { const h = (Math.sin(k * 12.9898 + t * 7.1) * 43758.5453) % 1, sx = s * (1 + h * 0.3), sz = s * (1 - h * 0.3); const e = this.m[t].instanceMatrix.array as Float32Array, o = k * 16, x2 = a + a, y2 = b + b, z2 = c + c, xx = a * x2, xy = a * y2, xz = a * z2, yy = b * y2, yz = b * z2, zz = c * z2, wx = d * x2, wy = d * y2, wz = d * z2; e[o] = (1 - (yy + zz)) * sx; e[o + 1] = (xy + wz) * sx; e[o + 2] = (xz - wy) * sx; e[o + 3] = 0; e[o + 4] = (xy - wz) * s; e[o + 5] = (1 - (xx + zz)) * s; e[o + 6] = (yz + wx) * s; e[o + 7] = 0; e[o + 8] = (xz + wy) * sz; e[o + 9] = (yz - wx) * sz; e[o + 10] = (1 - (xx + yy)) * sz; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1; }
  /** alpha blends the last two fragment steps. T is set during a replay and shows the pieces as they were then. */
  update(cam: THREE.Vector3, alpha: number, rdt: number, T: number | null, T0: number) {
    const f = this.f, lo = FRAGS.map(() => 1e9), hi = FRAGS.map(() => -1), P = f.p, B = f.pp, Q = f.q, C = f.pq;
    const write = (i: number, pose: boolean) => {
      const t = f.type(i), k = i - FRAG_OFF[t], a = i * 3, b = i * 4; lo[t] = Math.min(lo[t], k); hi[t] = Math.max(hi[t], k); if (f.state[i] === FS.Free) { this.put(t, k, 0, -999, 0, 0, 0, 0, 1, 0); return; } this.tint[t].array.set(f.col.subarray(a, a + 3), k * 3);
      if (pose) { if (f.poseAt(i, T!, this.p3, this.q4)) this.put(t, k, this.p3[0], this.p3[1], this.p3[2], this.q4[0], this.q4[1], this.q4[2], this.q4[3], f.size[i]); else this.put(t, k, 0, -999, 0, 0, 0, 0, 1, 0); return; }
      if (f.state[i] === FS.Resting) { this.put(t, k, P[a], P[a + 1], P[a + 2], Q[b], Q[b + 1], Q[b + 2], Q[b + 3], f.size[i]); return; }
      const g = 1 - alpha; let sg = 0; for (let e = 0; e < 4; e++) sg += C[b + e] * Q[b + e]; sg = sg < 0 ? -1 : 1; const x = C[b] * g + Q[b] * alpha * sg, y = C[b + 1] * g + Q[b + 1] * alpha * sg, z = C[b + 2] * g + Q[b + 2] * alpha * sg, w = C[b + 3] * g + Q[b + 3] * alpha * sg, l = 1 / Math.hypot(x, y, z, w); this.put(t, k, B[a] * g + P[a] * alpha, B[a + 1] * g + P[a + 1] * alpha, B[a + 2] * g + P[a + 2] * alpha, x * l, y * l, z * l, w * l, f.size[i]);
    };
    if (T !== null) { if (!this.replayed.length) for (let i = 0; i < FRAG_N; i++) if (f.movedSince(i, T0)) this.replayed.push(i); for (const i of this.replayed) write(i, true); }
    else { if (this.replayed.length) { for (const i of this.replayed) f.dirty[i] = 1; this.replayed.length = 0; } if (!f.live && this.ready) { let any = false; for (const m of this.m) { if (m.count) any = true; m.count = 0; m.visible = false; } if (any) f.dirty.fill(0); return; } for (const i of f.moving) f.dirty[i] = 1; for (let i = 0; i < FRAG_N; i++) if (f.dirty[i]) { f.dirty[i] = 0; write(i, false); } }
    this.ready = true; for (let t = 0; t < FRAGS.length; t++) { if (hi[t] < 0) continue; const m = this.m[t], c = this.tint[t]; if (m.instanceMatrix.updateRanges.length > 6) { for (const q of [m.instanceMatrix, c]) { q.clearUpdateRanges(); q.addUpdateRange(0, q.array.length); } } m.instanceMatrix.addUpdateRange(lo[t] * 16, (hi[t] - lo[t] + 1) * 16); m.instanceMatrix.needsUpdate = true; c.addUpdateRange(lo[t] * 3, (hi[t] - lo[t] + 1) * 3); c.needsUpdate = true; m.count = Math.max(m.count, hi[t] + 1); m.visible = true; }
    this.cullT -= rdt; if (this.cullT <= 0) { this.cullT = 0.35; FRAGS.forEach((t, k) => { const m = this.m[k], lim = small.has(t.name) ? 3000 : 9200; let see = false, top = 0; for (let i = FRAG_OFF[k]; i < FRAG_OFF[k] + t.cap; i++) if (f.state[i] !== FS.Free) { top = i - FRAG_OFF[k] + 1; if (!see) { const x = P[i * 3] - cam.x, z = P[i * 3 + 2] - cam.z; if (x * x + z * z < lim) see = true; } } m.count = top; m.visible = see && top > 0; }); }
  }
  /** Triangles on screen, for the performance check. */
  tris() { return this.m.reduce((a, m) => a + (m.visible ? (m.count * m.geometry.getAttribute('position').count) / 3 : 0), 0); }
}
