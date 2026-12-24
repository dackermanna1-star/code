// High valley in winter: a frozen lake, firs under snow, and a log cabin whose storage door is the way home.
import { THREE, shared, V3, rng, mat4, texture, loadModel, clamp, damp, fbm2, lerp } from '../engine/core.js';
import { World } from '../engine/world.js';
import { makeMaterial } from '../engine/materials.js';
import { Sky } from '../engine/sky.js';
import { Heightfield, terrain, Scatter, speciesLods, foliage, impostor, boxOf, particles } from '../engine/nature.js';
import { Mesher, Trail, TRAIL, birds, fir } from '../engine/flora.js';
import { Builder, moving, hotspot, smoke, flames } from '../engine/build.js';
import { Item } from '../engine/items.js';
const H = `vec2 H(vec2 p){ vec2 l = p-vec2(-14.,-62.); float d = length(l*vec2(.82,1.))+fb(p*.022,4)*15.-36.; float R = length(p);
  float h = smoothstep(0.,10.,d)*1.1 + max(d,0.)*.04 + fb(p*.028+7.,5)*3.2*smoothstep(5.,40.,d) + gn(p*.11)*.35*smoothstep(3.,14.,d); h += smoothstep(70.,520.,d)*(40.+64.*fb(p*.0042,5));
  float m = smoothstep(240.,1900.,R), rg = ridge(p*.00046+vec2(3.1,1.7),10); float v = dot(p/max(R,1.), normalize(vec2(-.22,-1.))); m *= mix(1., .30, smoothstep(.90,.985,v)*smoothstep(4600.,1500.,R)); h += m*rg*1500.*(.62+.8*gn(p*.00023+5.)) + m*fb(p*.004+3.,7)*46.;
  vec2 c = p-vec2(-58.,-98.), n = normalize(vec2(-.62,-.78)), t = vec2(-n.y,n.x); float cn = dot(c,n)+fb(p*.13,3)*2.4, ct = dot(c,t); float cw = fb(p*.031+2.,4); h += smoothstep(-1.,4.5,cn+max(abs(ct)-9.,0.)*(.35+cw*1.2))*(1.-smoothstep(26.,84.,abs(ct)+cw*46.))*(15.+cw*13.*smoothstep(5.,16.,abs(ct)))*(1.-smoothstep(50.,190.,cn));
  vec2 k = (p-vec2(36.,-52.))/vec2(7.4,5.6); h = mix(h, 1.0, exp(-pow(dot(k,k),3.))); h = mix(h, 2.4, exp(-dot(p,p)*.05)); return vec2(h, smoothstep(.7,-.7,d)); }`;
export const SNOWCAP = (k = 1, lo = 0.3, hi = 0.72) =>
  `{ float up = inverseTransformDirection(Ng, viewMatrix).y; float sn = smoothstep(${lo.toFixed(2)},${hi.toFixed(2)}, up*1.05 + (vn(vWP.xz*3.1+vWP.y)-.5)*.55 + (vn(vWP.xz*17.)-.5)*.25)*${typeof k === 'number' ? k.toFixed(2) : k}; alb = mix(alb, vec3(.80,.835,.88), sn); rgh = mix(rgh, .78, sn); metal_ *= 1.-sn; }`;
const CAP = { frag: { albedo: SNOWCAP() } };
export async function create(ctx) {
  const w = new World('snow', { near: 0.07, far: 26000, aoRadius: 0.55, aoK: 0.85, bloom: 0.05, floorY: -40, speed: 0.9, slopeLimit: 1.1 });
  w.E0 = 0.5;
  w.expo = { min: 0.08, max: 2.4, bias: 1.75 };
  w.grade = { sat: 1.12, con: 1.16, vig: 0.18, tint: [1, 1, 1.01] };
  w.ambient = [1.0, 1.05, 1.15];
  w.u.uWind.value.set(0.85, -0.5, 0.35, 0);
  w.fog([0.86, 1.02, 1.3], [1.5, 1.1, 0.7], 0.0001, 0.005, 0);
  w.sky = await Sky.create(w, 'garden', {
    rot: 1.95,
    sunE: [23, 18.6, 13.6],
    sunEl: 0.33,
    ground: [0.95, 1.0, 1.12],
    gain: 0.92,
    fogFall: '9.',
  });
  w.sunLight({ near: 18, far: 110, size: 2048, depth: 240 });
  const far = new Heightfield(w, { size: 15000, res: 1024, glsl: H }),
    hf = (w.hf = new Heightfield(w, { size: 1200, res: 1024, glsl: H, far })),
    G = (x, z) => hf.at(x, z),
    trail = (w.trail = new Trail(w, 26)),
    storm = { value: 0.25 };
  terrain(
    w,
    hf,
    {
      outdoor: 1,
      c: 'tex/snow_02_c.webp',
      n: 'tex/snow_02_n.jpg',
      tint: [0.86, 0.885, 0.925],
      s: 2.1,
      r: [0.3, 0.5],
      ns: 0,
      spec: 0.6,
      u: {
        ...trail.u,
        uStorm: storm,
        tRk: { value: texture('tex/cliff_side_c.webp', { srgb: true, owner: w }) },
        tIc: { value: texture('tex/Ice003_c.webp', { srgb: true, owner: w }) },
        tIn: { value: texture('tex/Ice003_n.jpg', { owner: w }) },
        tRn: { value: texture('tex/cliff_side_n.jpg', { owner: w }) },
        tFa: { value: texture('tex/snow_field_aerial_c.webp', { srgb: true, owner: w }) },
      },
      pars: `uniform sampler2D tRk, tIc, tIn, tFa; uniform float uStorm; ${TRAIL} float iceK, rockK, sn2; vec2 crag; uniform sampler2D tRn;`,
      frag: {
        albedo: `vec2 p = vWP.xz; vec3 Vd = normalize(cameraPosition-vWP); float D = length(cameraPosition-vWP), up = tN.y; vec3 t1 = tc.rgb/uAvg, t2 = texture2D(uCol, p.yx*.083+.3).rgb/uAvg, t3 = texture2D(tFa, p*.0045).rgb; alb = uTint*uAvg*mix(vec3(1.), t1, .5)*mix(vec3(1.), t2, .35)*mix(1., dot(t3,vec3(.42)), .22*smoothstep(20.,200.,D)); rgh = .72;
      { float steep = smoothstep(.985,.80,up)*smoothstep(2.5,9.,vWP.y); vec2 g1 = texture2D(tRn, p/470.).xy*2.-1., g2 = texture2D(tRn, (p*mat2(.8,.6,-.6,.8))/131.).xy*2.-1., g3 = texture2D(tRn, (p*mat2(.6,-.8,.8,.6))/29.).xy*2.-1.; crag = (g1*1.5*smoothstep(150.,900.,length(p)) + g2*1.0 + g3*.55*(1.-smoothstep(400.,2500.,D)))*(.10+.95*steep); vec3 nF = normalize(tN - vec3(crag.x,0.,crag.y)); rockK = smoothstep(.73,.57, nF.y + (vn(p*.35)-.5)*.10*(1.-smoothstep(80.,400.,D)))*smoothstep(1.5,5.,vWP.y); float wx = smoothstep(.35,.65, abs(tN.x)/(abs(tN.x)+abs(tN.z)+1e-3)); vec3 rA = mix(texture2D(tRk, vec2(p.x,vWP.y)*.05).rgb, texture2D(tRk, vec2(p.y,vWP.y)*.05).rgb, wx), rB = mix(texture2D(tRk, vec2(p.x,vWP.y)*.0062+.4).rgb, texture2D(tRk, vec2(p.y,vWP.y)*.0062+.4).rgb, wx); vec3 rk = mix(rA*2.1, vec3(.72,.68,.64), smoothstep(150.,900.,D)*.7)*(.45+1.1*dot(rB,vec3(.6))); rk = mix(rk, vec3(dot(rk,vec3(.33))), .72)*vec3(.96,.99,1.05); alb = mix(alb, rk*.30, rockK*.96); rgh = mix(rgh, .92, rockK); }
      float fo = smoothstep(.40,.56, fbm(p*.0062+3.)+.12*vn(p*.05))*smoothstep(430.,250.,vWP.y)*smoothstep(500.,900.,length(p))*(1.-rockK*.8); alb = mix(alb, mix(vec3(.028,.045,.042), vec3(.42,.46,.52), smoothstep(.45,.95,vn(p*.09)*.55+vn(p*.31)*.6)), fo*.92);
      iceK = hh.w*(1.-smoothstep(.02,.12,vWP.y)); float drift = smoothstep(.44,.62, fbm(p*vec2(.055,.10)+2.)*.75+fbm(p*.5)*.32 + smoothstep(.95,.55,hh.w)*.9); iceK = smoothstep(.55,.62,iceK)*(1.-drift);
      if (iceK > .001) { vec2 par = Vd.xz/max(Vd.y,.2); vec3 a = texture2D(tIc, p*.16).rgb, b = texture2D(tIc, (p-par*.10)*.23+.37).rgb, c = texture2D(tIc, (p-par*.28)*.11+.7).rgb; float cr = smoothstep(.035,.0,abs(vn(p*.21+vn(p*1.1)*.35)-.5))*.8 + smoothstep(.02,.0,abs(vn((p-par*.12)*.47+4.+vn(p*2.)*.2)-.52))*.6; vec3 ic = vec3(.012,.036,.050) + vec3(.10,.17,.20)*(dot(b,vec3(.33))*.55+dot(c,vec3(.33))*.4) ; ic += vec3(.55,.68,.74)*cr*(.35+.65*vn(p*3.)); float bub = smoothstep(.80,.86,vn((p-par*.15)*9.))*smoothstep(.5,.7,vn(p*.3)); ic += bub*.25; ic = mix(ic, vec3(.62,.68,.73), smoothstep(.5,.9,vn(p*5.)*.5+vn(p*19.)*.5)*.12); alb = mix(alb, ic, iceK); rgh = mix(rgh, .10+.22*smoothstep(.35,.8,vn(p*1.6)*.6+vn(p*11.)*.4), iceK); }
      vec2 tr = trailAt(p); alb *= 1.-.10*tr.x*(1.-iceK); sn2 = (1.-iceK)*(1.-rockK); if (D < 14.) { vec2 g = floor(p*340.); float s = h21(g); vec3 hd = normalize(vec3(h21(g+3.)-.5, .9, h21(g+7.)-.5)); float sp = step(.985,s)*pow(max(dot(hd, normalize(Vd+uSunDir)),0.),60.); emit_ += uSunE*sp*2.2*sn2*(1.-smoothstep(5.,14.,D)); }`,
        normal: `{ float f1 = 1.-smoothstep(3.,26.,D), f2 = 1.-smoothstep(20.,160.,D); vec2 q = p*mat2(.86,-.5,.5,.86); float wb = vn(q*vec2(.5,.9))*3.; vec2 e = vec2(.09,0.); float s0 = fbm(q*vec2(.9,2.4)+wb*.3), sx = fbm((q+e.xy)*vec2(.9,2.4)+wb*.3), sy = fbm((q+e.yx)*vec2(.9,2.4)+wb*.3); vec2 dr = vec2(sx-s0,sy-s0)/e.x*.075*f2; float n0 = fbm(p*6.), nx = fbm((p+vec2(.02,0.))*6.), nz = fbm((p+vec2(0.,.02))*6.); vec2 fine = vec2(nx-n0,nz-n0)/.02*.022*f1; vec2 gr = (tn.xy*2.-1.)*.35*f1; vec2 sn = dr+fine-gr; vec3 far = -vec3(crag.x,0.,crag.y);
      vec3 a = normalize(tN - vec3(sn.x,0.,sn.y)*sn2 + far + trailN(p,1.25)*sn2); vec2 ic = (texture2D(tIn, p*.16).xy*2.-1.)*.16*f1; a = normalize(mix(a, normalize(vec3(-ic.x,1.,-ic.y)), iceK)); normal = normalize((viewMatrix*vec4(a,0.)).xyz); }`,
      },
    },
    { levels: 10, step: 0.17, n: 104 }
  );
  w.ground = (x, z) => G(x, z);
  w.surface = (x, z, y) => (hf.mask(x, z) > 0.6 && y < 0.3 ? 'ice' : 'snow');
  w.footprint = (p, l) => {
    if (p.onCol || (hf.mask(p.p.x, p.p.z) > 0.55 && p.p.y < 0.1)) {
      if (Math.random() < 0.14 && !p.onCol) ctx.audio.play('glassice', p.p, w);
      return;
    }
    const s = l ? -0.09 : 0.09;
    trail.add(p.p.x + Math.cos(p.yaw) * s, p.p.z - Math.sin(p.yaw) * s, p.yaw, l);
  };
  w.updaters.push(() => trail.update(w.player));
  w.clampPlayer = p => {
    const r = Math.hypot(p.x, p.z);
    if (r > 540) {
      p.x *= 540 / r;
      p.z *= 540 / r;
    }
  };
  await w.doorway(ctx.doors.get('snow'), mat4(0, G(0, 0) + 0.03, 0, 0));
  // forest
  const R = rng(77),
    S = new Scatter(w, { cell: 26 }),
    CX = 36,
    CZ = -52,
    needles = info => (info.op ? { wind: 'leaf', flex: 0.5, foliage: 1, r: [0.4, 0.5], spec: 0.35 } : { wind: 'leaf', flex: 0.5, ...CAP }),
    spots = [];
  const free = (x, z, m) => {
    if (Math.hypot(x, z) < 5.5 + m || Math.hypot(x - CX, z - CZ) < 11 + m || hf.mask(x, z) > 0.02 || hf.slope(x, z, 2) > 0.85) return false;
    const px = clamp((x * CX + z * CZ) / (CX * CX + CZ * CZ), 0, 1);
    if (Math.hypot(x - px * CX, z - px * CZ) < 2.6 + m) return false;
    if (Math.hypot(x + 58, z + 98) < 17) return false;
    return true;
  };
  for (let i = 0; i < 40000 && spots.length < 3600; i++) {
    const a = R() * 6.283,
      r = 7 + Math.pow(R(), 0.62) * 760,
      x = Math.cos(a) * r - 6,
      z = Math.sin(a) * r - 40,
      den = fbm2(x * 0.013, z * 0.013, 3);
    if (R() > 0.62 + den * 2.4 - (r < 26 ? 0.25 : 0) + (r > 60 && r < 240 ? 0.12 : 0) || !free(x, z, 0.6)) continue;
    if (r < 220) {
      let ok = true;
      for (let k = spots.length - 1; k >= 0 && k > spots.length - 1500; k--)
        if (Math.hypot(spots[k][0] - x, spots[k][1] - z) < 2.7) {
          ok = false;
          break;
        }
      if (!ok) continue;
    }
    spots.push([x, z]);
  }
  const per = [[], [], []];
  for (const [x, z] of spots) {
    const s = R.range(0.75, 1.85) * (R() < 0.15 ? 0.55 : 1),
      k = R.int(3);
    per[k].push(mat4(x, G(x, z) - 0.12, z, R() * 6.28, s));
    if (Math.hypot(x, z + 40) < 260) w.col.cyl(x, G(x, z) + 1, z, 0.16 + 0.08 * s, 3);
  }
  const barkM = makeMaterial(w, {
      outdoor: 1,
      c: 'tex/pine_bark_c.webp',
      n: 'tex/pine_bark_n.jpg',
      tint: [0.12, 0.085, 0.062],
      s: 1,
      r: [1, 0],
      vc: 1,
      wind: 'leaf',
      flex: 0.3,
    }),
    twigM = makeMaterial(w, {
      outdoor: 1,
      c: 'models/fir_sapling_medium__twigs_c.webp',
      n: 'models/fir_sapling_medium__twigs_n.jpg',
      cut: 1,
      two: true,
      vc: 1,
      avg: [0.36, 0.4, 0.24],
      tint: [0.052, 0.085, 0.04],
      foliage: 1,
      trans: 0.45,
      r: [0.4, 0.45],
      spec: 0.4,
      wind: 'leaf',
      flex: 0.3,
      frag: {
        albedo:
          '{ float sn = smoothstep(.50,.78, vn(vWP.xz*5.1+vWP.y*3.)*.55+vn(vWP.xz*19.+vWP.y*11.)*.45+.10); alb = mix(alb, vec3(.78,.82,.88), sn*.85); }',
      },
    }),
    snowM = makeMaterial(w, {
      outdoor: 1,
      c: 'tex/snow_02_c.webp',
      n: 'tex/snow_02_n.jpg',
      tint: [0.86, 0.885, 0.925],
      s: 1.2,
      r: [0.3, 0.5],
      ns: 1.6,
      spec: 0.5,
      wind: 'leaf',
      flex: 0.3,
      foliage: 1,
      trans: 0.12,
      frag: {
        normal:
          '{ float a = fbm(vWP.xz*7.+vWP.y*5.), b = fbm(vWP.xz*7.+vWP.y*5.+vec2(.25,0.)), c = fbm(vWP.xz*7.+vWP.y*5.+vec2(0.,.25)); normal = normalize(normal - (viewMatrix*vec4(b-a,0.,c-a,0.)).xyz*2.2); }',
      },
    }),
    impX = { size: 160, trans: 0.04 };
  for (let v = 0; v < 3; v++) {
    const o = [{ h: 13 }, { h: 10.5, spread: 0.27, whorls: 21 }, { h: 15.5, spread: 0.205, whorls: 28 }][v],
      sd = 11 + v * 7,
      pr = (q, cast) => {
        const f = fir(sd, { ...o, ...q });
        return [
          { geo: f.trunk, mat: barkM },
          { geo: f.needles, mat: twigM },
          { geo: f.snow, mat: snowM },
        ];
      },
      a = pr({}),
      b = pr({ whorls: o.whorls ? o.whorls - 7 : 17, per: 7, cards: 2.4, seg: 1 }),
      bake = a.map(p => ({ geo: p.geo, mat: { alphaToCoverage: p.mat === twigM, userData: p.mat.userData } }));
    S.add(
      [
        { prims: a, dist: 17 },
        { prims: b, dist: 62 },
        { prims: [impostor(w, bake, { box: boxOf(a), ...impX })], dist: 1500, cast: false },
      ],
      per[v].map(m => m.clone().scale(V3(0.72, 0.72, 0.72))),
      { h: 15 }
    );
  }
  // rocks and the cliff behind the frozen fall
  const cap = { ...CAP },
    bs = [];
  for (let i = 0; i < 1500 && bs.length < 90; i++) {
    const x = R.range(-90, 80),
      z = R.range(-130, 50);
    if (!free(x, z, 0.2) && !(hf.mask(x, z) < 0.5 && G(x, z) < 0.8 && Math.hypot(x, z) > 9 && Math.hypot(x - CX, z - CZ) > 10)) continue;
    const s = R.range(0.4, 1.5);
    bs.push(mat4(x, G(x, z) - 0.3 * s, z, R() * 6.28, s, R.range(-0.2, 0.2)));
    w.col.cyl(x, G(x, z) + 0.2 * s, z, 0.62 * s, 0.5 * s);
  }
  S.add(await speciesLods(w, 'boulder_01', { x: cap, dists: [14, 140] }), bs, { h: 1 });
  const cn = V3(-0.622, 0, -0.783),
    ct = V3(0.783, 0, -0.622),
    fc = Math.atan2(-cn.x, -cn.z),
    at = (a, b, y = 0) => {
      const x = -58 + ct.x * a + cn.x * b,
        z = -98 + ct.z * a + cn.z * b;
      return [x, y, z];
    };
  for (const [m, a, b, y, s, dr] of [
    ['mountainside', -11.0, 0.2, -1.0, 1.55, 0.12],
    ['mountainside', 11.8, 0.4, -1.2, 1.6, -0.18],
    ['rock_face_01', -5.0, 1.2, 0, 2.3, 0.5],
    ['rock_face_01', 5.6, 1.4, 1, 2.5, -0.45],
    ['mountainside', -24.5, 6.5, -2, 1.35, 0.5],
    ['mountainside', 26, 7, -2, 1.4, -0.5],
    ['rock_face_02', -8, -4.0, 0, 1.6, 0.8],
    ['rock_face_02', 9.4, -3.4, 0, 1.8, -0.6],
    ['rock_face_01', 0, 1.0, 7.5, 2.4, 0],
    ['rock_face_01', -17.5, -0.5, 5, 2.4, 0.7],
    ['rock_face_01', 19, 1, 4, 2.6, -0.8],
    ['boulder_01', -13, -6.5, 0, 2.6, 1],
    ['boulder_01', 13.5, -6, 0, 2.2, 2.4],
  ]) {
    const p = at(a, b);
    await w.model(m, {
      m: mat4(p[0], y + Math.max(0, /rock_face_02|boulder/.test(m) ? G(p[0], p[2]) - 0.4 : 0), p[2], fc + dr, s),
      x: cap,
      key: 'cap',
    });
  }
  w.col.box(...at(0, 2.6, 6), 32, 9, 1.8, fc);
  {
    const M = new Mesher(),
      r = rng(5),
      top = 14.6,
      prof = y => -1.9 - 2.3 * Math.pow(1 - y / top, 1.35);
    for (let i = 0; i < 130; i++) {
      const a = (r() + r() - 1) * 4.3,
        layer = r(),
        hang = r() < 0.42,
        y1 = top + r.range(-0.8, 0.3) - Math.abs(a) * 0.3 - (hang ? r() * 6 : 0),
        y0 = hang ? Math.max(0.4, y1 - r.range(1.2, 6)) : -0.2,
        n = 18,
        off = -layer * 1.1,
        ph = r() * 9,
        R0 = r.range(0.16, 0.52) * (hang ? 0.55 : 1);
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const t = k / n,
          y = y1 + (y0 - y1) * t,
          q = at(
            a * (1 + 0.22 * (1 - y / top)) + Math.sin(y * 0.7 + ph) * 0.1,
            prof(clamp(y, 0, top)) + off + Math.sin(y * 1.3 + ph) * 0.09,
            y
          );
        pts.push(V3(...q));
      }
      M.tube(
        pts,
        t => R0 * (hang ? Math.pow(1 - t, 0.8) + 0.02 : 0.75 + 0.7 * t) * (1 + 0.2 * Math.sin(t * 15 + ph) * Math.sin(t * 6 + ph * 2)),
        12,
        {
          uv: 1.4,
          vs: 0.5,
          tint: [0.92 + r() * 0.1, 0.97, 1],
          bump: (an, t, L) => 1 + 0.16 * Math.sin(an * 3 + ph + L * 0.6) + 0.07 * Math.sin(an * 7 + L * 2.1),
        }
      );
    }
    for (let i = 0; i < 26; i++) {
      const a = r.range(-6, 6),
        q = at(a, -4.6 - r() * 2.2),
        S1 = new THREE.SphereGeometry(r.range(0.5, 1.3), 18, 10),
        P = S1.attributes.position,
        b = M.p.length / 3;
      for (let k = 0; k < P.count; k++) {
        const x = P.getX(k),
          y = P.getY(k),
          z = P.getZ(k),
          f = 1 + 0.16 * Math.sin(x * 5 + i) * Math.cos(z * 4 + i);
        M.v(
          q[0] + x * f,
          -0.1 + y * 0.55 * f,
          q[2] + z * f,
          S1.attributes.normal.getX(k),
          S1.attributes.normal.getY(k),
          S1.attributes.normal.getZ(k),
          S1.attributes.uv.getX(k) * 4,
          S1.attributes.uv.getY(k) * 2,
          [1, 1, 1]
        );
      }
      for (let k = 0; k < S1.index.count; k++) M.i.push(S1.index.getX(k) + b);
    }
    w.mesh(M.geo(), makeIce(w));
  }
  // the cabin
  const F = 1.36,
    C = [CX, F, CZ],
    B = new Builder(w, MATS, { seed: 3 });
  cabin(B, C, true);
  const cabinMats = B.cache;
  const lx = (x, y, z) => [C[0] + x, C[1] + y, C[2] + z];
  const lamp = { value: 1 },
    fire = { value: 1 };
  w.shelter([{ b0: [-2.94, F - 0.06, -2.68], b1: [3.66, F + 4.6, 2.68], p: lx(-0.2, 1.9, 0), c: [1.5, 0.88, 0.43], amb: 0.1, spec: 0.03 }]);
  const lc = w.u.uInC.value[0];
  for (const m of w.mats.values()) m.needsUpdate = true;
  B.build();
  await w.doorway(ctx.doors.get('cabin'), mat4(...lx(3.14, 0.005, 0), Math.PI / 2));
  for (const q of [
    [60, -190, 2.4],
    [-150, -70, 1.1],
    [118, -150, 2.7],
    [-78, 66, 0.5],
  ]) {
    const b2 = new Builder(w, MATS, { cache: cabinMats, col: false, seed: q[0] });
    b2.at(q[0], G(q[0], q[1]) + 0.2, q[1], q[2]);
    shell(b2, false);
    b2.build();
    w.col.box(q[0], G(q[0], q[1]) + 1.5, q[1], 3.3, 2.6, 2.8, q[2]);
  }
  const P = async (m, x, y, z, ry = 0, o = {}) => {
    const M = await loadModel(m),
      g = await w.model(m, { m: mat4(...lx(x, y, z), ry, o.s || 1, o.rx || 0, o.rz || 0), key: o.key || '', x: o.x });
    if (o.col !== false) {
      const mn = [9, 9, 9],
        mx = [-9, -9, -9];
      for (const p of M.variants[0].prims)
        for (let k = 0; k < 3; k++) {
          mn[k] = Math.min(mn[k], p.mn[k]);
          mx[k] = Math.max(mx[k], p.mx[k]);
        }
      const s = o.s || 1,
        cx = ((mn[0] + mx[0]) / 2) * s,
        cz = ((mn[2] + mx[2]) / 2) * s,
        q = lx(x + cx * Math.cos(ry) + cz * Math.sin(ry), y + ((mn[1] + mx[1]) / 2) * s, z - cx * Math.sin(ry) + cz * Math.cos(ry));
      w.col.box(...q, ((mx[0] - mn[0]) / 2) * s * 0.92, ((mx[1] - mn[1]) / 2) * s, ((mx[2] - mn[2]) / 2) * s * 0.92, ry);
    }
    return g;
  };
  const outC = { x: cap, key: 'cap' };
  await Promise.all([
    P('scandinavian_masonry_heater', 1.95, 0, -1.75, -0.35),
    P('wooden_table_02', -1.55, 0, -1.55, 0),
    P('painted_wooden_chair_01', -1.55, 0, -0.98, Math.PI + 0.25),
    P('painted_wooden_chair_01', -2.45, 0, -1.55, 1.7),
    P('Rockingchair_01', 0.55, 0, -1.25, 2.2),
    P('wooden_display_shelves_01', -2.72, 0, 1.45, 0),
    P('wooden_crate_02', 0.55, 0, 2.02, Math.PI / 2, { s: 0.9 }),
    P('wine_barrel_01', -3.75, -0.02, -1.45, 0, outC),
    P('painted_wooden_bench', -3.72, 0, 1.25, Math.PI / 2, { ...outC, s: 0.8 }),
    P('tree_stump_01', -2.2, -0.36, 5.2, 0, { ...outC, s: 0.8 }),
    P('hanging_picture_frame_02', 0.1, 1.55, -2.34, 0, { col: false }),
    P('wooden_lantern_01', -4.6, 0, -1.55, 0.6, { col: false }),
    P('fancy_picture_frame_01', 3.0, 1.5, 1.7, -Math.PI / 2, { col: false }),
  ]);
  // fire: open the stove door glow, crackle and chimney smoke follow it
  const fl = flames(w, lx(1.8, 0.2, -1.28), 0.22, 0.26),
    sm = smoke(w, { p: lx(1.95, 5.5, -1.75), h: 13, r1: 2.2, alpha: 0.3, col: [0.62, 0.66, 0.72] });
  const loops = (w.loops = [{ id: 'stove', type: 'fire', p: lx(1.9, 0.5, -1.6), vol: 0.5, r: 14 }]);
  hotspot(
    w,
    lx(1.95, 0.7, -1.6),
    [0.42, 0.8, 0.42],
    () => (fire.value > 0.5 ? 'Close the damper' : 'Light the stove'),
    g => {
      fire.t = fire.value > 0.5 ? 0 : 1;
      loops[0].on = !!fire.t;
      g.audio.play('metal', V3(...lx(1.9, 0.6, -1.5)), w);
    },
    { reach: 2.2 }
  );
  fire.t = lamp.t = 1;
  const lan = await new Item({ m: 'Lantern_01', p: lx(-1.25, 0.8, -1.5), label: 'Lantern', sound: 'metal' }).init(w);
  hotspot(
    w,
    lx(-3.0, 1.35, -0.78),
    [0.05, 0.09, 0.07],
    () => (lamp.t ? 'Turn the lamp down' : 'Turn the lamp up'),
    g => {
      lamp.t = lamp.t ? 0 : 1;
      g.audio.play('switch', V3(...lx(-3, 1.3, -0.7)), w);
    },
    { reach: 2.2, through: true }
  );
  let bulb;
  {
    const b = new Builder(w, {
      glow: { tint: [1, 0.8, 0.55], r: [0, 0.3], e: [9, 5.2, 2.2] },
      cord: { tint: [0.03, 0.03, 0.03], r: [0, 0.6] },
      shade: { tint: [0.09, 0.13, 0.1], r: [0, 0.35], two: true },
    });
    b.at(...C);
    b.tube(
      'cord',
      [
        [-0.2, 4.2, 0],
        [-0.2, 2.2, 0],
      ],
      0.006,
      6
    );
    b.geoAdd('shade', new THREE.CylinderGeometry(0.05, 0.19, 0.16, 28, 1, true), mat4(-0.2, 2.13, 0));
    b.geoAdd('glow', new THREE.SphereGeometry(0.045, 16, 12), mat4(-0.2, 2.08, 0));
    b.box('cord', -2.98, 1.35, -0.78, 0.03, 0.1, 0.07);
    b.build();
    bulb = b.cache.glow.userData.u.uEmit.value;
  }
  w.updaters.push((dt, t) => {
    fire.value = damp(fire.value, fire.t, 1.2, dt);
    lamp.value = damp(lamp.value, lamp.t, 9, dt);
    const k = lamp.value,
      f = fire.value * (0.85 + 0.1 * Math.sin(t * 11) + 0.07 * Math.sin(t * 17.3));
    lc.set(1.5 * k + 0.9 * f, 0.88 * k + 0.34 * f, 0.43 * k + 0.08 * f);
    bulb.set(9 * k, 5.2 * k, 2.2 * k);
    fl.value = fire.value;
    sm.value = fire.value;
  });
  await Promise.all([
    new Item({ m: 'pot_enamel_01', p: lx(-1.9, 0.8, -1.65), label: 'Enamel pot', sound: 'metal' }).init(w),
    new Item({ m: 'binoculars', p: lx(-0.1, 1.06, 2.42), ry: 0.5, label: 'Binoculars' }).init(w),
    new Item({ m: 'wooden_axe', p: lx(-2.2, 0.42, 5.2), label: 'Axe', sound: 'metal' }).init(w),
    new Item({ m: 'book_encyclopedia_set_01', p: lx(-2.72, 1.56, 1.45), ry: 1.57, label: 'Field guides' }).init(w),
    new Item({ m: 'wooden_bowl_01', p: lx(-1.45, 0.8, -1.75), label: 'Bowl' }).init(w),
    new Item({ m: 'wooden_bucket_01', p: [-6.4, 0.02, -42.2], label: 'Bucket' }).init(w),
  ]);
  // someone has been fishing
  {
    const b = new Builder(w, {
      hole: { tint: [0.004, 0.012, 0.016], r: [0, 0.03] },
      rim: { c: 'tex/Snow010A_c.webp', n: 'tex/Snow010A_n.jpg', tint: [0.8, 0.84, 0.9], s: 0.5, r: [0, 0.7] },
    });
    b.at(-7.4, 0, -43);
    b.geoAdd('hole', new THREE.CircleGeometry(0.19, 36).rotateX(-Math.PI / 2), mat4(0, 0.012, 0));
    b.sheet('rim', 40, 5, (u, v) => {
      const a = -u * 6.2832,
        r = 0.19 + v * 0.24;
      return [
        Math.cos(a) * r,
        0.012 + 0.055 * Math.sin(v * Math.PI) * (1 + 0.3 * Math.sin(a * 5) + 0.2 * Math.sin(a * 11)),
        Math.sin(a) * r,
      ];
    });
    b.build();
    await w.model('wooden_stool_01', { m: mat4(-8.2, 0, -43.3, 0.4), x: cap, key: 'cap' });
    w.col.cyl(-8.2, 0.2, -43.3, 0.2, 0.24);
    hotspot(w, [-7.4, 0.05, -43], [0.25, 0.08, 0.25], 'Look into the ice', g =>
      g.ui.say('Far below, something the size of a house turns over in its sleep.')
    );
    await new Item({ m: 'picke_dirty_01', p: [-6.9, 0.08, -43.9], label: 'Ice pick', sound: 'metal' }).init(w);
  }
  // snowballs
  const ball = new THREE.IcosahedronGeometry(0.055, 4);
  {
    const P = ball.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const k = 1 + fbm2(P.getX(i) * 40, P.getY(i) * 40 + P.getZ(i) * 30, 2) * 0.16;
      P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k);
    }
    ball.computeVertexNormals();
    const n = P.count;
    ball.setIndex(Array.from({ length: n }, (_, i) => i));
  }
  w.key = (c, g) => {
    if (c === 'KeyB' && !g.held && !g.player.onCol) {
      const it = new Item({
        m: 'ball',
        prims: [{ geo: ball, info: { name: 'snowball' }, mat: x => MB(x), mn: [-0.055, -0.055, -0.055], mx: [0.055, 0.055, 0.055] }],
        p: [g.player.p.x, g.player.p.y + 1, g.player.p.z],
        label: 'Snowball',
      });
      it.init(w).then(() => {
        g.pick(it);
        g.audio.step('snow', 1, 0);
      });
    }
  };
  // weather: the barometer in the cabin turns it
  const kill = `p.x>${(CX - 5.2).toFixed(1)} && p.x<${(CX + 3.9).toFixed(1)} && abs(p.z-(${CZ.toFixed(1)}))<3.2 && p.y<${(F + 3).toFixed(1)}`,
    fall1 = particles(w, { kill, count: 9000, range: 11, size: 0.011, fall: [0, -1.05, 0], sway: 0.34, alpha: 0.85, col: [1, 1, 1] }),
    fall2 = particles(w, { kill, count: 6000, range: 32, size: 0.026, fall: [0, -1.5, 0], sway: 0.7, alpha: 0.5, col: [1, 1, 1] }),
    S0 = [w.sun.intensity],
    f0 = w.u.uFogB.value.x;
  let st = 0.25;
  const names = ['Clear', 'Flurries', 'Snow', 'Storm'],
    lv = [0, 0.25, 0.6, 1];
  let ix = 1;
  {
    const b = new Builder(w, {
      brass: { tint: [0.62, 0.45, 0.2], m: 1, r: [0, 0.28] },
      face: { tint: [0.82, 0.8, 0.72], r: [0, 0.5] },
      ink: { tint: [0.02, 0.02, 0.02], r: [0, 0.5] },
    });
    b.at(...lx(1.0, 1.55, -2.35));
    b.geoAdd('brass', new THREE.CylinderGeometry(0.1, 0.11, 0.04, 40).rotateX(Math.PI / 2));
    b.geoAdd('face', new THREE.CircleGeometry(0.085, 40), mat4(0, 0, 0.0215));
    for (let i = 0; i < 28; i++) {
      const a = -2.2 + (i / 27) * 4.4;
      b.box('ink', Math.sin(a) * 0.073, Math.cos(a) * 0.073, 0.0222, 0.0014, i % 9 ? 0.006 : 0.012, 0.0006, { rz: -a, b: 0 });
    }
    b.build();
    const nb = new Builder(w, { ink: { tint: [0.05, 0.04, 0.04], r: [0, 0.3] } });
    nb.box('ink', 0, 0.03, 0, 0.003, 0.068, 0.0015, { b: 0 });
    const nd = nb.group();
    w.add(nd, true);
    nd.position.set(...lx(1.0, 1.55, -2.325));
    let na = 0;
    w.updaters.push(dt => {
      na = damp(na, -1.7 + 3.4 * (1 - st), 2, dt);
      nd.rotation.z = na;
    });
    hotspot(
      w,
      lx(1.0, 1.55, -2.33),
      [0.12, 0.12, 0.05],
      'Tap the barometer',
      g => {
        ix = (ix + 1) % 4;
        g.audio.play('switch', V3(...lx(1, 1.5, -2.3)), w);
        g.ui.say(names[ix]);
      },
      { reach: 2.3, through: true }
    );
  }
  w.setWeather = i => {
    ix = i;
    st = lv[i];
  };
  w.updaters.push(dt => {
    st = damp(st, lv[ix], 0.5, dt);
    storm.value = st;
    fall1.geometry.instanceCount = (9000 * Math.min(1, st * 1.05)) | 0;
    fall2.geometry.instanceCount = (6000 * Math.min(1, st * 1.05)) | 0;
    w.u.uWind.value.z = 0.15 + st * 1.5;
    w.u.uFogB.value.x = f0 * (1 + st * st * 26);
    w.sun.intensity = S0[0] * (1 - 0.82 * st * st);
    w.u.uSunE.value.copy(w.sky.sunE).multiplyScalar(1 - 0.82 * st * st);
  });
  w.updaters.push(dt => {
    if (w.eyeP) w.expo.bias = damp(w.expo.bias, inside(w.eyeP) ? 1.05 : 1.75, 2.5, dt);
  });
  const inside = e => Math.abs(e.x - CX) < 3.1 && Math.abs(e.z - CZ) < 2.6 && e.y > F;
  w.objectSurface = (x, y, z) => (Math.abs(x - CX) < 5.4 && Math.abs(z - CZ) < 3 ? 'wood' : null);
  w.aud = {
    bed: 'snow',
    level: e => (inside(e) ? 0.3 : 1) * (0.75 + st * 0.6),
    cut: e => (inside(e) ? 650 : 20000),
    room: e => (inside(e) ? [0.5, 0.2] : [1.8, 0.1]),
  };
  w.envAt = V3(-6, 3.2, -44);
  w.envRes = 128;
  birds(w, { n: 3, center: [-30, 70, -120], r: [40, 110], col: [0.05, 0.05, 0.055], size: 1.6, flap: 0.35 });
  return w;
}
const MB = x => {
  const b = new Builder(x, { s: { tint: [0.86, 0.89, 0.94], r: [0, 0.75], vc: 0, spec: 0.6 } });
  return b.mat('s');
};
const makeIce = w => {
  const b = new Builder(w, {
    ice: {
      c: 'tex/Ice002_c.webp',
      n: 'tex/Ice002_n.jpg',
      tint: [0.6, 0.7, 0.755],
      s: 4.5,
      r: [0.1, 0.12],
      ns: 0.45,
      foliage: 1,
      trans: 0.5,
      spec: 1.5,
      desat: 1,
      frag: {
        albedo: 'float vv = vn(vWP.xz*2.+vWP.y*.6); alb *= .75+.5*vv; ' + SNOWCAP(0.95, 0.55, 0.85),
        ambient: 'iblIrradiance *= 1.15;',
      },
    },
  });
  return b.mat('ice');
};
const WD = (c, tint, o = {}) => ({ c: `tex/${c}_c.webp`, n: `tex/${c}_n.jpg`, tint, s: 1.4, r: [0.8, 0.25], ns: 1.3, ...o });
const MATS = {
  log: WD('white_oak_veneer', [0.24, 0.145, 0.075], {
    ...CAP,
    s: 1.1,
    frag: {
      albedo:
        'alb *= .75+.5*vn(vec2(vU.x*9., vU.y*1.2)); { float ck = smoothstep(.52,.5,abs(vn(vec2(vU.x*13.,vU.y*.9))-.5)*9.); alb *= 1.-.45*ck*step(.45,vn(vU*.8)); }' +
        SNOWCAP('(1.-step(abs(vWP.x-36.),3.13)*step(abs(vWP.z+52.),2.62)*step(1.2,vWP.y))', 0.72, 0.96),
    },
  }),
  end: { c: 'tex/pine_bark_c.webp', n: 'tex/pine_bark_n.jpg', tint: [0.33, 0.22, 0.13], s: 1, r: [1, 0] },
  plank: WD('weathered_planks', [0.19, 0.125, 0.075]),
  floor: WD('old_wooden_floor_01', [0.26, 0.165, 0.095], { s: 1.8 }),
  ceil: WD('wood_floor_deck', [0.17, 0.115, 0.072], { s: 1.6, desat: 0.7 }),
  stone: {
    c: 'tex/stacked_stone_wall_c.webp',
    n: 'tex/stacked_stone_wall_n.jpg',
    tint: [0.22, 0.21, 0.2],
    s: 1.6,
    r: [1, 0],
    ns: 1.4,
    frag: { albedo: SNOWCAP(1, 0.5, 0.85) },
  },
  chink: { tint: [0.2, 0.185, 0.155], r: [0, 0.95] },
  snow: {
    c: 'tex/snow_02_c.webp',
    n: 'tex/snow_02_n.jpg',
    tint: [0.86, 0.885, 0.925],
    s: 1.6,
    r: [0.3, 0.5],
    ns: 0.8,
    spec: 0.6,
    outdoor: 1,
  },
  roofp: WD('weathered_planks', [0.19, 0.125, 0.075], { outdoor: 1 }),
  ice: { outdoor: 1, tint: [0.62, 0.78, 0.86], r: [0, 0.07], foliage: 1, trans: 1.6, spec: 1.6 },
  pipe: {
    c: 'tex/Metal032_c.webp',
    n: 'tex/Metal032_n.jpg',
    tint: [0.05, 0.05, 0.052],
    m: 0.8,
    r: [0.6, 0.2],
    s: 0.6,
    frag: { albedo: SNOWCAP(1, 0.7, 0.95) },
  },
  iron: { tint: [0.03, 0.03, 0.032], m: 0.7, r: [0, 0.5] },
  glass: { glass: 1, transparent: true, op: 0.05, tint: [0.9, 0.95, 0.97], r: [0, 0.03], two: true, order: 20, vc: 0 },
  pane: { tint: [0.9, 0.5, 0.2], e: [5.2, 2.7, 1.0], r: [0, 0.2] },
  wool: { c: 'tex/wool_boucle_c.webp', n: 'tex/wool_boucle_n.jpg', tint: [0.3, 0.06, 0.045], s: 0.5, r: [1, 0.05], sheen: 1, ns: 1.5 },
  linen: { c: 'tex/rough_linen_c.webp', n: 'tex/rough_linen_n.jpg', tint: [0.62, 0.58, 0.5], s: 0.5, r: [1, 0.05], sheen: 1 },
  rug: { c: 'tex/Carpet013_c.webp', n: 'tex/Carpet013_n.jpg', tint: [0.24, 0.055, 0.045], s: 1, r: [1, 0], ns: 1.5, sheen: 1 },
};
const OP = { front: [-0.52, 0.52, -0.4, 2.16], back: [-0.49, 0.49, -0.4, 2.26], s: [-0.95, 0.75, 1.02, 2.0], n: [-2.3, -0.8, 1.05, 1.95] };
function shell(B, full) {
  // logs, chinking, roof under snow
  const r = 0.135,
    pitch = 0.238,
    r2 = B.r,
    logs = (ax, fixed, a0, a1, y, h) => {
      let segs = [[a0, a1]];
      for (const o of h)
        if (y > o[2] - 0.09 && y < o[3] + 0.09)
          segs = segs.flatMap(([p, q]) =>
            q <= o[0] || p >= o[1]
              ? [[p, q]]
              : [
                  [p, o[0]],
                  [o[1], q],
                ].filter(s => s[1] - s[0] > 0.06)
          );
      for (const [p, q] of segs) {
        const k = r * (0.92 + r2() * 0.13),
          a = ax === 'x' ? [p, y, fixed] : [fixed, y, p],
          b = ax === 'x' ? [q, y, fixed] : [fixed, y, q],
          mid = [(a[0] + b[0]) / 2 + (r2() - 0.5) * 0.012, y + (r2() - 0.5) * 0.012, (a[2] + b[2]) / 2 + (r2() - 0.5) * 0.012];
        B.tube('log', [a, mid, b], k, full ? 14 : 8, { vary: 0.16, uv: 1, tint2: undefined });
      }
    };
  const X = 3.14,
    Z = 2.64,
    n = 11;
  for (let i = -1; i < n; i++) {
    const y = 0.12 + i * pitch;
    logs('x', -Z, -X - 0.32, X + 0.32, y, full ? [OP.n] : []);
    logs('x', Z, -X - 0.32, X + 0.32, y, full ? [OP.s] : []);
    const yz = y + pitch / 2;
    logs('z', -X, -Z - 0.32, Z + 0.32, yz, [OP.front]);
    logs('z', X, -Z - 0.32, Z + 0.32, yz, full ? [OP.back] : []);
  }
  const y0 = 0.12 + n * pitch,
    rise = 1.75;
  for (let i = 0; i < 7; i++) {
    const y = y0 + i * pitch,
      hw = Z * (1 - (y - y0 + 0.1) / (rise + 0.12));
    if (hw > 0.15) for (const s of [-X, X]) logs('z', s, -hw, hw, y, []);
  }
  if (B.colOn) {
    B.wall('chink', [-X, -Z], [X, -Z], -0.4, 2.7, 0.12, full ? [[OP.n[0] + X, OP.n[1] + X, OP.n[2], OP.n[3]]] : []);
    B.wall('chink', [-X, Z], [X, Z], -0.4, 2.7, 0.12, full ? [[OP.s[0] + X, OP.s[1] + X, OP.s[2], OP.s[3]]] : []);
    for (const [s, o] of [
      [-X, OP.front],
      [X, OP.back],
    ])
      B.wall('chink', [s, -Z], [s, Z], -0.4, 2.7, 0.12, [[o[0] + Z, o[1] + Z, -0.4, o[3]]]);
  } else B.box('chink', 0, 1.2, 0, X * 2 - 0.1, 3, Z * 2 - 0.1);
  const ry = y0 + rise - 0.02,
    half = Z + 0.75,
    sl = Math.atan2(rise + 0.12, Z),
    L = half / Math.cos(sl),
    xa = -X - 2.0,
    xb = X + 0.75,
    xm = (xa + xb) / 2,
    xl = xb - xa;
  for (const s of [-1, 1]) {
    const cy = ry - (Math.sin(sl) * L) / 2,
      cz = (s * Math.cos(sl) * L) / 2;
    B.box('ceil', xm, cy + 0.02, cz, xl, 0.05, L, { rx: s * sl, grain: 2, uv0: s });
    B.box('roofp', xm, cy + 0.075, cz, xl + 0.06, 0.05, L + 0.05, { rx: s * sl, uv0: 2 });
    for (const x of [xa, xb]) B.box('plank', x, cy + 0.02, cz, 0.05, 0.2, L + 0.04, { rx: s * sl });
    B.tube(
      'log',
      [
        [xa + 0.05, ry - Math.sin(sl) * L * 0.52 - 0.16, s * Math.cos(sl) * L * 0.52],
        [xb - 0.05, ry - Math.sin(sl) * L * 0.52 - 0.16, s * Math.cos(sl) * L * 0.52],
      ],
      0.09,
      10
    );
  }
  B.tube(
    'log',
    [
      [xa + 0.03, ry - 0.16, 0],
      [xb - 0.03, ry - 0.16, 0],
    ],
    0.12,
    12
  );
  const nx = full ? 90 : 36,
    nz = full ? 70 : 28;
  B.sheet('snow', nx, nz, (u, v) => {
    const x = xa - 0.1 + u * (xl + 0.2),
      z = (v * 2 - 1) * (half + 0.12),
      e =
        Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 26)), 0.5) *
        Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 30)), 0.5),
      roof = ry + 0.1 - Math.tan(sl) * Math.sqrt(z * z + 0.03);
    return [
      x,
      roof + e * (0.4 + 0.09 * fbm2(x * 0.7 + 9, z * 0.7, 3) - 0.1 * Math.exp(-((x - 1.95) ** 2 + (z + 1.75) ** 2) * 2)) - (1 - e) * 0.1,
      z,
    ];
  });
  for (const s of [-1, 1])
    for (let i = 0; i < (full ? 120 : 24); i++) {
      const x = xa + r2() * xl,
        len = 0.06 + Math.pow(r2(), 2.2) * 0.62,
        z = s * (half + 0.04 - r2() * 0.08),
        y = ry + 0.04 - Math.tan(sl) * half,
        k = 0.01 + len * 0.028;
      B.tube(
        'ice',
        [
          [x, y + 0.05, z],
          [x + 0.004, y - len * 0.5, z],
          [x, y - len, z],
        ],
        t => k * (1 - t * 0.94) * (1 + 0.16 * Math.sin(t * 26 + i)),
        full ? 7 : 4,
        { cap: false, cap0: false }
      );
    }
  B.box('stone', 0, -0.42, 0, X * 2 + 0.5, 0.62, Z * 2 + 0.5, { b: 0.03 });
  B.tube(
    'pipe',
    [
      [1.95, 2.3, -1.75],
      [1.95, 5.35, -1.75],
    ],
    0.085,
    18
  );
  B.tube(
    'pipe',
    [
      [1.95, 5.3, -1.75],
      [1.95, 5.46, -1.75],
    ],
    t => 0.16 * (1 - t) + 0.02,
    18
  );
  if (full) B.col(1.95, 4, -1.75, 0.2, 3, 0.2);
  if (!full) {
    for (const z of [-Z - 0.14, Z + 0.14]) for (const x of [-1.4, 1.2]) B.box('pane', x, 1.45, z, 0.8, 0.8, 0.03);
    B.box('plank', -X - 0.12, 1.0, 0, 0.06, 2.1, 0.95);
  }
}
function cabin(B, C) {
  B.at(...C);
  shell(B, true);
  const w = B.w,
    X = 3.14,
    Z = 2.64;
  B.box('floor', 0.25, -0.05, 0, X * 2 + 0.5, 0.1, Z * 2, { col: true, uv0: 0, b: 0 });
  // porch
  B.box('floor', -X - 1.05, -0.06, 0, 1.95, 0.09, 4.4, { col: true, uv0: 1 });
  for (let i = 0; i < 3; i++) B.box('plank', -X - 2.2 - i * 0.3, -0.17 - i * 0.13, 0, 0.34, 0.07, 1.5, { col: true, vary: 0.1 });
  for (const z of [-2.1, 2.1]) {
    B.tube(
      'log',
      [
        [-X - 1.9, -0.4, z],
        [-X - 1.9, 2.6, z],
      ],
      0.1,
      12
    );
    B.col(-X - 1.9, 1.2, z, 0.2, 3, 0.2);
    for (const y of [0.45, 0.92])
      B.tube(
        'log',
        [
          [-X - 1.9, y, z],
          [-X, y, z],
        ],
        0.05,
        9
      );
    B.col(-X - 0.95, 0.5, z, 1.9, 1.0, 0.12);
    for (const y of [0.45, 0.92])
      B.tube(
        'log',
        [
          [-X - 1.9, y, z],
          [-X - 1.9, y, z * 0.42],
        ],
        0.05,
        9
      );
    B.col(-X - 1.9, 0.5, z * 0.7, 0.12, 1.0, 1.25);
  }
  B.tube(
    'log',
    [
      [-X - 1.9, 2.62, -2.9],
      [-X - 1.9, 2.62, 2.9],
    ],
    0.11,
    12
  );
  B.sheet('snow', 12, 18, (u, v) => {
    const x = -X - 1.98 + u * 0.5,
      z = -2.1 + v * 1.1;
    return [x, -0.01 + 0.1 * Math.sin(u * 3.14) * Math.sin(v * 3.14) * (1 - u * 0.5), z];
  });
  // windows
  const win = (ax, f, o, s) => {
    const cu = (o[0] + o[1]) / 2,
      cy = (o[2] + o[3]) / 2,
      W = o[1] - o[0],
      Hh = o[3] - o[2],
      b = (m, u, y, su, sy, d, dd = 0) => B.box(m, ax ? f + dd : cu + u, cy + y, ax ? cu + u : f + dd, ax ? d : su, sy, ax ? su : d);
    for (const q of [-1, 1]) {
      b('plank', q * (W / 2 - 0.03), 0, 0.07, Hh, 0.3);
      b('plank', 0, q * (Hh / 2 - 0.03), W, 0.07, 0.3);
    }
    b('plank', 0, 0, 0.04, Hh, 0.05);
    b('plank', 0, 0.02, W, 0.035, 0.05);
    b('glass', 0, 0, W - 0.1, Hh - 0.1, 0.006);
    b('plank', 0, -Hh / 2 - 0.02, W + 0.16, 0.045, 0.42);
    B.col(ax ? f : cu, cy, ax ? cu : f, ax ? 0.1 : W, Hh, ax ? W : 0.1);
    B.sheet(
      'snow',
      24,
      6,
      (u, v) => {
        const x = cu - W / 2 + u * W,
          z = f + s * (0.12 + v * 0.12);
        return [x, o[2] + 0.005 + 0.07 * Math.sin(v * 3.1) * (0.6 + 0.4 * Math.sin(u * 7 + 1)) + 0.03 * Math.exp(-u * 8), z];
      },
      { flip: s < 0 }
    );
  };
  win(0, Z, OP.s, 1);
  win(0, -Z, OP.n, -1);
  // front door
  const o = OP.front;
  for (const q of [-1, 1]) B.box('plank', -X, 1.0, q * 0.53, 0.32, 2.36, 0.06);
  B.box('plank', -X, 2.2, 0, 0.32, 0.08, 1.12);
  const D = new Builder(w, MATS, { cache: B.cache });
  for (let i = 0; i < 6; i++) D.box('plank', 0, 1.06, -0.415 + i * 0.166, 0.045, 2.08, 0.16, { vary: 0.12 });
  for (const y of [0.35, 1.75]) D.box('plank', 0.04, y, 0, 0.035, 0.14, 0.96);
  D.box('plank', 0.04, 1.05, 0, 0.034, 0.13, 1.55, { rx: 1.0 });
  D.tube(
    'iron',
    [
      [0.09, 0.98, 0.36],
      [0.09, 1.18, 0.36],
    ],
    0.012,
    8
  );
  D.tube(
    'iron',
    [
      [-0.07, 0.98, 0.36],
      [-0.07, 1.18, 0.36],
    ],
    0.012,
    8
  );
  const g = D.group();
  moving(w, g, {
    m: mat4(C[0] - X, C[1], C[2]),
    pivot: [0, 0, -0.49],
    angle: 1.75,
    box: [
      [-0.03, 0.02, -0.49],
      [0.03, 2.1, 0.49],
    ],
    label: ['Open cabin door', 'Close cabin door'],
    snd: 'creak',
    snd2: 'doorclose',
    col: true,
    rate: 2.4,
  });
  // back room: a solid lean-to where the storage door goes
  for (let i = 0; i < 10; i++) {
    const y = 0.12 + i * 0.238;
    for (const z of [-1.1, 1.1])
      B.tube(
        'log',
        [
          [X, y, z],
          [X + 1.55, y, z],
        ],
        0.13,
        8,
        { vary: 0.15 }
      );
    B.tube(
      'log',
      [
        [X + 1.45, y + 0.12, -1.25],
        [X + 1.45, y + 0.12, 1.25],
      ],
      0.13,
      8,
      { vary: 0.15 }
    );
  }
  B.box('chink', X + 0.75, 1.25, 1.08, 1.4, 2.6, 0.06);
  B.box('chink', X + 0.75, 1.25, -1.08, 1.4, 2.6, 0.06);
  B.col(X + 1.45, 1.2, 0, 0.3, 2.6, 2.4);
  for (const z of [-1.1, 1.1]) B.col(X + 0.8, 1.2, z, 1.4, 2.6, 0.26);
  B.box('plank', X + 0.8, 2.62, 0, 1.75, 0.06, 2.6, { rz: -0.1 });
  B.sheet('snow', 24, 30, (u, v) => {
    const x = X + 0.1 + u * 1.66,
      z = (v * 2 - 1) * 1.36,
      e =
        Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 14)), 0.5) *
        Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 20)), 0.5);
    return [x, 2.7 - (x - X - 0.8) * 0.1 + e * (0.32 + 0.05 * fbm2(x, z, 2)) - (1 - e) * 0.06, z];
  });
  // firewood stacked along the south wall, and inside by the stove
  const r = B.r;
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 15 - (j % 2); i++) {
      const x = 0.95 + i * 0.145 + (j % 2) * 0.07,
        y = -0.3 + j * 0.125,
        k = 0.058 + r() * 0.014,
        z = Z + 0.42;
      B.tube(
        'end',
        [
          [x, y, z - 0.22 + r() * 0.03],
          [x, y, z + 0.23 + r() * 0.03],
        ],
        k,
        8,
        { vary: 0.25 }
      );
    }
  B.col(2.0, 0, Z + 0.42, 2.3, 0.85, 0.5);
  B.sheet('snow', 26, 8, (u, v) => {
    const x = 0.88 + u * 2.2,
      z = Z + 0.16 + v * 0.52,
      e = Math.max(0, Math.sin(v * 3.14159)) ** 0.5 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 10)), 0.5);
    return [x, 0.37 + e * (0.13 + 0.02 * Math.sin(x * 9)), z];
  });
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4 - j; i++)
      B.tube(
        'end',
        [
          [2.55 + r() * 0.03, 0.07 + j * 0.115, -0.86 + i * 0.13 + j * 0.065],
          [2.95, 0.07 + j * 0.115, -0.86 + i * 0.13 + j * 0.065],
        ],
        0.058,
        8,
        { vary: 0.25 }
      );
  // drifts against the walls
  for (const [x0, x1, z, s] of [
    [-3.3, 0.7, Z + 0.25, 1],
    [-3.3, 3.3, -Z - 0.25, -1],
  ])
    B.sheet(
      'snow',
      40,
      14,
      (u, v) => {
        const x = x0 + u * (x1 - x0),
          d = v * 1.5;
        return [
          x,
          -0.38 + (0.62 + 0.16 * Math.sin(x * 1.3)) * Math.pow(1 - v, 2.2) * Math.min(1, Math.sin(u * 3.1416) * 3),
          z + s * (d - 0.1),
        ];
      },
      { flip: s < 0 }
    );
  // bed under the north window side, rug
  const bx = 1.35,
    bz = 1.42;
  for (const x of [bx - 1.02, bx + 1.02]) {
    B.box('plank', x, 0.42, bz, 0.07, 0.84 + (x > bx ? 0.25 : 0), 1.12);
  }
  for (const z of [bz - 0.53, bz + 0.53]) B.box('plank', bx, 0.3, z, 2.0, 0.2, 0.05);
  B.col(bx, 0.3, bz, 2.1, 0.6, 1.15);
  B.box('linen', bx, 0.47, bz, 1.96, 0.2, 1.02, { b: 0.05 });
  B.sheet('wool', 60, 44, (u, v) => {
    const x = bx - 0.98 + u * 1.42,
      zz = v * 2 - 1,
      z = bz + zz * 0.6,
      side = Math.pow(Math.abs(zz), 9);
    return [
      x,
      0.6 - side * 0.27 + 0.012 * Math.sin(x * 9 + z * 4) + 0.018 * fbm2(x * 4, z * 4, 3) + 0.02 * Math.exp(-((u - 0.97) ** 2) * 900),
      z + zz * side * 0.02,
    ];
  });
  B.sheet('linen', 24, 24, (u, v) => {
    const x = u * 2 - 1,
      z = v * 2 - 1,
      e = Math.pow(Math.max(0, (1 - x ** 6) * (1 - z ** 6)), 0.5);
    return [bx + 0.72 + x * 0.2, 0.575 + e * 0.12 + 0.008 * Math.sin(x * 8 + z * 5), bz + z * 0.36];
  });
  B.sheet('rug', 30, 24, (u, v) => {
    const x = -1.2 + u * 2.5,
      z = -0.75 + v * 1.55;
    return [x, 0.012 + 0.004 * Math.sin(x * 4 + z * 3) * (u > 0.06 && u < 0.94 ? 1 : 0), z];
  });
}
