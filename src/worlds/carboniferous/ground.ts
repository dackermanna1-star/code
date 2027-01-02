/**
 * Fine ground: current ripples, mud cracks and bedding in the cut bank are added to the engine's terrain shader; trackways are small
 * patches of 1–1.5 cm mesh set into holes in the terrain. Both follow the same surface G, so nothing floats or sinks.
 */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import { rng, smoothstep } from '../../kit/noise.ts';
import { DEN, G, SNAGS, WHOLE, paint, tint } from './site.ts';

export interface Patch { x: number; z: number; ry: number; L: number; W: number; st: number; /** height change at u (along), v (across) in metres */ dh: (u: number, v: number) => number; ev: string }
/** round openings in the ground: the pitfall snag and the den floor */
const PIT = SNAGS[2]; export const HOLES: [number, number, number][] = [[PIT[0], PIT[1], 0.27], [DEN.x, DEN.z, 0.36]];

/* ------------------------------------------------------------------ trackways */
/** Diplichnites: two rows of slit-shaped prints 5–7 cm long, the track 30 cm wide overall, prints under 2 cm deep, one gentle curve (dossier §5). */
const DIP = (() => { const r = rng(41), out: [number, number, number, number, number][] = []; for (const s of [-1, 1]) for (let u = -3.15; u < 3.15; u += 0.034 + 0.012 * r()) { const c = 0.11 * Math.sin(u * 0.75 + 0.4); out.push([u + (r() - 0.5) * 0.02, c + s * (0.117 + 0.006 * (r() - 0.5)), 0.026 + 0.008 * r(), 0.0055 + 0.0035 * r(), (0.008 + 0.009 * r()) * (r() < 0.07 ? 0.2 : 1)]); } return out; })();
/** Kouphichnium: paired scratches 4–5 cm apart ending in a horseshoe-shaped resting mark (Selenichnites) */
const KOU = (() => { const r = rng(43), out: [number, number, number, number, number, number][] = []; for (let u = -0.72; u < 0.42; u += 0.021) { const c = 0.07 * Math.sin(u * 3.2); for (const s of [-1, 1]) for (let k = 0; k < 2; k++) out.push([u + k * 0.007 + r() * 0.004, c + s * (0.017 + k * 0.007), 0.0065, 0.0024, 0.0034 + 0.002 * r(), s * 0.6]); } return out; })();
/** Limnopus: hind foot with five short toes, smaller four-toed hand in front of it, alternating left and right */
const LIM = (() => { const out: [number, number, number, number, number, number][] = []; const foot = (u: number, v: number, s: number, n: number, a: number) => { out.push([u, v, 0.012 * s, 0.011 * s, 0.008, a]); for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * 0.5 + a; out.push([u + Math.cos(q) * 0.021 * s, v + Math.sin(q) * 0.021 * s, 0.0085 * s, 0.0042 * s, 0.007, q]); } }; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, u = -0.76 + i * 0.125, c = 0.05 * Math.sin(u * 1.6); foot(u, c + s * 0.058, 1.15, 5, s * 0.25); foot(u + 0.052, c + s * 0.046, 0.8, 4, -s * 0.1); } return out; })();
const marks = (list: number[][], rim: number) => { const bin = new Map<number, number[][]>(); for (const m of list) { const k = Math.round(m[0] / 0.1); for (const q of [k - 1, k, k + 1]) { const b = bin.get(q); if (b) b.push(m); else bin.set(q, [m]); } } return (u: number, v: number) => { let h = 0; for (const m of bin.get(Math.round(u / 0.1)) ?? []) { const a = m[5] ?? 0, du = u - m[0], dv = v - m[1]; const c = Math.cos(a), s = Math.sin(a), p = m.length > 5 ? (du * c + dv * s) / m[2] : du / m[3], q = m.length > 5 ? (-du * s + dv * c) / m[3] : dv / m[2]; const d = p * p + q * q; if (d < 6) h += -m[4] * Math.exp(-d * 1.1) + m[4] * rim * Math.exp(-((Math.sqrt(d) - 1.75) ** 2) * 5); } return Math.max(h, -0.019); }; };
const rest = (u: number, v: number) => { const a = (u - 0.48) / 0.032, c = (v - 0.07 * Math.sin(0.42 * 3.2)) / 0.026, d = Math.hypot(a, c); return -0.0055 * smoothstep(1.15, 0.8, d) + 0.003 * Math.exp(-((d - 1.25) ** 2) * 14) - 0.003 * Math.exp(-((d - 0.85) ** 2) * 30) * (a > -0.2 ? 1 : 0) - 0.003 * Math.exp(-c * c * 40) * smoothstep(-2.6, -1, a) * smoothstep(0, -0.6, a); };
const dip = marks(DIP, 0.35), kou = marks(KOU, 0.3), lim = marks(LIM, 0.35);
export const PATCHES: Record<'dip' | 'kou' | 'lim', Patch> = {
  dip: { x: -11.9, z: -30.6, ry: 0.96, L: 6.6, W: 0.62, st: 0.0145, dh: dip, ev: 'A' },
  kou: { x: 37.4, z: -76.9, ry: 0.35, L: 1.5, W: 0.34, st: 0.0052, dh: (u, v) => kou(u, v) + rest(u, v), ev: 'A' },
  lim: { x: 49.6, z: -76.2, ry: -0.3, L: 1.7, W: 0.3, st: 0.0075, dh: lim, ev: 'A' },
};
/** patch coordinates → world */
export const onPatch = (p: Patch, u: number, v: number): [number, number] => [p.x + u * Math.cos(p.ry) + v * Math.sin(p.ry), p.z - u * Math.sin(p.ry) + v * Math.cos(p.ry)];
/** keep loose sheets of litter and plants off prints, pit and den */
export const keepOut = (x: number, z: number, r: number) => { for (const h of HOLES) if (Math.hypot(x - h[0], z - h[1]) < h[2] + 0.12 + r) return true; for (const p of Object.values(PATCHES)) { const dx = x - p.x, dz = z - p.z, u = dx * Math.cos(p.ry) - dz * Math.sin(p.ry), v = dx * Math.sin(p.ry) + dz * Math.cos(p.ry); if (Math.abs(u) < p.L / 2 + r && Math.abs(v) < p.W / 2 + r) return true; } return false; };

const GLSL = /* glsl */ `
  { vec2 xz = vWPos.xz; float px = max( length( dFdx( xz ) ), length( dFdy( xz ) ) );
    // ripples: 5 cm on bar and tidal flat, 11 cm on the sand fan
    float shore = smoothstep( 0.44, 0.2, vWPos.y ) * smoothstep( -64.0, -70.0, xz.y ), bar = smoothstep( 1.0, 0.7, length( ( xz - vec2( -12.5, -30.0 ) ) / vec2( 5.5, 9.0 ) ) ); float fan = smoothstep( 0.55, 0.8, vSplat.y ) * smoothstep( 16.0, 22.0, xz.y ) * ( 1.0 - bar );
    float w1 = texture2D( uNoise, xz * 0.11 ).r, w2 = texture2D( uNoise, xz * 0.043 + 0.4 ).r; float m = ( shore + bar ) * smoothstep( 0.34, 0.52, w2 + 0.1 ), l = 0.05; vec2 dir = normalize( vec2( 0.22, 0.97 ) ); if ( fan > 0.0 ) { m = fan * smoothstep( 0.44, 0.58, w2 ); l = 0.11; dir = vec2( 0.966, 0.259 ); }
    m *= smoothstep( l * 0.45, l * 0.16, px ); if ( m > 0.01 ) { float ph = ( dot( xz, dir ) + 0.16 * w1 + 0.02 * texture2D( uNoise, xz * 0.9 ).b ) * 6.2832 / l; float c = cos( ph ), g = ( c + 0.35 * cos( 2.0 * ph + 0.9 ) ) * 0.3 * m; ttNrm += vec2( - dir.x, dir.y ) * g; diffuseColor.rgb *= 1.0 + 0.13 * m * sin( ph ); }
    // shrinkage cracks round the waterhole
    float rd = length( ( xz - vec2( ${WHOLE.x.toFixed(1)}, ${WHOLE.z.toFixed(1)} ) ) / vec2( ${WHOLE.rx.toFixed(1)}, ${WHOLE.rz.toFixed(1)} ) ); float ck = smoothstep( 0.72, 0.86, rd ) * smoothstep( 1.75, 1.25, rd + ( w1 - 0.5 ) * 0.5 ) * smoothstep( 0.05, 0.012, px );
    if ( ck > 0.01 ) { vec2 p = xz * 6.5 + ( vec2( w1, w2 ) - 0.5 ) * 2.0, ip = floor( p ), fp = p - ip; float d1 = 9.0; vec2 mr, mg; for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) { vec2 g = vec2( float( i ), float( j ) ), o = fract( sin( vec2( dot( ip + g, vec2( 127.1, 311.7 ) ), dot( ip + g, vec2( 269.5, 183.3 ) ) ) ) * 43758.5 ); vec2 r = g + o - fp; float d = dot( r, r ); if ( d < d1 ) { d1 = d; mr = r; mg = g; } } float e = 9.0; for ( int j = -2; j <= 2; j ++ ) for ( int i = -2; i <= 2; i ++ ) { vec2 g = mg + vec2( float( i ), float( j ) ), o = fract( sin( vec2( dot( ip + g, vec2( 127.1, 311.7 ) ), dot( ip + g, vec2( 269.5, 183.3 ) ) ) ) * 43758.5 ); vec2 r = g + o - fp; if ( dot( mr - r, mr - r ) > 0.0001 ) e = min( e, dot( 0.5 * ( mr + r ), normalize( r - mr ) ) ); } float cr = smoothstep( 0.085, 0.03, e ) * ck; diffuseColor.rgb *= ( 1.0 - 0.78 * cr ) * ( 1.0 + 0.16 * ck * smoothstep( 0.1, 0.3, e ) ); ttNrm += normalize( mr + 1e-4 ) * vec2( 1.0, -1.0 ) * smoothstep( 0.2, 0.06, e ) * ( 1.0 - cr ) * 0.35 * ck; }
    // beds of mud and sand in the steep river bank
    float bk = smoothstep( 0.955, 0.86, normalize( vGN ).y ) * smoothstep( -5.0, -8.0, xz.x ) * step( -64.0, xz.y ); if ( bk > 0.01 ) { float yy = vWPos.y + 0.05 * w1; float a = texture2D( uNoise, vec2( yy * 1.15, 0.37 + 0.002 * xz.y ) ).r, c2 = texture2D( uNoise, vec2( yy * 3.1, 0.71 + 0.003 * xz.y ) ).r; float bd = smoothstep( 0.44, 0.56, a * 0.65 + c2 * 0.35 ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * mix( vec3( 0.62, 0.66, 0.68 ), vec3( 1.75, 1.6, 1.35 ), bd ), bk * 0.8 ); }
  }`;

export function buildGround(s: Stage) {
  const m = s.terrain.material, orig = m.onBeforeCompile.bind(m); const P = Object.values(PATCHES);
  const wrap = (sh: any, r: any, cut: boolean) => { orig(sh, r); let f: string = sh.fragmentShader; if (cut) { const cond = HOLES.map(h => `length( vWPos.xz - vec2( ${h[0].toFixed(3)}, ${h[1].toFixed(3)} ) ) < ${h[2].toFixed(3)}`).concat(P.map(p => `all( lessThan( abs( mat2( ${Math.cos(p.ry).toFixed(5)}, ${Math.sin(p.ry).toFixed(5)}, ${(-Math.sin(p.ry)).toFixed(5)}, ${Math.cos(p.ry).toFixed(5)} ) * ( vWPos.xz - vec2( ${p.x.toFixed(3)}, ${p.z.toFixed(3)} ) ) ), vec2( ${(p.L / 2 - 0.03).toFixed(3)}, ${(p.W / 2 - 0.03).toFixed(3)} ) ) )`)).join(' || '); f = f.replace('float ttD = length', `if ( ${cond} ) discard;\n float ttD = length`); } sh.fragmentShader = f.replace('float roughnessFactor = ttCol.a;', GLSL + '\nfloat roughnessFactor = ttCol.a;'); };
  m.onBeforeCompile = (sh: any, r: any) => wrap(sh, r, true); m.customProgramCacheKey = () => 'joggins-terrain';
  const list: { o: THREE.Mesh; far: boolean; x: number; z: number }[] = []; const group = new THREE.Group(); group.name = 'trackways';
  for (const q0 of P) for (const far of [false, true]) { const p: Patch = far ? { ...q0, st: 0.15, dh: () => 0 } : q0;
    const pm = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); pm.userData.evidence = p.ev; const nx = Math.ceil(p.L / p.st), nz = Math.ceil(p.W / p.st); pm.onBeforeCompile = (sh: any, r: any) => wrap(sh, r, false); pm.customProgramCacheKey = () => 'joggins-skin'; const w = nx + 1, N = w * (nz + 1); const pos = new Float32Array(N * 3), nor = new Int8Array(N * 4), spl = new Uint8Array(N * 4), tin = new Uint8Array(N * 4), I: number[] = [];
    const f = (u: number, v: number) => { const [x, z] = onPatch(p, u, v); const e = Math.min(p.L / 2 - Math.abs(u), p.W / 2 - Math.abs(v)); return G(x, z) + p.dh(u, v) * smoothstep(0.03, 0.06, e) - (e < 0.02 ? 0.006 : 0); };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = (i / nx - 0.5) * p.L, v = (j / nz - 0.5) * p.W, k = j * w + i, [x, z] = onPatch(p, u, v), y = f(u, v), e = p.st * 0.8; const gu = (f(u + e, v) - f(u - e, v)) / (2 * e), gv = (f(u, v + e) - f(u, v - e)) / (2 * e), gx = gu * Math.cos(p.ry) + gv * Math.sin(p.ry), gz = -gu * Math.sin(p.ry) + gv * Math.cos(p.ry), l = Math.hypot(gx, gz, 1); pos.set([x, y, z], k * 3); nor.set([-gx / l * 127, 127 / l, -gz / l * 127, 0], k * 4); const g = G(x, z), q = paint(x, z, g, 0), sum = q[0] + q[1] + q[2] + q[3] || 1, t = tint(x, z, g), dark = 1 + Math.max(-0.35, p.dh(u, v) * 26); for (let c = 0; c < 4; c++) spl[k * 4 + c] = Math.round(q[c] / sum * 255); for (let c = 0; c < 3; c++) tin[k * 4 + c] = Math.min(255, t[c] * dark * 127.5); if (i && j) I.push(k - w - 1, k - 1, k - w, k - w, k - 1, k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aSplat', new THREE.BufferAttribute(spl, 4, true)); g.setAttribute('aTint', new THREE.BufferAttribute(tin, 4, true)); g.setIndex(I); g.computeBoundingSphere(); const o = new THREE.Mesh(g, pm); o.receiveShadow = true; o.matrixAutoUpdate = false; o.name = 'trackway'; group.add(o); list.push({ o, far, x: p.x, z: p.z });
  }
  s.add(group); return { group, update: (c: THREE.Vector3) => { for (const l of list) l.o.visible = (Math.hypot(c.x - l.x, c.z - l.z) > 15) === l.far; } };
}
