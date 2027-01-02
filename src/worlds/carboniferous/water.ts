/** All standing and flowing water at y = 0 shares one mirror; colour blends from river silt over peat tea to the grey-green bay. */
import * as THREE from 'three';
import type { Stage } from '../../core/Stage.ts';
import type { Water, WaterDef } from '../../render/Water.ts';
import { WHOLE, channelD, redM, shoreZ, splayM } from './site.ts';

export function buildWater(s: Stage) {
  const sheets: Water[] = [];
  const add = (d: Omit<WaterDef, 'bed'> & { bed?: WaterDef['bed'] }) => { const w = s.addWater({ foam: 0, shade: '#1d2416', evidence: 'A', ...d, mirror: !sheets.length }); if (sheets.length) { (w as any).wantMirror = (sheets[0] as any).wantMirror; s.mirrors[0].hide.push(w.mesh); } sheets.push(w); return w; };
  const only = (f: (x: number, z: number) => boolean) => (x: number, z: number) => f(x, z) ? s.h(x, z) : 9;
  // L-CH with the scoured breach, turbid and slow
  add({ y: 0, rect: [-112, -94, 6, 356], step: 2, bed: only((x, z) => channelD(x, z) < 26 && channelD(x, z) > -14), color: '#4d3f2a', clarity: 0.55, flow: [0.02, -0.28], wave: 0.55, scale: 0.03 });
  // hollows of the peat forest, the pool and the back swamp: still and black
  add({ y: 0, rect: [6, -70, 190, 46], step: 1.5, bed: only((x, z) => channelD(x, z) >= 24 && z - shoreZ(x) > 9), color: '#150d05', clarity: 0.3, flow: [0, 0], wave: 0.1, scale: 0.03 });
  add({ y: 0, rect: [-190, -110, -30, 330], step: 4, bed: only((x, z) => channelD(x, z) <= -12 && z - shoreZ(x) > 9), color: '#150d05', clarity: 0.3, wave: 0.1, scale: 0.03 });
  // L-BAY: brackish, hand-high ripples, tides too small to see
  const near = add({ y: 0, rect: [-240, -330, 330, -66], step: 6, bed: only((x, z) => z - shoreZ(x) <= 10 && (z < -93 || channelD(x, z) >= 24 || channelD(x, z) < -14)), color: '#4a5142', clarity: 1.1, flow: [0.03, 0.02], wave: 0.75, scale: 0.035, foam: 0.05 });
  const far = add({ y: 0, rect: [-4400, -4500, 4400, 0], step: 180, bed: (x, z) => (x > -240 && x < 330 && z > -330 && z < 30) ? 9 : z - shoreZ(x) < 40 ? -3 : 9, color: '#4a5142', clarity: 1.1, wave: 0.75, scale: 0.02 });
  for (const w of [near, far]) w.mat.fragmentShader = w.mat.fragmentShader.replace('vec3 scat = uColor', 'vec3 scat = mix( uColor, vec3( 0.075, 0.049, 0.023 ), 0.85 * exp( - pow( max( 0.0, length( ( vWPos.xz - vec2( -3.0, -94.0 ) ) * vec2( 1.0, 0.45 ) ) - 7.0 + 5.0 * ( texture2D( uNoise, vWPos.xz * 0.02 ).r - 0.5 ) ) / 14.0, 2.0 ) ) )');
  // the shrinking waterhole in the red ground has its own level
  s.addWater({ y: WHOLE.y, rect: [WHOLE.x - 6, WHOLE.z - 5, WHOLE.x + 6, WHOLE.z + 5], step: 0.35, color: '#5a3320', clarity: 0.22, wave: 0.12, scale: 0.04, foam: 0, evidence: 'A', shade: '#5a5f48' });
  // reflected banks: a coarse copy of the ground that only the mirror camera sees (layer 6)
  const st = 3, x0 = -70, z0 = -96, nx = 70, nz = 64; const P: number[] = [], C: number[] = [], I: number[] = []; const g = new THREE.BufferGeometry(); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * st * (i > 50 ? 1 + (i - 50) * 0.1 : 1), z = z0 + j * st * (j > 50 ? 1 + (j - 50) * 0.14 : 1), y = s.h(x, z); P.push(x, y, z); const r = redM(x, z), q = splayM(x, z); C.push(0.05 + 0.13 * r + 0.1 * q, 0.042 + 0.02 * r + 0.085 * q, 0.027 + 0.05 * q); if (i && j) { const k = j * (nx + 1) + i; I.push(k - nx - 2, k - 1, k - nx - 1, k - nx - 1, k - 1, k); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }); m.userData.evidence = 'B'; const o = new THREE.Mesh(g, m); o.layers.set(6); o.name = 'mirror ground'; s.add(o); (s.mirrors[0].m as any).cam.layers.enable(6); s.mirrors[0].hide.push(s.terrain.group);
  return sheets;
}
