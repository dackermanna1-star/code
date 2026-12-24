// A crescent of white sand. The bedroom door stands on it, frame and all, with nothing behind it.
import { THREE, shared, V3, rng, mat4, texture, loadModel, clamp, fetchJson } from '../engine/core.js';
import { World } from '../engine/world.js';
import { makeMaterial, NOISE } from '../engine/materials.js';
import { Sky } from '../engine/sky.js';
import { Heightfield, terrain, water, Scatter, speciesLods, foliage, impostor, boxOf, grassField, particles } from '../engine/nature.js';
import { Mesher, palm, Trail, TRAIL, birds, underwater, CAUSTIC } from '../engine/flora.js';
import { Item } from '../engine/items.js';
const SHORE = 'float shoreX(float z){ return -15. - .00062*z*z + sin(z*.021)*3. + sin(z*.061+1.)*.8; }',
  shoreX = z => -15 - 0.00062 * z * z + Math.sin(z * 0.021) * 3 + Math.sin(z * 0.061 + 1) * 0.8;
export async function create(ctx) {
  const w = new World('beach', { near: 0.08, far: 9000, aoRadius: 0.5, aoK: 0.8, bloom: 0.045, floorY: -90 });
  w.E0 = 0.16;
  w.expo = { min: 0.08, max: 1.1, bias: 1.45 };
  w.grade = { sat: 1.2, con: 1.2, vig: 0.16, tint: [1, 1, 1] };
  w.ambient = [1.3, 1.45, 1.6];
  w.aud = { bed: 'beach' };
  w.u.uWind.value.set(0.9, 0.35, 0.55, 0);
  w.fog([1.25, 1.55, 1.95], [1.6, 1.4, 1.0], 0.00022, 0.012, 0);
  w.sky = await Sky.create(w, 'beach', { rot: Math.PI + 0.55, sunE: [25, 22.4, 17.2], sunEl: 0.62, ground: [0.95, 0.9, 0.76], gain: 0.86 });
  w.sunLight({ near: 20, far: 95, size: 2048, depth: 160 });
  const hf = (w.hf = new Heightfield(w, {
    size: 900,
    res: 1024,
    glsl: `${SHORE} vec2 H(vec2 p){ float d = p.x - shoreX(p.y); float up = d*.085; float berm = smoothstep(7.,15.,d); float h = d > 0. ? mix(up, .95 + (d-11.)*.035, berm) : d*.075; if (d < 0.) { float a = -d; h = -(.075*a - .0002*a*a*step(a,150.) ); h = a < 38. ? -a*.072 : -2.74 - (a-38.)*.012 - smoothstep(150.,300.,a)*22.; float reef = smoothstep(.12,.42,fb(p*.021+4.,4))*smoothstep(30.,70.,a)*(1.-smoothstep(160.,220.,a)); h += reef*1.7; h += fb(p*.09,4)*.28*smoothstep(6.,25.,a); } float dune = smoothstep(24.,48.,d); h += dune*(2.1 + 1.7*fb(p*.045+3.,4)*2.) + smoothstep(70.,240.,d)*(26.*(.6+fb(p*.012,5)*1.3)); h += fb(p*.35,3)*.075*smoothstep(3.,9.,d) + gn(p*.12)*.10*smoothstep(4.,12.,d); vec2 dq = p; float pad = exp(-dot(dq,dq)*.10); h = mix(h, 1.0, pad*.9); return vec2(h, smoothstep(20.,34.,d+fb(p*.1,3)*9.)); }`,
  }));
  const G = (x, z) => hf.at(x, z);
  const trail = (w.trail = new Trail(w)),
    wet = { value: 0 };
  terrain(
    w,
    hf,
    {
      c: 'tex/coast_sand_01_c.webp',
      n: 'tex/coast_sand_01_n.jpg',
      avg: [0.8, 0.75, 0.66],
      tint: [0.8, 0.755, 0.665],
      s: 2.6,
      r: [0.55, 0.42],
      ns: 0,
      u: {
        ...trail.u,
        tFl: { value: texture('tex/forest_floor_c.webp', { srgb: true, owner: w }) },
        tRk: { value: texture('tex/coral_ground_02_c.webp', { srgb: true, owner: w }) },
      },
      pars: `uniform sampler2D tFl, tRk; ${SHORE} ${TRAIL} ${CAUSTIC} float wetK, swK;`,
      frag: {
        albedo: `vec2 p = vWP.xz; float D = length(cameraPosition-vWP); vec4 t2 = texture2D(uCol, p.yx*.071+.3); vec4 t3 = texture2D(uCol, p*.0093); float lum = dot(tc.rgb, vec3(.33))/dot(uAvg,vec3(.33)); alb = uTint*uAvg*mix(vec3(1.), tc.rgb/uAvg, .55)*(.72+.4*dot(t2.rgb,vec3(.33))/dot(uAvg,vec3(.33)))*(.86+.18*dot(t3.rgb,vec3(.33))/dot(uAvg,vec3(.33)));
      float hgt = vWP.y; float ph = uTime*.55 + p.y*.045 + sin(p.y*.11)*1.3; float sw = .5+.5*sin(ph*2.0106-1.2); swK = .10 + .16*sw + .05*vn(p*.6); wetK = 1.-smoothstep(.13+.06*vn(p*.35), .52+.16*vn(p*.23), hgt); float film = 1.-smoothstep(swK*.55, swK+.03, hgt);
      float sparkle = step(.9965, h21(floor(p*260.)))*(1.-smoothstep(2.,7.,D)); float shellb = smoothstep(.77,.80, vn(p*38.))*smoothstep(.55,.7,vn(p*1.7))*(1.-smoothstep(.25,.9,abs(hgt-.62)))*(1.-smoothstep(6.,16.,D)); alb = mix(alb, vec3(.72,.62,.52)*(.6+.6*vn(p*90.)), shellb*.75); alb += sparkle*.25*(1.-wetK);
      alb *= mix(vec3(1.), vec3(.50,.47,.43), wetK); rgh = mix(rgh, .34, wetK); rgh = mix(rgh, .045, film*.94);
      float veg = smoothstep(.35,.75, hh.w + (vn(p*.8)-.5)*.5); vec3 fl = texture2D(tFl, p*.4).rgb; { float sd = p.x-shoreX(p.y), jg = smoothstep(55.,82.,sd+vn(p*.05)*14.); vec3 fc = mix(mix(vec3(.045,.034,.020), vec3(.095,.072,.042), vn(p*2.1)*.6+vn(p*7.3)*.4)*(.5+dot(fl,vec3(.6))), mix(vec3(.012,.024,.008),vec3(.036,.056,.016),vn(p*.31)*.6+vn(p*.9)*.4), jg); alb = mix(alb, fc, veg); } rgh = mix(rgh, .95, veg);
      float uw = smoothstep(.02,-.38,hgt); if (hgt < .02) { vec3 rk = texture2D(tRk, p*.22).rgb; float rf = smoothstep(.1,.4, vn(p*.09+4.)*.6+vn(p*.35)*.4-.18)*smoothstep(-2.,-2.9,hgt); alb = mix(alb, mix(uTint*uAvg*.95, rk*.5*vec3(.8,.95,.8), rf), uw); rgh = mix(rgh, .8, uw); if (cameraPosition.y > 0.) alb *= exp(min(hgt,0.)*vec3(.95,.13,.115)*1.5); }
      vec2 tr = trailAt(p); alb *= 1.-.25*tr.x; rgh = mix(rgh, .55, tr.x*wetK*.6);`,
        normal: `{ float dry = (1.-wetK)*(1.-veg); float f1 = 1.-smoothstep(4.,30.,D), f2 = 1.-smoothstep(20.,120.,D); vec2 q = p*mat2(.96,.28,-.28,.96); float wob = vn(q*1.1)*2.2+vn(q*.35)*4.; float r = cos(q.x*26.+wob*2.2); vec2 rn = vec2(.96,.28)*r*.16*f1*dry*smoothstep(.35,.65,vn(p*.16+3.)); vec2 e = vec2(.06,0.); float n0 = fbm(p*2.3); vec2 lump = vec2(fbm((p+e.xy)*2.3)-n0, fbm((p+e.yx)*2.3)-n0)/e.x*.045*f2*dry; vec2 gr = (tn.xy*2.-1.)*.55*f1*(1.-.8*film); vec3 nn = normalize(tN + vec3(rn.x+gr.x,0.,rn.y+gr.y) - vec3(lump.x,0.,lump.y)*1. + trailN(p,.55)*(1.-film)); if (vWP.y < .02) { float rr = cos(q.x*13.+wob*2.4)*.14; nn = normalize(mix(nn, normalize(tN + vec3(rr,0.,rr*.3)), uw)); } normal = normalize((viewMatrix*vec4(nn,0.)).xyz); }`,
        emissive:
          'if (vWP.y < -.02) { float dw = -vWP.y; totalEmissiveRadiance += alb*uSunE*.3*uSunDir.y*caus(p*1.5, uTime*.6)*exp(-dw*vec3(.55,.12,.10))*smoothstep(.12,.6,dw)*1.1; }',
        shadow: 'if (vWP.y < 0.) sunC *= exp(vWP.y*vec3(.45,.09,.08));',
      },
    },
    { levels: 6, step: 0.16, n: 112 }
  );
  water(w, hf, {
    level: 0,
    amp: 0.15,
    deep: [0.003, 0.06, 0.11],
    shallow: [0.03, 0.3, 0.29],
    absorb: [0.4, 0.14, 0.11],
    rough: 0.05,
    extent: 7000,
    dir: [1, 0.18],
    shoreDepth: 0.5,
    swash: 0.42,
    two: true,
  });
  w.updaters.push(underwater(w, () => 0, { col: [0.04, 0.34, 0.42], den: 0.055, scat: [0.2, 0.45, 0.45] }));
  const door = ctx.doors.get('beach'),
    dy = G(0, 0) + 0.035;
  await w.doorway(door, mat4(0, dy, 0, Math.PI / 2));
  w.ground = (x, z) => G(x, z);
  w.water = (x, z) => (x < shoreX(z) + 3 ? 0 : null);
  w.surface = (x, z, y) => (y < -0.05 ? 'water' : y < 0.42 ? 'wetsand' : hf.mask(x, z) > 0.55 ? 'leaves' : 'sand');
  w.footprint = (p, l) => {
    if (p.p.y > 0.02 && hf.mask(p.p.x, p.p.z) < 0.6) {
      const s = l ? -0.09 : 0.09;
      trail.add(p.p.x + Math.cos(p.yaw) * s, p.p.z - Math.sin(p.yaw) * s, p.yaw, l);
    }
  };
  w.updaters.push(() => trail.update(w.player));
  w.clampPlayer = p => {
    const r = Math.hypot(p.x, p.z);
    if (r > 330) {
      p.x *= 330 / r;
      p.z *= 330 / r;
    }
  };
  // palms along the berm, thickening into forest
  const S = new Scatter(w, { cell: 22 }),
    R = rng(21),
    bark = makeMaterial(w, {
      c: 'tex/palm_tree_bark_c.webp',
      n: 'tex/palm_tree_bark_n.jpg',
      avg: [0.45, 0.4, 0.34],
      tint: [0.135, 0.112, 0.088],
      s: 1,
      r: [1, 0.02],
      ns: 1.3,
      vc: 1,
      wind: 'leaf',
      flex: 0.28,
    }),
    leaf = makeMaterial(w, {
      vc: 1,
      tint: [0.4, 0.37, 0.46],
      two: true,
      foliage: 1,
      trans: 0.55,
      wind: 'leaf',
      flex: 0.28,
      r: [0, 0.42],
      spec: 0.55,
    });
  const spots = [];
  const add = (x, z) => {
    for (const q of spots) if (Math.hypot(q[0] - x, q[1] - z) < 3.1) return;
    if (Math.hypot(x, z) < 7) return;
    spots.push([x, z]);
  };
  for (const [x, z] of [
    [-6, -10],
    [-3.5, -13],
    [2, -9.5],
    [5, 10],
    [-4, 15],
    [9, -6],
    [11, 5],
    [-9, 27],
    [-10, -30],
  ])
    add(x, z);
  for (let i = 0; i < 4000 && spots.length < 560; i++) {
    const z = (R() - 0.5) * 420,
      d = 20 + Math.pow(R(), 1.5) * 95;
    add(shoreX(z) + d, z);
  }
  const kinds = [
      [5, { h: 8.6, lean: 3.6 }],
      [11, { h: 11.2, lean: 2.2 }],
      [23, { h: 7.0, lean: 4.4, fronds: 20 }],
    ],
    per = kinds.map(() => []);
  spots.forEach(([x, z], i) => {
    const k = i < 9 ? i % 3 : R.int(3),
      s = R.range(0.82, 1.2);
    per[k].push(mat4(x, G(x, z) - 0.1, z, i < 9 ? [2.2, 2.6, 1.2, 3.6, 2.9, 0.4, 5.2, 2.4, 2.9][i] : R() * 6.28, s));
    w.col.cyl(x, G(x, z) + 1, z, 0.19, 3);
  });
  kinds.forEach(([sd, o], i) => {
    const a = palm(sd, o),
      b = palm(sd, { ...o, pairs: 20, seg: 1, fronds: 18 }),
      pr = [
        { geo: a.trunk, mat: bark },
        { geo: a.leaves, mat: leaf },
      ],
      im = impostor(
        w,
        pr.map(p => ({
          geo: p.geo,
          mat: {
            ...p.mat,
            userData: { u: p.mat === leaf ? { uCol: { value: white1() }, uTint: { value: V3(0.052, 0.078, 0.02) } } : p.mat.userData.u },
          },
        })),
        { box: boxOf(pr), size: 256 }
      );
    S.add(
      [
        { prims: pr, dist: 26 },
        {
          prims: [
            { geo: b.trunk, mat: bark },
            { geo: b.leaves, mat: leaf },
          ],
          dist: 85,
        },
        { prims: [im], dist: 900, cast: false },
      ],
      per[i],
      { h: o.h + 4 }
    );
  });
  // understorey
  const [b1, b2, fern] = await Promise.all([
    speciesLods(w, 'didelta_spinosa', { x: foliage(2), lods: [''], dists: [22] }),
    speciesLods(w, 'shrub_02', { x: foliage(2), lods: [''], dists: [22] }),
    speciesLods(w, 'fern_02', { x: foliage(3), lods: [''], dists: [30] }),
  ]);
  const gather = (n, f) => {
      const a = [];
      for (let i = 0; i < n * 12 && a.length < n; i++) {
        const m = f();
        if (m) a.push(m);
      }
      return a;
    },
    veg =
      (d0, d1, s0, s1, m = 0.5) =>
      () => {
        const z = (R() - 0.5) * 300,
          x = shoreX(z) + d0 + Math.pow(R(), 1.4) * (d1 - d0);
        return hf.mask(x, z) < m || Math.hypot(x, z) < 8 ? null : mat4(x, G(x, z) - 0.05, z, R() * 6.28, R.range(s0, s1));
      };
  for (const [L, n, a, b] of [
    [b1, 520, 0.7, 1.5],
    [b2, 420, 0.8, 1.7],
  ])
    S.add(
      [...L, { prims: [impostor(w, L[0].prims, { box: boxOf(L[0].prims), size: 64 })], dist: 220, cast: false }],
      gather(n, veg(24, 80, a, b)),
      { h: 2 }
    );
  S.add(fern, gather(700, veg(30, 76, 1.4, 3.0)), { h: 1 });
  grassField(w, hf, {
    count: 16000,
    range: 24,
    h: 0.62,
    w: 0.007,
    blades: 7,
    col: [0.09, 0.13, 0.03],
    tip: [0.42, 0.42, 0.16],
    maskGlsl: 'smoothstep(.12,.5,hAt(P).w)*mix(.62,1.1,smoothstep(.95,.6,hAt(P).w))',
    flex: 3,
  });
  // things the tide left behind
  const [rk, bd] = await Promise.all([
    speciesLods(w, 'coast_land_rocks_02', { dists: [40, 400] }),
    speciesLods(w, 'boulder_01', { dists: [18, 160] }),
  ]);
  const rocks = [
    [-15, -24, 0.8, 0.3],
    [-20, -29, 0.7, 2],
    [-17, -33, 0.5, 4],
    [-14, 34, 0.8, 1.2],
    [-20, 39, 1.0, 2.7],
    [-13, 42, 0.6, 5],
  ];
  S.add(
    rk,
    rocks.map(([x, z, s, a]) => mat4(x, G(x, z) - 0.1 * s, z, a, s)),
    { h: 1.4 }
  );
  for (const [x, z, s, a] of rocks) w.col.box(x, G(x, z) + 0.3 * s, z, 1.7 * s, 0.55 * s, 4 * s, a);
  const bs = gather(46, () => {
    const z = (R() - 0.5) * 150,
      x = shoreX(z) + R.range(-3, 5);
    return Math.abs(z) < 11 ? null : mat4(x, G(x, z) - 0.22, z, R() * 6.28, R.range(0.25, 0.85));
  });
  S.add(bd, bs, { h: 1 });
  for (const m of bs) {
    const e = m.elements,
      s = Math.hypot(e[0], e[1], e[2]);
    w.col.cyl(e[12], e[13] + 0.35 * s, e[14], 0.6 * s, 0.55 * s);
  }
  await w.model('dead_tree_trunk', { m: mat4(-10.5, G(-10.5, 6.2) + 0.02, 6.2, 2.0, 1.35, 0.04, 0.05) });
  w.col.box(-10.5, G(-10.5, 6.2) + 0.15, 6.2, 1.9, 0.2, 0.18, 2.0);
  await w.model('wicker_basket_01', { m: mat4(-7.2, G(-7.2, -3.0), -3.0, 0.4, 1) });
  w.col.cyl(-7.2, G(-7.2, -3) + 0.15, -3, 0.22, 0.2);
  await w.model('lifebuoy', { m: mat4(-5.1, G(-5.1, 4.9) + 0.1, 4.9, 1, 1, -1.45) });
  // two towels, still creased from being sat on
  const towel = (x, z, a, base, stripe, seed) => {
    const rows = [],
      L = 1.85,
      W = 0.92;
    for (let i = 0; i <= 74; i++) {
      const r = [];
      for (let j = 0; j <= 36; j++) {
        const u = i / 74 - 0.5,
          v = j / 36 - 0.5,
          lx = v * W + 0.018 * Math.sin(i * 0.21 + seed),
          lz = u * L + 0.014 * Math.sin(j * 0.4),
          c = Math.cos(a),
          s = Math.sin(a),
          wx = x + lx * c + lz * s,
          wz = z - lx * s + lz * c;
        const fold =
          0.014 * Math.max(0, Math.sin(lx * 17 + Math.sin(lz * 6 + seed) * 1.8)) * Math.exp(-((lz - 0.25) ** 2) * 4) +
          0.02 * Math.max(0, Math.sin(lz * 13 + lx * 7 + seed)) * Math.exp(-((lx + 0.2) ** 2) * 14) +
          0.01 * Math.sin(lx * 9 + lz * 4 + seed);
        const edge = Math.min(1, Math.min(0.5 - Math.abs(u), 0.5 - Math.abs(v)) * 16),
          t = Math.abs(((((u * 9.5) % 1) + 1) % 1) - 0.5) < 0.16;
        r.push([
          wx,
          G(wx, wz) + 0.014 + Math.max(0, fold) * edge + (Math.abs(u) > 0.485 ? -0.004 : 0),
          wz,
          v * W,
          u * L,
          t ? stripe : base,
        ]);
      }
      rows.push(r);
    }
    w.mesh(
      new Mesher().strip(rows, true).geo(),
      makeMaterial(w, {
        c: 'tex/terry_cloth_c.webp',
        n: 'tex/terry_cloth_n.jpg',
        avg: [0.018, 0.259, 0.538],
        desat: 1,
        tint: [1, 1, 1],
        s: 0.3,
        r: [1, 0.2],
        ns: 1.4,
        sheen: 1,
        vc: 1,
        two: true,
      })
    );
  };
  towel(-5.6, -2.2, 0.35, [0.72, 0.7, 0.65], [0.07, 0.2, 0.3], 1.3);
  towel(-5.9, -3.8, 0.12, [0.7, 0.68, 0.62], [0.46, 0.15, 0.07], 4.1);
  // pier with a buoy past its end
  const P = await loadModel('modular_wooden_pier'),
    pz = -62,
    x0 = shoreX(pz) + 5;
  for (const [i, k] of [2, 3, 4, 3, 2, 3, 4, 2, 5].entries()) {
    const v = P.variants[k],
      mn = Math.min(...v.prims.map(p => p.mn[2])),
      mx = Math.max(...v.prims.map(p => p.mx[2])),
      cx = (mn + mx) / 2;
    for (const p of v.prims) {
      const m = new THREE.Mesh(p.geo, w.matFor(p.info, 'modular_wooden_pier'));
      new THREE.Matrix4()
        .makeTranslation(x0 - 1.5 - i * 2.95, -1.62, pz)
        .multiply(mat4(0, 0, 0, Math.PI / 2))
        .multiply(mat4(0, 0, -cx))
        .decompose(m.position, m.quaternion, m.scale);
      w.add(m);
    }
  }
  w.col.box(x0 - 13.3, 0.55, pz, 13.4, 0.5, 1.15);
  for (let i = 0; i < 4; i++) w.col.box(x0 + 0.35 + i * 0.4, 0.35 - i * 0.12, pz, 0.2, 0.42 - i * 0.1, 1.1);
  const buoy = await w.model('ocean_buoy', { m: mat4(-52, 0, -30, 0, 1), dyn: true }),
    ship = await w.model('dutch_ship_large_01', { m: mat4(-620, -1, 260, 2.2, 1.0), cast: false });
  w.updaters.push((dt, t) => {
    buoy.position.y = 0.12 * Math.sin(t * 0.9) + 0.06 * Math.sin(t * 1.7);
    buoy.rotation.set(0.07 * Math.sin(t * 0.83), 0.3, 0.09 * Math.sin(t * 1.1 + 1));
  });
  // the island on the horizon: eroded rock under forest
  {
    const n = 150,
      rr = rng(3),
      im = new Heightfield(w, {
        size: 900,
        res: 256,
        glsl: 'vec2 H(vec2 p){ vec2 q = p/vec2(330.,190.); vec2 w = vec2(fb(p*.006,4),fb(p*.006+7.,4)); float r = length(q + .45*w); float h = smoothstep(1.,.15,r); float rg = ridge(p*.0068+w*.9+2.,7); h = h*(26.+130.*rg*rg*1.5) + 70.*exp(-dot(q-vec2(-.3,.1)+w*.3,q-vec2(-.3,.1)+w*.3)*11.)*(.6+.8*rg); h += fb(p*.05,4)*9.*smoothstep(1.,.7,r); return vec2(h-7.,r); }',
      }),
      rows = [];
    for (let i = 0; i <= n; i++) {
      const r = [];
      for (let j = 0; j <= n; j++) {
        const x = (i / n - 0.5) * 720,
          z = (j / n - 0.5) * 440;
        r.push([x, im.at(x, z), z, x, z]);
      }
      rows.push(r);
    }
    const g = new Mesher().strip(rows, true).geo(false);
    w.mesh(
      g,
      makeMaterial(w, {
        c: 'tex/rock_face_c.webp',
        n: 'tex/rock_face_n.jpg',
        avg: [0.5, 0.47, 0.43],
        tint: [0.3, 0.27, 0.22],
        s: 60,
        r: [1, 0],
        ns: 1.5,
        frag: {
          albedo:
            'float f = smoothstep(.45,.72,inverseTransformDirection(Ng, viewMatrix).y+.28*(vn(vWP.xz*.03)-.5)+.2*(vn(vWP.xz*.11)-.5)); vec3 fo = mix(vec3(.022,.055,.014),vec3(.075,.13,.03),vn(vWP.xz*.09)*.6+vn(vWP.xz*.31)*.4); alb = mix(alb, fo, f); alb = mix(alb, vec3(.6,.55,.44), smoothstep(5.,1.5,vWP.y)); rgh = .95;',
        },
      }),
      { m: mat4(-1750, 0, 420, 0.5), cast: false }
    );
    hidden(im);
  }
  // shells and coconuts to turn over in your hands
  const shells = [
    [-9.3, -1.2],
    [-10.6, 2.4],
    [-11.4, -4.6],
    [-9.9, 9.1],
    [-12.1, -9.4],
    [-11.8, 13.0],
    [-10.4, -17],
  ];
  await Promise.all(
    shells.map(([x, z], i) =>
      new Item({
        m: 'lambis_shell',
        p: [x, G(x, z) - 0.008, z],
        ry: i * 1.9,
        s: 1 + (i % 3) * 0.25,
        label: 'Shell',
        sound: 'shell',
        onPick: g => g.ui.say('You can hear a different sea in it.'),
      }).init(w)
    )
  );
  const cg = new THREE.SphereGeometry(0.105, 28, 20);
  {
    const p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        a = Math.atan2(p.getZ(i), p.getX(i)),
        k = 1 + 0.035 * Math.cos(a * 3) * (1 - Math.abs(y) / 0.11);
      p.setXYZ(i, p.getX(i) * k, y * 1.28, p.getZ(i) * k);
    }
    cg.computeVertexNormals();
  }
  const cm = x =>
    makeMaterial(x, {
      env: x.env,
      c: 'tex/palm_tree_bark_c.webp',
      n: 'tex/palm_tree_bark_n.jpg',
      avg: [0.45, 0.4, 0.34],
      tint: [0.17, 0.1, 0.05],
      s: 0.7,
      r: [0.8, 0.1],
      ns: 1,
    });
  for (const [x, z] of [
    [-4.4, -8.6],
    [-1.6, 13.1],
    [3.8, -7.4],
    [-7.6, 11.6],
  ])
    await new Item({
      m: 'coconut',
      prims: [{ geo: cg, info: { name: 'coconut' }, mat: cm, mn: [-0.108, -0.134, -0.108], mx: [0.108, 0.134, 0.108] }],
      p: [x, G(x, z) - 0.02, z],
      label: 'Coconut',
    }).init(w);
  for (const m of ['stone_01', 'rock_07']) {
    const M = await loadModel(m),
      L = gather(260, () => {
        const z = (R() - 0.5) * 70,
          x = shoreX(z) + R.range(1.5, 7.5);
        return R() < 0.5 && Math.abs(z) < 5
          ? null
          : mat4(x, G(x, z) - 0.015, z, R() * 6.28, R.range(0.18, 0.7) * (m === 'rock_07' ? 0.4 : 1));
      });
    S.add([{ prims: M.variants[0].prims.map(p => ({ geo: p.geo, mat: w.matFor(p.info, m) })), dist: 9, cast: false }], L, {
      h: 0.2,
      cell: 7,
    });
  }
  birds(w, { n: 11, center: [-70, 17, -10], r: [18, 60], col: [0.82, 0.83, 0.84], dark: [0.09, 0.09, 0.1], size: 1.05 });
  birds(w, { n: 5, center: [-20, 9, 60], r: [10, 30], size: 0.95 });
  particles(w, { count: 500, range: 9, size: 0.0012, fall: [0.3, 0, 0.1], sway: 0.3, col: [1, 0.97, 0.9], alpha: 0.22 });
  w.drifters = 1;
  return w;
}
let w1;
const white1 = () => {
  if (!w1) {
    w1 = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    w1.needsUpdate = true;
  }
  return w1;
};
const hidden = h => {
  h.h = h.m = null;
};
