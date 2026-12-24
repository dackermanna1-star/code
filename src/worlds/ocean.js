// The underwater house: rooms full of air on the edge of a reef, and a moon pool to leave them by.
import { THREE, V3, rng, mat4, texture, loadModel, clamp, lerp, damp } from '../engine/core.js';
import { World } from '../engine/world.js';
import { makeMaterial } from '../engine/materials.js';
import { Sky } from '../engine/sky.js';
import { Heightfield, terrain, Scatter, grassField, particles } from '../engine/nature.js';
import { Builder, moving, hotspot } from '../engine/build.js';
import { school, shark, manta, turtle, whale, jellies, shafts, bubbles, CORAL, coralMat } from '../engine/sealife.js';
import { Item } from '../engine/items.js';

const TOP = 26,
  H = 4.4,
  C = [-25.5, -5.5],
  R = 6.4,
  POOL = [11.6, -8.2, 15.2, -4.6],
  RIM = -0.28;
const SEABED = `vec2 H(vec2 p){ float r = length((p-vec2(-5.,-5.5))/vec2(1.55,1.)); float pad = smoothstep(10.,21.,r); float h = -3.5 + fb(p*.035,4)*2.8*pad + fb(p*.16+3.,4)*.8*(.2+.8*pad); float m = smoothstep(.0,.30,fb(p*.045+11.,4)+.05); h += m*pad*(2.4+2.6*fb(p*.11,4)+.9*fb(p*.42,3)); float d = -p.y-54.+fb(p*.018+2.,4)*36.; float dr = smoothstep(0.,40.,d); h -= dr*46.+smoothstep(40.,170.,d)*34.; h += ridge(p*.034,5)*8.*smoothstep(-8.,10.,d)*(1.-smoothstep(12.,70.,d)); h += smoothstep(30.,74.,p.y+fb(p*.02,3)*22.)*11.; return vec2(h, clamp(m*pad + smoothstep(-6.,6.,d), 0., 1.)); }`;

export async function create(ctx) {
  const w = new World('ocean', { near: 0.07, far: 900, aoRadius: 0.55, aoK: 0.95, bloom: 0.06, floorY: -1e6, speed: 1 });
  w.E0 = 1.0;
  w.expo = { min: 0.3, max: 3.2, bias: 1.0 };
  w.grade = { sat: 1.12, con: 1.16, vig: 0.2, tint: [1, 1, 1] };
  w.ambient = [0.15, 0.44, 0.56];
  w.fog([0.007, 0.118, 0.205], [0.05, 0.26, 0.3], 0.03, 0, 0);
  w.u.uWind.value.set(0.8, 0.6, 0.55, 0);
  // light: refracted sun with a moving caustic net; water swallows red first; air inside the house does not count as water
  w.sunGlsl =
    '{ vec2 cq = (vWP.xz-uSunDir.xz/uSunDir.y*vWP.y)*.46; float ct = uTime*.42; float ca = abs(vn(cq+vec2(ct*.6,ct*.3))-vn(cq*1.13-vec2(ct*.4,-ct*.5))), cb = abs(vn(cq*1.9-vec2(ct*.5,ct*.2))-vn(cq*2.1+vec2(ct*.3,ct*.6))); sunVis *= .42+2.1*(pow(1.-smoothstep(0.,.20,ca),3.)+.6*pow(1.-smoothstep(0.,.18,cb),3.)); }';
  const DRY = [
    [
      [-8.1, -0.1, -11.1],
      [8.1, H, 0.5],
    ],
    [
      [-19.2, -0.1, -7.2],
      [-8.1, 2.5, -3.8],
    ],
    [
      [C[0] - 5.6, -0.1, C[1] - 5.6],
      [C[0] + 5.6, 5.0, C[1] + 5.6],
    ],
    [
      [8.1, RIM, -11],
      [18, 3.4, -1],
    ],
  ];
  w.u.uDry0 = { value: DRY.map(d => V3(...d[0])) };
  w.u.uDry1 = { value: DRY.map(d => V3(...d[1])) };
  w.fogPars = 'uniform vec3 uDry0[4], uDry1[4];';
  w.fogGlsl =
    '{ vec3 iv = 1./mix(vec3(1e-5),v,step(1e-5,abs(v))); float dry = 0.; for (int i=0;i<4;i++) { vec3 a = (uDry0[i]-cameraPosition)*iv, b2 = (uDry1[i]-cameraPosition)*iv, mn = min(a,b2), mx = max(a,b2); dry += max(0., min(min(min(mx.x,mx.y),mx.z),L)-max(max(max(mn.x,mn.y),mn.z),0.)); } L = max(0.,L-dry); fc_ *= mix(.30,1.75,smoothstep(-.85,1.,v.y)); c *= exp(-L*vec3(.055,.009,.004)); }';
  w.sky = await Sky.create(w, null, {
    sunDir: [-0.32, 0.86, -0.4],
    sunE: [2.7, 5.3, 5.5],
    ground: [0.05, 0.16, 0.17],
    nofog: 1,
    disc: 0,
    u: { uLv: { value: TOP } },
    pars: 'uniform float uLv;',
    glsl: `{ vec3 fg = uFogC*mix(.30,1.75,smoothstep(-.85,1.,d.y)) + uFogS*pow(max(mu,0.),6.); float up = max(d.y,.001); float dp = max(uLv-cameraPosition.y,.4)*step(uEnv,.5)+uEnv*22.; vec2 q = d.xz/up*dp; q += uEnv > .5 ? vec2(0.) : cameraPosition.xz; float t = uTime*.5; float n = abs(vn(q*.30+vec2(t*.6,t*.3))-vn(q*.34-vec2(t*.4,-t*.5))), n2 = abs(vn(q*.8-vec2(t,t*.4))-vn(q*.9+vec2(t*.5,t))); float net = pow(1.-smoothstep(0.,.25,n),2.)+.5*pow(1.-smoothstep(0.,.25,n2),2.); float win = smoothstep(.60,.72,up+.10*(n-.2)+.05*(n2-.2)); vec3 s = mix(vec3(.02,.20,.26), vec3(.55,1.65,1.9), win)*(.55+.9*net) + vec3(2.6,4.6,4.6)*pow(max(mu,0.),40.)*(.4+1.6*net); c = d.y > 0. ? mix(fg, s, exp(-uFogB.x*dp/up*.92)) : fg; }`,
  });
  w.sunLight({ near: 20, far: 70, size: 2048, depth: 90, radius: 3 });
  const env = w.sky.env;

  // ---- seabed
  const hf = (w.hf = new Heightfield(w, { size: 420, res: 1024, glsl: SEABED })),
    G = (x, z) => hf.at(x, z),
    out = { env };
  const t = (n, s) => ({ value: texture(`tex/${n}`, { srgb: s, owner: w }) });
  terrain(
    w,
    hf,
    {
      ...out,
      c: 'tex/coast_sand_05_c.webp',
      n: 'tex/coast_sand_05_n.jpg',
      tint: [0.62, 0.6, 0.52],
      s: 2.4,
      r: [0.4, 0.55],
      ns: 0,
      spec: 0.3,
      u: {
        tRk: t('coral_mud_01_c.webp', 1),
        tRn: t('coral_mud_01_n.jpg'),
        tGr: t('coral_ground_02_c.webp', 1),
        tGn: t('coral_ground_02_n.jpg'),
      },
      pars: 'uniform sampler2D tRk, tRn, tGr, tGn; float reef, D;',
      frag: {
        albedo:
          'vec2 p = vWP.xz; D = length(cameraPosition-vWP); vec2 q = abs(tN.y) > .62 ? p : abs(tN.x) > abs(tN.z) ? vec2(p.y,vWP.y) : vec2(p.x,vWP.y); reef = smoothstep(.30,.62,hh.w+.5*(fbm(p*.6)-.5)); reef = max(reef, smoothstep(.86,.72,tN.y)); alb = uTint*uAvg*mix(vec3(1.),tc.rgb/uAvg,.8)*(.80+.4*fbm(p*.13)); vec3 rk = texture2D(tRk,q*.36).rgb, gr = texture2D(tGr,q*.5).rgb; float bl = fbm(p*.35+vWP.y); vec3 r1 = mix(rk*vec3(.62,.56,.44), gr*vec3(.72,.62,.50), smoothstep(.4,.62,bl)); float cr = fbm(q*1.7+4.); r1 = mix(r1, vec3(.34,.13,.22)*(.6+.8*rk.g), smoothstep(.56,.66,cr)*.8); r1 = mix(r1, vec3(.15,.19,.05)*(.6+.8*gr.g), smoothstep(.56,.68,fbm(q*1.1+19.))*.8); r1 = mix(r1, vec3(.42,.27,.08)*(.5+.9*rk.r), smoothstep(.62,.72,fbm(q*2.6+31.))*.7); alb = mix(alb, r1, reef); rgh = .8;',
        normal:
          '{ float f1 = 1.-smoothstep(4.,26.,D); vec2 g = (tn.xy*2.-1.)*.6*f1*(1.-reef); float ph = dot(p,vec2(.8,.6))*17.+vn(p*.8)*4.; g += vec2(.8,.6)*cos(ph)*.16*(1.-reef)*(1.-smoothstep(4.,22.,D)); vec2 rn = ((texture2D(tRn,q*.36).xy+texture2D(tGn,q*.5).xy)-1.)*reef*1.5; vec3 nn = normalize(tN+vec3(g.x+rn.x,0.,g.y+rn.y)); normal = normalize((viewMatrix*vec4(nn,0.)).xyz); }',
      },
    },
    { levels: 6, step: 0.2, n: 96 }
  );

  await reef(w, hf, G, env);
  const life = animals(w, env);
  await residence(w, ctx, G, env, life);
  await w.doorway(ctx.doors.get('ocean'), mat4(0, 0, 0, 0));

  // ---- bodies: dry rooms, the moon pool, open water
  const HC = [
      [-7.65, -10.6, 7.65, -0.22],
      [-20.2, -6.25, -7.2, -4.75],
      [7.2, -6.35, 9, -4.65],
      [8.75, -10.6, 17.6, -1.4],
      [-0.36, -0.9, 0.36, 1.2],
    ],
    inPool = (x, z) => x > POOL[0] && x < POOL[2] && z > POOL[1] && z < POOL[3],
    BX = [
      [-8.5, -0.75, -11.5, 8.5, H + 0.7, 0.8],
      [-19, -0.6, -7.5, -8.5, 2.9, -3.5],
      [C[0] - 6.7, -0.75, C[1] - 6.7, C[0] + 6.7, 4.4, C[1] + 6.7],
      [C[0] - 4.4, 4.4, C[1] - 4.4, C[0] + 4.4, 6.9, C[1] + 4.4],
      [8.5, -0.75, -11.4, 18.4, 4.1, -0.6],
    ];
  let man = null;
  w.wet = false;
  w.enter = () => {
    w.wet = false;
  };
  w.ground = (x, z, y = 0) => (w.wet || y < -1.5 ? (inPool(x, z) || w.wet ? G(x, z) - 0.0 : 0) : inPool(x, z) ? -40 : 0);
  w.water = (x, z, f, y = 0) => (!w.wet && inPool(x, z) ? RIM : null);
  w.surface = (x, z) => (w.wet ? 'sand' : x > 8.2 || x < -8 ? 'metal' : 'wood');
  w.objectSurface = () => 'wood';
  w.gAt = p => (inPool(p.x, p.z) && p.y < RIM ? 1.2 : 9.8);
  w.zone = () => (w.wet ? { swim: true, g: 0, sink: 0.06, speed: 0.95, h: 0.45 } : null);
  w.clampPlayer = p => {
    const h = ctx.player.h,
      ey = p.y + h;
    if (man) return;
    if (inPool(p.x, p.z) && p.y < -0.05 && ey > -1.0) {
      p.x = clamp(p.x, POOL[0] + 0.3, POOL[2] - 0.3);
      p.z = clamp(p.z, POOL[1] + 0.3, POOL[3] - 0.3);
      return;
    }
    if (!w.wet) {
      let best = 1e9,
        bx = p.x,
        bz = p.z;
      for (const c of HC) {
        const x = clamp(p.x, c[0], c[2]),
          z = clamp(p.z, c[1], c[3]),
          d = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (d < best) {
          best = d;
          bx = x;
          bz = z;
        }
      }
      const dx = p.x - C[0],
        dz = p.z - C[1],
        l = Math.hypot(dx, dz),
        k = Math.min(1, 5.75 / Math.max(l, 1e-4)),
        d = (l * (1 - k)) ** 2;
      if (d < best) {
        bx = C[0] + dx * k;
        bz = C[1] + dz * k;
      }
      p.x = bx;
      p.z = bz;
      return;
    }
    if (inPool(p.x, p.z) && ey < 0) return;
    for (const b of BX) {
      const v = [p.x, ey, p.z],
        m = 0.32;
      if (v.some((a, i) => a <= b[i] - m || a >= b[i + 3] + m)) continue;
      let bi = 0,
        bd = 1e9,
        to = 0;
      for (let i = 0; i < 3; i++)
        for (const s of [0, 3]) {
          const e = s ? b[i + 3] + m : b[i] - m,
            d = Math.abs(v[i] - e);
          if (d < bd) {
            bd = d;
            bi = i;
            to = e;
          }
        }
      if (bi === 0) p.x = to;
      else if (bi === 1) p.y = to - h;
      else p.z = to;
    }
    if (ey > TOP - 0.5) p.y = TOP - 0.5 - h;
    const r = Math.hypot(p.x, p.z);
    if (r > 130) {
      p.x *= 130 / r;
      p.z *= 130 / r;
    }
  };
  w.updaters.push((dt, tm, c) => {
    const p = ctx.player;
    if (p.world !== w) {
      w.underwater = 0;
      return;
    }
    const ey = p.p.y + p.h,
      pool = inPool(p.p.x, p.p.z);
    if (!w.wet && pool && ey < RIM - 0.32) {
      w.wet = true;
      ctx.audio.play('splash', p.p);
    } else if (w.wet && pool && ey > RIM - 0.1) {
      w.wet = false;
      ctx.audio.play('splash', p.p, w, 0.5);
      if (!w.told) {
        w.told = 1;
        ctx.ui.say('Space to climb out.');
      }
    }
    w.underwater = w.wet || (ey < RIM - 0.02 && pool) ? 1 : 0;
    if (!man && !w.wet && pool && p.p.y < -0.3 && p.keys.jump) climb();
    if (man) {
      man.t = Math.min(1, man.t + dt * 1.5);
      const k = man.t,
        a = Math.min(1, k * 1.6),
        b = clamp(k * 2 - 0.9, 0, 1);
      p.p.set(lerp(man.a.x, man.b.x, b), lerp(man.a.y, 0.02, 1 - (1 - a) ** 2), lerp(man.a.z, man.b.z, b));
      p.v.set(0, 0, 0);
      if (k >= 1) {
        man = null;
        p.ground = true;
      }
    }
    void c;
  });
  const climb = () => {
    const p = ctx.player.p,
      e = [
        [POOL[0] - 0.5, p.z],
        [POOL[2] + 0.5, p.z],
        [p.x, POOL[1] - 0.5],
        [p.x, POOL[3] + 0.5],
      ].sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0];
    man = { t: 0, a: p.clone(), b: V3(e[0], 0, e[1]) };
    ctx.audio.play('splash', p, w, 0.7);
  };
  w.climb = climb;
  hotspot(
    w,
    [POOL[2] - 0.06, -0.2, -6.4],
    [0.1, 0.7, 0.35],
    'Climb the ladder',
    () => {
      if (!w.wet || ctx.player.p.y > -3) climb();
      w.wet = false;
    },
    { reach: 3 }
  );
  w.envAt = V3(0, 1.9, -6.2);
  w.envRes = 128;
  w.aud = {
    bed: 'ocean',
    level: () => (w.wet ? 1.2 : 0.55),
    cut: () => (w.wet ? 9000 : 420),
    room: () => (w.wet ? [2.4, 0.4] : [0.7, 0.2]),
  };
  return w;
}

// ---- the reef ---------------------------------------------------------------------------------------------------
async function reef(w, hf, G, env) {
  const S = new Scatter(w, { cell: 11 }),
    r = rng(808),
    dry = (x, z, m = 0) =>
      (x > -9.6 - m && x < 19 + m && z > -12.6 - m && z < 2.4 + m) ||
      Math.hypot(x - C[0], z - C[1]) < 8 + m ||
      (x > -20 && x < -8 && z > -8 && z < -3);
  const place = (n, need, r0, r1, s0, s1, sink = 0.06, tilt = 0.25) => {
    const L = [];
    for (let i = 0; i < n * 30 && L.length < n; i++) {
      const a = r() * 6.283,
        d = r0 + Math.sqrt(r()) * (r1 - r0),
        x = -3 + Math.cos(a) * d * 1.25,
        z = -10 + Math.sin(a) * d,
        m = hf.mask ? hf.mask(x, z) : 1;
      if (dry(x, z) || (need > 0 ? m < need : m > 0.25) || G(x, z) < -26) continue;
      const s = r.range(s0, s1);
      L.push(mat4(x, G(x, z) - sink * s, z, r() * 6.283, s, (r() - 0.5) * tilt, (r() - 0.5) * tilt));
    }
    return L;
  };
  const near = [
    [-5.5, -15.5],
    [2.5, -16.5],
    [7.5, -17.5],
    [-11, -16],
    [-2, -21],
    [11, -22],
    [-16, -16],
    [4.5, -24],
    [-8, -26],
    [16, -16],
    [-33.5, -12.5],
    [-28, -15.5],
    [-34, 1],
  ];
  const gx = (k, n, s0, s1, sp = 2.6) => {
    const L = [];
    for (let i = 0; i < n; i++) {
      const c = near[(i * 5 + k) % near.length],
        x = c[0] + (r() + r() - 1) * sp * 1.4,
        z = c[1] + (r() + r() - 1) * sp;
      if (dry(x, z, -0.3)) continue;
      const s = r.range(s0, s1);
      L.push(mat4(x, G(x, z) - 0.05 * s, z, r() * 6.283, s, (r() - 0.5) * 0.2, (r() - 0.5) * 0.2));
    }
    return L;
  };
  let k = 0;
  for (const [kind, seeds, n, m, s0, s1] of [
    ['staghorn', [3, 8, 21], 46, 22, 0.8, 1.7],
    ['table', [2, 5], 26, 11, 0.8, 1.9],
    ['brain', [4, 9], 44, 13, 0.5, 1.9],
    ['sponge', [1, 6], 34, 12, 0.7, 1.6],
    ['fan', [7, 12], 40, 16, 1.0, 2.0],
    ['fingers', [5, 14], 60, 20, 0.8, 1.8],
    ['anemone', [2], 40, 16, 0.8, 1.6],
  ]) {
    const mt = coralMat(w, kind, { env });
    for (const sd of seeds) {
      S.add(
        [
          { prims: [{ geo: CORAL[kind](sd), mat: mt }], dist: 13, cast: true },
          { prims: [{ geo: CORAL[kind](sd, 1), mat: mt }], dist: 64, cast: true },
        ],
        place(n, 0.4, 12, 74, s0 * 1.1, s1 * 1.35).concat(gx(k++, Math.round(m * 1.35), s0 * 0.9, s1 * 1.15)),
        { h: 2 }
      );
    }
  }
  for (const [n, c, s0, s1, sk] of [
    ['boulder_01', 26, 0.5, 1.7, 0.25],
    ['rock_07', 40, 1, 3, 0.1],
    ['rock_09', 40, 1, 3.2, 0.1],
  ]) {
    const M = await loadModel(n),
      L = await loadModel(n + '_lod1').catch(() => null);
    const x = {
      env,
      frag: {
        albedo:
          '{ vec2 q = vWP.xz*1.3+vWP.y; float cr = fbm(q+4.); alb *= vec3(.62,.64,.52); alb = mix(alb, vec3(.34,.13,.22)*(.5+dot(alb,vec3(2.))), smoothstep(.54,.66,cr)*.75); alb = mix(alb, vec3(.13,.17,.05), smoothstep(.55,.7,fbm(q*1.7+19.))*.8); }',
      },
    };
    S.add(
      [{ prims: M.variants[0].prims.map(p => ({ geo: p.geo, mat: w.matFor(p.info, n, x) })), dist: 22, cast: true }].concat(
        L ? [{ prims: L.variants[0].prims.map(p => ({ geo: p.geo, mat: w.matFor(p.info, n, x) })), dist: 90, cast: true }] : []
      ),
      place(c, 0.2, 13, 90, s0, s1, sk, 0.8),
      { h: 2.4 }
    );
  }
  // kelp on the slope, seagrass on the flats
  const km = makeMaterial(w, {
    two: true,
    vc: 1,
    tint: [0.2, 0.17, 0.035],
    r: [0, 0.45],
    foliage: 1,
    trans: 0.9,
    wind: 'bend',
    flex: 0.026,
    env,
  });
  for (const sd of [1, 2]) {
    const L = [];
    for (let i = 0; i < 1500 && L.length < 85; i++) {
      const a = r() < 0.5 ? [r.range(22, 62), r.range(-30, 22)] : [r.range(-74, -38), r.range(-40, 24)];
      if (hf.mask && hf.mask(...a) < 0.1) continue;
      const y = G(...a);
      if (y > 6 || y < -14) continue;
      L.push(mat4(a[0], y, a[1], r() * 6.28, r.range(0.8, 1.7)));
    }
    S.add([{ prims: [{ geo: CORAL.kelp(sd, 9.5), mat: km }], dist: 80, cast: false }], L, { h: 14 });
  }
  grassField(w, hf, {
    count: 8000,
    range: 26,
    h: 0.62,
    w: 0.012,
    blades: 6,
    col: [0.03, 0.085, 0.02],
    tip: [0.1, 0.22, 0.045],
    maskGlsl:
      'smoothstep(.45,.60,vn(P*.10+4.)*.65+vn(P*.37)*.35)*(1.-smoothstep(.15,.4,hAt(P).w))*(1.-step(-9.4,P.x)*step(P.x,18.8)*step(-12.4,P.y)*step(P.y,2.2))*step(8.,length(P-vec2(-25.5,-5.5)))',
    flex: 3.2,
    seg: 4,
  });
  // a ship that did not make it over the reef
  {
    const M = await loadModel('dutch_ship_large_01'),
      b = new THREE.Box3();
    M.variants[0].prims.forEach(p => {
      b.expandByPoint(V3(...p.mn));
      b.expandByPoint(V3(...p.mx));
    });
    const L = b.getSize(V3()),
      s = 30 / Math.max(L.x, L.z),
      x = 34,
      z = -40,
      g = new THREE.Group(),
      X = {
        env,
        two: true,
        frag: {
          albedo:
            '{ vec2 q = vWP.xz*.8+vWP.y*.7; float g_ = fbm(q); alb = mix(alb*vec3(.42,.46,.38), vec3(.085,.12,.055), smoothstep(.35,.62,g_)); alb = mix(alb, vec3(.34,.15,.14), smoothstep(.62,.72,fbm(q*2.1+7.))*.7); alb *= .6+.7*vn(vWP.xy*9.); alb = mix(alb, vec3(.42,.42,.36)*.6, smoothstep(.6,.95,inverseTransformDirection(Ng,viewMatrix).y)*.45); }',
        },
      };
    for (const p of M.variants[0].prims) {
      if (/sail/.test(p.info.name)) continue;
      const m = new THREE.Mesh(p.geo, w.matFor(p.info, 'dutch_ship_large_01', X));
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    mat4(x, G(x, z) - 1.6 - b.min.y * s * 0.8, z, 2.35, s, 0.1, 0.34).decompose(g.position, g.quaternion, g.scale);
    w.add(g);
    w.col.box(x, G(x, z) + 2, z, 4, 4, 11, 2.35);
  }
}

// ---- everything that moves by itself -----------------------------------------------------------------------------
function animals(w, env) {
  const m = { mat: { env } };
  school(w, 'sergeant', { ...m, n: 70, c: [0, 2.6, -18], r: [11, 0.8, 4.2], ph: 0.4, speed: 0.7, spread: [1.1, 3.0, 2.4] });
  school(w, 'tang', { ...m, n: 30, c: [-6, 1.6, -20], r: [13, 0.7, 5], ph: 2.1, speed: 0.8, spread: [0.8, 2.4, 1.4] });
  school(w, 'anthias', { ...m, n: 150, c: [4.5, 0.9, -17.2], r: [3.4, 0.4, 1.6], ph: 1.2, speed: 0.35, spread: [6.2, 2.6, 1.7] });
  school(w, 'anthias', { ...m, n: 130, c: [-9.5, 1.0, -16.6], r: [3.0, 0.4, 1.8], ph: 3.2, speed: 0.35, spread: [6.2, 2.4, 1.6] });
  school(w, 'butterfly', { ...m, n: 14, c: [-1, 0.8, -15.2], r: [7, 0.5, 1.8], ph: 4, speed: 0.4, spread: [5, 1.4, 1.0] });
  school(w, 'snapper', { ...m, n: 110, c: [-14, 5.4, -14], r: [17, 1.4, 11], ph: 5.1, speed: 1.0, spread: [0.9, 3.4, 2.6] });
  school(w, 'jack', { ...m, n: 160, c: [6, 10, -30], r: [13, 2.2, 12], ph: 0.9, speed: 1.6, spread: [3.4, 6, 5] });
  shark(w, { ...m, n: 2, c: [4, 5.5, -30], r: [30, 1.5, 14], ph: 2.4, cast: true });
  manta(w, { ...m, n: 3, c: [-4, 8.2, -20], r: [30, 1.4, 14], ph: 0.2, cast: true });
  turtle(w, { ...m, n: 1, c: [-2, 2.8, -17], r: [15, 0.9, 3.6], ph: 3.6, spread: [0, 0, 0], cast: true });
  turtle(w, { ...m, n: 2, c: [-22, 6.8, -8], r: [17, 1, 14], ph: 1, cast: true });
  const wh = whale(w, { ...m, n: 1, c: [0, 9, -62], r: [74, 2.5, 25], ph: 0, cast: false });
  jellies(w, { n: 26, c: [18, 9, -26], r: [26, 6, 18] });
  shafts(w, { n: 34, top: TOP, h: 36, range: 44, k: 0.036 });
  particles(w, {
    count: 1500,
    range: 12,
    size: 0.0045,
    fall: [0.05, -0.03, 0.02],
    sway: 0.25,
    col: [0.75, 0.95, 0.9],
    alpha: 0.42,
    kill: '',
  });
  return { whale: wh };
}

// ---- the house ----------------------------------------------------------------------------------------------------
async function residence(w, ctx, G, env, life) {
  const flat = (tint, r, m = 0, x = {}) => ({ tint, r: [0, r], m, ...x }),
    algae = {
      albedo:
        '{ vec2 q = vU*1.2; float g_ = fbm(q*1.1+vWP.y*.3); alb *= .84+.3*fbm(q*.6); alb = mix(alb, vec3(.10,.15,.075), smoothstep(.50,.72,g_)*.7); float st = smoothstep(.55,.85,vn(vec2(vWP.x*3.+vWP.z*3.,vWP.y*.4))); alb *= 1.-.35*st; alb = mix(alb, vec3(.36,.30,.24), smoothstep(.78,.86,vn(q*13.))*.6); rgh = .65; }',
    };
  const defs = {
    wall: {
      c: 'tex/painted_plaster_wall_c.webp',
      n: 'tex/painted_plaster_wall_n.jpg',
      tint: [0.62, 0.6, 0.56],
      s: 2,
      r: [0.9, 0.05],
      ns: 0.4,
    },
    oak: { c: 'tex/laminate_floor_02_c.webp', n: 'tex/laminate_floor_02_n.jpg', tint: [0.36, 0.25, 0.16], s: 2.1, r: [0.7, 0] },
    walnut: { c: 'tex/walnut_veneer_c.webp', n: 'tex/walnut_veneer_n.jpg', tint: [0.19, 0.108, 0.06], s: 1.2, r: [0.7, 0.05] },
    frame: flat([0.045, 0.043, 0.04], 0.38, 0.3),
    steel: { c: 'tex/Metal009_c.webp', n: 'tex/Metal009_n.jpg', tint: [0.55, 0.55, 0.54], s: 0.5, r: [0.8, 0.08], m: 1 },
    white: flat([0.6, 0.6, 0.585], 0.34),
    grey: flat([0.21, 0.22, 0.23], 0.45),
    dark: flat([0.022, 0.023, 0.025], 0.42),
    brass: flat([0.62, 0.43, 0.2], 0.24, 1),
    marble: { c: 'tex/Marble012_c.webp', n: 'tex/Marble012_n.jpg', tint: [0.68, 0.67, 0.65], s: 2.2, r: [0.3, 0.05] },
    stone: { c: 'tex/terrazzo_tiles_c.webp', n: 'tex/terrazzo_tiles_n.jpg', tint: [0.3, 0.3, 0.295], s: 2, r: [0.8, 0] },
    deck: { c: 'tex/metal_plate_c.webp', n: 'tex/metal_plate_n.jpg', tint: [0.13, 0.135, 0.14], s: 1.1, r: [0.7, 0.06], m: 0.5 },
    felt: {
      c: 'tex/curly_teddy_natural_c.webp',
      n: 'tex/curly_teddy_natural_n.jpg',
      tint: [0.5, 0.47, 0.42],
      s: 0.8,
      r: [1, 0.1],
      sheen: 0.5,
    },
    tank: flat([0.72, 0.42, 0.03], 0.3, 0, { frag: { albedo: 'alb *= .9+.2*fbm(vU*3.);' } }),
    red: flat([0.5, 0.04, 0.03], 0.4),
    rubber: flat([0.02, 0.02, 0.021], 0.7),
    blue: flat([0.03, 0.14, 0.3], 0.4),
    lite: { tint: [0.9, 0.9, 0.9], r: [0, 0.5], e: [6.2, 4.5, 2.8] },
    cool: { tint: [0.9, 0.9, 0.9], r: [0, 0.5], e: [3.0, 5.6, 6.0] },
    spot: { tint: [0.9, 0.9, 0.9], r: [0, 0.5], e: [16, 15, 13] },
    led: { tint: [0.1, 0.1, 0.1], r: [0, 0.4], e: [0.15, 2.4, 0.7] },
    shell: {
      c: 'tex/Metal032_c.webp',
      n: 'tex/Metal032_n.jpg',
      tint: [0.5, 0.52, 0.5],
      s: 1.6,
      r: [0.6, 0.2],
      outdoor: 1,
      env,
      frag: algae,
    },
    legs: {
      c: 'tex/concrete_wall_008_c.webp',
      n: 'tex/concrete_wall_008_n.jpg',
      tint: [0.3, 0.31, 0.28],
      s: 2,
      r: [0.9, 0.05],
      outdoor: 1,
      env,
      frag: algae,
    },
    glass: { glass: 1, transparent: true, op: 0.02, tint: [0.8, 0.97, 1], r: [0, 0.02], two: true, order: 20, nocast: 1, spec: 0.035 },
  };
  const son = sonar();
  w.disposables.push(son);
  defs.sonar = {
    tint: [0.005, 0.006, 0.007],
    r: [0, 0.12],
    u: { tScr: { value: son } },
    pars: 'uniform sampler2D tScr;',
    frag: {
      albedo:
        'vec3 s_ = texture2D(tScr, vU).rgb; vec2 q_ = (vU-vec2(.5))*vec2(1.6,1.); float a_ = atan(q_.y,q_.x), r_ = length(q_)*2.; float sw = fract((a_-uTime*1.6)/6.2832); emit_ = s_*(.5+2.2*pow(sw,5.)*step(r_,1.))+vec3(.02,.55,.42)*pow(sw,7.)*step(r_,.94)*.5;',
    },
    nocast: 1,
  };
  const lamp = [
      [0, 3.6, -5.5],
      [-13.8, 2.2, -5.5],
      [C[0], 3.6, C[1]],
      [13.2, 3.0, -6],
      [0, 2.0, -14.6],
      [C[0] - 5.4, 2.2, C[1] - 8.6],
    ],
    glow = [
      [17, 12, 7.2],
      [1.6, 2.0, 2.0],
      [6, 5.4, 4.4],
      [13, 12.6, 11.2],
      [40, 37, 31],
      [34, 32, 28],
    ];
  w.shelter([
    { b0: [-8.1, -0.2, -5.6], b1: [8.1, H + 0.1, 5.7], p: lamp[0], c: glow[0], amb: 0.42, spec: 0.8 },
    { b0: [-5.4, -0.2, -1.9], b1: [5.4, 2.8, 1.9], p: lamp[1], c: glow[1], amb: 0.8, spec: 0.8 },
    { b0: [-6.5, -0.2, -6.5], b1: [6.5, 6.6, 6.5], p: lamp[2], c: glow[2], amb: 0.75, spec: 0.8 },
    { b0: [-5, -0.6, -5], b1: [5, 3.5, 5], p: lamp[3], c: glow[3], amb: 0.3, spec: 0.6 },
    { b0: [-15, -5, -14], b1: [15, 8, 2.9], p: lamp[4], c: glow[4], amb: 1, spec: 0.06 },
    { b0: [-10, -5, -9], b1: [10, 8, 3], p: lamp[5], c: glow[5], amb: 1, spec: 0.06 },
  ]);
  const cache = {},
    B = new Builder(w, defs, { cache, seed: 12 }).at(),
    O = new Builder(w, defs, { cache, seed: 13, col: false }).at();
  // main room: floor, ceiling with a skylight, glass on three sides
  for (let i = 0; i < 1; i++) B.box('oak', 0, -0.06, -5.5, 16.2, 0.12, 11.2, { b: 0, grain: 0 });
  const W = [-8, -4.8, -1.6, 1.6, 4.8, 8],
    sk = [-4.8, -9.4, 4.8, -3.2];
  for (const [x0, z0, x1, z1] of [
    [-8.1, -11.1, 8.1, sk[1]],
    [-8.1, sk[3], 8.1, 0.3],
    [-8.1, sk[1], sk[0], sk[3]],
    [sk[2], sk[1], 8.1, sk[3]],
  ]) {
    B.box('wall', (x0 + x1) / 2, H + 0.06, (z0 + z1) / 2, x1 - x0, 0.12, z1 - z0, { b: 0 });
    O.box('shell', (x0 + x1) / 2, H + 0.3, (z0 + z1) / 2, x1 - x0 + 0.4, 0.34, z1 - z0 + (z0 < -10 || z1 > 0 ? 0.3 : 0), { b: 0.05 });
  }
  for (const [x, z, sx, sz] of [
    [0, sk[1], 9.6, 0.05],
    [0, sk[3], 9.6, 0.05],
    [sk[0], -6.3, 0.05, 6.2],
    [sk[2], -6.3, 0.05, 6.2],
  ]) {
    B.box('frame', x, H + 0.2, z, sx + 0.1, 0.5, sz + 0.06, { b: 0.006 });
    B.box(
      'lite',
      x * 0.992,
      H - 0.012,
      z + (sx > 1 ? (z < -6 ? -0.1 : 0.1) : 0),
      sx > 1 ? sx + 0.4 : 0.03,
      0.02,
      sz > 1 ? sz + 0.3 : 0.03,
      { flat: 1 }
    );
  }
  for (let i = 1; i < 4; i++) {
    B.box('frame', sk[0] + i * 2.4, H + 0.16, -6.3, 0.1, 0.3, 6.2, { b: 0.01 });
  }
  B.box('frame', 0, H + 0.16, -6.3, 9.6, 0.3, 0.1, { b: 0.01 });
  B.box('glass', 0, H + 0.34, -6.3, 9.7, 0.06, 6.3, { b: 0.002 });
  for (const x of W) B.box('frame', x, H / 2, -11, 0.17, H, 0.36, { b: 0.02 });
  B.box('frame', 0, 0.1, -11, 16, 0.2, 0.4, { b: 0.02 });
  B.box('frame', 0, H - 0.14, -11, 16, 0.28, 0.4, { b: 0.02 });
  for (let i = 0; i < 5; i++) {
    B.box('glass', (W[i] + W[i + 1]) / 2, H / 2, -11.05, 3.05, H - 0.45, 0.1, { b: 0.004 });
    for (const y of [0.215, H - 0.29]) B.box('rubber', (W[i] + W[i + 1]) / 2, y, -11.0, 3.03, 0.03, 0.16);
    for (const s of [0, 1])
      for (let k = 0; k < 9; k++)
        O.box('steel', W[i + s] + (s ? -0.115 : 0.115) * 0 + (s ? -0.05 : 0.05), 0.35 + k * 0.46, -11.19, 0.025, 0.025, 0.02, { b: 0.005 });
  }
  for (const s of [-1, 1]) {
    const x = s * 8;
    for (const z of [-7.45]) B.box('frame', x, H / 2, z, 0.36, H, 0.17, { b: 0.02 });
    B.box('frame', x, 0.1, -9.2, 0.4, 0.2, 3.6, { b: 0.02 });
    B.box('frame', x, H - 0.14, -9.2, 0.4, 0.28, 3.6, { b: 0.02 });
    B.box('glass', x + s * 0.05, H / 2, -9.2, 0.1, H - 0.45, 3.35, { b: 0.004 });
    B.wall('wall', [x, -7.36], [x, 0.3], 0, H, 0.22, [[0.86, 2.86, 0, 2.35]], { b: 0.003 });
    O.box('shell', s * 8.32, H / 2, -1.85, 0.34, H + 0.5, 4.6, { b: 0.05 });
    O.box('shell', s * 8.32, 3.55, -5.5, 0.34, 2.2, 3.8, { b: 0.05 });
    O.box('shell', s * 8.32, H / 2, -7.0, 0.34, H + 0.4, 0.9, { b: 0.05 });
    B.box('walnut', s * 7.985, 1.175, -4.47, 0.3, 2.35, 0.06);
    B.box('walnut', s * 7.985, 1.175, -6.53, 0.3, 2.35, 0.06);
    B.box('walnut', s * 7.985, 2.38, -5.5, 0.3, 0.06, 2.12);
    B.box('walnut', s * 7.87, 0.06, -2.2, 0.02, 0.12, 4.4, { b: 0.003 });
  }
  const D = ctx.doors.get('ocean').spec;
  B.wall('wall', [-8, 0.135], [8, 0.135], 0, H, 0.17, [[8 - D.w / 2 - 0.005, 8 + D.w / 2 + 0.005, 0, D.h + 0.005]], { b: 0.001 });
  O.box('shell', 0, H / 2, 0.52, 17, H + 0.6, 0.4, { b: 0.05 });
  O.box('shell', 0, -0.42, -5.4, 17, 0.6, 12, { b: 0.08 });
  for (let i = 0; i < 26; i++) {
    if (i > 25) break;
    B.box('walnut', 1.3 + i * 0.125, H / 2, 0.022, 0.052, H, 0.045, { b: 0.005, vary: 0.12 });
  }
  B.box('walnut', 2.86, H / 2, 0.045, 3.3, H, 0.012);
  // lights on the wall by the door
  B.box('brass', 0.86, 1.22, 0.042, 0.2, 0.1, 0.012, { b: 0.004 });
  const sw = [
    [0.8, 'Room lights', 0],
    [0.86, 'Reef lights', 1],
    [0.92, 'Evening', 2],
  ];
  for (const [x] of sw) B.box('white', x, 1.22, 0.03, 0.034, 0.056, 0.014, { b: 0.004 });
  // glass corridor
  const tr = 1.72,
    ty = 0.78;
  O.box('shell', -13.6, -0.34, -5.5, 11.4, 0.55, 3.5, { b: 0.12 });
  for (let i = 0; i < 14; i++) B.box('walnut', -8.35 - 0.39 - i * 0.78, -0.03, -5.5, 0.77, 0.06, 2.5, { b: 0.003, vary: 0.1 });
  for (const s of [-1, 1]) {
    B.box('cool', -13.7, 0.012, -5.5 + s * 1.28, 10.6, 0.02, 0.025, { flat: 1 });
    B.box('frame', -13.7, 0.02, -5.5 + s * 1.42, 10.7, 0.14, 0.24, { b: 0.02 });
    B.tube(
      'brass',
      [
        [-19.0, 1.0, -5.5 + s * 1.5],
        [-8.3, 1.0, -5.5 + s * 1.5],
      ],
      0.018,
      10
    );
  }
  const arc = (a, k = 1) => [ty + Math.sin(a) * tr * k, -5.5 + Math.cos(a) * tr * k],
    a0 = -0.4,
    a1 = Math.PI + 0.4;
  for (let i = 0; i <= 6; i++) {
    const x = -8.3 - i * 1.82;
    for (const k of [0.975, 1.03])
      B.tube(
        'frame',
        Array.from({ length: 29 }, (_, j) => {
          const [y, z] = arc(lerp(a0, a1, j / 28), k);
          return [x, y, z];
        }),
        0.045,
        8
      );
    if (i < 6)
      B.sheet('glass', 26, 1, (u, v) => {
        const [y, z] = arc(lerp(a0, a1, u));
        return [x - 1.82 * v, y, z, [1, 1, 1], u * 6, v * 1.8];
      });
  }
  // the dome
  const pt = (a, e, k = 1) => [
      C[0] + Math.cos(a) * Math.cos(e) * R * k,
      0.42 + Math.sin(e) * R * 0.92 * k,
      C[1] + Math.sin(a) * Math.cos(e) * R * k,
    ],
    nb = 14,
    st = (Math.PI * 2) / nb;
  for (let i = 0; i < nb; i++) {
    const am = i * st,
      lo = i === 0 ? 0.38 : 0;
    B.sheet('glass', 6, 14, (u, v) => [...pt(am + (u - 0.5) * st, lerp(lo, Math.PI / 2, v)), [1, 1, 1], u * 3, v * 9]);
    for (const o of [-0.02, 0.02])
      B.tube(
        'frame',
        Array.from({ length: 22 }, (_, j) => pt(am + st / 2 + o * 0.5, lerp(0, 1.5, j / 21), 1 - 0.008)),
        0.042,
        8
      );
    for (const [e, r2] of [
      [0.4, 0.034],
      [0.8, 0.03],
      [1.18, 0.026],
    ])
      B.tube(
        'frame',
        Array.from({ length: 7 }, (_, j) => pt(am + (j / 6 - 0.5) * st, e, 0.992)),
        r2,
        7
      );
    if (i !== 0) {
      const p = [C[0] + Math.cos(am) * R * 0.99, C[1] + Math.sin(am) * R * 0.99];
      B.box('wall', p[0], 0.21, p[1], 0.26, 0.42, 2.86, { ry: -am, b: 0.02 });
      B.box('walnut', p[0] - Math.cos(am) * 0.16, 0.44, p[1] - Math.sin(am) * 0.16, 0.52, 0.045, 2.86, { ry: -am, b: 0.01 });
      B.box('cool', p[0] - Math.cos(am) * 0.3, 0.4, p[1] - Math.sin(am) * 0.3, 0.02, 0.015, 2.7, { ry: -am, flat: 1 });
    }
  }
  B.tube(
    'frame',
    [
      [C[0], 0.42 + R * 0.92 - 0.06, C[1]],
      [C[0], 0.42 + R * 0.92 + 0.1, C[1]],
    ],
    0.62,
    28
  );
  B.tube(
    'lite',
    [
      [C[0], 0.42 + R * 0.92 - 0.075, C[1]],
      [C[0], 0.42 + R * 0.92 - 0.05, C[1]],
    ],
    0.34,
    28
  );
  B.tube(
    'stone',
    [
      [C[0], -0.14, C[1]],
      [C[0], 0, C[1]],
    ],
    R + 0.15,
    64,
    { uv: 40 }
  );
  {
    const g = new THREE.CircleGeometry(R + 0.1, 64),
      U = g.attributes.uv;
    for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 13, U.getY(i) * 13);
    B.geoAdd('stone', g, mat4(C[0], 0.004, C[1], 0, 1, -Math.PI / 2));
  }
  O.tube(
    'shell',
    [
      [C[0], -0.75, C[1]],
      [C[0], 0.44, C[1]],
    ],
    t => R + 0.32 + (t < 0.3 ? -0.3 + t : 0),
    72,
    { uv: 40 }
  );
  for (const s of [-1, 1]) B.box('frame', -19.35, 1.2, -5.5 + s * 1.34, 0.9, 2.5, 0.2, { b: 0.02 });
  B.box('frame', -19.35, 2.52, -5.5, 0.9, 0.2, 2.88, { b: 0.02 });
  // work room and moon pool
  const [px0, pz0, px1, pz1] = POOL;
  for (const [x0, z0, x1, z1] of [
    [8.1, -11.1, px0, -0.9],
    [px1, -11.1, 18.1, -0.9],
    [px0, -11.1, px1, pz0],
    [px0, pz1, px1, -0.9],
  ])
    B.box('deck', (x0 + x1) / 2, -0.05, (z0 + z1) / 2, x1 - x0, 0.1, z1 - z0, { b: 0 });
  for (const [x, z, sx, sz] of [
    [(px0 + px1) / 2, pz0, 3.9, 0.16],
    [(px0 + px1) / 2, pz1, 3.9, 0.16],
    [px0, -6.4, 0.16, 3.6],
    [px1, -6.4, 0.16, 3.6],
  ]) {
    B.box('tank', x, 0.035, z, sx, 0.07, sz, { b: 0.02 });
    B.box('white', x + (sx < 1 ? Math.sign(x - 13.4) * 0.02 : 0), -0.42, z + (sz < 1 ? Math.sign(z + 6.4) * 0.02 : 0), sx, 0.8, sz, {
      b: 0.01,
    });
    B.box(
      'cool',
      x - (sx < 1 ? Math.sign(x - 13.4) * 0.09 : 0),
      -0.52,
      z - (sz < 1 ? Math.sign(z + 6.4) * 0.09 : 0),
      sx > 1 ? 3.3 : 0.02,
      0.05,
      sz > 1 ? 3.3 : 0.02,
      { flat: 1 }
    );
  }
  const ul = (x0, z0, x1, z1) => O.box('shell', (x0 + x1) / 2, -0.44, (z0 + z1) / 2, x1 - x0, 0.56, z1 - z0, { b: 0.06 });
  ul(8.3, -11.4, px0 - 0.06, -0.7);
  ul(px1 + 0.06, -11.4, 18.4, -0.7);
  ul(px0 - 0.06, -11.4, px1 + 0.06, pz0 - 0.06);
  ul(px0 - 0.06, pz1 + 0.06, px1 + 0.06, -0.7);
  for (const s of [-1, 1])
    B.tube(
      'steel',
      [
        [px1 - 0.09, 0.95, -6.4 + s * 0.22],
        [px1 - 0.14, 0.5, -6.4 + s * 0.22],
        [px1 - 0.14, -1.7, -6.4 + s * 0.22],
      ],
      0.02,
      10
    );
  for (let i = 0; i < 6; i++)
    B.tube(
      'steel',
      [
        [px1 - 0.14, -0.05 - i * 0.3, -6.62],
        [px1 - 0.14, -0.05 - i * 0.3, -6.18],
      ],
      0.016,
      8
    );
  B.wall('white', [8.3, -11], [18, -11], 0, 3.4, 0.2, [[1.5, 8.2, 0.95, 2.35]], { b: 0.004 });
  for (const x of [9.8, 13.15, 16.5]) B.box('frame', x, 1.65, -11, 0.1, 1.4, 0.26);
  for (const y of [0.95, 2.35]) B.box('frame', 13.15, y, -11, 6.8, 0.08, 0.28);
  B.box('glass', 13.15, 1.65, -11.05, 6.7, 1.4, 0.08);
  B.wall('white', [18, -11], [18, -1], 0, 3.4, 0.2, [], { b: 0.004 });
  B.wall('white', [8.3, -1], [18, -1], 0, 3.4, 0.2, [], { b: 0.004 });
  B.wall('white', [8.62, -11], [8.62, -6.6], 0, 3.4, 0.1, [], { b: 0.004 });
  B.wall('white', [8.62, -4.4], [8.62, -1], 0, 3.4, 0.1, [], { b: 0.004 });
  B.box('white', 8.62, 2.9, -5.5, 0.1, 1.0, 2.2);
  B.box('white', 13.2, 3.46, -6, 9.9, 0.12, 10.2, { b: 0 });
  O.box('shell', 13.3, 3.68, -6, 10.4, 0.36, 10.8, { b: 0.06 });
  O.box('shell', 18.3, 1.6, -6, 0.36, 4.4, 10.8, { b: 0.06 });
  O.box('shell', 13.3, 1.6, -0.72, 10.4, 4.4, 0.34, { b: 0.06 });
  for (const [y, h] of [
    [0.2, 1.4],
    [3.0, 1.2],
  ])
    O.box('shell', 13.3, y, -11.28, 10.4, h, 0.34, { b: 0.05 });
  O.box('shell', 9.0, 1.7, -11.28, 1.5, 3.8, 0.34, { b: 0.05 });
  O.box('shell', 17.4, 1.7, -11.28, 1.9, 3.8, 0.34, { b: 0.05 });
  for (const z of [-9.2, -3.2]) {
    B.box('cool', 13.2, 3.36, z, 7.6, 0.04, 0.1, { flat: 1 });
    B.box('grey', 13.2, 3.385, z, 7.8, 0.05, 0.22);
  }
  for (let i = 0; i < 3; i++)
    B.tube(
      ['steel', 'tank', 'blue'][i],
      [
        [8.8, 3.18, -1.35 - i * 0.14],
        [17.8, 3.18, -1.35 - i * 0.14],
        [17.8, 0.4, -1.35 - i * 0.14],
      ],
      0.035,
      10
    );
  // legs, pipes, flood lamps
  for (const [x, z] of [
    [-7, -1],
    [-7, -10],
    [0, -10],
    [0, -1],
    [7, -1],
    [7, -10],
    [-13.6, -5.5],
    [9.2, -10],
    [17, -10],
    [17, -2],
    ...[0, 1, 2, 3, 4].map(i => [C[0] + Math.cos(i * 1.256 + 0.4) * 4.6, C[1] + Math.sin(i * 1.256 + 0.4) * 4.6]),
  ]) {
    const g = G(x, z);
    O.tube(
      'legs',
      [
        [x, g - 1, z],
        [x, -0.5, z],
      ],
      0.3,
      20,
      { uv: 2 }
    );
    O.tube(
      'legs',
      [
        [x, g - 0.2, z],
        [x, g + 0.22, z],
      ],
      t => 0.85 - t * 0.3,
      20,
      { uv: 5 }
    );
    w.col.cyl(x, (g - 0.5) / 2, z, 0.34, 3);
  }
  for (const [x, z, a] of [
    [-6.4, -11.5, 0],
    [6.4, -11.5, 0],
    [0, -11.5, 0],
    [C[0] - 3.2, C[1] - 6.6, 0.4],
    [C[0] + 1.5, C[1] - 7, -0.2],
  ]) {
    O.tube(
      'shell',
      [
        [x, 0.3, z + 0.4],
        [x, 0.5, z - 0.2],
      ],
      0.035,
      8
    );
    O.tube(
      'frame',
      [
        [x, 0.62, z - 0.05],
        [x + Math.sin(a) * 0.2, 0.46, z - 0.34],
      ],
      t => 0.09 + 0.05 * t,
      18
    );
    O.tube(
      'spot',
      [
        [x + Math.sin(a) * 0.2, 0.458, z - 0.343],
        [x + Math.sin(a) * 0.205, 0.45, z - 0.356],
      ],
      0.118,
      18
    );
  }
  // cabinets: storage you can open
  B.box('walnut', -4.35, 0.06, -0.3, 6.2, 0.12, 0.52);
  B.box('marble', -4.35, 0.93, -0.32, 6.26, 0.04, 0.66, { b: 0.006 });
  B.box('walnut', -4.35, 0.51, -0.035, 6.2, 0.8, 0.02);
  for (let i = 0; i <= 7; i++) B.box('walnut', -7.43 + i * 0.88, 0.51, -0.31, 0.022, 0.8, 0.56);
  B.box('walnut', -4.35, 0.905, -0.31, 6.2, 0.02, 0.56);
  B.box('walnut', -4.35, 0.5, -0.3, 6.16, 0.02, 0.5);
  B.col(-4.35, 0.47, -0.32, 6.26, 0.94, 0.66);
  B.box('marble', -4.35, 1.22, 0.035, 6.26, 0.54, 0.02);
  for (const y of [1.72, 2.16]) {
    B.box('walnut', -4.35, y, -0.12, 6.2, 0.035, 0.28, { b: 0.004 });
    B.box('lite', -4.35, y - 0.022, -0.03, 6.0, 0.012, 0.02, { flat: 1 });
  }
  B.build({ cast: true });
  O.build();
  const leaf = (x, y, z, ww, hh, side, m, label, M = m, ry = 0) => {
    const L = new Builder(w, defs, { cache, seed: ((x * 91) | 0) + 700, col: false }).at();
    L.box(M, (side * ww) / 2, 0, 0, ww - 0.006, hh - 0.006, 0.02, { b: 0.003 });
    L.box('brass', side * (ww - 0.05), hh * 0.18, -0.022, 0.012, 0.18, 0.014, { b: 0.005 });
    moving(w, L.group(), {
      m: mat4(x, y, z, ry),
      axis: [0, 1, 0],
      angle: side * 1.75,
      box: [
        [Math.min(0, side * ww), -hh / 2, -0.03],
        [Math.max(0, side * ww), hh / 2, 0.02],
      ],
      label: ['Open ' + label, 'Close ' + label],
      snd: 'cabinet',
    });
  };
  for (let i = 0; i < 7; i++) {
    const x = -7.43 + i * 0.88;
    if (i === 2 || i === 5)
      for (let k = 0; k < 3; k++) {
        const L = new Builder(w, defs, { cache, seed: 730 + i + k, col: false }).at();
        L.box('walnut', 0, 0, 0, 0.866, 0.254, 0.02, { b: 0.003 });
        L.box('brass', 0, 0.05, -0.02, 0.22, 0.012, 0.014, { b: 0.005 });
        L.box('oak', 0, -0.09, 0.24, 0.82, 0.012, 0.46);
        for (const s of [-1, 1]) L.box('oak', s * 0.41, -0.02, 0.24, 0.012, 0.14, 0.46);
        L.box('oak', 0, -0.02, 0.465, 0.82, 0.14, 0.012);
        moving(w, L.group(), {
          m: mat4(x + 0.44, 0.24 + k * 0.262, -0.595),
          slide: [0, 0, -0.4],
          box: [
            [-0.43, -0.12, -0.03],
            [0.43, 0.12, 0.02],
          ],
          label: ['Open drawer', 'Close drawer'],
          snd: 'drawer',
        });
      }
    else leaf(i & 1 ? x + 0.88 : x, 0.505, -0.595, 0.88, 0.79, i & 1 ? -1 : 1, 'walnut', 'cupboard');
  }
  // lockers with diving gear, compressor
  {
    const L = new Builder(w, defs, { cache, seed: 31 }).at();
    for (let i = 0; i <= 5; i++) L.box('grey', 9.3 + i * 0.72, 1.05, -1.42, 0.02, 2.1, 0.6);
    L.box('grey', 11.1, 2.1, -1.42, 3.62, 0.02, 0.6);
    L.box('grey', 11.1, 0.04, -1.42, 3.62, 0.08, 0.6);
    L.box('grey', 11.1, 1.05, -1.12, 3.62, 2.1, 0.01);
    L.col(11.1, 1.05, -1.42, 3.62, 2.1, 0.6);
    const tank = (x, z, y = 0.08) => {
      L.tube(
        'tank',
        [
          [x, y, z],
          [x, y + 0.03, z],
          [x, y + 0.56, z],
          [x, y + 0.62, z],
          [x, y + 0.66, z],
        ],
        t => (t < 0.03 ? 0.075 : t > 0.9 ? 0.03 : 0.088),
        22,
        { uv: 0.6 }
      );
      L.tube(
        'steel',
        [
          [x, y + 0.64, z],
          [x, y + 0.74, z],
        ],
        0.022,
        12
      );
      L.tube(
        'dark',
        [
          [x - 0.05, y + 0.72, z],
          [x + 0.05, y + 0.72, z],
        ],
        0.024,
        12
      );
      L.box('rubber', x, y + 0.3, z, 0.185, 0.03, 0.185, { b: 0.08 });
    };
    for (let i = 0; i < 5; i++) {
      const x = 9.66 + i * 0.72;
      if (i < 3) {
        tank(x - 0.15, -1.38);
        tank(x + 0.12, -1.36);
        L.box('dark', x, 0.98, -1.4, 0.5, 0.02, 0.4);
        L.box('rubber', x, 1.08, -1.38, 0.3, 0.16, 0.22, { b: 0.05 });
      } else {
        L.tube(
          'steel',
          [
            [x - 0.3, 1.86, -1.38],
            [x + 0.3, 1.86, -1.38],
          ],
          0.014,
          8
        );
        for (const q of [-0.12, 0.13]) {
          L.box('rubber', x + q, 1.34, -1.38, 0.17, 0.78, 0.16, { b: 0.06 });
          L.box('blue', x + q, 1.42, -1.462, 0.1, 0.3, 0.01, { b: 0.004 });
          L.box('rubber', x + q, 0.7, -1.38, 0.15, 0.6, 0.13, { b: 0.05 });
        }
      }
    }
    L.box('steel', 16.6, 0.45, -1.55, 1.9, 0.06, 0.9, { b: 0.01 });
    for (const x of [15.8, 17.4]) L.box('grey', x, 0.21, -1.55, 0.1, 0.42, 0.8);
    L.tube(
      'tank',
      [
        [15.7, 0.92, -1.55],
        [15.8, 0.92, -1.55],
        [17.4, 0.92, -1.55],
        [17.5, 0.92, -1.55],
      ],
      t => (t < 0.02 || t > 0.98 ? 0.28 : 0.4),
      32,
      { uv: 2 }
    );
    L.box('grey', 16.4, 1.52, -1.55, 0.62, 0.44, 0.5, { b: 0.04 });
    for (let i = 0; i < 9; i++) L.box('dark', 16.4, 1.36 + i * 0.04, -1.81, 0.54, 0.016, 0.03);
    L.tube(
      'steel',
      [
        [17.1, 1.28, -1.55],
        [17.1, 1.7, -1.55],
        [17.1, 1.9, -1.35],
        [17.1, 3.18, -1.35],
      ],
      0.04,
      12
    );
    L.box('white', 17.05, 1.55, -1.86, 0.3, 0.3, 0.06, { b: 0.02 });
    L.col(16.6, 0.9, -1.55, 1.9, 1.8, 0.9);
    L.box('led', 17.16, 1.62, -1.895, 0.02, 0.02, 0.01);
    L.build();
    for (let i = 0; i < 5; i++) leaf(9.3 + i * 0.72, 1.07, -1.735, 0.72, 2.02, 1, 'white', 'locker');
  }
  const comp = { on: 0, k: 0 },
    bub = bubbles(w, { p: [18.9, -1.2, -7], n: 220, h: 24, r: 0.35, size: 0.035 }),
    b2 = bubbles(w, { p: [C[0] - 6.9, -1, C[1] - 2], n: 40, h: 24, r: 0.1, size: 0.02 });
  bub.value = 0;
  b2.value = 0.7;
  const wheel = new THREE.Group(),
    wm = makeMaterial(w, defs.red);
  {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.013, 10, 32), wm);
    wheel.add(m);
    for (let i = 0; i < 3; i++) {
      const q = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8), wm);
      q.rotation.z = i * 1.047;
      wheel.add(q);
    }
    wheel.position.set(16.02, 1.16, -1.99);
    w.add(wheel, true);
  }
  const loop = { id: 'comp', type: 'machine', p: [16.6, 1, -1.6], vol: 0.9, r: 24, on: false };
  w.loops = [
    loop,
    { id: 'air', type: 'machine', p: [0, 4, -3], vol: 0.1, r: 20 },
    { id: 'pool', type: 'water', p: [13.4, -0.2, -6.4], vol: 0.16, r: 14 },
  ];
  hotspot(
    w,
    [16.05, 1.16, -1.95],
    [0.2, 0.2, 0.12],
    () => (comp.on ? 'Close the valve' : 'Open the compressor valve'),
    g => {
      comp.on ^= 1;
      loop.on = !!comp.on;
      g.audio.play('metal', wheel.position);
      if (comp.on) g.ui.say('Outside, the whole wall starts to fizz.');
    }
  );
  // moon pool surface
  const wt = makeMaterial(w, {
      glass: 1,
      transparent: true,
      two: true,
      op: 0.16,
      tint: [0.1, 0.45, 0.5],
      r: [0, 0.03],
      spec: 1.6,
      noDoor: 1,
      frag: {
        normal:
          '{ vec2 q = vWP.xz*2.3; float t = uTime*.7; vec2 g = vec2(vn(q+vec2(t,.1))-vn(q+vec2(t+.2,.1)), vn(q+vec2(.1,t))-vn(q+vec2(.1,t+.2)))*1.2+vec2(vn(q*2.7-t)-vn(q*2.7-t+.2), vn(q*2.7+t)-vn(q*2.7+t+.2))*.5; normal = normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz); }',
      },
    }),
    sf = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6).rotateX(-Math.PI / 2), wt);
  sf.position.set(13.4, RIM, -6.4);
  sf.renderOrder = 21;
  sf.castShadow = false;
  w.add(sf);
  // lighting desk
  const L = { a: [1, 1, 0], k: [1, 1, 0] },
    U = w.u.uInC.value,
    base = glow.map(g => V3(...g)),
    em = ['lite', 'cool', 'spot'].map(k => [cache[k].userData.u.uEmit.value, cache[k].userData.u.uEmit.value.clone()]);
  w.lights = L;
  w.updaters.push(dt => {
    for (let i = 0; i < 3; i++) L.k[i] = damp(L.k[i], L.a[i], 5, dt);
    const r = L.k[0] * (1 - L.k[2] * 0.72),
      warm = V3(1, 1 - L.k[2] * 0.3, 1 - L.k[2] * 0.55);
    base.forEach((b, i) => {
      U[i].copy(b).multiplyScalar(i < 4 ? r : L.k[1]);
      if (i < 4) U[i].multiply(warm);
    });
    em.forEach(([e, e0], i) =>
      e
        .copy(e0)
        .multiplyScalar(i === 2 ? L.k[1] : r)
        .multiply(i === 2 ? V3(1, 1, 1) : warm)
    );
    comp.k = damp(comp.k, comp.on, 1.2, dt);
    bub.value = comp.k;
    wheel.rotation.z = comp.k * 5;
  });
  for (const [x, n, i] of sw)
    hotspot(
      w,
      [x, 1.22, 0.03],
      [0.03, 0.045, 0.03],
      () => n + (L.a[i] ? ' off' : ' on'),
      g => {
        L.a[i] ^= 1;
        g.audio.play('switch');
      }
    );
  // furniture
  const put = (m, x, z, ry = 0, s = 1, y = 0, col) => {
      if (col) w.col.box(x, y + col[1], z, col[0], col[1], col[2], ry);
      return w.model(m, { m: mat4(x, y, z, ry, s) });
    },
    F = new Builder(w, defs, { cache, seed: 91 }).at();
  F.box('felt', -0.2, 0.01, -7.3, 5.4, 0.02, 3.7, { b: 0.006 });
  // sonar table in the dome
  {
    const [cx, cz] = C;
    F.tube(
      'dark',
      [
        [cx, 0, cz],
        [cx, 0.08, cz],
      ],
      t => 0.85 - t * 0.15,
      36
    );
    F.tube(
      'white',
      [
        [cx, 0.06, cz],
        [cx, 0.78, cz],
      ],
      t => 0.42 + 0.22 * t * t,
      36,
      { uv: 3 }
    );
    F.tube(
      'frame',
      [
        [cx, 0.78, cz],
        [cx, 0.84, cz],
      ],
      0.98,
      48
    );
    F.geoAdd('sonar', new THREE.CircleGeometry(0.86, 48), mat4(cx, 0.842, cz, Math.PI / 2, 1, -Math.PI / 2));
    w.col.cyl(cx, 0.42, cz, 0.98, 0.44);
    F.box('white', cx - 3.2, 0.74, cz - 3.4, 2.2, 0.05, 0.7, { ry: 0.8, b: 0.015 });
    for (const s of [-1, 1]) F.box('grey', cx - 3.2 + s * 0.72, 0.36, cz - 3.4 - s * 0.74, 0.06, 0.72, 0.6, { ry: 0.8 });
    F.col(cx - 3.2, 0.4, cz - 3.4, 2.2, 0.8, 0.7, 0.8);
    hotspot(w, [cx, 0.86, cz], [0.9, 0.1, 0.9], 'Send a sonar ping', g => {
      const wh = life.whale.userData.u,
        a = (g.worlds.ocean?.t ?? 0) * 0 + wh.uPS.value.x * w.u.uTime.value;
      wh.uGo.value = 0.98 - a;
      g.audio.play('chime');
      setTimeout(() => g.audio.play('beep'), 900);
      g.ui.say('Something very large answers, and turns toward the house.');
    });
  }
  F.build();
  await Promise.all([
    put('sofa_03', -0.2, -6.1, Math.PI, 1, 0.02, [1.1, 0.4, 0.45]),
    put('modern_arm_chair_01', -3.4, -7.4, 1.1, 1, 0.0, [0.4, 0.4, 0.4]),
    put('mid_century_lounge_chair', 2.9, -7.3, -1.0, 1, 0.0, [0.38, 0.4, 0.38]),
    put('coffee_table_round_01', -0.1, -7.7, 0.3, 1, 0.02, [0.4, 0.22, 0.4]),
    put('round_wooden_table_01', 5.6, -3.1, 0, 1, 0, [0.55, 0.4, 0.55]),
    ...[0, 1, 2, 3].map(i =>
      put(
        'dining_chair_02',
        5.6 + Math.sin(i * 1.571 + 0.4) * 0.95,
        -3.1 + Math.cos(i * 1.571 + 0.4) * 0.95,
        i * 1.571 + 0.4 + Math.PI,
        1,
        0,
        [0.24, 0.45, 0.24]
      )
    ),
    put('potted_plant_01', 7.3, -10.2, 1, 1, 0, [0.25, 0.5, 0.25]),
    put('potted_plant_02', -7.3, -7.0, 2, 1, 0, [0.25, 0.5, 0.25]),
    put('modern_ceiling_lamp_01', 5.6, -3.1, 0, 1, H - 0.02),
    put('wooden_bookshelf_worn', 6.6, -0.35, Math.PI, 1, 0, [0.5, 1, 0.2]),
    put('bar_chair_round_01', C[0] - 2.5, C[1] - 2.7, 0.8, 1, 0),
    put('desk_lamp_arm_01', C[0] - 3.8, C[1] - 2.9, 2.2, 1, 0.765),
    put('classic_laptop', C[0] - 3.1, C[1] - 3.4, 0.8 + Math.PI, 1, 0.765),
    put('modern_arm_chair_01', C[0] + 1.6, C[1] + 3.2, 2.9, 1, 0, [0.4, 0.4, 0.4]),
    put('potted_plant_04', C[0] - 0.3, C[1] + 4.6, 0, 1, 0),
    put('metal_tool_chest', 17.3, -4.4, -Math.PI / 2, 1, 0, [0.35, 0.5, 0.25]),
    put('steel_frame_shelves_01', 17.55, -7.2, -Math.PI / 2, 0.1, 0, [0.55, 1, 0.25]),
    put('modular_airduct_circular_01', 8.95, -9.0, Math.PI / 2, 1, 2.7),
    put('utility_box_01', 9.0, -9.9, Math.PI / 2, 1, 0, [0.2, 0.5, 0.25]),
  ]);
  for (const [m, x, y, z, label, s, ry, say] of [
    ['lambis_shell', -0.2, 0.47, -7.28, 'Spider conch'],
    ['tea_set_01', -0.14, 0.47, -7.72, 'Teapot'],
    ['ceramic_vase_02', -6.6, 0.955, -0.32, 'Vase'],
    ['brass_vase_03', -2.2, 0.955, -0.3, 'Brass vase'],
    ['food_lime_01', -4.2, 0.955, -0.42, 'Lime'],
    ['wooden_bowl_01', -3.7, 0.955, -0.33, 'Bowl'],
    ['vintage_electric_kettle', -5.4, 0.955, -0.3, 'Kettle'],
    ['wine_bottles_01', -2.8, 1.74, -0.13, 'Bottle'],
    ['ceramic_vase_04', -6.1, 1.74, -0.13, 'Vase'],
    ['mantel_clock_01', -4.4, 1.74, -0.13, 'Clock', 1, Math.PI],
    ['Camera_01', C[0] - 2.7, 0.78, C[1] - 3.9, 'Underwater camera', 1, 2],
    ['lambis_shell', C[0] + 0.5, 0.85, C[1] + 0.55, 'Conch', 1, 1, 'It sounds like the house you came from.'],
    ['metal_toolbox', 17.3, 0.66, -4.5, 'Toolbox', 1, 1.2],
    ['lifebuoy', 10.2, 0.46, -10.5, 'Lifebuoy'],
    ['pot_enamel_01', -4.8, 0.32, -0.32, 'Pot'],
    ['brass_pan_01', -6.98, 0.32, -0.32, 'Pan'],
    ['jug_01', -4.2, 0.32, -0.3, 'Jug'],
  ])
    await new Item({ m, p: [x, y, z], label, s: s || 1, ry: ry ?? x, onPick: say ? g => g.ui.say(say) : null }).init(w);
}
function sonar() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d'),
    r = rng(5);
  g.fillStyle = '#01080a';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#0e5a4c';
  g.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) {
    g.beginPath();
    g.arc(256, 256, i * 48, 0, 7);
    g.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    g.beginPath();
    g.moveTo(256, 256);
    g.lineTo(256 + Math.cos(a) * 240, 256 + Math.sin(a) * 240);
    g.stroke();
  }
  for (let i = 0; i < 2600; i++) {
    const a = r() * 6.28,
      d = 60 + 185 * Math.sqrt(r()),
      e = Math.sin(a * 3 + d * 0.03) + Math.sin(a * 7 - d * 0.05);
    if (e < 0.5) continue;
    g.fillStyle = `rgba(60,220,170,${0.1 + r() * 0.4})`;
    g.fillRect(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 2 + r() * 3, 2 + r() * 3);
  }
  g.fillStyle = '#bff7e4';
  g.font = '14px ui-monospace, Menlo, monospace';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    g.fillText(String(i * 30).padStart(3, '0'), 256 + Math.cos(a) * 226 - 12, 256 + Math.sin(a) * 226 + 5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
