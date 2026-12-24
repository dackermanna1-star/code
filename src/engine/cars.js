// Cars: one continuous body surface per type; doors, glass, lamps and seams are drawn exactly in the body's own coordinates by the shader.
import { THREE, V3, rng, lerp, clamp } from './core.js';
import { makeMaterial } from './materials.js';
import { Mesher, curve } from './flora.js';
const sm = (a, b, x) => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
// profile knots along the car, front (+z) to rear: [z, y]
export const CARS = {
  sedan: {
    L: 4.68,
    W: 1.82,
    wb: 1.38,
    wr: 0.335,
    top: [
      [2.34, 0.62],
      [2.26, 0.74],
      [1.95, 0.83],
      [1.35, 0.93],
      [0.98, 0.99],
      [0.3, 1.38],
      [-0.05, 1.44],
      [-0.75, 1.43],
      [-1.1, 1.36],
      [-1.72, 1.1],
      [-2.2, 1.06],
      [-2.3, 0.98],
      [-2.34, 0.84],
    ],
    belt: [0.9, 0.98],
    wind: [0.98, 0.16],
    rear: [-1.02, -1.74],
    pil: [0.06, -1.32],
    cut: [0.92, 0.02, -0.88],
  },
  suv: {
    L: 4.72,
    W: 1.9,
    wb: 1.4,
    wr: 0.37,
    top: [
      [2.36, 0.7],
      [2.3, 0.88],
      [2.0, 0.98],
      [1.35, 1.06],
      [1.05, 1.12],
      [0.42, 1.58],
      [0.05, 1.67],
      [-1.2, 1.68],
      [-1.95, 1.62],
      [-2.18, 1.36],
      [-2.3, 1.1],
      [-2.34, 1.0],
      [-2.36, 0.84],
    ],
    belt: [1.02, 1.1],
    wind: [1.05, 0.34],
    rear: [-2.0, -2.22],
    pil: [0.12, -1.86],
    cut: [0.98, 0.06, -0.86],
  },
  hatch: {
    L: 4.05,
    W: 1.76,
    wb: 1.27,
    wr: 0.32,
    top: [
      [2.02, 0.62],
      [1.96, 0.76],
      [1.7, 0.86],
      [1.22, 0.95],
      [0.92, 1.01],
      [0.28, 1.42],
      [-0.05, 1.48],
      [-1.05, 1.46],
      [-1.5, 1.38],
      [-1.86, 1.08],
      [-1.98, 0.98],
      [-2.02, 0.84],
    ],
    belt: [0.93, 1.02],
    wind: [0.92, 0.18],
    rear: [-1.42, -1.84],
    pil: [0.06, -1.3],
    cut: [0.88, 0.0, -0.78],
  },
  van: {
    L: 5.35,
    W: 1.98,
    wb: 1.65,
    wr: 0.35,
    top: [
      [2.67, 0.72],
      [2.62, 0.95],
      [2.42, 1.1],
      [2.05, 1.24],
      [1.9, 1.32],
      [1.22, 2.05],
      [0.85, 2.22],
      [-1.6, 2.24],
      [-2.45, 2.22],
      [-2.6, 2.14],
      [-2.66, 1.6],
      [-2.67, 0.84],
    ],
    belt: [1.12, 1.18],
    wind: [1.88, 1.16],
    rear: [9, 9],
    pil: [1.02, 0.42],
    cut: [1.72, 0.52, -9],
  },
};
const prof = (K, z) => {
  if (z >= K[0][0]) return K[0][1];
  for (let i = 0; i < K.length - 1; i++)
    if (z <= K[i][0] && z >= K[i + 1][0]) {
      const t = (K[i][0] - z) / (K[i][0] - K[i + 1][0]),
        m = j => {
          const a = K[Math.max(0, j - 1)],
            b = K[Math.min(K.length - 1, j + 1)];
          return (b[1] - a[1]) / (b[0] - a[0]);
        },
        h = K[i + 1][0] - K[i][0],
        m0 = m(i) * h * 0.8,
        m1 = m(i + 1) * h * 0.8;
      return (
        (2 * t ** 3 - 3 * t * t + 1) * K[i][1] +
        (t ** 3 - 2 * t * t + t) * m0 +
        (-2 * t ** 3 + 3 * t * t) * K[i + 1][1] +
        (t ** 3 - t * t) * m1
      );
    }
  return K[K.length - 1][1];
};
export function carBody(kind, q = 0) {
  const S = CARS[kind],
    M = new Mesher(),
    N = [84, 26, 11][q],
    K = [30, 11, 6][q],
    H = S.L / 2,
    rows = [],
    van = kind === 'van';
  const zs = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * 2 - 1;
    zs.push(H * Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.25) * -1);
  }
  const bump = z => {
    const e = Math.abs(z) / H;
    return e;
  };
  for (const z of zs) {
    const e = bump(z),
      end = Math.pow(Math.max(0, 1 - Math.pow(e, z > 0 ? 7 : 9)), 0.42),
      wb = (S.W / 2) * lerp(0.7, 1, end) * (1 - 0.05 * e * e),
      y0 = 0.2 + 0.1 * sm(0.86, 1, e),
      top = prof(S.top, z),
      belt = Math.min(lerp(S.belt[0], S.belt[1], clamp(0.5 - z / S.L, 0, 1)), top - 0.015),
      gh = Math.max(0, top - belt),
      g = sm(0.03, 0.32, gh),
      row = [];
    for (let j = 0; j <= K; j++) {
      const t = j / K;
      let x, y;
      if (t < 0.52) {
        const s = t / 0.52;
        y = lerp(y0, belt, s ** 0.92);
        const b = Math.sin(Math.PI * clamp(s * 0.92 + 0.04, 0, 1));
        x = wb * (0.925 + 0.075 * b ** 0.55) - 0.018 * Math.exp(-(((y - 0.3) / 0.05) ** 2));
        if (g < 1) x *= lerp(1 - 0.1 * sm(0.72, 1, s) ** 2, 1, g);
      } else {
        const s = (t - 0.52) / 0.48,
          a = (s * Math.PI) / 2,
          xr = wb * (van ? 0.9 : 0.72),
          side = clamp(s / 0.55, 0, 1),
          roof = clamp((s - 0.55) / 0.45, 0, 1);
        const xg = s < 0.55 ? lerp(wb * 0.985, xr, side ** (van ? 1.3 : 1.05)) : xr * (1 - roof),
          yg =
            s < 0.55
              ? lerp(belt, top - (van ? 0.1 : 0.075) * 1, side ** 0.96)
              : top - (van ? 0.1 : 0.075) * (1 - Math.sin((roof * Math.PI) / 2)) ** 1.6;
        const xh = wb * 0.9 * Math.cos(a) ** 0.55,
          yh = belt + (top - belt) * Math.sin(a) ** 0.8;
        x = lerp(xh, xg, g);
        y = lerp(yh, yg, g);
      }
      row.push([x, y, z]);
    }
    rows.push(row);
  }
  for (const s of [1, -1])
    M.strip(
      rows.map(r => r.map(([x, y, z]) => [x * s, y, z, s, 0, [x * s, y, z]])),
      s > 0
    ); // aTint carries the body coordinate
  for (const f of [0, N]) {
    const r = rows[f],
      z = r[0][2] + (f ? -0.004 : 0.004),
      n = f ? -1 : 1;
    for (let j = 0; j < K; j++) {
      const a = r[j],
        b = r[j + 1],
        i0 = M.p.length / 3;
      for (const [x, y] of [
        [-a[0], a[1]],
        [a[0], a[1]],
        [b[0], b[1]],
        [-b[0], b[1]],
      ])
        M.v(x, y, z, 0, 0.1, n, 1, 0, [x, y, z]);
      n > 0 ? M.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3) : M.i.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
    }
  }
  return M.geo();
}
export function carParts(kind, q = 0) {
  // wheels, arches, underside, mirrors, wipers: one mesh, uv.x picks the finish
  const S = CARS[kind],
    M = new Mesher(),
    w = S.W / 2,
    n = [32, 12, 8][q],
    lathe = (cx, z, P, s) => {
      const rows = P.map(([r, x, k]) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const a = (i / n) * 6.2832;
          return [cx + s * x, S.wr + Math.cos(a) * r, z + Math.sin(a) * r, k, a, [r / S.wr, i / n, 0]];
        })
      );
      M.strip(rows, s > 0);
    };
  for (const s of [1, -1])
    for (const zz of [S.wb, -S.wb]) {
      const R = S.wr,
        x0 = s * (w - 0.115);
      if (q > 1) {
        lathe(
          x0,
          zz,
          [
            [R * 0.1, 0.06, 1],
            [R * 0.63, 0.08, 1],
          ],
          s
        );
        lathe(
          x0,
          zz,
          [
            [R * 0.63, 0.09, 2],
            [R, 0.08, 2],
            [R, -0.09, 2],
          ],
          s
        );
        continue;
      }
      lathe(
        x0,
        zz,
        [
          [R * 0.62, 0.085, 2],
          [R * 0.7, 0.098, 2],
          [R * 0.93, 0.1, 2],
          [R, 0.07, 2],
          [R, -0.09, 2],
          [R * 0.8, -0.1, 2],
        ],
        s
      );
      lathe(
        x0,
        zz,
        [
          [0.012, 0.052, 1],
          [R * 0.2, 0.05, 1],
          [R * 0.24, 0.03, 1],
          [R * 0.52, 0.044, 1],
          [R * 0.6, 0.072, 1],
          [R * 0.635, 0.09, 1],
          [R * 0.635, 0.02, 1],
        ],
        s
      );
      const A = Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI - 0.15 + ((0.3 * i) / 12) * -1 + 0.15,
          y = S.wr + Math.sin(a) * (R + 0.046),
          z = zz + Math.cos(a) * (R + 0.046);
        return [
          [s * (w - 0.006), y, z, 0, 0, [0, 0, 0]],
          [s * (w - 0.34), y, z, 0, 0, [0, 0, 0]],
        ];
      });
      M.strip(A, s > 0);
    }
  const box = (x, y, z, a, b, c, k = 0) => {
    const g = new THREE.BoxGeometry(a, b, c),
      P = g.attributes.position,
      Q = g.attributes.normal,
      o = M.p.length / 3;
    for (let i = 0; i < P.count; i++) M.v(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z, Q.getX(i), Q.getY(i), Q.getZ(i), k, 0, [0, 0, 0]);
    for (let i = 0; i < g.index.count; i++) M.i.push(g.index.getX(i) + o);
  };
  box(0, 0.23, 0, S.W * 0.8, 0.1, S.L * 0.94);
  if (!q) {
    for (const s of [1, -1])
      M.tube(
        curve(t => V3(s * (w - 0.07 + 0.15 * t), S.belt[0] + 0.055 + 0.03 * t, S.wind[0] - 0.3), 5),
        t => [0.035, 0.06, 0.085, 0.085, 0.02][Math.round(t * 4)] || 0.06,
        10,
        { u0: 3, uv: 0, tint: [1, 1, 1], cap: true }
      );
    for (const s of [0.05, -0.42])
      M.tube(
        [
          V3(s, prof(S.top, S.wind[0] + 0.02) + 0.022, S.wind[0] + 0.02),
          V3(s + 0.42, prof(S.top, S.wind[0] - 0.13) + 0.02, S.wind[0] - 0.13),
        ],
        () => 0.008,
        4,
        { uv: 0 }
      );
  }
  return M.geo();
}
export function carGlassless(kind, q) {
  return { body: carBody(kind, q), parts: carParts(kind, q) };
}
// Paint shader. b = body coordinate (vTintC). Colour comes from the instance.
const PAINT =
  S => `{ vec3 b = vTintC; float ax = abs(b.x), bz = b.z; float a = vRnd; vec3 pc = a < .10 ? vec3(.62,.38,.012) : a < .34 ? vec3(.022,.024,.028) : a < .52 ? vec3(.55,.56,.56) : a < .66 ? vec3(.20,.215,.23) : a < .75 ? vec3(.30,.018,.016) : a < .84 ? vec3(.022,.055,.14) : a < .90 ? vec3(.075,.085,.055) : a < .95 ? vec3(.28,.25,.20) : vec3(.035,.11,.10); ${S.van ? 'pc = a < .6 ? vec3(.58,.58,.56) : a < .8 ? vec3(.05,.07,.11) : vec3(.25,.12,.03);' : ''}
  vec3 wn_ = normalize(inverseTransformDirection(Ng, viewMatrix)); float fl = vn(b.xz*900.)*.5+.5*vn(b.zy*900.); alb = pc; rgh = .16; metal_ = 0.; float gl = 0., blk = 0., side = smoothstep(${(S.W * 0.3).toFixed(3)},${(S.W * 0.34).toFixed(3)},ax); float hb = mix(${S.belt[0].toFixed(3)},${S.belt[1].toFixed(3)},clamp(.5-bz/${S.L.toFixed(2)},0.,1.));
  float fw = max(fwidth(b.y),fwidth(bz))+1e-4;
  // greenhouse
  float up = b.y-hb; float zf = ${S.wind[0].toFixed(3)}, zg = ${S.wind[1].toFixed(3)}; float slope = zf-(b.y-(${(S.belt[0] + 0.05).toFixed(3)}))*(zf-zg)/${(Math.max(...S.top.map(k => k[1])) - S.belt[0] - 0.08).toFixed(3)}; float roofY = ${(Math.max(...S.top.map(k => k[1])) - (S.van ? 0.3 : 0.115)).toFixed(3)};
  float sg = smoothstep(.022,.022+fw,up)*smoothstep(roofY+fw,roofY,b.y)*smoothstep(slope-.075+fw,slope-.075,bz)*smoothstep(${S.van ? S.pil[1].toFixed(3) : S.pil[1].toFixed(3)},${S.pil[1].toFixed(3)}+fw,bz${S.van ? '' : '-(b.y-hb)*.55'}); float inS = step(${(S.W * 0.5 * 0.735).toFixed(3)}, ax+ (b.y-hb)*${S.van ? '.12' : '.34'}); gl = sg*inS; blk = max(blk, inS*smoothstep(.004,.004+fw,up)*smoothstep(roofY+.03+fw,roofY+.03,b.y)*smoothstep(slope-.045+fw,slope-.045,bz)*smoothstep(${(S.pil[1] - 0.05).toFixed(3)},${(S.pil[1] - 0.05).toFixed(3)}+fw,bz${S.van ? '' : '-(b.y-hb)*.55'})*(1.-gl)); float bp = LN(bz-(${S.cut[1].toFixed(3)}),.045)*inS*step(0.,up); gl *= 1.-bp;
  float ws = step(ax, ${(S.W * 0.5 * 0.8).toFixed(3)}-(b.y-hb)*.30)*step(zg+.02,bz)*step(bz,zf-.02)*step(hb+.02,b.y)*(1.-inS*step(bz,slope-.05)); gl = max(gl, ws*step(.25,wn_.y*1.) ); ${S.van ? '' : `float rw = step(ax, ${(S.W * 0.5 * 0.74).toFixed(3)}-(b.y-hb)*.26)*step(${(S.rear[1] + 0.05).toFixed(3)},bz)*step(bz,${(S.rear[0] - 0.03).toFixed(3)})*step(hb+.06,b.y); gl = max(gl, rw);`}
  // seams: doors, bonnet, boot, fuel flap
  float sd = side*step(b.y,hb+.02)*step(.30,b.y); float seam = 0.; seam = max(seam, sd*(LN(bz-(${S.cut[0].toFixed(3)}),.0035)+LN(bz-(${S.cut[1].toFixed(3)}),.0035)+LN(bz-(${S.cut[2].toFixed(3)}),.0035))); seam = max(seam, side*LN(b.y-.315,.0035)*step(${S.cut[2].toFixed(3)},bz)*step(bz,${S.cut[0].toFixed(3)})); seam = max(seam, (1.-side)*LN(ax-(${(S.W * 0.5 * 0.74).toFixed(3)}),.0035)*step(zf+.02,bz)*step(bz,${(S.L / 2 - 0.3).toFixed(3)})); seam = max(seam, LN(bz-(${(S.L / 2 - 0.3).toFixed(3)}),.0035)*step(ax,${(S.W * 0.5 * 0.74).toFixed(3)})*step(.7,b.y)); ${S.van ? 'seam = max(seam, side*LN(bz+.72,.004)*step(.32,b.y)*step(b.y,2.02)); seam = max(seam, LN(b.x,.004)*step(bz,-2.6)*step(.45,b.y));' : `seam = max(seam, step(bz,${(S.rear[1] - 0.02).toFixed(3)})*(LN(ax-(${(S.W * 0.5 * 0.7).toFixed(3)}),.0035)*step(.66,b.y)));`}
  float hnd = side*smoothstep(.078,.074,abs(bz-(${(S.cut[1] + 0.17).toFixed(3)})))*LN(b.y-hb+.085,.012)+side*smoothstep(.078,.074,abs(bz-(${(S.cut[2] + 0.17).toFixed(3)})))*LN(b.y-hb+.085,.012);
  // bumpers, sills, grille, lamps, plates
  float fr = step(${(S.L / 2 - 0.34).toFixed(3)},bz), rr = step(bz,${(-S.L / 2 + 0.3).toFixed(3)}); blk = max(blk, smoothstep(.30+fw,.30,b.y)); float gr = fr*step(ax,.52)*step(.40,b.y)*step(b.y,${(S.top[0][1] - 0.02).toFixed(3)}); blk = max(blk, gr*(1.-.7*LN(fract(b.y*22.)-.5,.12)));
  float hl = fr*step(.50,ax)*step(${(S.top[0][1] - 0.045).toFixed(3)},b.y)*step(b.y,${(S.top[0][1] + 0.105).toFixed(3)}-(${(S.L / 2).toFixed(3)}-bz)*-.10); float tl = rr*step(${(S.W * 0.5 * (S.van ? 0.8 : 0.52)).toFixed(3)},ax)*step(${S.van ? '.95' : '.80'},b.y)*step(b.y,${S.van ? '1.45' : '.965'});
  vec2 pl = vec2(b.x, b.y-(bz > 0. ? .40 : ${S.van ? '.70' : '.70'})); float plate = step(${(S.L / 2 - 0.12).toFixed(3)},abs(bz))*step(abs(pl.x),.155)*step(abs(pl.y),.055);
  alb *= .96+.08*fl; float dirt = smoothstep(.75,.25,b.y)*(.25+.5*vn(b.zy*9.)); alb = mix(alb, vec3(.12,.105,.085), dirt*.30); rgh += dirt*.35; alb = mix(alb, vec3(.012), seam*.9); alb = mix(alb, vec3(.016), clamp(blk,0.,1.)); rgh = mix(rgh,.55,clamp(blk,0.,1.)); alb = mix(alb, pc*.6, hnd*.6);
  if (hl > .5) { alb = vec3(.55); rgh = .08; float c_ = length(vec2(ax-.66,b.y-(${(S.top[0][1] + 0.025).toFixed(3)}))); emit_ += vec3(1.,.93,.80)*(uHead*26.*smoothstep(.05,.02,c_)+uHead*1.6); float rb = abs(fract(b.x*34.)-.5)*2.; alb *= mix(.25,1.,smoothstep(.15,.5,rb))*mix(.35,1.,smoothstep(.115,.095,c_)); emit_ *= .55+.45*rb; } if (tl > .5) { alb = vec3(.32,.008,.006); rgh = .10; emit_ += vec3(1.,.02,.008)*(uHead*1.4+vBrk*9.); } if (plate > .5) { alb = vec3(.62,.60,.52); float t_ = step(.42,h21(floor(vec2(pl.x*46.,pl.y*30.)+a*99.)))*step(abs(pl.x),.125)*step(abs(pl.y),.032); alb = mix(alb, vec3(.03,.05,.12), t_); rgh = .5; }
  gl = clamp(gl,0.,1.); if (gl > .01) { vec3 V_ = normalize(vWP-cameraPosition); alb = mix(alb, vec3(.010,.012,.013)*(1.+2.*smoothstep(.45,.15,b.y-hb)*step(.4,vn(b.zy*vec2(3.,5.)+a*7.))), gl); rgh = mix(rgh,.035,gl); }
  if (abs(abs(bz)-(${S.wb.toFixed(3)})) < ${(S.wr + 0.055).toFixed(3)} && b.y < ${(S.wr * 2 + 0.06).toFixed(3)} && side > .3) { float r_ = length(vec2(abs(bz)-(${S.wb.toFixed(3)}), b.y-(${S.wr.toFixed(3)}))); if (r_ < ${(S.wr + 0.055).toFixed(3)}) discard; } }`;
const LN = '#define LN(d,w_) (1.-smoothstep(w_, w_+max(fw,.0015), abs(d)))';
export function carMats(w, kind, uHead, moving = 0, uCar) {
  // aCar: seed, brake, wheel angle
  const S = { ...CARS[kind], van: kind === 'van' },
    vp = `${moving === 1 ? 'attribute vec4 aCar;' : moving ? 'uniform vec3 uCar;' : ''} varying float vBrk, vSp;`,
    vt =
      moving === 2
        ? 'vRnd = uCar.x; vBrk = uCar.y; vSp = uCar.z;'
        : moving
          ? 'vRnd = aCar.x; vBrk = aCar.y; vSp = aCar.z;'
          : 'vBrk = 0.; vSp = 0.;';
  return {
    paint: makeMaterial(w, {
      vc: 1,
      tint: [1, 1, 1],
      r: [0, 0.16],
      spec: 1.15,
      u: { uHead, ...(uCar ? { uCar } : {}) },
      vpars: vp,
      vert: vt,
      pars: `uniform float uHead; varying float vBrk, vSp;\n${LN}\n`,
      frag: { albedo: PAINT(S) },
    }),
    parts: makeMaterial(w, {
      vc: 1,
      tint: [1, 1, 1],
      r: [0, 0.6],
      u: uCar ? { uCar } : {},
      vpars: vp,
      vert: vt,
      pars: 'varying float vBrk, vSp;',
      frag: {
        albedo: `{ float k = floor(vU.x+.5); vec3 q = vTintC; if (k < .5) { alb = vec3(.010); rgh = .9; } else if (k < 1.5) { float an = vU.y+vSp, sp = abs(fract(an*.7958)-.5)*2.; float on = step(.42+.25*q.x,sp)+step(q.x,.16)+step(.56,q.x); alb = on > .5 ? vec3(.42,.43,.44) : vec3(.012); rgh = .28; metal_ = on > .5 ? .8 : 0.; } else if (k < 2.5) { alb = vec3(.020,.020,.021)*(.8+.4*step(.5,fract(vU.y*18.))); rgh = .85; } else { alb = vec3(.03); rgh = .25; } }`,
      },
    }),
  };
}
export const LEN = Object.fromEntries(Object.entries(CARS).map(([k, v]) => [k, v.L]));
void rng;
