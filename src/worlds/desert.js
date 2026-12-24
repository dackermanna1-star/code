// Dune sea at the end of a day that does not end: a moon too close, other worlds behind it, and clouds that keep to geometry.
import { THREE, V3, rng, mat4, texture, loadModel, clamp, lerp, damp, shared } from '../engine/core.js';
import { World } from '../engine/world.js';
import { makeMaterial } from '../engine/materials.js';
import { Sky } from '../engine/sky.js';
import { Heightfield, terrain, Scatter, speciesLods, foliage, impostor, boxOf, grassField, particles } from '../engine/nature.js';
import { Trail, TRAIL, birds } from '../engine/flora.js';
import { Builder, moving, hotspot, smoke } from '../engine/build.js';
import { cloudForm, celestial } from '../engine/clouds.js';
import { Item } from '../engine/items.js';
// Dunes: long asymmetric crests, a soft windward side and a slip face at the angle of repose, thinning out over gravel flats.
const DUNE = `float saw(float x, float k){ x = fract(x); float a = x/k, b = (1.-x)/(1.-k); a = a*a*(3.-2.*a)*.35+a*.65; return min(a, b); }
float dunes(vec2 p){ vec2 d = normalize(vec2(.86,.51)), t = vec2(-d.y,d.x); vec2 q = vec2(dot(p,d),dot(p,t)); float w1 = fb(q*vec2(.006,.010)+3.,3)*62. + sin(q.y*.021+fb(q*.004,2)*5.)*20.; float a1 = smoothstep(-.22,.30,fb(p*.0034+11.,4)+.06); float h = saw((q.x+w1)/118.+.13, .76)*17.*a1; float w2 = fb(q*vec2(.017,.028)+9.,3)*24.+sin(q.y*.063+2.)*5.; h += saw((q.x+w2)/37.+.4,.77)*3.9*(.25+a1)*smoothstep(-.35,.2,fb(p*.011+5.,3)); return h; }`;
const GROUND = `${DUNE} vec2 H(vec2 p){ float R = length(p); float pad = smoothstep(9.,34.,R); vec2 v = (p-vec2(-31.,-62.))/vec2(1.25,1.); float vil = smoothstep(19.,44.,length(v)); float k = pad*(.05+.95*vil); float h = dunes(p)*k + fb(p*.05,4)*.9*k + fb(p*.4,3)*.05;
  float mesa = 0., mk = 0.; { float m = fb(p*.00115+7.3,5) + smoothstep(700.,2600.,R)*.10; float e = smoothstep(.15,.19,m+fb(p*.012,5)*.05); float e2 = smoothstep(.235,.262,m+fb(p*.017+4.,4)*.04); mk = max(e,e2*1.)*smoothstep(420.,900.,R); mesa = (e*95.+e2*85.+smoothstep(.10,.155,m)*34.)*smoothstep(420.,900.,R)*(.9+.2*fb(p*.004,3)); }
  float mt = smoothstep(2600.,6200.,R)*ridge(p*.00042+2.,8)*(760.); h += mesa + mt; h += (1.-vil)*.35 + 1.2; return vec2(h, max(mk*step(.5,mesa/60.), smoothstep(40.,220.,mt))); }`;
export async function create(ctx) {
  const w = new World('desert', {
    near: 0.08,
    far: 16000,
    aoRadius: 0.6,
    aoK: 0.85,
    bloom: 0.05,
    floorY: -60,
    speed: 0.95,
    slopeLimit: 1.0,
    haze: 0.55,
  });
  w.E0 = 0.34;
  w.expo = { min: 0.06, max: 2.4, bias: 1.32 };
  w.grade = { sat: 1.18, con: 1.18, vig: 0.18, tint: [1.02, 1, 0.985] };
  w.ambient = [0.85, 0.62, 0.55];
  w.u.uWind.value.set(0.86, 0.51, 0.55, 0);
  w.fog([0.92, 0.62, 0.6], [2.4, 1.25, 0.75], 0.00012, 0.0022, 0);
  w.sky = await Sky.create(w, 'desert', {
    rot: 0.28,
    sunE: [24, 15, 8.8],
    sunEl: 0.245,
    ground: [0.62, 0.4, 0.24],
    gain: 1.0,
    fogFall: '10.',
  });
  w.sunLight({ near: 20, far: 130, size: 2048, depth: 260 });
  const sd = w.u.uSunDir.value;
  const far = new Heightfield(w, { size: 14000, res: 1024, glsl: GROUND }),
    hf = (w.hf = new Heightfield(w, { size: 1100, res: 1024, glsl: GROUND, far })),
    G = (x, z) => hf.at(x, z),
    trail = (w.trail = new Trail(w, 30)),
    storm = { value: 0 };
  terrain(
    w,
    hf,
    {
      outdoor: 1,
      c: 'tex/dense_sand_c.webp',
      n: 'tex/dense_sand_n.jpg',
      tint: [0.56, 0.335, 0.175],
      s: 2.2,
      r: [0.4, 0.55],
      ns: 0,
      spec: 0.5,
      u: {
        ...trail.u,
        uStorm: storm,
        tRk: { value: texture('tex/cliff_side_c.webp', { srgb: true, owner: w }) },
        tRn: { value: texture('tex/cliff_side_n.jpg', { owner: w }) },
        tGr: { value: texture('tex/rocky_terrain_02_c.webp', { srgb: true, owner: w }) },
        tGn: { value: texture('tex/rocky_terrain_02_n.jpg', { owner: w }) },
      },
      pars: `uniform sampler2D tRk, tRn, tGr, tGn; uniform float uStorm; ${TRAIL} float rockK, flat_, D, rip;`,
      frag: {
        albedo: `vec2 p = vWP.xz; D = length(cameraPosition-vWP); float up = tN.y; vec3 t2 = texture2D(uCol, p.yx*.067+.3).rgb/uAvg; alb = uTint*uAvg*mix(vec3(1.), tc.rgb/uAvg, .55)*mix(vec3(1.),t2,.4)*(.86+.28*fbm(p*.012)); alb *= mix(vec3(1.), vec3(1.10,.96,.86), smoothstep(.4,.7,fbm(p*.0043+2.)));
      flat_ = smoothstep(.985,.9985,up)*smoothstep(.42,.62,fbm(p*.017+3.)*.8+.22*vn(p*.21))*(1.-smoothstep(300.,900.,D)); vec3 gr = texture2D(tGr, p*.33).rgb; gr = mix(gr, vec3(dot(gr,vec3(.33))), .55)*vec3(1.75,1.25,.92); alb = mix(alb, gr*.9, flat_*.8);
      float st = smoothstep(.90,.74,up+(vn(p*.02)-.5)*.10); rockK = max(st, smoothstep(.3,.8,hh.w)*smoothstep(.97,.90,up)); vec2 q = abs(tN.x) > abs(tN.z) ? vec2(p.y,vWP.y) : vec2(p.x,vWP.y); if (rockK > .003) { float y = vWP.y + 6.*fbm(p*.013); float band = fbm(vec2(y*.115, 3.+p.x*.0006))*.65+vn(vec2(y*.62,1.))*.35; vec3 rk = texture2D(tRk, q*.021).rgb*1.35*(.55+.8*dot(texture2D(tRk,q*.0031).rgb,vec3(.66))); rk *= mix(vec3(.62,.40,.30), vec3(1.25,.92,.68), band); alb = mix(alb, rk, rockK); rgh = mix(rgh,.95,rockK); }
      float s1 = smoothstep(.55,.9, vn(vec2(dot(p,vec2(.86,.51))*.35-uTime*3.2, dot(p,vec2(-.51,.86))*3.1))*vn(vec2(dot(p,vec2(.86,.51))*.09-uTime*1.1, dot(p,vec2(-.51,.86))*.6))*2.1)*(1.-smoothstep(10.,90.,D))*(.25+uStorm); alb = mix(alb, uTint*uAvg*1.35, s1*.55*(1.-rockK));
      vec2 tr = trailAt(p); alb *= 1.-.16*tr.x;`,
        normal: `{ float f1 = (1.-smoothstep(5.,38.,D))*(1.-rockK), f2 = 1.-smoothstep(1.5,10.,D); vec2 q2 = vec2(dot(p,vec2(.86,.51)), dot(p,vec2(-.51,.86))); float wob = vn(p*.55)*3.4+vn(p*1.7)*1.1+sin(q2.y*.7)*.8; float ph = q2.x*41.+wob*2.; rip = (cos(ph)+.35*cos(ph*2.+.6)); float ra = .20*f1*smoothstep(.25,.6,vn(p*.12+5.)*.7+.35)*smoothstep(.80,.95,tN.y)*(1.-flat_); vec3 rn = vec3(.86,0.,.51)*rip*ra; vec2 g = (tn.xy*2.-1.)*.55*f2; vec2 gg = (texture2D(tGn, p*.33).xy*2.-1.)*flat_*1.0*(1.-smoothstep(12.,60.,D)); vec2 nr = (texture2D(tRn, (abs(tN.x) > abs(tN.z) ? vec2(p.y,vWP.y) : vec2(p.x,vWP.y))*.021).xy*2.-1.)*rockK*1.5; vec3 nn = normalize(tN + rn + vec3(g.x+gg.x,0.,g.y+gg.y) + trailN(p,.75) + (abs(tN.x) > abs(tN.z) ? vec3(0.,nr.y,nr.x) : vec3(nr.x,nr.y,0.))); normal = normalize((viewMatrix*vec4(nn,0.)).xyz); }`,
      },
    },
    { levels: 8, step: 0.16, n: 112 }
  );
  const door = ctx.doors.get('desert'),
    dy = G(0, 0) + 0.035;
  await w.doorway(door, mat4(0, dy, 0, 0));
  w.ground = (x, z) => G(x, z);
  w.surface = () => 'sand';
  w.footprint = (p, l) => {
    const s = l ? -0.09 : 0.09;
    trail.add(p.p.x + Math.cos(p.yaw) * s, p.p.z - Math.sin(p.yaw) * s, p.yaw, l);
  };
  w.updaters.push(() => trail.update(w.player));
  w.clampPlayer = p => {
    const r = Math.hypot(p.x, p.z);
    if (r > 480) {
      p.x *= 480 / r;
      p.z *= 480 / r;
    }
  };

  driveIn(w, ctx, G);
  // ---- the impossible part of the sky
  const az = (a, el) => [Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)],
    moonAz = -0.04; // azimuth from straight ahead (−z)
  await celestial(w, {
    dir: az(moonAz, 0.27),
    deg: 39,
    kind: 'moon',
    albedo: [0.92, 0.86, 0.82],
    gain: 1.35,
    tilt: 0.3,
    spin: 0.0009,
    seed: 1.7,
    low: 0.32,
  });
  await celestial(w, {
    dir: az(-0.6, 0.56),
    deg: 8.4,
    kind: 'gas',
    albedo: [1.0, 0.8, 0.62],
    gain: 1.5,
    tilt: 0.42,
    ring: [1.35, 2.35, 0.3],
    seed: 4.2,
    spin: 0.004,
    low: 0.3,
    order: 50.3,
  });
  await celestial(w, {
    dir: az(-1.12, 0.3),
    deg: 2.7,
    kind: 'rock',
    albedo: [1.1, 0.55, 0.42],
    gain: 1.6,
    seed: 8.1,
    spin: 0.003,
    low: 0.3,
    order: 50.3,
  });
  await celestial(w, {
    dir: az(0.86, 0.62),
    deg: 1.7,
    kind: 'moon',
    albedo: [0.72, 0.86, 1.0],
    gain: 1.7,
    seed: 5.6,
    spin: 0.002,
    low: 0.3,
    order: 50.3,
  });
  await celestial(w, {
    dir: az(-0.3, 0.74),
    deg: 1.1,
    kind: 'rock',
    albedo: [0.95, 0.88, 0.76],
    gain: 1.6,
    seed: 2.6,
    low: 0.3,
    order: 50.3,
  });
  const amb = [0.62, 0.52, 0.7],
    K = { amb, sunK: 0.6, fade: 0.4 };
  cloudForm(w, {
    ...K,
    dir: az(1.02, 0.3),
    dist: 7200,
    size: [5200, 5200],
    res: [704, 704],
    erode: 0.16,
    freq: 6.2,
    dens: 30,
    sdf: 'float a = .55; p.xz = mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; vec2 q = vec2(length(p.xy)-.64, p.z); return length(q)-.20;',
  }); // a standing ring
  cloudForm(w, {
    ...K,
    dir: az(-1.02, 0.54),
    dist: 6600,
    size: [3600, 3600],
    res: [576, 576],
    erode: 0.11,
    freq: 7.4,
    dens: 32,
    sdf: 'float a=.72,b=.52; p.xz = mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; p.yz = mat2(cos(b),-sin(b),sin(b),cos(b))*p.yz; vec3 q = abs(p); float s = .50, t = .115; vec3 e = abs(q-s); float A = max(max(e.y,e.z)-t, q.x-s-t), B = max(max(e.x,e.z)-t, q.y-s-t), C = max(max(e.x,e.y)-t, q.z-s-t); return min(A,min(B,C));',
  }); // an open cube
  cloudForm(w, {
    ...K,
    dir: az(-0.72, 0.17),
    dist: 7800,
    size: [2600, 4200],
    res: [448, 720],
    erode: 0.105,
    freq: 7.6,
    dens: 32,
    sdf: 'float th = atan(p.z,p.x), y = p.y; float pitch = .74; float d = 1e9; for (int i=0;i<2;i++){ float k = (y/pitch - th/6.28318 + float(i)*.5); float dy = (fract(k+.5)-.5)*pitch; d = min(d, length(vec2(length(p.xz)-.46, dy))-.150); } return max(d, abs(p.y)-1.42);',
  }); // twin spirals climbing
  cloudForm(w, {
    ...K,
    dir: az(0.52, 0.6),
    dist: 6000,
    size: [3000, 1500],
    res: [576, 288],
    erode: 0.07,
    freq: 11,
    dens: 34,
    sdf: 'float a=-.35; p.yz = mat2(cos(a),-sin(a),sin(a),cos(a))*p.yz; float d = 1e9; for (int i=0;i<5;i++){ vec3 q = p - vec3((float(i)-2.)*.36, .10*sin(float(i)*1.7), 0.); float r = .155; q = abs(q); d = min(d, (q.x+q.y+q.z-r*1.35)*.577); } return d;',
  }); // five octahedra in line
  cloudForm(w, {
    ...K,
    dir: az(2.6, 0.26),
    dist: 7000,
    size: [5600, 2600],
    res: [640, 300],
    erode: 0.085,
    freq: 9,
    dens: 30,
    sdf: 'float d = 1e9; for (int i=0;i<4;i++){ float s = .42-.09*float(i); vec3 q = p-vec3(0.,-.32+float(i)*.17,0.); d = min(d, max(max(abs(q.x),abs(q.z))-s*1.6, abs(q.y)-.082)); } return d;',
  }); // a stepped pyramid behind you

  await village(w, ctx, G, storm);
  const S = new Scatter(w, { cell: 24 }),
    R = rng(31),
    vil = (x, z) => Math.hypot((x + 31) / 1.25, z + 62) < 22;
  const gather = (n, f) => {
      const a = [];
      for (let i = 0; i < n * 20 && a.length < n; i++) {
        const m = f();
        if (m) a.push(m);
      }
      return a;
    },
    steep = (x, z) => (hf.slope ? hf.slope(x, z) : 0),
    spot = (r0, r1, p = 0.7) => {
      const a = R() * 6.283,
        d = r0 + Math.pow(R(), p) * (r1 - r0);
      return [Math.cos(a) * d, Math.sin(a) * d];
    };
  // rock: a few staged formations and scattered boulders on the flats
  const RED = {
    frag: {
      albedo:
        '{ float l = dot(alb,vec3(.33)); alb = mix(alb, vec3(l)*vec3(1.45,.98,.70), .7)*1.7; float up_ = inverseTransformDirection(Ng, viewMatrix).y; alb = mix(alb, vec3(.56,.335,.175)*.95, smoothstep(.55,1.05,up_+.25*(vn(vWP.xz*1.3)-.5))*.5); }',
    },
  };
  const [c1, c2, b2, b3, b4, b5] = await Promise.all([
    speciesLods(w, 'namaqualand_cliff_01', { x: RED, dists: [90, 700] }),
    speciesLods(w, 'namaqualand_cliff_02', { x: RED, dists: [90, 700] }),
    ...['02', '03', '04', '05'].map(n => speciesLods(w, 'namaqualand_boulder_' + n, { x: RED, dists: [26, 260] })),
  ]);
  const place = (list, L, h, ck) => {
    S.add(
      L,
      list.map(([x, z, s, a, sk = 0.25]) => mat4(x, G(x, z) - sk * s, z, a, s)),
      { h }
    );
    for (const [x, z, s, a] of list) w.col.cyl(x, G(x, z) + h * s * 0.4, z, ck * s, h * s * 0.5);
  };
  place(
    [
      [24, -46, 2.3, 0.6],
      [36, -52, 3.3, 2.4],
      [30, -61, 2.1, 4.0],
      [-96, -40, 3.6, 1.1],
      [118, 60, 4.2, 5.2],
    ],
    c1,
    5,
    2.9
  );
  place(
    [
      [17, -55, 1.7, 1.9],
      [43, -44, 2.6, 0.3],
      [-88, -52, 2.8, 3.1],
      [70, 96, 3.0, 2.0],
    ],
    c2,
    4.4,
    2.4
  );
  for (const [L, n, h] of [
    [b2, 26, 1.6],
    [b3, 30, 1.4],
    [b4, 34, 1.2],
    [b5, 34, 1.2],
  ]) {
    const list = gather(n, () => {
      const [x, z] = R() < 0.45 ? [30 + R.range(-22, 24), -54 + R.range(-20, 20)] : spot(16, 230);
      return vil(x, z) || Math.hypot(x, z) < 11 || steep(x, z) > 0.22 ? null : [x, z, R.range(0.5, 1.7), R() * 6.28, 0.16];
    });
    place(list, L, h, 0.62);
  }
  // what still grows here
  const [q1, q2, dq, bush, oth] = await Promise.all([
    speciesLods(w, 'quiver_tree_01', { x: foliage(0.25), dists: [34, 130] }),
    speciesLods(w, 'quiver_tree_02', { x: foliage(0.25), dists: [34, 130] }),
    speciesLods(w, 'dead_quiver_trunk', { lods: [''], dists: [120] }),
    speciesLods(w, 'wild_rooibos_bush', { x: foliage(1.4), lods: [''], dists: [30] }),
    speciesLods(w, 'othonna_cerarioides', { x: foliage(1), lods: [''], dists: [30] }),
  ]);
  for (const L of [q1, q2])
    L.push({ prims: [impostor(w, L[0].prims, { box: boxOf(L[0].prims), size: 128, trans: 0.1 })], dist: 900, cast: false });
  const trees = [
    [-9, -21, 0.95],
    [13, -27, 1.15],
    [-50, -44, 1.1],
    [-14, -88, 1.2],
    [47, -70, 1.3],
    [7, 24, 1.0],
    [-28, 18, 1.2],
  ].concat(
    gather(44, () => {
      const [x, z] = spot(40, 420, 0.8);
      return vil(x, z) || steep(x, z) > 0.14 ? null : [x, z, R.range(0.7, 1.35)];
    })
  );
  trees.forEach(([x, z, s], i) => w.col.cyl(x, G(x, z) + 1.4, z, 0.26 * s, 1.6));
  [q1, q2].forEach((L, k) =>
    S.add(
      L,
      trees.filter((_, i) => i % 2 === k).map(([x, z, s]) => mat4(x, G(x, z) - 0.08, z, R() * 6.28, s)),
      { h: 5 }
    )
  );
  S.add(
    dq,
    gather(16, () => {
      const [x, z] = spot(14, 170);
      return vil(x, z) || steep(x, z) > 0.2 ? null : mat4(x, G(x, z) - 0.05, z, R() * 6.28, R.range(0.8, 1.3));
    }),
    { h: 2 }
  );
  const veg = (n, s0, s1) =>
    gather(n, () => {
      const [x, z] = spot(7, 150, 0.8);
      return steep(x, z) > 0.13 || Math.hypot(x, z) < 4 ? null : mat4(x, G(x, z) - 0.04, z, R() * 6.28, R.range(s0, s1));
    });
  S.add(bush, veg(260, 0.6, 1.4), { h: 1 });
  S.add(oth, veg(170, 0.7, 1.5), { h: 0.8 });
  grassField(w, hf, {
    count: 7000,
    range: 24,
    h: 0.36,
    w: 0.0045,
    blades: 9,
    col: [0.17, 0.125, 0.055],
    tip: [0.52, 0.4, 0.2],
    maskGlsl: 'smoothstep(.60,.72,vn(P*.09+4.)*.7+vn(P*.43)*.35)*smoothstep(.10,.03,length(hAt(P).yz))',
    flex: 2.6,
  });
  for (const [m, n, s0, s1] of [
    ['sand_rocks_small_01', 60, 0.6, 1.6],
    ['stone_01', 200, 0.15, 0.7],
  ]) {
    const M = await loadModel(m);
    S.add(
      [{ prims: M.variants[0].prims.map(p => ({ geo: p.geo, mat: w.matFor(p.info, m, RED) })), dist: 26, cast: false }],
      gather(n, () => {
        const [x, z] = spot(4, 90);
        return steep(x, z) > 0.2 ? null : mat4(x, G(x, z) - 0.02, z, R() * 6.28, R.range(s0, s1));
      }),
      { h: 0.3 }
    );
  }

  // ---- moving air
  const dust = [
    particles(w, {
      count: 2600,
      range: 16,
      yRange: 5,
      size: 0.006,
      fall: [3.6, -0.05, 2.1],
      sway: 0.35,
      streak: 3,
      col: [1, 0.74, 0.5],
      alpha: 0.4,
    }),
    particles(w, { count: 700, range: 9, size: 0.0022, fall: [0.6, -0.02, 0.4], sway: 0.4, col: [1, 0.85, 0.65], alpha: 0.5 }),
  ];
  const devil = smoke(w, {
    p: [58, G(58, -118) - 0.5, -118],
    n: 44,
    h: 26,
    r0: 1.0,
    r1: 4.6,
    wind: [0.12, 0, 0.05],
    col: [0.8, 0.56, 0.36],
    alpha: 0.1,
    speed: 0.14,
  });
  devil.value = 0.8;
  birds(w, {
    n: 3,
    center: [10, 60, -80],
    r: [30, 80],
    col: [0.05, 0.04, 0.035],
    dark: [0.03, 0.03, 0.03],
    size: 1.7,
    flap: 1.6,
    speed: 0.5,
  });
  const base = w.u.uFogB.value.clone();
  w.storm = 0;
  w.updaters.push((dt, t) => {
    const T = w.stormT > t ? 1 : 0;
    w.storm = damp(w.storm, T, T ? 0.45 : 0.16, dt);
    const k = w.storm;
    storm.value = k * 1.3;
    w.u.uFogB.value.set(base.x + k * 0.03, lerp(base.y, 0.045, k), 0);
    w.u.uWind.value.z = 0.55 + k * 1.3;
    dust[0].material.uniforms.uA.value = 0.4 + k * 0.5;
    w.sun.intensity = (w.sun0 ||= w.sun.intensity) * (1 - k * 0.55);
    if (w.windNode) w.windNode.v = 0.6 + k;
  });
  w.aud = { bed: 'desert', level: () => 1 + w.storm * 1.6 };
  w.haze = 0.55;
  const [hx, hz] = [-26, -52],
    inside = p => p && Math.abs(p.x - hx) < 3.6 && Math.abs(p.z - hz) < 3.4;
  let ink = 0;
  w.updaters.push(dt => {
    ink = damp(ink, inside(w.player) ? 1 : 0, 3, dt);
    w.expo.bias = 1.32 - ink * 0.55;
  });
  return w;
}
// Three adobe houses, a cistern and a line of poles going nowhere.
async function village(w, ctx, G, storm) {
  const AD =
    '{ float dmg = smoothstep(.585,.66, fbm(vWP.xy*.55+vWP.z*.61)*.8+fbm(vWP.xz*1.9+vWP.y*1.3)*.35); vec2 q = abs(Ng.x*viewMatrix[0][0]+Ng.y*viewMatrix[0][1]+Ng.z*viewMatrix[0][2]) > .6 ? vWP.zy : vWP.xy; vec3 br = texture2D(tBr, q*.62).rgb; br *= vec3(3.3,2.5,1.75); float up_ = inverseTransformDirection(Ng, viewMatrix).y; dmg *= 1.-smoothstep(.5,.8,up_); alb = mix(alb*(.8+.35*fbm(q*.9)), br*.72, dmg); float base = smoothstep(.9,.0, vWP.y-uBy+.25*vn(q*2.)); alb = mix(alb, vec3(.50,.30,.16), base*.55); float strk = smoothstep(.62,.9,vn(vec2(q.x*2.3+vn(q*3.),q.y*.35)))*.10; alb *= 1.-strk; rgh = .95; }';
  const by = { value: 0 },
    mats = {
      adobe: {
        outdoor: 1,
        c: 'tex/clay_plaster_c.webp',
        n: 'tex/clay_plaster_n.jpg',
        tint: [0.47, 0.3, 0.175],
        s: 2.4,
        r: [0.3, 0.7],
        ns: 1.4,
        u: { tBr: { value: texture('tex/brick_wall_10_c.webp', { srgb: true, owner: w }) }, uBy: by },
        pars: 'uniform sampler2D tBr; uniform float uBy;',
        frag: { albedo: AD },
      },
      beam: {
        c: 'tex/weathered_planks_c.webp',
        n: 'tex/weathered_planks_n.jpg',
        tint: [0.17, 0.115, 0.075],
        s: 1.1,
        r: [0.4, 0.6],
        ns: 1.4,
      },
      plank: {
        c: 'tex/weathered_planks_c.webp',
        n: 'tex/weathered_planks_n.jpg',
        tint: [0.21, 0.15, 0.1],
        s: 1.3,
        r: [0.4, 0.55],
        ns: 1.3,
      },
      stone: {
        c: 'tex/stacked_stone_wall_c.webp',
        n: 'tex/stacked_stone_wall_n.jpg',
        tint: [0.34, 0.235, 0.15],
        s: 1.6,
        r: [0.4, 0.6],
        ns: 1.5,
      },
      rust: {
        c: 'tex/rust_coarse_01_c.webp',
        n: 'tex/rust_coarse_01_n.jpg',
        tint: [0.2, 0.095, 0.05],
        s: 1.2,
        r: [0.5, 0.4],
        ns: 1.2,
        m: 0.25,
      },
      sand: { c: 'tex/dense_sand_c.webp', n: 'tex/dense_sand_n.jpg', tint: [0.56, 0.335, 0.175], s: 2.2, r: [0.4, 0.55], ns: 0.6 },
    };
  const cache = {},
    houses = [
      [-26, -52, 0.5, 7.2, 5.4, 3.1, 1],
      [-39, -60, -0.35, 5.6, 5.0, 2.9, 0],
      [-28, -73, 1.9, 8.4, 5.2, 3.2, 0],
    ];
  by.value = G(-26, -52);
  const sh = [];
  for (const [hi, [x, z, ry, W, D, H, roof]] of houses.entries()) {
    const y = G(x, z) - 0.06,
      B = new Builder(w, mats, { cache, seed: 11 + hi }).at(x, y, z, ry),
      w2 = W / 2,
      d2 = D / 2,
      T = 0.42;
    const X = (lx, lz) => {
      const c = Math.cos(ry),
        s = Math.sin(ry);
      return [x + lx * c + lz * s, z - lx * s + lz * c];
    };
    B.wall(
      'adobe',
      [-w2, d2],
      [w2, d2],
      -0.8,
      H,
      T,
      [
        [W * 0.52, W * 0.52 + 1.0, 0.0, 2.1],
        [W * 0.16, W * 0.16 + 0.8, 1.05, 1.95],
      ],
      { b: 0.004 }
    );
    B.wall('adobe', [-w2, -d2], [w2, -d2], -0.8, H * (roof ? 1 : 0.82), T, [[W * 0.4, W * 0.4 + 0.9, 1.0, 1.9]], { b: 0.004 });
    B.wall('adobe', [-w2, -d2 + 0.2], [-w2, d2 - 0.2], -0.8, H * (roof ? 1 : 0.55), T, roof ? [] : [[D * 0.5, D * 0.5 + 1.6, 1.1, 9]], {
      b: 0.004,
    });
    B.wall('adobe', [w2, -d2 + 0.2], [w2, d2 - 0.2], -0.8, H, T, [[D * 0.35, D * 0.35 + 0.75, 1.1, 1.9]], { b: 0.004 });
    if (roof) {
      for (let i = -w2 + 0.4; i < w2; i += 0.62)
        B.tube(
          'beam',
          [
            [i, H - 0.28, -d2 - 0.55],
            [i + 0.02, H - 0.25, 0],
            [i, H - 0.28, d2 + 0.55],
          ],
          0.075,
          9,
          { vary: 0.2 }
        );
      for (let i = 0; i < 12; i++)
        B.box('plank', -w2 + 0.34 + (i * (W - 0.3)) / 12, H - 0.17, 0, (W - 0.3) / 12 - 0.015, 0.03, D - 0.5, { vary: 0.2 });
      B.box('adobe', 0, H - 0.06, 0, W - 0.5, 0.18, D - 0.5, { b: 0.02 });
      for (const s of [-1, 1]) {
        B.box('adobe', 0, H + 0.18, s * d2, W + 0.1, 0.38, 0.36, { b: 0.1 });
        B.box('adobe', s * w2, H + 0.18, 0, 0.36, 0.38, D, { b: 0.1 });
      }
      sh.push({
        b0: [-w2 + 0.1, y - 0.5, -d2 + 0.1],
        b1: [w2 - 0.1, y + H - 0.1, d2 - 0.1],
        ry,
        p: [x, y + 1.6, z],
        c: [0.0, 0.0, 0.0],
        amb: 0.085,
        spec: 0.1,
      });
    } else {
      const r = rng(hi + 3);
      for (let i = 0; i < 5; i++) {
        const lx = -w2 + 0.8 + (i * W) / 5;
        B.tube(
          'beam',
          [
            [lx, H * 0.82 - 0.1, -d2 + 0.1],
            [lx + r.range(-0.1, 0.1), r() < 0.5 ? 0.1 : H * 0.5, r.range(-0.4, d2 - 0.6)],
          ],
          0.075,
          9,
          { vary: 0.2 }
        );
      }
    }
    for (const [u, sz] of [
      [W * 0.52 + 0.5 - w2, d2],
      [W * 0.16 + 0.4 - w2, d2],
      [W * 0.4 + 0.45 - w2, -d2],
    ])
      B.box('beam', u, u === W * 0.52 + 0.5 - w2 ? 2.16 : 1.99, sz, 1.35, 0.12, 0.46, { vary: 0.15 });
    // sand has come in through the door and banked against the windward wall
    B.sheet('sand', 26, 26, (u, v) => {
      const a = (u - 0.5) * W * 0.94,
        b = (v - 0.5) * D * 0.94,
        k =
          hi === 0
            ? 0.55 * Math.exp(-((a - 0.9) ** 2) * 0.28 - (b - d2 + 0.2) ** 2 * 0.22)
            : 0.95 * Math.exp(-((a + w2 * 0.5) ** 2) * 0.16 - (b + d2 * 0.3) ** 2 * 0.22);
      return [a, 0.07 + k + 0.03 * Math.sin(a * 5 + b * 3) * 0.5, b, [1, 1, 1], a, b];
    });
    B.build();
  }
  if (sh.length) w.shelter(sh);
  {
    const y = G(-26, -52);
    w.floors = [[-26, -52, 0.5, 3.4, 2.5]];
    const g0 = w.ground;
  }
  // the door of the roofed house still swings
  {
    const [x, z, ry, W, D] = houses[0],
      y = G(x, z) - 0.06,
      B = new Builder(w, mats, { cache, seed: 5, col: false });
    for (let i = 0; i < 6; i++) B.box('plank', 0.08 + i * 0.163, 1.03, 0, 0.155, 2.02, 0.035, { vary: 0.2 });
    for (const h of [0.4, 1.65]) B.box('beam', 0.5, h, 0.035, 0.92, 0.13, 0.03);
    B.box('rust', 0.9, 1.0, 0.05, 0.05, 0.16, 0.03);
    moving(w, B.group(), {
      m: mat4(x, y, z, ry).multiply(mat4(W * 0.52 - W / 2, 0.06, D / 2 + 0.05)),
      axis: [0, 1, 0],
      pivot: [0, 0, 0],
      angle: -1.9,
      box: [
        [0, 0, -0.04],
        [1, 2.05, 0.06],
      ],
      label: ['Open door', 'Close door'],
      snd: 'creak',
      col: true,
      open: 1,
    });
  }
  // cistern with a bell that calls the wind
  {
    const x = -17.5,
      z = -60.5,
      y = G(x, z),
      B = new Builder(w, mats, { cache, seed: 9 }).at(x, y, z);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 6.283;
      for (let k = 0; k < 4; k++) {
        const a2 = a + (k & 1 ? 0.14 : 0);
        B.box('stone', Math.cos(a2) * 1.2, 0.02 + k * 0.25, Math.sin(a2) * 1.2, 0.3, 0.245, 0.36, {
          ry: -a2 + Math.PI / 2,
          b: 0.035,
          vary: 0.2,
        });
      }
    }
    for (const s of [-1, 1]) B.box('beam', s * 1.25, 1.5, 0, 0.14, 3.1, 0.14, { vary: 0.1, col: true });
    B.tube(
      'beam',
      [
        [-1.55, 2.95, 0],
        [1.55, 2.98, 0],
      ],
      0.075,
      10
    );
    B.tube(
      'rust',
      [
        [0, 2.92, 0],
        [0, 2.62, 0],
      ],
      0.012,
      6
    );
    B.build();
    w.col.cyl(x, y + 0.4, z, 1.42, 0.6);
    const pts = [
      [0.0, 0.3],
      [0.05, 0.295],
      [0.1, 0.26],
      [0.125, 0.18],
      [0.15, 0.08],
      [0.19, 0.01],
      [0.2, 0],
      [0.185, 0.0],
      [0.13, 0.1],
      [0.105, 0.18],
      [0.08, 0.24],
      [0, 0.26],
    ].map(p => new THREE.Vector2(...p));
    const bell = new THREE.Group(),
      bm = new THREE.Mesh(
        new THREE.LatheGeometry(pts, 40),
        makeMaterial(w, {
          c: 'tex/rust_coarse_01_c.webp',
          n: 'tex/rust_coarse_01_n.jpg',
          tint: [0.3, 0.19, 0.08],
          s: 0.5,
          r: [0.5, 0.18],
          m: 0.85,
          two: true,
        })
      );
    bm.position.y = -0.32;
    bm.castShadow = true;
    bell.add(bm);
    bell.position.set(x, y + 2.64, z);
    w.add(bell, true);
    const wm = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 40).rotateX(-Math.PI / 2),
      makeMaterial(w, { tint: [0.004, 0.006, 0.006], r: [0, 0.03], spec: 1 })
    );
    wm.position.set(x, y - 0.1, z);
    w.add(wm);
    let sw = 0,
      ph = 0;
    w.updaters.push(dt => {
      sw *= Math.exp(-dt * 0.55);
      ph += dt * 4.4;
      bell.rotation.x = Math.sin(ph) * sw;
    });
    hotspot(
      w,
      [x, y + 2.45, z],
      [0.3, 0.35, 0.3],
      'Ring the bell',
      g => {
        sw = 0.7;
        ph = 0;
        g.audio.play('chime');
        g.audio.play('metal');
        w.stormT = w.t + 38;
        g.ui.say('Somewhere past the dunes, the wind hears it.');
      },
      { reach: 3.2 }
    );
  }
  // poles, wire, and what was left behind
  const P = await loadModel('modular_electricity_poles');
  const pv = P.variants.map((v, i) => [i, v.prims.reduce((h, p) => Math.max(h, p.mx[1] - p.mn[1]), 0)]).sort((a, b) => b[1] - a[1])[0][0];
  const poles = [];
  for (let i = 0; i < 9; i++) {
    const x = -12 + i * 15 * 0.55 - 6,
      z = -40 - i * 27;
    poles.push([x, G(x, z) - 0.3, z]);
  }
  for (const p of P.variants[pv].prims)
    w.instances(
      p.geo,
      w.matFor(p.info, 'modular_electricity_poles'),
      poles.map(([x, y, z], i) => mat4(x, y, z, 0.3, 1, i === 4 ? 0.22 : 0, i === 6 ? -0.16 : 0.02))
    );
  for (const [x, y, z] of poles) w.col.cyl(x, y + 2, z, 0.16, 3);
  const put = async (m, x, z, ry = 0, s = 1, dy = 0, rx = 0, col) => {
    await w.model(m, { m: mat4(x, G(x, z) + dy, z, ry, s, rx) });
    if (col) w.col.box(x, G(x, z) + col[1], z, ...col, ry);
  };
  const at = (lx, lz) => {
    const [x, z, ry] = houses[0],
      c = Math.cos(ry),
      s = Math.sin(ry);
    return [x + lx * c + lz * s, z - lx * s + lz * c];
  };
  await put('wooden_table_02', ...at(-2.2, -1.2), 0.5 + 0.1, 1, 0.02, 0, [0.56, 0.4, 0.36]);
  await put('painted_wooden_chair_01', ...at(-2.1, -0.1), 3.4, 1, 0.02);
  await put('wine_barrel_01', ...at(2.6, -1.9), 0.4, 1, 0, 0, [0.35, 0.45, 0.35]);
  await put('wooden_display_shelves_01', ...at(-0.9, -2.2), 0.5, 1, 0.02, 0, [0.5, 0.9, 0.25]);
  await put('wooden_ladder', -36.6, -56.3, 0.9, 1, 0.0, 0);
  await put('Barrel_01', -22.4, -57.4, 1.2, 1, -0.12, 0, [0.3, 0.45, 0.3]);
  await put('old_tyre', -21.2, -56.2, 0.4, 1, -0.05);
  await put('wooden_crate_01', -22.3, -50.1, 0.7, 1, -0.05, 0, [0.3, 0.3, 0.3]);
  await put('water_manhole_cover', -18.9, -58.2, 0.2, 1, 0.005);
  await put('stone_fire_pit', -31.5, -66, 0, 1, -0.03);
  const [tx, tz] = at(-2.2, -1.2),
    ty = G(tx, tz) + 0.82;
  for (const [m, dx, dz, label, say] of [
    ['Lantern_01', -0.3, 0.05, 'Lantern'],
    ['binoculars', 0.12, 0.1, 'Binoculars', 'There are lights on the dark side of the moon.'],
    ['wine_bottles_01', 0.38, -0.1, 'Bottle'],
    ['jug_01', 0.05, -0.16, 'Jug'],
  ])
    await new Item({ m, p: [tx + dx, ty, tz + dz], ry: dx * 7, label, onPick: say ? g => g.ui.say(say) : null }).init(w);
  await new Item({
    m: 'boombox',
    p: [-22.3, G(-22.3, -50.1) + 0.55, -50.1],
    ry: 1.1,
    label: 'Radio',
    onPick: g => g.ui.say('Only wind on every station.'),
  }).init(w);
  await new Item({ m: 'horse_statue_01', p: [3.1, G(3.1, -7.4) - 0.03, -7.4], ry: 2, s: 1, label: 'Bronze horse' }).init(w);
  w.col.box(tx, G(tx, tz) + 0.4, tz, 0.56, 0.4, 0.36, 0.6);
}

// A drive-in screen, long abandoned. From this side it still shows somebody's living room.
function driveIn(w, ctx, G) {
  const d = ctx.doors.get('screen');
  if (!d) return;
  const X = -18,
    Z = -3,
    y = G(X, Z) + 0.06,
    W = d.spec.w,
    H = d.spec.h,
    m = mat4(X, y, Z, 0),
    s = w.portalSide(d, m, -1),
    g = new THREE.Group();
  const B = new Builder(
    w,
    {
      beam: { c: 'tex/weathered_planks_c.webp', n: 'tex/weathered_planks_n.jpg', tint: [0.2, 0.14, 0.095], s: 1.4 },
      white: {
        c: 'tex/painted_plaster_wall_c.webp',
        n: 'tex/painted_plaster_wall_n.jpg',
        tint: [0.62, 0.56, 0.48],
        s: 2.2,
        frag: { albedo: 'alb *= mix(vec3(1.), vec3(.55,.36,.22), smoothstep(.52,.78,fbm(vU*vec2(5.,.8)))*.6);' },
      },
      rust: { c: 'tex/metal_plate_c.webp', n: 'tex/metal_plate_n.jpg', tint: [0.17, 0.085, 0.05], s: 1.2, r: [0.4, 0.5] },
    },
    { seed: 12 }
  ).at(X, y, Z);
  const hw = W / 2,
    box = (k, x0, x1, y0, y1, z0, z1, o) =>
      B.box(k, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, { b: 0.006, ...o });
  for (const e of [-1, 1]) {
    box('white', e > 0 ? hw - 0.01 : -hw - 1.3, e > 0 ? hw + 1.3 : -hw + 0.01, -0.4, H + 1.5, 0.03, 0.16);
    w.col.box(X + e * (hw + 0.65), y + 1.5, Z + 0.1, 0.65, 2.6, 0.1);
  }
  box('white', -hw, hw, H - 0.005, H + 1.5, 0.03, 0.16);
  w.col.box(X, y + H + 0.8, Z + 0.1, hw, 0.75, 0.1);
  box('beam', -hw - 0.2, hw + 0.2, -0.22, -0.012, -0.34, 0.5);
  for (let i = 0; i < 9; i++) {
    const x = -hw - 1.2 + (i * (W + 2.4)) / 8,
      open = Math.abs(x) < hw;
    box('beam', x - 0.07, x + 0.07, open ? H + 0.02 : -0.6, H + 1.5, 0.16, 0.36);
    if (!open) {
      B.tube(
        'rust',
        [
          [x, H + 1.1, 0.3],
          [x, -0.5, 2.9],
        ],
        0.045,
        8
      );
      w.col.cyl(X + x, y + 0.5, Z + 2.5, 0.12, 0.9);
    }
  }
  for (const yy of [H + 0.25, H + 1.35]) box('beam', -hw - 1.3, hw + 1.3, yy - 0.06, yy + 0.06, 0.34, 0.44);
  for (const e of [-1, 1]) box('rust', e * (hw + 1.3) - 0.03, e * (hw + 1.3) + 0.03, -0.4, H + 1.56, 0.0, 0.2);
  B.colOn = false;
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const x = ((i % 3) - 1) * 5.2 + r.range(-0.4, 0.4),
      z = -9 - Math.floor(i / 3) * 6 + r.range(-0.4, 0.4),
      gy = G(X + x, Z + z) - y,
      t = r.range(-0.12, 0.12);
    B.tube(
      'rust',
      [
        [x, gy - 0.3, z],
        [x + t, gy + 1.15, z + t],
      ],
      0.028,
      8
    );
    box('rust', x + t - 0.1, x + t + 0.1, gy + 1.0, gy + 1.26, z + t - 0.06, z + t + 0.06);
    w.col.cyl(X + x, y + gy + 0.6, Z + z, 0.08, 0.7);
  }
  B.build();
  s.group = g;
  const q = V3(0, H / 2, 0.06).applyMatrix4(m);
  s.block = w.col.box(q.x, q.y, q.z, hw, H / 2, 0.04);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), makeMaterial(w, { tint: [0.5, 0.47, 0.42], r: [0, 0.9], two: true }));
  back.position.set(X, y + H / 2, Z + 0.07);
  w.add(back);
  s.apply = () => {
    back.visible = d.open < 0.004;
    s.block.off = d.open > 0.85;
    w.shadowDirty = true;
  };
  s.apply();
}
