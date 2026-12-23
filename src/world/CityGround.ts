import * as THREE from 'three';
import { CityPlan, XS, ZS, NX, NZ, HWX, HWZ, CORNER_R, CURB, SIDEWALK, RIVER_ROW, RIV0, RIV1, WATER_Y, TUNNEL, BRIDGE_LINES, hEdge, vEdge, RAMP_H, RAMP_V, type Block, type Ribbon } from './CityPlan';
import { LAY, RoadGeo } from '../render/meshkit';
import { U, patch } from '../render/shared';
import { clamp } from '../core/math';

/** Meshes for everything you can drive on. */
export function buildGround(plan: CityPlan, mat: THREE.Material, parent: THREE.Object3D) {
  const add = (g: RoadGeo, name: string) => { if (!g.v) return; const m = new THREE.Mesh(g.build(), mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = name; parent.add(m); };
  const nrm = (x: number, z: number) => { const e = 0.8, h = plan.baseHeight(x, z), sx = (plan.baseHeight(x + e, z) - h) / e, sz = (plan.baseHeight(x, z + e) - h) / e, l = 1 / Math.hypot(1, sx, sz); return [-sx * l, l, -sz * l] as const; };
  const cls = (hw: number) => (hw < 7 ? 0 : hw < 10 ? 1 : 2);

  // --- junctions and the strips between them, grouped in 2x2 node chunks
  for (let ci = 0; ci < NX; ci += 2) for (let cj = 0; cj < NZ; cj += 2) {
    const g = new RoadGeo();
    for (let i = ci; i < Math.min(NX, ci + 2); i++) for (let j = cj; j < Math.min(NZ, cj + 2); j++) {
      const X = XS[i], Z = ZS[j], ax = HWX[i] + CORNER_R, az = HWZ[j] + CORNER_R, y = plan.baseHeight(X, Z), P = (dx: number, dz: number) => g.vert(X + dx, plan.baseHeight(X + dx, Z + dz), Z + dz, 0, 1, 0, dx, dz);
      void y; g.info = [4, HWX[i], HWZ[j], 0];
      const a = P(-ax, az), b = P(ax, az), c = P(ax, -az), d = P(-ax, -az); g.tri(a, b, c); g.tri(a, c, d);
      const strip = (horizontal: boolean, s0: number, s1: number, line: number, hw: number, cross: boolean) => {
        const L = s1 - s0, n = Math.max(2, Math.ceil(L / 5)); g.info = [cls(hw), hw, L, cross ? 1 : 0];
        let pa = -1, pb = -1;
        for (let k = 0; k <= n; k++) {
          const s = s0 + (L * k) / n, x = horizontal ? s : line, z = horizontal ? line : s, h = plan.baseHeight(x, z), q = nrm(x, z);
          // u is + on the right-hand side of increasing s
          const l = horizontal ? g.vert(x, h, z - hw, q[0], q[1], q[2], -hw, s - s0) : g.vert(x + hw, h, z, q[0], q[1], q[2], -hw, s - s0);
          const r = horizontal ? g.vert(x, h, z + hw, q[0], q[1], q[2], hw, s - s0) : g.vert(x - hw, h, z, q[0], q[1], q[2], hw, s - s0);
          if (k) { g.tri(pa, pb, r); g.tri(pa, r, l); } pa = l; pb = r;
        }
      };
      const ped = plan.nodes[plan.nodeId(i, j)].signal;
      if (hEdge(i, j) || RAMP_H.has(`${i},${j}`)) strip(true, X + ax, XS[i + 1] - HWX[i + 1] - CORNER_R, Z, HWZ[j], ped);
      if (vEdge(i, j) || RAMP_V.has(`${i},${j}`)) strip(false, Z + az, ZS[j + 1] - HWZ[j + 1] - CORNER_R, X, HWX[i], ped);
    }
    add(g, 'road');
  }

  // --- blocks: kerb, pavement ring, interior, lots
  for (const b of plan.blocks) {
    if (b.r0 === RIVER_ROW) { riverBlock(plan, b, add); continue; }
    const g = new RoadGeo(), out = outline(b, 0), inn = outline(b, SIDEWALK), n = out.length;
    // kerb face
    g.info = [7, 0, 0, 0];
    let u = 0; let p0 = -1, p1 = -1;
    for (let k = 0; k <= n; k++) {
      const a = out[k % n], q = out[(k + 1) % n], prev = out[(k + n - 1) % n]; if (k) u += Math.hypot(a[0] - prev[0], a[1] - prev[1]);
      const nx = -(q[1] - prev[1]), nz = q[0] - prev[0], l = Math.hypot(nx, nz) || 1, h = plan.baseHeight(a[0], a[1]);
      const lo = g.vert(a[0], h - 0.05, a[1], -nx / l, 0.15, -nz / l, u, 0), hi = g.vert(a[0], h + CURB, a[1], -nx / l, 0.5, -nz / l, u, 0.2);
      if (k) { g.tri(p0, p1, hi); g.tri(p0, hi, lo); } p0 = lo; p1 = hi;
    }
    // pavement ring
    g.info = [5, 0, 0, 1]; p0 = p1 = -1; u = 0;
    for (let k = 0; k <= n; k++) {
      const a = out[k % n], c = inn[k % n], qa = nrm(a[0], a[1]), qc = nrm(c[0], c[1]);
      const tn = Math.abs(c[0] - TUNNEL.x) < 10.2, hc = plan.baseHeight(c[0], c[1]) - (tn ? plan.parkHill(c[0], c[1]) : 0); const o = g.vert(a[0], plan.baseHeight(a[0], a[1]) + CURB, a[1], ...qa, 0, k), i = g.vert(c[0], hc + CURB, c[1], ...(tn ? qa : qc), SIDEWALK, k);
      if (k) { g.tri(p0, p1, i); g.tri(p0, i, o); } p0 = o; p1 = i;
    }
    const grid = (x0: number, x1: number, z0: number, z1: number, lift: number, step: number, info: [number, number, number, number]) => {
      if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return;
      g.info = info; const nx = Math.max(1, Math.ceil((x1 - x0) / step)), nz = Math.max(1, Math.ceil((z1 - z0) / step)), base = g.v;
      const cz = (z0 + z1) / 2;
      for (let q = 0; q <= nz; q++) for (let p = 0; p <= nx; p++) { const x = x0 + ((x1 - x0) * p) / nx, z = z0 + ((z1 - z0) * q) / nz; g.vert(x, plan.baseHeight(x, z) + CURB + lift, z, ...nrm(x, z), x - x0, z - cz); }
      for (let q = 0; q < nz; q++) for (let p = 0; p < nx; p++) { const a = base + q * (nx + 1) + p; g.tri(a, a + nx + 1, a + nx + 2); g.tri(a, a + nx + 2, a + 1); }
    };
    grid(b.x0 + SIDEWALK, b.x1 - SIDEWALK, b.z0 + SIDEWALK, b.z1 - SIDEWALK, 0, b.zone === 'P' ? 3.2 : 9, [6, 0, 0, LAY[b.layer as keyof typeof LAY]]);
    let k = 0;
    for (const l of plan.lots) if (plan.blockAt((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2) === b) grid(l.x0, l.x1, l.z0, l.z1, 0.03 + 0.005 * (k++ % 4), b.zone === 'P' ? 3.2 : 9, [6, l.stripes ?? 0, 0, LAY[l.layer as keyof typeof LAY]]);
    add(g, 'block');
  }

  // --- decks
  for (const r of plan.ribbons) if (r.kind !== 'garage') { const g = new RoadGeo(); ribbonTop(g, r, r.kind === 'highway' ? 3 : r.kind === 'ramp' ? 6 : r.kind === 'bridge' ? 1 : 6, r.kind === 'cap' ? LAY.grass : r.kind === 'plank' ? LAY.wood : r.kind === 'ramp' ? LAY.concreteFloor : LAY.asphalt); add(g, 'deck'); }

  // --- potholes: ragged discs of exposed gravel
  const g = new RoadGeo();
  for (const p of plan.potholes) {
    const h = plan.baseHeight(p.x, p.z) + 0.012; g.info = [6, 0, 0, LAY.gravel]; const c = g.vert(p.x, h, p.z, 0, 1, 0, 0, 0), S = 11; const first = g.v;
    for (let k = 0; k < S; k++) { const a = (k / S) * Math.PI * 2, r = p.r * (0.78 + 0.34 * Math.sin(k * 5.1 + p.x)); g.vert(p.x + Math.sin(a) * r, h, p.z + Math.cos(a) * r, -Math.sin(a) * 0.75, 0.66, -Math.cos(a) * 0.75, 0, 0); }
    for (let k = 0; k < S; k++) g.tri(c, first + k, first + ((k + 1) % S));
  }
  add(g, 'potholes');

  // --- outskirts beyond the ring road
  const o = new RoadGeo(); o.info = [6, 0, 0, LAY.dryGrass]; const x0 = XS[0] - HWX[0], x1 = XS[NX - 1] + HWX[NX - 1], z0 = ZS[0] - HWZ[0], z1 = ZS[NZ - 1] + HWZ[NZ - 1], F = 900;
  const ring = (ax: number, bx: number, az: number, bz: number) => { const nx = Math.ceil((bx - ax) / 60), nz = Math.ceil((bz - az) / 60), base = o.v; for (let q = 0; q <= nz; q++) for (let p = 0; p <= nx; p++) { const x = ax + ((bx - ax) * p) / nx, z = az + ((bz - az) * q) / nz, cx = clamp(x, XS[0], XS[NX - 1]), cz = clamp(z, ZS[0], ZS[NZ - 1]); o.vert(x, z > RIV0 - 1 && z < RIV1 + 1 && (x <= x0 || x >= x1) ? -9 : plan.baseHeight(cx, cz) - 0.02, z, 0, 1, 0, x, z); } for (let q = 0; q < nz; q++) for (let p = 0; p < nx; p++) { const a = base + q * (nx + 1) + p; o.tri(a, a + nx + 1, a + nx + 2); o.tri(a, a + nx + 2, a + 1); } };
  ring(x0 - F, x0, z0 - F, z1 + F); ring(x1, x1 + F, z0 - F, z1 + F); ring(x0, x1, z0 - F, z0); ring(x0, x1, z1, z1 + F);
  add(o, 'outskirts');
}

/** Rounded rectangle, inset by `d`, clockwise from above starting on the north edge. Same vertex count for any inset. */
function outline(b: Block, d: number): [number, number][] {
  const x0 = b.x0 + d, x1 = b.x1 - d, z0 = b.z0 + d, z1 = b.z1 - d, r = Math.max(0.3, CORNER_R - d), out: [number, number][] = [], S = 6;
  const nx = Math.max(2, Math.ceil((b.x1 - b.x0) / 7)), nz = Math.max(2, Math.ceil((b.z1 - b.z0) / 7));
  const arc = (cx: number, cz: number, a0: number) => { for (let k = 0; k <= S; k++) { const a = a0 + (k / S) * (Math.PI / 2); out.push([cx + Math.sin(a) * r, cz - Math.cos(a) * r]); } };
  for (let k = 1; k < nx; k++) out.push([x0 + r + ((x1 - x0 - 2 * r) * k) / nx, z0]); arc(x1 - r, z0 + r, 0);
  for (let k = 1; k < nz; k++) out.push([x1, z0 + r + ((z1 - z0 - 2 * r) * k) / nz]); arc(x1 - r, z1 - r, Math.PI / 2);
  for (let k = 1; k < nx; k++) out.push([x1 - r - ((x1 - x0 - 2 * r) * k) / nx, z1]); arc(x0 + r, z1 - r, Math.PI);
  for (let k = 1; k < nz; k++) out.push([x0, z1 - r - ((z1 - z0 - 2 * r) * k) / nz]); arc(x0 + r, z0 + r, -Math.PI / 2);
  return out;
}
export function ribbonTop(g: RoadGeo, r: Ribbon, type: number, layer: number) {
  let s = 0, pa = -1, pb = -1;
  g.info = type === 6 ? [6, 0, 0, layer] : [type, type === 1 ? 8.2 : r.hw, 0, 0];
  r.pts.forEach((p, k) => {
    const a = r.pts[Math.max(0, k - 1)], b = r.pts[Math.min(r.pts.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, fx = (b[0] - a[0]) / l, fz = (b[2] - a[2]) / l, sl = (b[1] - a[1]) / l, q = 1 / Math.hypot(1, sl);
    if (k) s += Math.hypot(p[0] - a[0], p[2] - a[2]);
    const v = s; // zero length = no junction markings
    const le = g.vert(p[0] + fz * r.hw, p[1] + 0.01, p[2] - fx * r.hw, -sl * fx * q, q, -sl * fz * q, -r.hw, v), ri = g.vert(p[0] - fz * r.hw, p[1] + 0.01, p[2] + fx * r.hw, -sl * fx * q, q, -sl * fz * q, r.hw, v);
    if (k) { g.tri(pa, pb, ri); g.tri(pa, ri, le); } pa = le; pb = ri;
  });
}
function riverBlock(plan: CityPlan, b: Block, add: (g: RoadGeo, n: string) => void) {
  const g = new RoadGeo(), x0 = b.x0 - 20, x1 = b.x1 + 20, y = plan.baseHeight(0, ZS[RIVER_ROW] + HWZ[RIVER_ROW]);
  const slab = (za: number, zb: number, info: [number, number, number, number]) => { const cuts = [x0, ...BRIDGE_LINES.flatMap(i => [XS[i] - 9.6, XS[i] + 9.6]), x1]; for (let q = 0; q < cuts.length - 1; q++) { const road = q % 2 === 1; g.info = road ? [4, 9.6, 20, 0] : info; const n = road ? 1 : 12; for (let k = 0; k < n; k++) { const xa = cuts[q] + ((cuts[q + 1] - cuts[q]) * k) / n, xb = cuts[q] + ((cuts[q + 1] - cuts[q]) * (k + 1)) / n, a = g.vert(xa, y + (road ? 0.004 : CURB), zb, 0, 1, 0, xa, zb), c = g.vert(xb, y + (road ? 0.004 : CURB), zb, 0, 1, 0, xb, zb), d = g.vert(xb, y + (road ? 0.004 : CURB), za, 0, 1, 0, xb, za), e = g.vert(xa, y + (road ? 0.004 : CURB), za, 0, 1, 0, xa, za); g.tri(a, c, d); g.tri(a, d, e); } } };
  slab(b.z0, RIV0, [5, 0, 0, 0]); slab(RIV1, b.z1, [5, 0, 0, 0]);
  g.info = [7, 0, 0, 0];
  for (const [z, s, h] of [[b.z0, -1, CURB], [b.z1, 1, CURB], [RIV0, 1, 6], [RIV1, -1, 6]] as const) { const cuts = h < 1 ? [x0, ...BRIDGE_LINES.flatMap(i => [XS[i] - 9.6, XS[i] + 9.6]), x1] : [x0, x1]; for (let q = 0; q < cuts.length; q += 2) { const x0 = cuts[q], x1 = cuts[q + 1], top = y + CURB, a = g.vert(x0, top - h - 0.05, z, 0, 0, s, x0, 0), c = g.vert(x1, top - h - 0.05, z, 0, 0, s, x1, 0), d = g.vert(x1, top, z, 0, 0, s, x1, h), e = g.vert(x0, top, z, 0, 0, s, x0, h); if (s > 0) { g.tri(a, c, d); g.tri(a, d, e); } else { g.tri(c, a, e); g.tri(c, e, d); } } }
  add(g, 'river');
}

export function buildWater(parent: THREE.Object3D) {
  const g = new THREE.PlaneGeometry(4200, RIV1 - RIV0, 1, 1).rotateX(-Math.PI / 2);
  const m = patch(new THREE.MeshStandardMaterial({ color: 0x0b1a1c, roughness: 0.08, metalness: 0 }), {
    key: 'water', ssr: true,
    normal: `{ vec2 p=vWPos.xz; float d=length(cameraPosition-vWPos); vec2 a=texture(uNoise,p*.035+uTime*vec2(.012,.006)).rg-.5, b=texture(uNoise,p*.11-uTime*vec2(.017,.011)).gb-.5, c=texture(uNoise,p*.42+uTime*vec2(.03,-.04)).rb-.5; vec2 w=(a*.5+b*.35+c*.3*smoothstep(120.,20.,d))*(.28+uRain*.25); normal=normalize((viewMatrix*vec4(normalize(vec3(w.x,1.,w.y)),0.)).xyz); }`,
    spec: `if(uSSR>.5){ vec3 Vw=normalize(vWPos-cameraPosition); vec3 Nw=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 Rw=reflect(Vw,normalize(mix(vec3(0.,1.,0.),Nw,.4))); Rw.y=max(Rw.y,.03); vec4 sr=ssr(vWPos,normalize(Rw),.12); radiance=mix(radiance,sr.rgb,sr.a); }`,
  });
  const w = new THREE.Mesh(g, m); w.position.set(0, WATER_Y, (RIV0 + RIV1) / 2); w.name = 'water'; w.receiveShadow = true; parent.add(w); void U; return w;
}
