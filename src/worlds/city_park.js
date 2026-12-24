// The block opposite the front door: a park whose drive loops overhead, a station below the lawn, a lift to the roof and a car with the key in it.
import { THREE, V3, rng, mat4, texture, clamp, lerp, damp } from '../engine/core.js';
import { makeMaterial } from '../engine/materials.js';
import { Scatter, speciesLods } from '../engine/nature.js';
import { hotspot } from '../engine/build.js';
import { Colliders } from '../engine/world.js';
import { Mesher } from '../engine/flora.js';
import { deck } from '../engine/arch.js';
import { CARS, carBody, carParts, carMats } from '../engine/cars.js';

export const ROOF = 17.6;
const KH = 0.15,
  Y0 = 0.19,
  R = 17,
  ZC = -58,
  XA = -13,
  XB = -3,
  RW = 2.5; // the drive: loop radius, where it leaves the ground
export const HOLE = [20.4, 23.6, -41.8, -31],
  FL = -5.25; // stairwell and platform level
const LIFT = { x: -4.6, z: -0.86, hx: 0.82, hz: 0.72 },
  smooth = t => t * t * (3 - 2 * t);
export const onStairs = (x, z) => x > HOLE[0] && x < HOLE[1] && z > HOLE[2] && z < HOLE[3];
const stairY = z => {
  const k = Math.floor((HOLE[3] - z) / 0.3 + 1e-4) + 1;
  return clamp(KH - k * 0.15, FL, KH);
};

export function track() {
  // closed centreline with its own idea of up
  const P = [],
    add = (x, y, z, ux = 0, uy = 1, uz = 0) => P.push([V3(x, y, z), V3(ux, uy, uz)]),
    line = (a, b, n) => {
      for (let i = 0; i < n; i++) add(lerp(a[0], b[0], i / n), Y0, lerp(a[1], b[1], i / n));
    },
    arc = (cx, cz, f, n = 16) => {
      for (let i = 0; i < n; i++) {
        const [x, z] = f(((i / n) * Math.PI) / 2);
        add(cx + 8 * x, Y0, cz + 8 * z);
      }
    };
  line([XA, -39], [XA, ZC], 24);
  const iA = P.length;
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * 2 * Math.PI,
      k = i / 240;
    add(lerp(XA, XB, smooth(k)), Y0 + R - R * Math.cos(a), ZC - R * Math.sin(a), 0, Math.cos(a), Math.sin(a));
  }
  const iB = P.length;
  line([XB, ZC], [XB, -73], 15);
  arc(5, -73, t => [-Math.cos(t), -Math.sin(t)]);
  line([5, -81], [6, -81], 2);
  arc(6, -73, t => [Math.sin(t), -Math.cos(t)]);
  line([14, -73], [14, -39], 34);
  arc(6, -39, t => [Math.cos(t), Math.sin(t)]);
  line([6, -31], [-5, -31], 11);
  arc(-5, -39, t => [-Math.sin(t), Math.cos(t)]);
  const N = P.length,
    len = [0],
    M = [];
  for (let i = 0; i < N; i++) len.push(len[i] + P[i][0].distanceTo(P[(i + 1) % N][0]));
  for (let i = 0; i <= N; i++) {
    const T = P[(i + 1) % N][0]
        .clone()
        .sub(P[(i + N - 1) % N][0])
        .normalize(),
      U = P[i % N][1].clone();
    U.addScaledVector(T, -T.dot(U)).normalize();
    const X = V3().crossVectors(T, U).normalize();
    M.push(new THREE.Matrix4().makeBasis(X, U, T.negate()).setPosition(P[i % N][0]));
  }
  const L = len[N],
    a = V3(),
    b = V3(),
    s1 = V3(),
    q = new THREE.Quaternion(),
    q2 = new THREE.Quaternion(),
    one = V3(1, 1, 1);
  return {
    L,
    sA: len[iA],
    sB: len[iB],
    pts: P,
    M: (s, out = new THREE.Matrix4()) => {
      s = ((s % L) + L) % L;
      let lo = 0,
        hi = N;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        len[m] <= s ? (lo = m) : (hi = m);
      }
      const f = clamp((s - len[lo]) / (len[hi] - len[lo]), 0, 1);
      M[lo].decompose(a, q, s1);
      M[hi].decompose(b, q2, s1);
      return out.compose(a.lerp(b, f), q.slerp(q2, f), one);
    },
  };
}
export function parkTrees(add, cyl, T) {
  const r = rng(4),
    P = [];
  for (let i = 0; i < 4000 && P.length < 34; i++) {
    const x = r.range(-31, 31),
      z = r.range(-87 + 1, -31.5);
    if (
      T.pts.some(([p]) => p.y < 6 && Math.hypot(p.x - x, p.z - z) < 4.4) ||
      Math.hypot(x - 5.5, z + 56) < 6.6 ||
      (x > 18 && x < 26 && z > -44) ||
      (x > -17 && x < 1 && z < -39 && z > -77) ||
      (Math.abs(x) < 3 && z < -80) ||
      (x > -24 && x < 12 && z > -50 - Math.abs(x + 6) * 0.3) ||
      P.some(p => Math.hypot(p[0] - x, p[1] - z) < 5)
    )
      continue;
    P.push([x, z]);
    add(r() < 0.55 ? 'treeA' : 'treeB', x, KH - 0.05, z + 88, r() * 6.28, r.range(0.62, 1.0));
    cyl(x, z + 88, 0.2, 3);
  }
}

export async function park(w, ctx, B, S, T) {
  const b = B(21).at(),
    road = T,
    H = HOLE;
  b.defs.asph = {
    c: 'tex/asphalt_02_c.webp',
    n: 'tex/asphalt_02_n.jpg',
    tint: [0.066, 0.066, 0.07],
    s: 2.6,
    r: [0.8, 0.1],
    frag: {
      albedo:
        '{ float x_ = vU.y*2.6, s_ = vU.x*2.6; float fw_ = fwidth(x_)+.004; float k = smoothstep(.06+fw_,.06,abs(abs(x_)-2.12)); k = max(k, smoothstep(.055+fw_,.055,abs(x_))*step(.45,fract(s_/4.))); alb = mix(alb, vec3(.46,.44,.38), k*smoothstep(.25,.5,vn(vec2(s_,x_)*9.))); alb *= .8+.35*fbm(vec2(s_,x_)*.4); }',
    },
  };
  b.defs.conc = { c: 'tex/precast_concrete_wall_c.webp', n: 'tex/precast_concrete_wall_n.jpg', tint: [0.34, 0.325, 0.295], s: 2.6 };
  b.defs.belly = {
    tint: [0.085, 0.092, 0.098],
    r: [0, 0.42],
    spec: 1,
    frag: {
      albedo:
        '{ float s_ = vU.x, x_ = vU.y; float r_ = abs(fract(s_/2.2)-.5)*2.2; alb *= .75+.5*fbm(vec2(s_,x_)*.7); alb *= 1.-.45*smoothstep(.16,.13,r_); alb *= 1.-.4*smoothstep(.02,.0,abs(r_-.13)); vec2 q_ = fract(vec2(s_/.22,x_/.22))-.5; alb *= 1.+.5*smoothstep(.12,.08,length(q_))*step(.13,r_)*step(r_,.22); float g_ = smoothstep(.35,.33,abs(r_-1.1)*8.)*smoothstep(.62,.6,abs(x_)); emit_ += g_*vec3(9.,5.6,2.8); }',
    },
  };
  deck(b, road.M, road.L, { w: RW * 2, step: 0.9, pave: 'asph', kerb: 'trim', under: 'belly', th: 0.34 });
  const f = V3();
  for (const s of [-1, 1]) {
    const A = [],
      C = [];
    for (let d = road.sA + 3; d <= road.sB - 3; d += 1.1) {
      const M = road.M(d);
      A.push(
        f
          .set(s * 2.52, 0.86, 0)
          .applyMatrix4(M)
          .toArray()
      );
      C.push(
        f
          .set(s * 2.52, 0.5, 0)
          .applyMatrix4(M)
          .toArray()
      );
    }
    b.tube('steel', A, 0.036, 8, {});
    b.tube('steel', C, 0.022, 6, {});
    for (let d = road.sA + 3; d <= road.sB - 3; d += 2.2) {
      b.at(road.M(d));
      b.box('steel', s * 2.52, 0.46, 0, 0.07, 0.86, 0.05, { b: 0.01 });
    }
    b.at();
  }
  b.at(); // apron from the street, dropped kerb
  b.sheet(
    'asph',
    6,
    6,
    (u, v) => {
      const x = lerp(-9.4, -4.2, u) + (v - 0.5) * 0,
        z = lerp(-28.4, -23.9, v);
      return [x, v > 0.93 ? 0.03 : KH + 0.012, z, [1, 1, 1], x * 0.4 + 1, 1.6];
    },
    { flip: true }
  );
  lawn(w, b);
  station(w, ctx, b, B);
  fountain(w, b);
  const sit = await benches(w, B);
  for (const p of sit) w.fixedPeds.push(p);
  for (const [x, z, ry] of [
    [-16.6, -46, Math.PI / 2],
    [-16.6, -74, Math.PI / 2],
    [2.4, -45, -Math.PI / 2],
    [10.4, -67, Math.PI / 2],
    [18, -52, -Math.PI / 2],
    [18, -78, -Math.PI / 2],
  ])
    parkLamp(b, x, z, ry, w);
  b.build();
  w.track = road;
  frames(w, ctx, road);
  loopCars(w, ctx, road);
  lift(w, ctx, B);
  roof(w, ctx, B);
  car(w, ctx, B, road);
  grass(w, road);
}
function parkLamp(b, x, z, ry, w) {
  b.at(x, KH, z, ry);
  b.colOn = false;
  b.tube(
    'dark',
    [
      [0, 0, 0],
      [0, 0.3, 0],
      [0, 0.35, 0],
      [0, 3.2, 0],
    ],
    t => (t < 0.3 ? 0.09 : 0.045),
    12
  );
  b.tube(
    'dark',
    [
      [0, 3.18, 0],
      [0, 3.24, 0],
      [0, 3.3, 0],
    ],
    0.16,
    16
  );
  b.tube(
    'glow',
    [
      [0, 3.3, 0],
      [0, 3.52, 0],
    ],
    t => 0.12 + 0.03 * t,
    16
  );
  b.tube(
    'dark',
    [
      [0, 3.52, 0],
      [0, 3.58, 0],
      [0, 3.72, 0],
    ],
    t => 0.22 * (1 - t) + 0.03,
    16
  );
  b.colOn = true;
  b.at();
  w.col.cyl(x, 1.6, z, 0.1, 1.8);
}
// ---- lawn, with the stairwell cut out of it --------------------------------------------------------------------------------------------------------
export function lawnMat(w) {
  const T = n => ({ value: texture(`tex/${n}`, { srgb: 1, owner: w }) });
  return (w._lawn ||= makeMaterial(w, {
    c: 'tex/leafy_grass_c.webp',
    n: 'tex/leafy_grass_n.jpg',
    tint: null,
    r: [0.8, 0.2],
    u: { tP: T('concrete_pavement_c.webp') },
    vert: 'vU = wpos.xz/2.4;',
    pars: 'uniform sampler2D tP;',
    frag: {
      albedo: `{ vec2 p = vU*2.4; float u_ = mod(p.x+44.,88.)-44., m_ = mod(p.y,88.)-32.; vec2 q = vec2(u_,m_); float d = 1e3; bool h_ = abs(p.x) < 44. && p.y > -88. && p.y < 0.; if (h_) { d = min(d, abs(length(q-vec2(5.5,0.))-4.6)-1.3); d = min(d, max(abs(q.x-5.5+sin(q.y*.13)*1.2)-1.1, 4.6-length(q-vec2(5.5,0.)))); d = min(d, max(abs(q.y-1.+sin(q.x*.11)*1.6)-1.1, 6.-q.x)); d = min(d, max(abs(q.x-22.)-2.7,abs(q.y-28.)-5.)); d = min(d, max(abs(q.x)-1.2, q.y+22.)); } else { d = min(abs(q.x+sin(q.y*.12)*3.), abs(q.y+sin(q.x*.1)*4.))-1.4; d = min(d, abs(length(q)-9.)-1.2); } vec3 gr = alb*vec3(.72,.92,.42)*(.70+.6*fbm(p*.22)); gr = mix(gr, vec3(.13,.115,.045), .35*smoothstep(.5,.75,fbm(p*.09+7.))); float e = d+.12*(vn(p*5.)-.5); float k = smoothstep(.03,-.03,e); alb = mix(gr, texture2D(tP,p/2.2).rgb*vec3(.62,.60,.56)*(.75+.4*fbm(p*.6)), k); alb *= 1.-.45*smoothstep(.16,.0,abs(e))*(1.-k); }`,
    },
  }));
}
function lawn(w, b) {
  const M = new Mesher(),
    xs = [-32, ...Array.from({ length: 12 }, (_, i) => -26 + i * 4), HOLE[0], HOLE[1], 27.5, 32].sort((a, c) => a - c),
    zs = [-88, -80, -72, -64, -56, -48, HOLE[2], -37.6, HOLE[3], -27, -24];
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < zs.length - 1; j++) {
      const x0 = xs[i],
        x1 = xs[i + 1],
        z0 = zs[j],
        z1 = zs[j + 1],
        cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2;
      if (cx > HOLE[0] && cx < HOLE[1] && cz > -37.6 && cz < HOLE[3]) continue;
      M.strip(
        [z0, z1].map(z => [x0, x1].map(x => [x, KH + 0.004, z, x, z])),
        true
      );
    }
  w.mesh(M.geo(), lawnMat(w), { cast: true });
  void b;
}
function grass(w, road) {
  const S = new Scatter(w, { cell: 7 }),
    R0 = rng(31),
    free = (x, z) => {
      if (x < -31.8 || x > 31.8 || z < -87.8 || z > -24.2) return 0;
      if (road.pts.some(([p]) => p.y < 1.4 && Math.hypot(p.x - x, p.z - z) < 2.85)) return 0;
      const q = [x, z + 56],
        d = Math.hypot(q[0] - 5.5, q[1]);
      if (Math.abs(d - 4.6) < 1.5 || d < 3.6) return 0;
      if (Math.abs(q[0] - 5.5 + Math.sin(q[1] * 0.13) * 1.2) < 1.3) return 0;
      if (q[0] > 6 && Math.abs(q[1] - 1 + Math.sin(q[0] * 0.11) * 1.6) < 1.3) return 0;
      if (Math.abs(x) < 1.4 && z < -77.5) return 0;
      if (x > 19 && x < 25 && z > -39) return 0;
      if (x > -9.6 && x < -4 && z > -31) return 0;
      return 1;
    };
  const tuft = seed => {
      const r = rng(seed),
        M = new Mesher();
      for (let i = 0; i < 46; i++) {
        const a = r() * 6.283,
          d = Math.sqrt(r()) * 0.34,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d,
          h = r.range(0.05, 0.12),
          c = r() * 6.283,
          l = r.range(0.01, 0.05),
          wd = r.range(0.0025, 0.005),
          k = r.range(0.7, 1.25),
          g = t => [k * lerp(0.6, 1.35, t), k * lerp(0.62, 1.2, t), k * lerp(0.6, 0.8, t)];
        M.strip(
          [0, 0.55, 1].map(t => {
            const px = x + Math.cos(c) * l * t * t,
              pz = z + Math.sin(c) * l * t * t,
              q = wd * (1 - t * 0.85);
            return [
              [px - Math.sin(c) * q, h * t, pz + Math.cos(c) * q, 0, t, g(t)],
              [px + Math.sin(c) * q, h * t, pz - Math.cos(c) * q, 1, t, g(t)],
            ];
          })
        );
      }
      return M.geo();
    },
    gm = makeMaterial(w, { two: true, vc: 1, tint: [0.115, 0.165, 0.045], r: [0, 0.6], foliage: 1, trans: 0.7, wind: 'bend', flex: 0.04 });
  for (const sd of [3, 8]) {
    const L = [];
    for (let i = 0; i < 60000 && L.length < 6500; i++) {
      const x = R0.range(-32, 32),
        z = R0.range(-88, -24);
      if (free(x, z)) L.push(mat4(x, KH - 0.01, z, R0() * 6.28, R0.range(0.8, 1.6)));
    }
    S.add([{ prims: [{ geo: tuft(sd), mat: gm }], dist: 15, cast: false }], L, { h: 0.3, cell: 7 });
  }
}
async function benches(w, B) {
  const b = B(33),
    out = [],
    one = (x, z, ry) => {
      b.at(x, KH, z, ry);
      b.colOn = false;
      for (const s of [-0.72, 0.72]) {
        b.box('dark', s, 0.22, -0.02, 0.05, 0.44, 0.06, { b: 0.01 });
        b.box('dark', s, 0.22, 0.36, 0.05, 0.44, 0.06, { b: 0.01 });
        b.box('dark', s, 0.43, 0.17, 0.05, 0.04, 0.46, { b: 0.01 });
        b.box('dark', s, 0.68, -0.1, 0.05, 0.56, 0.045, { b: 0.01, rx: -0.18 });
        b.box('dark', s, 0.63, 0.2, 0.045, 0.03, 0.42, { b: 0.01 });
      }
      for (let i = 0; i < 5; i++) b.box('wood', 0, 0.465, -0.02 + i * 0.095, 1.75, 0.032, 0.078, { b: 0.008, vary: 0.2 });
      for (let i = 0; i < 4; i++)
        b.box('wood', 0, 0.6 + i * 0.105, -0.075 - i * 0.019, 1.75, 0.078, 0.028, { b: 0.008, rx: -0.18, vary: 0.2 });
      b.at();
      w.col.box(x + Math.sin(ry) * 0.15, 0.45, z + Math.cos(ry) * 0.15, 0.88, 0.45, 0.28, ry);
    };
  const L = [
    [5.5 + 5.9, -52.6, -2.05],
    [5.5 - 5.4, -52.8, 2.1],
    [5.5 + 4.6, -61.6, -0.6],
    [22, -58.0, 0],
    [-20, -34.2, 0],
    [27.2, -70, -1.57],
  ];
  for (const [x, z, ry] of L) one(x, z, ry);
  b.build();
  const sit = (i, o, who, clip = 3) => {
    const [x, z, ry] = L[i],
      c = Math.cos(ry),
      s = Math.sin(ry);
    out.push({ who, x: x + c * o + s * 0.12, y: KH, z: z - s * o + c * 0.12, yaw: ry, ph: o + 0.3, clip, seed: 0.3 + i * 0.17 + o, s: 1 });
  };
  sit(0, -0.4, 2);
  sit(1, 0.35, 3);
  sit(1, -0.45, 0);
  sit(4, 0, 1);
  sit(5, 0.2, 4);
  for (const [x, z, yaw, who, c] of [
    [8.9, -58.6, -1.0, 5, 2],
    [2.4, -53.2, 0.8, 0, 1],
    [3.3, -52.5, -2.2, 3, 1],
  ])
    out.push({ who, x, y: KH, z, yaw, ph: 0.1, clip: c, seed: (x * 0.13) % 1, s: 1 });
  return out;
}
function fountain(w, b) {
  const X = 5.5,
    Z = -56,
    ring = (Q, m = 'trim', n = 56) =>
      b.geoAdd(
        m,
        new THREE.LatheGeometry(
          Q.map(p => new THREE.Vector2(...p)),
          n
        )
      );
  b.at(X, KH, Z);
  ring([
    [2.9, 0],
    [2.9, 0.12],
    [2.74, 0.16],
    [2.7, 0.42],
    [2.86, 0.5],
    [2.84, 0.58],
    [2.52, 0.56],
    [2.5, 0.5],
    [2.5, 0.06],
    [0.02, 0.06],
  ]);
  ring([
    [0.62, 0.06],
    [0.5, 0.35],
    [0.26, 0.6],
    [0.22, 1.15],
    [0.32, 1.32],
    [0.85, 1.46],
    [1.15, 1.62],
    [1.1, 1.68],
    [0.6, 1.56],
    [0.02, 1.52],
  ]);
  b.at();
  w.col.cyl(X, 0.4, Z, 2.92, 0.42);
  w.col.cyl(X, 1, Z, 0.55, 1);
  const rip = `{ vec2 q = vWP.xz-vec2(5.5,-56.); float r = length(q), a_ = atan(q.y,q.x), t = uTime; float g = cos(abs(r-2.05)*42.-t*11.)*.16*exp(-abs(r-2.05)*2.4)+cos(r*30.-t*9.)*.05; vec2 gr = q/max(r,.01)*g + .05*vec2(cos(q.x*9.+t*3.+q.y*4.),cos(q.y*11.-t*2.6)); normal = normalize((viewMatrix*vec4(-gr.x,1.,-gr.y,0.)).xyz); }`,
    wm = makeMaterial(w, {
      glass: 1,
      transparent: true,
      op: 0.62,
      tint: [0.05, 0.085, 0.075],
      r: [0, 0.03],
      spec: 1.5,
      frag: { normal: rip },
    });
  for (const [r, y] of [
    [2.52, 0.46],
    [1.08, 1.655],
  ]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), wm);
    m.position.set(X, KH + y, Z);
    m.renderOrder = 14;
    w.add(m);
  }
  const M = new Mesher(),
    jet = (a, r0, y0, v, up, rad, n = 16) => {
      const P = [];
      const tE = (up + Math.sqrt(up * up + 19.6 * (y0 - 0.46))) / 9.8;
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * tE;
        P.push(V3(X + Math.cos(a) * (r0 + v * t), KH + y0 + up * t - 4.9 * t * t, Z + Math.sin(a) * (r0 + v * t)));
      }
      M.tube(P, t => rad * (1 + 0.9 * t), 6, { uv: 1, vs: 1, tint: [a, 1, 1], cap: false });
    };
  for (let i = 0; i < 20; i++) jet((i / 20) * 6.2832, 1.12, 1.64, 0.85, 0.1, 0.012);
  for (let i = 0; i < 12; i++) jet((i / 12) * 6.2832 + 0.1, 2.44, 0.52, -0.78, 4.6, 0.01, 22);
  jet(0, 0.0, 1.6, 0.02, 5.2, 0.03, 18);
  const jm = makeMaterial(w, {
      vc: 1,
      glass: 1,
      transparent: true,
      op: 0.55,
      tint: [0.75, 0.82, 0.86],
      r: [0, 0.06],
      spec: 1.2,
      frag: {
        out: 'diffuseColor.a = .15+.6*smoothstep(.2,.7,vn(vec2(vTintC.x*7.+vU.x*3., vU.y*9.-uTime*13.))); outgoingLight = totalSpecular*.6+vec3(.75,.86,.95)*(irradiance*.30+sunC*(.25+.75*sunVis)*.16);',
      },
    }),
    m = new THREE.Mesh(M.geo(), jm);
  m.renderOrder = 15;
  w.add(m);
  w.loops.push({ id: 'fount', type: 'stream', p: [X, 1, Z], vol: 0.55, r: 16, on: true });
}

// ---- the station under the lawn ---------------------------------------------------------------------------------------------------------------------------
export function stationLight(w) {
  const L = [
    [8, -2.3, -47],
    [22, -2.3, -47],
  ];
  w.shelter([
    { b0: [-8, FL - 1.4, -8.2], b1: [7, -1.4, 5.25], p: L[0], c: [2.5, 2.7, 2.6], amb: 0.3, spec: 0.35 },
    { b0: [-7, FL - 1.4, -8.2], b1: [8, -1.4, 5.25], p: L[1], c: [2.5, 2.7, 2.6], amb: 0.3, spec: 0.35 },
    { b0: [-1.7, FL - 0.2, -5.2], b1: [1.7, -1.1, 4.4], p: [22, -1.5, -36.6], c: [1.1, 1.2, 1.15], amb: 0.42, spec: 0.4 },
  ]);
}
function station(w, ctx, b, B) {
  const X0 = 0,
    X1 = 30,
    Z0 = -55,
    Z1 = HOLE[2],
    CE = -1.7,
    D = b.defs;
  D.tile = {
    tint: [0.62, 0.62, 0.57],
    r: [0, 0.16],
    spec: 1.1,
    frag: {
      albedo: `{ vec3 n_ = abs(inverseTransformDirection(Ng, viewMatrix)); vec2 p = vec2(n_.x > .5 ? vWP.z : vWP.x, vWP.y); vec2 g = p/vec2(.152,.076); g.x += .5*step(.5,fract(g.y*.5)); vec2 f_ = fract(g), id = floor(g); vec2 e = min(f_,1.-f_)*vec2(.152,.076); float fw_ = max(length(fwidth(p)),1e-4); float j = clamp((.0022-min(e.x,e.y))/fw_+.5,0.,1.)*clamp(.03/fw_-.6,0.,1.)+.06*clamp(fw_/.03-.4,0.,1.); alb *= mix(.96,.90+.12*h21(id),clamp(.03/fw_-.6,0.,1.)); float bd = smoothstep(.24,.22,abs(p.y+2.62)); alb = mix(alb, vec3(.035,.16,.13)*(.8+.4*h21(id)), bd); alb = mix(alb, vec3(.62,.40,.10), step(abs(abs(p.y+2.62)-.26),.036)); alb = mix(alb, vec3(.20,.19,.17), j); rgh = mix(.14,.8,j); alb *= mix(.62,1.,smoothstep(${FL.toFixed(2)},${(FL + 0.8).toFixed(2)},p.y+.35*fbm(p*2.))); }`,
    },
  };
  D.plat = { c: 'tex/granite_tile_c.webp', n: 'tex/granite_tile_n.jpg', tint: [0.24, 0.235, 0.22], s: 2, r: [0.5, 0.15] };
  D.soot = { c: 'tex/precast_concrete_wall_c.webp', n: 'tex/precast_concrete_wall_n.jpg', tint: [0.075, 0.07, 0.062], s: 3 };
  D.yel = {
    tint: [0.62, 0.42, 0.03],
    r: [0, 0.5],
    frag: {
      normal:
        '{ vec2 q = fract(vWP.xz/.06)-.5; float r = length(q); normal = normalize(normal+(viewMatrix*vec4(vec2(q.x,q.y)*-2.2*step(r,.32),0.,0.).xzyw).xyz); }',
    },
  };
  D.tube = { tint: [0.9, 0.9, 0.9], r: [0, 0.5], e: [7, 7.6, 7.2], nocast: 1 };
  D.rail = { tint: [0.42, 0.4, 0.38], m: 1, r: [0, 0.28] };
  D.ballast = { c: 'tex/coral_gravel_c.webp', n: 'tex/coral_gravel_n.jpg', tint: [0.07, 0.062, 0.055], s: 1.6 };
  b.at();
  const box = (m, x0, x1, y0, y1, z0, z1, o) =>
    b.box(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, { b: 0.004, ...o });
  const E = -49.2;
  box('plat', X0, X1, FL - 1.3, FL, E, Z1 + 0.02, { col: true });
  box('yel', X0, X1, FL, FL + 0.006, E + 0.06, E + 0.56, { b: 0 });
  box('ballast', -46, 76, FL - 1.4, FL - 1.24, Z0, E);
  for (let i = 0; i < 176; i++) box('soot', -46 + i * 0.69, -45.76 + i * 0.69, FL - 1.25, FL - 1.17, -53.3, -50.7, { b: 0, flat: 1 });
  for (const z of [-52.75, -51.31]) {
    box('rail', -46, 76, FL - 1.17, FL - 1.02, z - 0.035, z + 0.035);
  }
  b.wall('tile', [X0, Z1 + 0.15], [X1, Z1 + 0.15], FL, CE, 0.3, [[HOLE[0], HOLE[1], FL, FL + 2.55]]);
  b.wall('tile', [X0, Z0 - 0.15], [X1, Z0 - 0.15], FL - 1.3, CE, 0.3);
  for (const x of [X0 - 0.15, X1 + 0.15]) {
    b.wall('tile', [x, E], [x, Z1], FL, CE, 0.3);
    b.box('soot', x, CE - 0.35, (Z0 + E) / 2, 0.3, 0.7, E - Z0);
    b.box('tile', x, (FL + CE) / 2 - 0.6, Z0 + 0.2, 0.3, 4.8, 0.4);
  }
  box('soot', X0 - 0.3, X1 + 0.3, CE, CE + 0.3, Z0 - 0.3, Z1 + 0.3);
  for (let x = X0 + 2.5; x < X1; x += 5) {
    box('steel', x - 0.13, x + 0.13, CE - 0.42, CE, Z0, Z1, { b: 0 });
    b.tube(
      'green',
      [
        [x, FL, -47.9],
        [x, CE - 0.42, -47.9],
      ],
      0.14,
      18
    );
    b.tube(
      'green',
      [
        [x, FL, -47.9],
        [x, FL + 0.14, -47.9],
      ],
      0.19,
      18
    );
    w.col.cyl(x, FL + 1.8, -47.9, 0.15, 1.9);
    for (const z of [-46.4, -43.4]) {
      box('tube', x - 3.4, x - 1.6, CE - 0.52, CE - 0.48, z - 0.03, z + 0.03, { b: 0 });
      box('steel', x - 3.45, x - 1.55, CE - 0.48, CE - 0.42, z - 0.07, z + 0.07);
    }
  }
  for (const [a, c] of [
    [-46, X0 - 0.3],
    [X1 + 0.3, 76],
  ]) {
    box('soot', a, c, FL - 1.4, CE, Z0 - 0.3, Z0);
    box('soot', a, c, FL - 1.4, CE, E, E + 0.3);
    box('soot', a, c, CE - 0.1, CE + 0.2, Z0 - 0.3, E + 0.3);
    for (let x = a + 3; x < c; x += 7) b.box('tube', x, CE - 0.6, Z0 + 0.05, 0.25, 0.08, 0.05);
  }
  {
    const g = new THREE.BoxGeometry(150, 7.4, 16),
      m = makeMaterial(w, { tint: [0.004, 0.004, 0.004], r: [0, 1], spec: 0, env: 0 });
    m.side = THREE.BackSide;
    g.translate(15, -3.9, -49.5);
    w.mesh(g, m, { cast: false });
  }
  const S0 = HOLE[0],
    S1 = HOLE[1];
  for (let i = 0; i < 36; i++) {
    const y = KH - (i + 1) * 0.15,
      z = HOLE[3] - i * 0.3;
    if (i < 35) box('conc', S0, S1, y - 0.16, y, z - 0.33, z, { b: 0.012 });
    box('steel', S0, S1, y - 0.012, y + 0.002, z - 0.045, z - 0.012, { b: 0 });
  }
  for (const [x, s] of [
    [S0 - 0.12, 1],
    [S1 + 0.12, -1],
  ]) {
    void s;
    box('tile', x - 0.12, x + 0.12, FL, KH + 0.0, HOLE[2], HOLE[3]);
    box('trim', x - 0.16, x + 0.16, KH, KH + 0.95, -37.7, HOLE[3] + 0.1, { b: 0.03 });
    box('trim', x - 0.2, x + 0.2, KH + 0.95, KH + 1.05, -37.8, HOLE[3] + 0.2, { b: 0.02 });
    w.col.box(x, KH + 0.5, -34.4, 0.16, 0.55, 3.5);
    w.col.box(x, -2.4, -36.4, 0.12, 2.7, 5.4);
    b.tube(
      'rail',
      [
        [x + Math.sign(22 - x) * 0.2, KH + 0.9, HOLE[3]],
        [x + Math.sign(22 - x) * 0.2, FL + 0.9, HOLE[2] + 0.1],
      ],
      0.022,
      10
    );
  }
  box('trim', S0 - 0.28, S1 + 0.28, KH, KH + 0.95, -37.9, -37.58, { b: 0.03 });
  box('trim', S0 - 0.32, S1 + 0.32, KH + 0.95, KH + 1.05, -37.94, -37.54, { b: 0.02 });
  w.col.box(22, KH + 0.5, -37.74, 1.9, 0.55, 0.16);
  box('soot', S0 - 0.2, S1 + 0.2, -0.45, KH - 0.02, HOLE[2] - 0.1, -37.6);
  box('tube', 21, 23, -0.52, -0.47, -40.03, -39.97, { b: 0 });
  for (const x of [S0 - 0.12, S1 + 0.12]) {
    b.tube(
      'green',
      [
        [x, KH + 1.05, HOLE[3] - 0.1],
        [x, 3.0, HOLE[3] - 0.1],
      ],
      0.05,
      12
    );
    b.tube(
      'glow',
      [
        [x, 3.0, HOLE[3] - 0.1],
        [x, 3.1, HOLE[3] - 0.1],
        [x, 3.2, HOLE[3] - 0.1],
        [x, 3.3, HOLE[3] - 0.1],
      ],
      t => 0.17 * Math.sin(Math.PI * clamp(t * 0.86 + 0.1, 0, 1)),
      18
    );
  }
  box('green', S0 - 0.2, S1 + 0.2, 2.35, 2.85, HOLE[3] - 0.16, HOLE[3] - 0.04);
  const sign = (txt, W, H, bg, fg, font) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = Math.round((1024 * H) / W);
      const g = c.getContext('2d');
      g.fillStyle = bg;
      g.fillRect(0, 0, 1024, c.height);
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = font;
      g.fillText(txt, 512, c.height / 2 + 4);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return makeMaterial(w, {
        tint: [1, 1, 1],
        r: [0, 0.35],
        u: { uSg: { value: t } },
        pars: 'uniform sampler2D uSg;',
        frag: { albedo: 'alb = texture2D(uSg, vU).rgb*.8; emit_ += alb*.35;' },
      });
    },
    put = (m, W, H, x, y, z, ry = 0) => {
      w.mesh(new THREE.PlaneGeometry(W, H), m, { m: mat4(x, y, z, ry), cast: false });
    };
  const s1 = sign('PARK LOOP', 3, 0.42, '#0c3a2b', '#f1ead6', '600 96px "Helvetica Neue", Arial, sans-serif'),
    s2 = sign('PARK LOOP', 3.2, 0.5, '#0c3a2b', '#f1ead6', '700 112px "Helvetica Neue", Arial, sans-serif'),
    s3 = sign('Downtown  ↑  Uptown', 3.2, 0.36, '#111417', '#f4f2ea', '600 80px "Helvetica Neue", Arial, sans-serif');
  put(s1, 3, 0.42, 22, 2.6, HOLE[3] - 0.035);
  for (const x of [5, 15, 25]) put(s2, 3.2, 0.5, x, FL + 2.0, Z0 + 0.02);
  put(s3, 3.2, 0.36, 12.5, CE - 0.75, -45.2, 0);
  put(s3, 3.2, 0.36, 12.5, CE - 0.75, -45.24, Math.PI);
  box('dark', 10.86, 14.14, CE - 0.95, CE - 0.55, -45.235, -45.205, { b: 0 });
  for (const x of [6, 16]) {
    for (let i = 0; i < 4; i++) box('wood', x - 1.2, x + 1.2, FL + 0.43, FL + 0.47, Z1 - 0.62 + i * 0.12, Z1 - 0.52 + i * 0.12);
    for (const k of [-1, 0, 1]) box('dark', x + k - 0.03, x + k + 0.03, FL, FL + 0.43, Z1 - 0.6, Z1 - 0.18);
    w.col.box(x, FL + 0.24, Z1 - 0.38, 1.2, 0.24, 0.28);
  }
  box('dark', 26.5, 27.3, FL, FL + 0.9, Z1 - 0.7, Z1 - 0.15, { b: 0.03, col: true });
  for (const p of [
    [X0 - 0.15, -45.5, 0.15, 4],
    [X1 + 0.15, -45.5, 0.15, 4],
    [(X0 + HOLE[0]) / 2, Z1 + 0.15, (HOLE[0] - X0) / 2, 0.15],
    [(X1 + HOLE[1]) / 2, Z1 + 0.15, (X1 - HOLE[1]) / 2, 0.15],
  ])
    w.col.box(p[0], FL + 1.8, p[1], p[2], 1.9, p[3]);
  w.col.box(15, FL + 0.6, E - 0.1, 15, 2.6, 0.12, 0, { train: 1 });
  for (const [x, z, yaw, who, c, y] of [
    [4.2, -47, Math.PI, 1, 1],
    [9.0, -46.6, 2.6, 4, 2],
    [18.5, -47.1, Math.PI, 3, 2],
    [5.6, Z1 - 0.42, Math.PI, 2, 3],
    [26.0, -46.2, -2.0, 0, 1],
  ]) {
    void y;
    w.fixedPeds.push({ who, x, y: FL, z, yaw, ph: (x * 0.1) % 1, clip: c, seed: (x * 0.37) % 1, s: 1 });
    if (c !== 3) w.col.cyl(x, FL + 0.9, z, 0.24, 0.9);
  }
  // the express: it never stops, and the wind arrives before it does
  const tm = B(41);
  Object.assign(tm.defs, {
    sst: {
      tint: [0.55, 0.56, 0.57],
      m: 1,
      r: [0, 0.3],
      frag: { albedo: 'alb *= .82+.18*step(.12,fract(vWP.y*11.)); rgh += .10*vn(vWP.xy*7.);' },
    },
    tin: { tint: [0.62, 0.6, 0.55], r: [0, 0.5], e: [0.55, 0.56, 0.52] },
    seat: { tint: [0.55, 0.22, 0.03], r: [0, 0.35], e: [0.1, 0.04, 0.005] },
    pane: { glass: 1, transparent: true, op: 0.14, tint: [0.3, 0.4, 0.4], r: [0, 0.03], two: true, nocast: 1 },
  });
  tm.colOn = false;
  const CL = 15.4,
    y0 = FL - 0.98,
    tb = (m, x0, x1, a, c, z0, z1, o) =>
      tm.box(m, (x0 + x1) / 2, y0 + (a + c) / 2, (z0 + z1) / 2, x1 - x0, c - a, z1 - z0, { b: 0.01, ...o });
  tm.at();
  tb('sst', 0, CL, 0.05, 1.0, -53.35, -53.29);
  tb('dark', 0.3, CL - 0.3, -0.1, 0.3, -53.1, -50.9);
  tb('tin', 0, CL, 0.98, 1.03, -53.3, -50.75);
  tb('sst', 0, CL, 3.02, 3.12, -53.3, -50.75);
  tb('tin', 0.05, CL - 0.05, 2.96, 3.0, -53.25, -50.8);
  for (const z of [-53.32, -50.73]) {
    tb('sst', 0, CL, 0.2, 1.75, z - 0.03, z + 0.03);
    tb('sst', 0, CL, 2.62, 3.1, z - 0.03, z + 0.03);
    for (let x = 0; x < CL; x += 1.9) tb('sst', x, x + 0.28, 1.7, 2.7, z - 0.03, z + 0.03);
    tb('pane', 0, CL, 1.75, 2.62, z - 0.005, z + 0.005, { b: 0 });
  }
  for (const x of [0, CL - 0.06]) tb('sst', x, x + 0.06, 0.2, 3.1, -53.3, -50.75);
  tb('seat', 0.8, CL - 0.8, 1.03, 1.45, -53.25, -52.8);
  for (let x = 1.5; x < CL; x += 2.6)
    tm.tube(
      'rail',
      [
        [x, y0 + 1, -52],
        [x, y0 + 3, -52],
      ],
      0.018,
      8
    );
  for (let x = 1; x < CL; x += 2.4) tb('tube', x, x + 1.5, 2.93, 2.96, -52.1, -51.95, { b: 0 });
  const cars = [],
    proto = tm.group();
  for (let i = 0; i < 6; i++) {
    const g = i ? proto.clone() : proto;
    g.visible = false;
    w.add(g, true);
    cars.push(g);
  }
  const tr = (w.train = { x: 200, t: 6, on: false, v: 17 }),
    lp = { id: 'metro', type: 'machine', p: [15, FL, -52], vol: 0, r: 26, on: true };
  w.loops.push(lp);
  const TL = 6 * (CL + 0.5);
  w.updaters.push((dt, t, c) => {
    const pl = ctx.player,
      under = pl.world === w && pl.p.y < -1;
    if (!tr.on) {
      tr.t -= dt;
      if (tr.t < 0 && under) {
        tr.on = true;
        tr.x = 80;
      }
    } else {
      tr.x -= tr.v * dt;
      if (tr.x < -46 - TL) {
        tr.on = false;
        tr.t = 17;
        for (const g of cars) g.visible = false;
      } else
        cars.forEach((g, i) => {
          const x = tr.x + i * (CL + 0.5);
          g.visible = x < 76 && x > -46 - CL;
          g.position.x = x;
          g.updateMatrixWorld(true);
        });
    }
    const d = tr.on ? Math.max(0, tr.x - 30, -(tr.x + TL)) : 99;
    lp.vol = damp(lp.vol, tr.on ? 1.5 * Math.exp(-d / 26) : 0, 3, dt);
    if (under && tr.on && d < 14) pl.sm += (Math.random() - 0.5) * 0.0016;
    void c;
  });
}
// ---- walking up the wall of the sky -----------------------------------------------------------------------------------------------------------------------------
function frames(w, ctx, T) {
  w.frames = [new THREE.Matrix4(), new THREE.Matrix4()];
  w.cols = [w.col, new Colliders()];
  const inv = new THREE.Matrix4(),
    d = V3(),
    hop = (pl, to) => {
      const F = w.frames[pl.frame].clone(),
        L = inv.copy(w.frames[to]).invert().multiply(F).clone();
      d.set(-Math.sin(pl.yaw), 0, -Math.cos(pl.yaw)).transformDirection(L);
      pl.yaw = Math.atan2(-d.x, -d.z);
      const sp = Math.hypot(pl.v.x, pl.v.z);
      if (sp > 1e-5) {
        d.set(pl.v.x, 0, pl.v.z).normalize().transformDirection(L);
        pl.v.x = d.x * sp;
        pl.v.z = d.z * sp;
      }
      pl.p.applyMatrix4(L);
      pl.frame = to;
    },
    sh = new THREE.Matrix4(),
    setR = s => {
      s = clamp(s, T.sA, T.sB);
      w.frames[1].copy(T.M(s)).multiply(sh.makeTranslation(0, 0, s - T.sA));
    };
  let pz = 0;
  w.setR = setR;
  // low parts of the loop are solid from the side
  const lc = (w.loopCol = new Set());
  for (const [x, s] of [
    [XA, -1],
    [XB, 1],
  ])
    lc.add(w.col.box(x, 1.2, ZC + s * 5.6, RW + 0.25, 1.1, 3.0));
  for (const [x, s] of [
    [XA, -1],
    [XB, 1],
  ])
    for (const e of [-1, 1]) w.col.box(x + e * (RW + 0.06), 0.6, ZC + s * 1.6, 0.06, 0.6, 1.5);
  w.clampPlayer = (p, f) => {
    const pl = ctx.player;
    if (f === 1) {
      p.x = clamp(p.x, -RW + 0.32, RW - 0.32);
      const s = T.sA - p.z;
      if (s <= T.sA) {
        setR(T.sA);
        hop(pl, 0);
        pz = pl.p.z;
      } else if (s >= T.sB) {
        setR(T.sB);
        hop(pl, 0);
        pz = pl.p.z;
      } else setR(s);
      return;
    }
    if (p.y > -0.2 && p.y < 1.2) {
      if (Math.abs(p.x - XA) < RW && pz >= ZC && p.z < ZC && pz - p.z < 1) {
        setR(T.sA);
        hop(pl, 1);
        return;
      }
      if (Math.abs(p.x - XB) < RW && pz <= ZC && p.z > ZC && p.z - pz < 1) {
        setR(T.sB);
        hop(pl, 1);
        return;
      }
    }
    pz = p.z;
    w.clamp0?.(p);
  };
  w.fell = pl => {
    pl.frame = 0;
    pl.p.set(0, KH, -2);
    pl.v.set(0, 0, 0);
  };
  w.enter = pl => {
    pl.frame = 0;
    pz = pl.p.z;
  };
}
function loopCars(w, ctx, T) {
  const L = [],
    kinds = [0, 2, 1, 0],
    M = new THREE.Matrix4(),
    v = V3(),
    flip = mat4(0, 0.0, 0, Math.PI);
  for (let i = 0; i < 4; i++)
    L.push({
      s: (i * T.L) / 4 + 20,
      v: 7,
      kind: kinds[i],
      seed: [0.95, 0.7, 0.45, 0.05][i],
      spin: 0,
      brk: 0,
      m: new THREE.Matrix4(),
      p: V3(),
    });
  w.extraCars = L;
  w.loopCars = L;
  w.updaters.push((dt, t, c) => {
    const pl = ctx.player,
      here = pl.world === w;
    v.copy(pl.p);
    if (pl.frame === 1) v.applyMatrix4(w.frames[1]);
    L.forEach((q, i) => {
      const n = L[(i + 1) % 4],
        gap0 = ((((n.s - q.s) % T.L) + T.L) % T.L) - 5.6;
      let gap = gap0,
        vl = n.v;
      const see = (p, r) => {
        for (const a of [3.2, 5, 7.5, 10]) {
          M.copy(T.M(q.s + a));
          if (Math.hypot(p.x - M.elements[12], p.y - M.elements[13], p.z - M.elements[14]) < r && a - 3 < gap) {
            gap = Math.max(0.05, a - 3.1);
            vl = 0;
          }
        }
      };
      if (here) see(v, 2.1);
      if (w.rover) see(w.rover.mid, 2.8);
      const ss = 2 + Math.max(0, q.v * 1.1 + (q.v * (q.v - vl)) / 5);
      q.v = Math.max(0, q.v + clamp(2 * (1 - (q.v / 7.6) ** 4 - (ss / Math.max(gap, 0.1)) ** 2), -9, 2) * dt);
      q.brk = damp(q.brk, gap < 4 ? 1 : 0, 8, dt);
      q.s = (q.s + q.v * dt) % T.L;
      q.spin += (q.v * dt) / 0.33;
      T.M(q.s, q.m).multiply(flip);
      q.p.setFromMatrixPosition(q.m);
      if (vl === 0 && q.v < 0.5 && here && (q.hk = (q.hk || 0) - dt) < 0) {
        q.hk = 6 + Math.random() * 8;
        ctx.audio.play('horn', q.p);
      }
    });
    void c;
    void t;
  });
}
// ---- glass lift up the front of the house --------------------------------------------------------------------------------------------------------------------------

function lift(w, ctx, B) {
  const { x, z, hx, hz } = LIFT,
    b = B(51).at();
  b.colOn = false;
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    b.box('steel', x + sx * (hx + 0.07), ROOF / 2 + 1.6, z + sz * (hz + 0.02), 0.07, ROOF + 3.2, 0.07);
  for (let y = 3.2; y < ROOF + 3.4; y += 2.88) {
    for (const s of [-1, 1]) b.box('steel', x + s * (hx + 0.07), y, z, 0.045, 0.045, hz * 2);
    b.box('steel', x, y, z - hz - 0.02, hx * 2 + 0.1, 0.045, 0.045);
  }
  b.box('dark', x, ROOF + 3.2, z, hx * 2 + 0.3, 0.16, hz * 2 + 0.2);
  b.box('dark', x + hx + 0.22, 1.25, z - hz + 0.1, 0.12, 0.3, 0.05);
  b.box('brass', x + hx + 0.22, 1.25, z - hz + 0.068, 0.035, 0.035, 0.02);
  b.box('dark', x + 1.4, ROOF + 1.2, 0.45, 0.12, 0.3, 0.05);
  b.tube(
    'steel',
    [
      [x + 1.4, ROOF, 0.45],
      [x + 1.4, ROOF + 1.1, 0.45],
    ],
    0.025,
    8
  );
  b.box('brass', x + 1.4, ROOF + 1.2, 0.478, 0.035, 0.035, 0.02);
  b.build();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) w.col.cyl(x + sx * (hx + 0.07), 10, z + sz * (hz + 0.02), 0.05, 11);
  const c = B(52);
  c.colOn = false;
  c.at();
  c.box('steel', 0, -0.05, 0, hx * 2, 0.1, hz * 2);
  c.box('wood', 0, 0.005, 0, hx * 2 - 0.06, 0.012, hz * 2 - 0.06);
  c.box('steel', 0, 2.36, 0, hx * 2, 0.08, hz * 2);
  c.box('glow', 0, 2.315, 0, 0.5, 0.012, 0.5, { b: 0 });
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    c.box('steel', sx * (hx - 0.025), 1.16, sz * (hz - 0.025), 0.05, 2.32, 0.05);
  for (const s of [-1, 1]) {
    c.box('glass', s * (hx - 0.02), 1.16, 0, 0.012, 2.24, hz * 2 - 0.1, { b: 0 });
    c.box('steel', s * (hx - 0.04), 1.0, 0, 0.035, 0.035, hz * 2 - 0.1);
  }
  c.box('dark', hx - 0.07, 1.25, -hz + 0.22, 0.05, 0.34, 0.16);
  c.box('brass', hx - 0.098, 1.32, -hz + 0.22, 0.012, 0.05, 0.05);
  c.box('brass', hx - 0.098, 1.18, -hz + 0.22, 0.012, 0.05, 0.05);
  const g = c.group();
  w.add(g, true);
  const gate = B(53);
  gate.colOn = false;
  gate.at();
  gate.box('glass', 0, 1.16, 0, hx * 2 - 0.12, 2.2, 0.012, { b: 0 });
  gate.box('steel', 0, 1.0, 0.0, hx * 2 - 0.12, 0.04, 0.03);
  for (const s of [-1, 1]) gate.box('steel', s * (hx - 0.08), 1.16, 0, 0.035, 2.24, 0.03);
  const ga = gate.group(),
    gb = ga.clone();
  w.add(ga, true);
  w.add(gb, true);
  const Lf = (w.lift = { y: KH + 0.02, to: 0, v: 0, a: 1, b: 0 }),
    top = ROOF + 0.02,
    bot = KH + 0.02,
    inR = (px, pz, m = 0) => Math.abs(px - x) < hx + m && Math.abs(pz - z) < hz + m;
  const go = to => gm => {
    if (Lf.to === to && Math.abs(Lf.y - (to ? top : bot)) < 0.05) return gm.ui.say('The lift is already here.');
    Lf.to = to;
    gm.audio.play('switch', V3(x, Lf.y + 1, z));
    gm.audio.play('chime', V3(x, Lf.y + 1, z));
  };
  const lp = { id: 'lift', type: 'machine', p: [x, 2, z], vol: 0, r: 9, on: true };
  w.loops.push(lp);
  w.updaters.push(dt => {
    const T = Lf.to ? top : bot,
      d = T - Lf.y,
      y0 = Lf.y,
      pl = ctx.player,
      on = pl.world === w && !pl.frame && !pl.vehicle && inR(pl.p.x, pl.p.z, 0.02) && Math.abs(pl.p.y - Lf.y) < 0.35;
    Lf.v = damp(
      Lf.v,
      Math.abs(d) < 0.004 || Lf.a > 0.02 || Lf.b > 0.02 ? 0 : Math.sign(d) * Math.min(2.4, Math.abs(d) * 1.6 + 0.06),
      3,
      dt
    );
    if (Math.abs(d) < 0.006) {
      Lf.y = T;
      Lf.v = 0;
    } else Lf.y += Lf.v * dt;
    if (on) pl.p.y += Lf.y - y0;
    else if (pl.world === w && !pl.frame && inR(pl.p.x, pl.p.z, 0.3) && pl.p.y < Lf.y && Lf.y - pl.p.y < 2.1 && Lf.v < 0)
      pl.p.z = z - hz - 0.6;
    const st = Math.abs(d) < 0.01;
    Lf.a = damp(Lf.a, st && !Lf.to ? 1 : 0, 3, dt);
    Lf.b = damp(Lf.b, st && Lf.to ? 1 : 0, 3, dt);
    if (Math.abs(Lf.a - (st && !Lf.to ? 1 : 0)) < 0.015) Lf.a = st && !Lf.to ? 1 : 0;
    if (Math.abs(Lf.b - (st && Lf.to ? 1 : 0)) < 0.015) Lf.b = st && Lf.to ? 1 : 0;
    g.position.set(x, Lf.y, z);
    ga.position.set(x - Lf.a * (hx * 2 - 0.1), Lf.y, z - hz + 0.01);
    gb.position.set(x - Lf.b * (hx * 2 - 0.1), Lf.y, z + hz - 0.01);
    lp.vol = damp(lp.vol, Math.abs(Lf.v) > 0.05 ? 0.35 : 0, 5, dt);
  });
  w.liftFloor = (px, pz, y) => (inR(px, pz, 0.1) && y > Lf.y - 0.05 ? Lf.y : null);
  w.clamp0 = p => {
    if (p.y > ROOF - 2 && p.z < 0.3 && !(Math.abs(p.x - x) < hx)) {
      if (p.z < 0.32 && p.z > -0.4 && Math.abs(p.x) < 6.5) p.z = 0.32;
    }
    if (p.y > ROOF - 1 && Math.abs(p.x - x) < hx + 0.3 && p.z < 0.3 && p.z > -0.4 && !(Lf.b > 0.6 && Math.abs(p.x - x) < hx - 0.2))
      p.z = Math.max(p.z, 0.3);
    const inC = inR(p.x, p.z, 0.25) && Math.abs(p.y - Lf.y) < 0.4 && Lf.y > bot + 0.03 - 1;
    if (!inC) return;
    if (inR(p.x, p.z, 0)) {
      p.x = clamp(p.x, x - hx + 0.29, x + hx - 0.29);
      if (Lf.a < 0.6) p.z = Math.max(p.z, z - hz + 0.3);
      if (Lf.b < 0.6) p.z = Math.min(p.z, z + hz - 0.3);
    } else if (Math.abs(p.x - x) > hx - 0.1) p.x = p.x > x ? Math.max(p.x, x + hx + 0.3) : Math.min(p.x, x - hx - 0.3);
  };
  hotspot(w, [x + hx + 0.22, 1.25, z - hz + 0.06], [0.09, 0.18, 0.06], () => (Lf.to ? 'Call the lift' : 'Lift'), go(0), { reach: 2.2 });
  hotspot(w, [x + 1.4, ROOF + 1.2, 0.46], [0.1, 0.18, 0.06], 'Call the lift', go(1), { reach: 2.2 });
  const h = hotspot(
      w,
      [x + hx - 0.09, 1.25, z - hz + 0.22],
      [0.06, 0.2, 0.12],
      () => (Lf.to ? 'Down to the street' : 'Up to the roof'),
      gm => go(Lf.to ? 0 : 1)(gm),
      { reach: 2 }
    ),
    hit = h.hit;
  h.hit = (a, d) => {
    V.copy(a);
    V.y -= Lf.y;
    return hit(V, d);
  };
  void ctx;
}
const V = V3();
// ---- the roof, where the city can be folded ---------------------------------------------------------------------------------------------------------------------------------
function roof(w, ctx, B) {
  const b = B(61).at();
  b.colOn = true;
  const Y = ROOF;
  for (let i = 0; i < 26; i++)
    b.box('wood', lerp(-5.6, 5.6, 0.5), Y + 0.035, 1.0 + i * 0.16, 11.2, 0.035, 0.148, { b: 0.004, vary: 0.22, tint: [1.4, 1.4, 1.4] });
  b.colOn = false;
  for (const [x, z, l, ry] of [
    [-5.75, 3.2, 3.6, Math.PI / 2],
    [5.75, 3.2, 3.6, Math.PI / 2],
    [2.6, 5.6, 4.6, 0],
  ]) {
    b.box('trim', x, Y + 0.3, z, l, 0.6, 0.46, { ry, b: 0.02 });
    b.box('soil', x, Y + 0.585, z, l - 0.1, 0.04, 0.36, { ry, b: 0 });
    w.col.box(x, Y + 0.3, z, l / 2, 0.32, 0.23, ry);
  }
  const post = [
    [-5.9, 0.9],
    [5.9, 0.9],
    [5.9, 5.6],
    [-5.9, 5.6],
  ];
  for (const [x, z] of post) {
    b.box('dark', x, Y + 1.5, z, 0.07, 3.0, 0.07);
    w.col.cyl(x, Y + 1.5, z, 0.06, 1.5);
  }
  const str = (a, c) => {
    const P = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      P.push([lerp(a[0], c[0], t), Y + 2.95 - 0.55 * Math.sin(Math.PI * t), lerp(a[1], c[1], t)]);
    }
    b.tube('dark', P, 0.006, 5, { cap: false });
    for (let i = 1; i < 14; i++) {
      const [x, y, z] = P[i];
      b.box('dark', x, y - 0.03, z, 0.022, 0.05, 0.022, { b: 0 });
      b.tube(
        'glow',
        [
          [x, y - 0.05, z],
          [x, y - 0.085, z],
          [x, y - 0.115, z],
        ],
        t => 0.026 * Math.sin(Math.PI * clamp(0.25 + t * 0.7, 0, 1)),
        8
      );
    }
  };
  str(post[0], post[1]);
  str(post[1], post[2]);
  str(post[2], post[3]);
  str(post[3], post[0]);
  str(post[0], post[2]);
  str(post[1], post[3]);
  // the lever
  b.box('green', 4.4, Y + 0.55, 0.95, 0.46, 1.1, 0.34, { b: 0.02 });
  b.box('brass', 4.4, Y + 0.8, 1.126, 0.3, 0.16, 0.008, { b: 0 });
  b.box('dark', 4.4, Y + 1.105, 0.95, 0.08, 0.02, 0.26, { b: 0 });
  w.col.box(4.4, Y + 0.55, 0.95, 0.23, 0.55, 0.17);
  b.build();
  const l = B(62);
  l.at();
  l.tube(
    'steel',
    [
      [0, 0, 0],
      [0, 0.42, 0],
    ],
    0.013,
    10
  );
  l.tube(
    'red',
    [
      [0, 0.4, 0],
      [0, 0.44, 0],
      [0, 0.49, 0],
    ],
    0.032,
    14
  );
  const g = l.group(mat4(4.4, Y + 1.08, 0.95));
  w.add(g, true);
  const st = (w.fold = { on: 1, k: 1 });
  w.updaters.push(dt => {
    const p = st.k;
    st.k = damp(st.k, st.on, 0.55, dt);
    if (Math.abs(st.k - st.on) < 0.0004) st.k = st.on;
    w.u.uBK.value = st.k * st.k * (3 - 2 * st.k);
    g.rotation.x = lerp(-0.7, 0.7, clamp(damp(g.userData.k ?? 1, st.on, 9, dt), 0, 1));
    g.userData.k = damp(g.userData.k ?? 1, st.on, 9, dt);
    if (p !== st.k) w.shadowDirty = true;
  });
  hotspot(
    w,
    [4.4, Y + 1.2, 0.95],
    [0.2, 0.35, 0.3],
    () => (st.on ? 'Lay the city flat' : 'Fold the city'),
    gm => {
      st.on ^= 1;
      gm.audio.play('metal', V3(4.4, Y + 1, 0.95));
      gm.audio.play('airlock', V3(4.4, Y + 1, 0.95));
      gm.ui.say(
        st.on
          ? 'Far away, the streets lift off the ground and start to climb.'
          : 'Avenue by avenue, the sky lies down and becomes the horizon.'
      );
    },
    { reach: 2.4 }
  );
  return Promise.all([
    w.model('outdoor_table_chair_set_01', { m: mat4(-1.4, Y + 0.055, 3.4, 0.5) }),
    ...[
      [-5.75, 2.2],
      [-5.75, 4.1],
      [5.75, 2.6],
      [5.75, 4.4],
      [1.4, 5.6],
      [3.7, 5.6],
    ].map(([x, z], i) =>
      w.model(i % 2 ? 'shrub_02' : 'calathea_orbifolia_01', { m: mat4(x, Y + 0.6, z, i * 1.7, i % 2 ? 0.55 : 0.9) }).catch(() => 0)
    ),
  ]);
}
// ---- the car -----------------------------------------------------------------------------------------------------------------------------------------------------------------------
function car(w, ctx, B, T) {
  const K = CARS.sedan,
    uCar = { value: V3(0.8, 0, 0) },
    m = carMats(w, 'sedan', { value: 0.8 }, 2, uCar),
    HX = K.W / 2,
    sd = 0.3;
  const g = new THREE.Group(),
    body = new THREE.Mesh(carBody('sedan', 0), m.paint),
    parts = new THREE.Mesh(carParts('sedan', 0), m.parts);
  for (const x of [body, parts]) {
    x.castShadow = x.receiveShadow = true;
    if (x.material.userData.depth) x.customDepthMaterial = x.material.userData.depth;
    g.add(x);
  }
  w.add(g, true);
  const b = B(71);
  Object.assign(b.defs, {
    lea: { c: 'tex/brown_leather_c.webp', n: 'tex/brown_leather_n.jpg', tint: [0.062, 0.03, 0.017], s: 0.5, r: [0.5, 0.25] },
    soft: {
      tint: [0.026, 0.026, 0.027],
      r: [0, 0.78],
      frag: {
        normal:
          '{ vec3 q_ = vWP; float s_ = 1.; normal = normalize(normal+(viewMatrix*vec4((vec3(vn(vU*330.),vn(vU*330.+7.),vn(vU*330.+13.))-.5)*.16*s_,0.)).xyz); }',
      },
    },
    head: { tint: [0.3, 0.29, 0.27], r: [0, 0.95], two: true },
    rail: { tint: [0.2, 0.21, 0.23], m: 1, r: [0, 0.04] },
    gls: { glass: 1, transparent: true, op: 0.05, tint: [0.6, 0.8, 0.8], r: [0, 0.02], two: true, nocast: 1 },
  });
  b.colOn = false;
  b.at();
  const y0 = K.belt[0];
  {
    const S = (n, k, f0, o) => b.sheet(o || 'soft', n, k, f0, {});
    void S;
    b.sheet(
      'soft',
      24,
      10,
      (u, v) => {
        const x = lerp(-0.8, 0.8, u),
          t = v,
          z = lerp(1.02, 0.5, Math.min(1, t * 1.25)),
          y =
            t < 0.75
              ? y0 + 0.02 - 0.1 * (t / 0.75) ** 3 + 0.045 * Math.exp(-(((x - sd - 0.06) / 0.22) ** 2)) * smooth(clamp(t * 1.6, 0, 1))
              : lerp(y0 - 0.08, y0 - 0.4, (t - 0.75) / 0.25);
        return [x, y, z - (t > 0.75 ? (t - 0.75) * 0.1 : 0), [1, 1, 1], x, t];
      },
      { flip: true }
    );
    b.box('lea', 0, y0 - 0.13, 0.515, 1.55, 0.035, 0.02, { b: 0.01 });
    b.box('steel', 0, y0 - 0.155, 0.507, 1.55, 0.008, 0.01, { b: 0 });
    for (const x of [-0.62, -0.1, 0.12, 0.72]) {
      b.box('dark', x, y0 - 0.09, 0.512, 0.13, 0.055, 0.02, { b: 0.008 });
      for (let i = 0; i < 4; i++) b.box('steel', x, y0 - 0.11 + i * 0.014, 0.5, 0.12, 0.002, 0.008, { b: 0 });
    }
    b.box('soft', 0.01, y0 - 0.36, 0.3, 0.24, 0.34, 0.46, { b: 0.03, rx: 0.25 });
    b.box('soft', 0.01, 0.46, -0.1, 0.22, 0.16, 0.8, { b: 0.03 });
    b.tube(
      'steel',
      [
        [0.01, 0.54, 0.02],
        [0.01, 0.64, 0.04],
      ],
      0.008,
      8
    );
    b.tube(
      'lea',
      [
        [0.01, 0.63, 0.04],
        [0.01, 0.66, 0.045],
        [0.01, 0.69, 0.05],
      ],
      0.024,
      12
    );
    b.box('soft', 0, 0.27, 0.1, 1.6, 0.04, 1.9);
    for (const x of [-sd - 0.06, sd + 0.06]) {
      b.box('lea', x, 0.44, -0.12, 0.5, 0.15, 0.52, { b: 0.05, rx: -0.08 });
      b.box('lea', x, 0.82, -0.44, 0.48, 0.66, 0.14, { b: 0.05, rx: -0.22 });
      b.box('lea', x, 1.2, -0.545, 0.26, 0.17, 0.09, { b: 0.035, rx: -0.2 });
    }
    b.box('lea', 0, 0.46, -0.98, 1.35, 0.18, 0.5, { b: 0.05 });
    b.box('lea', 0, 0.84, -1.24, 1.35, 0.6, 0.14, { b: 0.05, rx: -0.3 });
    for (const s of [-1, 1]) {
      b.box('soft', s * (HX - 0.075), y0 - 0.3, -0.05, 0.05, 0.62, 1.9, { b: 0.015 });
      b.box('lea', s * (HX - 0.11), y0 - 0.16, -0.02, 0.035, 0.17, 1.5, { b: 0.014 });
      b.box('soft', s * (HX - 0.13), y0 - 0.24, -0.1, 0.07, 0.045, 0.52, { b: 0.018 });
      b.box('steel', s * (HX - 0.125), y0 - 0.1, 0.3, 0.02, 0.022, 0.12, { b: 0.006 });
      b.box('soft', s * (HX - 0.055), y0 + 0.005, -0.2, 0.07, 0.02, 2.2, { b: 0.008 });
      b.tube(
        'head',
        [
          [s * 0.765, y0 + 0.015, 0.9],
          [s * 0.7, y0 + 0.22, 0.56],
          [s * 0.635, 1.375, 0.27],
        ],
        0.028,
        8
      );
      b.tube(
        'soft',
        [
          [s * 0.8, y0, -0.02],
          [s * 0.66, 1.36, -0.12],
        ],
        0.036,
        8
      );
      b.tube(
        'head',
        [
          [s * 0.63, 1.37, 0.28],
          [s * 0.61, 1.4, -0.2],
          [s * 0.6, 1.36, -1.0],
          [s * 0.72, y0 + 0.06, -1.55],
        ],
        0.032,
        8
      );
    }
    b.sheet(
      'head',
      12,
      12,
      (u, v) => {
        const x = lerp(-0.63, 0.63, u),
          z = lerp(0.29, -1.05, v);
        return [x, 1.375 + 0.035 * (1 - (x / 0.63) ** 2) - 0.03 * (v - 0.35) ** 2, z, [1, 1, 1], x, z];
      },
      { flip: true }
    );
    b.tube(
      'head',
      [
        [-0.63, 1.375, 0.285],
        [0, 1.405, 0.3],
        [0.63, 1.375, 0.285],
      ],
      0.024,
      8
    );
    b.box('soft', 0, 1.3, 0.235, 0.24, 0.07, 0.025, { b: 0.012 });
    b.tube(
      'soft',
      [
        [0, 1.34, 0.25],
        [0, 1.39, 0.27],
      ],
      0.008,
      6
    );
    b.box('rail', 0, 1.3, 0.22, 0.222, 0.054, 0.004, { b: 0 });
    for (const s of [-1, 1]) b.box('head', s * 0.33, 1.372, 0.2, 0.4, 0.014, 0.13, { b: 0.005, rx: 0.1 });
    b.sheet('gls', 4, 4, (u, v) => [lerp(-0.76, 0.76, u) * lerp(1, 0.84, v), lerp(y0 + 0.03, 1.38, v), lerp(0.93, 0.28, v)]);
  }
  const inn = b.group();
  inn.visible = false;
  g.add(inn);
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 192;
  const c2 = cv.getContext('2d'),
    ct = new THREE.CanvasTexture(cv);
  ct.colorSpace = THREE.SRGBColorSpace;
  const dial = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.1125),
    makeMaterial(w, {
      tint: [1, 1, 1],
      r: [0, 1],
      spec: 0,
      env: 0,
      u: { uSg: { value: ct } },
      pars: 'uniform sampler2D uSg;',
      frag: { albedo: 'vec3 k_ = texture2D(uSg, vU).rgb; alb = k_*.1; emit_ += k_*.55;' },
    })
  );
  dial.position.set(sd + 0.06, y0 + 0.012, 0.575);
  dial.rotation.set(0, Math.PI, 0);
  dial.rotateX(-0.32);
  inn.add(dial);
  const wb = B(72);
  Object.assign(wb.defs, b.defs);
  wb.colOn = false;
  wb.at();
  wb.geoAdd('lea', new THREE.TorusGeometry(0.178, 0.0135, 12, 48));
  wb.box('soft', 0, -0.01, 0.012, 0.13, 0.1, 0.035, { b: 0.018 });
  wb.box('soft', 0, 0, 0.008, 0.33, 0.026, 0.012, { b: 0.005 });
  wb.box('soft', 0, -0.09, 0.008, 0.03, 0.15, 0.012, { b: 0.005 });
  const wh = wb.group(),
    piv = new THREE.Group();
  piv.position.set(sd + 0.06, y0 - 0.075, 0.415);
  piv.rotation.set(0.42, Math.PI, 0, 'YXZ');
  piv.add(wh);
  inn.add(piv);
  const C = (w.rover = {
      x: 5.5,
      z: -7.05,
      y: 0,
      h: Math.PI / 2,
      v: 0,
      st: 0,
      mode: 0,
      s: 0,
      off: 0,
      psi: 0,
      M: new THREE.Matrix4(),
      mid: V3(),
      look: 0,
      ly: 0,
      sh: 0,
      pit: 0,
    }),
    tmp = V3(),
    q = new THREE.Matrix4(),
    q2 = new THREE.Matrix4(),
    blk = { x: C.x, z: C.z, r: 1.2, y: 0 };
  (w.blockers ||= []).push(blk);
  const col = w.col.box(C.x, 0.75, C.z, HX, 0.75, K.L / 2, C.h),
    skipA = new Set([col, ...w.loopCol]),
    skipB = new Set([col]),
    eng = { id: 'car', type: 'engine', p: [0, 0, 0], vol: 0, r: 1e9, on: false };
  w.loops.push(eng);
  const pose = () => {
    if (C.mode) {
      T.M(C.s, C.M)
        .multiply(q.makeTranslation(C.off, 0.0, 0))
        .multiply(q2.makeRotationY(Math.PI + C.psi));
    } else {
      C.M.makeRotationY(C.h);
      if (C.pit) C.M.multiply(q.makeRotationX(C.pit));
      C.M.setPosition(C.x, C.y, C.z);
    }
    C.mid.set(0, 0.6, 0).applyMatrix4(C.M);
    C.M.decompose(g.position, g.quaternion, g.scale);
    g.updateMatrixWorld(true);
    blk.x = C.mid.x;
    blk.z = C.mid.z;
    blk.y = C.mid.y;
    blk.off = C.mode === 1 && C.mid.y > 3;
  };
  pose();
  const gh = (x, z) => w.ground(x, z, 0.5, 0),
    hitP = (dx, r) => {
      const s = Math.sin(C.h),
        c = Math.cos(C.h),
        p = { x: C.x + s * dx, z: C.z + c * dx },
        x = p.x,
        z = p.z;
      w.col.push(p, r, 0.35, 1.3, Math.abs(s) < 0.5 && Math.min(Math.abs(C.x - XA), Math.abs(C.x - XB)) < 1.8 ? skipA : skipB);
      for (const e of [...w.cars, ...w.loopCars]) {
        if (e.p) tmp.copy(e.p);
        else w.carPos(e, tmp);
        if (tmp.y > 2) continue;
        const ax = e.p ? 0 : e.ax,
          L = 1.35,
          sx = e.p ? 0 : ax ? 0 : 1,
          sz = e.p ? 0 : ax ? 1 : 0;
        for (const k of [-1, 0, 1]) {
          const ex = tmp.x + sx * k * L,
            ez = tmp.z + sz * k * L,
            d = Math.hypot(p.x - ex, p.z - ez),
            R0 = r + 0.92;
          if (d < R0 && d > 0.01) {
            p.x = ex + ((p.x - ex) * R0) / d;
            p.z = ez + ((p.z - ez) * R0) / d;
          }
        }
      }
      for (const e of w.fixedPeds)
        if (e.y > 0 && Math.hypot(p.x - e.x, p.z - e.z) < r + 0.4) {
          const d = Math.hypot(p.x - e.x, p.z - e.z) || 1;
          p.x = e.x + ((p.x - e.x) * (r + 0.4)) / d;
          p.z = e.z + ((p.z - e.z) * (r + 0.4)) / d;
        }
      return [p.x - x, p.z - z];
    };
  let dt0 = 0;
  const gauge = dt => {
    if ((dt0 -= dt) > 0) return;
    dt0 = 0.1;
    const k = Math.abs(C.v) * 3.6;
    c2.fillStyle = '#050606';
    c2.fillRect(0, 0, 512, 192);
    for (const [x, v, mx, lb] of [
      [128, k, 140, 'km/h'],
      [384, 900 + Math.abs(C.v % 9) * 380 + 500 * (eng.vol > 0.4 ? 1 : 0), 7000, 'rpm'],
    ]) {
      c2.strokeStyle = '#6b6f70';
      c2.lineWidth = 3;
      c2.beginPath();
      c2.arc(x, 100, 78, 2.4, 7.03);
      c2.stroke();
      for (let i = 0; i <= 14; i++) {
        const a = 2.4 + (i / 14) * 4.63;
        c2.strokeStyle = '#e8e2d0';
        c2.lineWidth = i % 2 ? 2 : 4;
        c2.beginPath();
        c2.moveTo(x + Math.cos(a) * 74, 100 + Math.sin(a) * 74);
        c2.lineTo(x + Math.cos(a) * (i % 2 ? 66 : 60), 100 + Math.sin(a) * (i % 2 ? 66 : 60));
        c2.stroke();
      }
      const a = 2.4 + clamp(v / mx, 0, 1) * 4.63;
      c2.strokeStyle = '#ff5a2a';
      c2.lineWidth = 5;
      c2.beginPath();
      c2.moveTo(x, 100);
      c2.lineTo(x + Math.cos(a) * 66, 100 + Math.sin(a) * 66);
      c2.stroke();
      c2.fillStyle = '#b9b5a8';
      c2.font = '20px "Helvetica Neue", Arial, sans-serif';
      c2.textAlign = 'center';
      c2.fillText(lb, x, 160);
    }
    c2.fillStyle = '#e8e2d0';
    c2.font = '600 34px "Helvetica Neue", Arial, sans-serif';
    c2.fillText(k.toFixed(0), 256, 110);
    ct.needsUpdate = true;
  };
  const dirA = V3(),
    P3 = V3(),
    eu = new THREE.Euler(0, 0, 0, 'YXZ'),
    r4 = new THREE.Matrix4(),
    step = (dt, k) => {
      const gas = k ? (k.fwd ? 1 : 0) - (k.az < 0 ? k.az : 0) : 0,
        br = k ? (k.back ? 1 : 0) + (k.az > 0 ? k.az : 0) : 0,
        turn = k ? (k.left ? 1 : 0) - (k.right ? 1 : 0) - (k.ax || 0) : 0,
        sp = Math.abs(C.v);
      const mx = lerp(0.62, 0.1, clamp(sp / 24, 0, 1));
      C.st = damp(C.st, turn * mx, turn ? 3.2 : 5, dt);
      let a = 0;
      if (gas) a += (C.v < -0.2 ? 9 : 5.2 * (1 - (Math.max(0, C.v) / 27) ** 2)) * gas;
      if (br) a -= (C.v > 0.3 ? 9.5 : 3.2 * (1 - clamp(-C.v / 6, 0, 1))) * br;
      if (k?.jump) a -= Math.sign(C.v) * 11 * Math.min(1, sp);
      a -= C.v * 0.12 + Math.sign(C.v) * Math.min(0.5, sp * 2);
      if (C.mode) {
        T.M(C.s, q);
        dirA.set(0, 0, -1).transformDirection(q);
        a -= dirA.y * 4.2;
        C.v += a * dt;
        const w0 = (C.v / 2.76) * Math.tan(C.st);
        C.psi += w0 * dt;
        C.psi = damp(clamp(C.psi, -0.5, 0.5), 0, turn ? 0.8 : 2.5, dt);
        C.s += C.v * Math.cos(C.psi) * dt;
        C.off -= C.v * Math.sin(C.psi) * dt;
        C.off = clamp(C.off, -1.42, 1.42);
        if (C.s >= T.sB || C.s <= T.sA) {
          const up = C.s >= T.sB;
          T.M(up ? T.sB : T.sA, q);
          P3.set(C.off, 0, up ? -0.05 : 0.05).applyMatrix4(q);
          C.x = P3.x;
          C.z = P3.z;
          C.y = Y0;
          C.h = Math.PI + C.psi;
          C.mode = 0;
          C.pz = C.z;
        }
        return;
      }
      C.v += a * dt;
      const s = Math.sin(C.h),
        c = Math.cos(C.h),
        pz = C.z;
      C.h += (C.v / 2.76) * Math.tan(C.st) * dt;
      C.x += s * C.v * dt;
      C.z += c * C.v * dt;
      let imp = 0;
      for (const [d, r] of [
        [1.35, 0.93],
        [-1.35, 0.93],
        [0, 0.9],
      ]) {
        const [px, pz2] = hitP(d, r);
        if (px || pz2) {
          C.x += px;
          C.z += pz2;
          C.h += (px * c - pz2 * s) * d * 0.45;
          imp += Math.abs(px * s + pz2 * c);
        }
      }
      if (imp > 0.002) {
        if (sp > 2.5) {
          ctx.audio.play('metal', C.mid);
          C.sh = Math.min(1, sp * 0.09);
        }
        C.v *= Math.max(0, 1 - (imp * 9) / Math.max(dt * 60, 0.5));
        if (Math.abs(C.v) < 0.4) C.v *= 0.3;
      }
      const f = gh(C.x + s * 1.38, C.z + c * 1.38),
        r = gh(C.x - s * 1.38, C.z - c * 1.38);
      C.y = damp(C.y, (f + r) / 2, 14, dt);
      C.pit = damp(C.pit, -Math.atan2(f - r, 2.76) - a * 0.0035, 9, dt);
      const fw = -c;
      if (fw > 0.8 && C.v > 0 && Math.abs(C.x - XA) < 1.8 && pz >= ZC && C.z < ZC) {
        C.mode = 1;
        C.s = T.sA + (ZC - C.z);
        C.off = clamp(C.x - XA, -1.4, 1.4);
        C.psi = Math.atan2(Math.sin(C.h - Math.PI), Math.cos(C.h - Math.PI));
        C.pit = 0;
      } else if (fw < -0.8 && Math.abs(C.x - XB) < 1.8 && pz <= ZC && C.z > ZC) {
        C.z = ZC - 0.02;
        C.v *= -0.2;
      }
      if (fw > 0.8 && C.v < 0 && Math.abs(C.x - XB) < 1.8 && pz <= ZC && C.z > ZC) {
        C.mode = 1;
        C.s = T.sB - 0.02;
        C.off = clamp(C.x - XB, -1.4, 1.4);
        C.psi = 0;
      }
    };
  const veh = {
    exitLabel: 'Get out',
    drive(dt, p) {
      C.look += p.yaw - C.ly;
      C.look = Math.atan2(Math.sin(C.look), Math.cos(C.look));
      const n = Math.max(1, Math.ceil(dt / 0.012));
      for (let i = 0; i < n; i++) step(dt / n, p.keys);
      C.spin = (C.spin || 0) + (C.v * dt) / K.wr;
      uCar.value.z = C.spin;
      uCar.value.y = damp(uCar.value.y, p.keys.back || p.keys.jump ? 1 : 0, 12, dt);
      pose();
      if (Math.abs(C.v) > 3) C.look *= Math.exp(-dt * 0.35);
      const hd = C.mode ? 0 : C.h + Math.PI;
      p.yaw = hd + C.look;
      C.ly = p.yaw;
      p.frame = 0;
      p.p.copy(C.mid);
      p.p.y -= 0.6;
      p.h = p.eye;
      wh.rotation.z = C.st * 5.2 * -1 * -1;
      gauge(dt);
      C.sh *= Math.exp(-dt * 6);
      const nd = eng.node,
        L = clamp(0.3 + Math.abs(C.v) * 0.035 + (p.keys.fwd ? 0.25 : 0), 0, 1);
      eng.vol = L;
      eng.on = true;
      eng.p = C.mid.toArray();
      if (nd) {
        nd.g.gain.setTargetAtTime(L * 0.5, ctx.audio.ctx.currentTime, 0.08);
        nd.p?.positionX && ((nd.p.positionX.value = C.mid.x), (nd.p.positionY.value = C.mid.y), (nd.p.positionZ.value = C.mid.z));
      }
      w.col.move(col, C.x, C.mode ? -50 : 0.75, C.z, C.h);
      if (Math.abs(C.v) > 0.02) w.shadowDirty = true;
    },
    camera(cam, p) {
      const j = C.sh * Math.sin(w.t * 70) * 0.02 + Math.min(0.0016, Math.abs(C.v) * 0.00012) * Math.sin(w.t * 43);
      r4.makeRotationFromEuler(eu.set(p.pitch, Math.PI + C.look, 0));
      r4.setPosition(sd + 0.06, 1.2 + j, -0.18);
      cam.matrixWorld.multiplyMatrices(C.M, r4);
    },
    exit(p) {
      if (C.mode) return ctx.ui.say('Not up here. The road comes down again.');
      if (Math.abs(C.v) > 1.2) return ctx.ui.say('Stop the car first.');
      C.v = 0;
      const c = Math.cos(C.h),
        s = Math.sin(C.h);
      for (const [dx, dz] of [
        [1.45, 0.1],
        [-1.45, 0.1],
        [1.45, -1.4],
        [-1.45, -1.4],
        [0, -3],
      ]) {
        const t = { x: C.x + c * dx + s * dz, z: C.z - s * dx + c * dz },
          t0 = { ...t };
        w.col.push(t, 0.27, 0.3, 1.7);
        if (Math.hypot(t.x - t0.x, t.z - t0.z) < 0.12) {
          p.p.set(t.x, w.ground(t.x, t.z, 0.6, 0), t.z);
          break;
        }
      }
      p.vehicle = null;
      p.frame = 0;
      p.pitch = 0;
      p.v.set(0, 0, 0);
      inn.visible = false;
      eng.on = false;
      eng.vol = 0;
      ctx.audio.play('doorclose', C.mid);
    },
  };
  const h = hotspot(
      w,
      [0, 0, 0],
      [1, 1, 1],
      'Drive',
      gm => {
        const p = gm.player;
        C.look = 0;
        C.ly = p.yaw = C.h + Math.PI;
        p.pitch = -0.05;
        p.vehicle = veh;
        inn.visible = true;
        gm.audio.play('doorclose', C.mid);
        setTimeout(() => gm.audio.play('carstart', C.mid), 350);
        gm.ui.say('W and S to drive, A and D to steer, Space for the handbrake. The park drive starts across the street.');
      },
      { reach: 3 }
    ),
    a2 = V3(),
    d2 = V3();
  h.hit = (a, d) => {
    q.copy(C.M).invert();
    a2.copy(a).applyMatrix4(q);
    d2.copy(d).transformDirection(q);
    let t0 = 0,
      t1 = 1e9;
    for (const [k, lo, hi] of [
      ['x', -HX - 0.02, HX + 0.02],
      ['y', 0.2, 1.45],
      ['z', -1.3, 1.1],
    ]) {
      const i = 1 / (d2[k] || 1e-6);
      let u = (lo - a2[k]) * i,
        v = (hi - a2[k]) * i;
      if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u);
      t1 = Math.min(t1, v);
    }
    return t0 <= t1 && t0 > 0 ? t0 : 1e9;
  };
  C.veh = veh;
  C.step = step;
  void h;
}
