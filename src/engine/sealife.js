// Animals and corals of the reef. Every animal swims along an analytic path in the vertex shader, so a whole school costs one draw call.
import { THREE, V3, clamp, lerp, rng } from './core.js';
import { Mesher, curve } from './flora.js';
import { makeMaterial } from './materials.js';

const interp = (a, t) => {
  const x = clamp(t, 0, 1) * (a.length - 1),
    i = Math.min(a.length - 2, Math.floor(x)),
    f = x - i,
    k = f * f * (3 - 2 * f);
  return lerp(a[i], a[i + 1], k);
};
// Lofted body, unit length, nose at z=+.5. hp/wp: half height / half width along the body, yc: centre line.
export function loft(M, { hp, wp, yc = [0, 0], n = 30, sides = 18, sq = 1 }) {
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      h = interp(hp, t),
      w = interp(wp, t),
      y = interp(yc, t),
      r = [];
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      r.push([Math.sign(s) * Math.abs(s) ** sq * w, y + c * h, 0.5 - t, t, c, [1, 1, 1]]);
    }
    rows.push(r);
  }
  M.strip(rows, true);
}
// A thin fin between two edge curves. uv.y > 1.5 marks fins for the shader.
export function fin(M, lead, trail, n = 8, m = 4, flip = false, v = 2) {
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const a = lead(i / n),
      b = trail(i / n),
      r = [];
    for (let j = 0; j <= m; j++) {
      const k = j / m;
      r.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), i / n, v + k * 0.9, [1, 1, 1]]);
    }
    rows.push(r);
  }
  M.strip(rows, flip);
}
export const bez = (a, b, c) => t => [0, 1, 2].map(k => (1 - t) * (1 - t) * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k]);

export const FISH = {
  tang: {
    hp: [0.015, 0.13, 0.215, 0.235, 0.2, 0.1, 0.035, 0.03],
    wp: [0.012, 0.05, 0.068, 0.066, 0.05, 0.028, 0.012, 0.006],
    len: 0.24,
    dorsal: [0.3, 0.84, 0.075],
    anal: [0.42, 0.84, 0.06],
    tail: [0.17, 0.16, 0.05],
    pat: 'vec3 c = mix(vec3(.02,.09,.42), vec3(.015,.02,.05), smoothstep(.10,.05,abs(u.y*.24-.05-.10*sin(u.x*5.)))); c = mix(c, vec3(.75,.52,.02), smoothstep(.84,.90,u.x)); if (f) c = mix(vec3(.02,.06,.30), vec3(.75,.52,.02), step(.94,u.x));',
  },
  sergeant: {
    hp: [0.015, 0.11, 0.185, 0.195, 0.165, 0.09, 0.04, 0.035],
    wp: [0.012, 0.05, 0.065, 0.062, 0.045, 0.025, 0.012, 0.006],
    len: 0.17,
    dorsal: [0.28, 0.82, 0.07],
    anal: [0.52, 0.82, 0.06],
    tail: [0.16, 0.15, 0.08],
    pat: 'float b = smoothstep(.35,.55,sin((u.x-.12)*34.)); vec3 c = mix(mix(vec3(.62,.70,.66),vec3(.70,.62,.12),smoothstep(-.1,.9,u.y)), vec3(.02,.03,.045), b*smoothstep(-.95,-.5,u.y)); if (f) c = vec3(.10,.12,.14);',
  },
  anthias: {
    hp: [0.012, 0.085, 0.125, 0.13, 0.11, 0.07, 0.035, 0.028],
    wp: [0.01, 0.045, 0.058, 0.055, 0.042, 0.024, 0.012, 0.005],
    len: 0.11,
    dorsal: [0.26, 0.8, 0.06],
    anal: [0.52, 0.8, 0.05],
    tail: [0.24, 0.15, 0.16],
    pat: 'vec3 c = mix(vec3(.90,.24,.05), vec3(.92,.45,.30), smoothstep(.3,-.8,u.y)); c = mix(c, vec3(.55,.10,.42), smoothstep(.10,.06,abs(u.y+.1-u.x*.3))*.5); if (f) c = vec3(.85,.22,.14);',
  },
  butterfly: {
    hp: [0.012, 0.06, 0.2, 0.27, 0.25, 0.13, 0.035, 0.03],
    wp: [0.008, 0.03, 0.05, 0.052, 0.042, 0.024, 0.01, 0.005],
    len: 0.16,
    dorsal: [0.3, 0.88, 0.06],
    anal: [0.45, 0.88, 0.06],
    tail: [0.13, 0.13, 0.02],
    pat: 'vec3 c = mix(vec3(.85,.62,.04), vec3(.80,.78,.70), smoothstep(.55,.2,u.x)); c = mix(c, vec3(.015), smoothstep(.028,.018,abs(u.x-.155))); c = mix(c, vec3(.02), smoothstep(.86,.90,u.x)*step(u.x,.95)); float st = smoothstep(.75,.95,sin((u.x*.8+u.y*.22)*70.)); c = mix(c, vec3(.35,.22,.05), st*.5*step(.2,u.x)); if (f) c = vec3(.85,.60,.04);',
  },
  snapper: {
    hp: [0.015, 0.09, 0.135, 0.14, 0.125, 0.08, 0.035, 0.03],
    wp: [0.012, 0.05, 0.068, 0.066, 0.05, 0.028, 0.013, 0.006],
    len: 0.3,
    dorsal: [0.28, 0.8, 0.055],
    anal: [0.62, 0.82, 0.045],
    tail: [0.2, 0.16, 0.1],
    pat: 'vec3 c = mix(vec3(.58,.62,.62), vec3(.30,.36,.38), smoothstep(-.2,.9,u.y)); c = mix(c, vec3(.85,.66,.05), smoothstep(.16,.08,abs(u.y-.10))); if (f) c = vec3(.80,.62,.08);',
  },
  jack: {
    hp: [0.015, 0.09, 0.145, 0.15, 0.125, 0.06, 0.022, 0.022],
    wp: [0.012, 0.05, 0.064, 0.062, 0.045, 0.022, 0.01, 0.008],
    len: 0.55,
    dorsal: [0.42, 0.9, 0.05],
    anal: [0.52, 0.9, 0.05],
    tail: [0.24, 0.2, 0.17],
    pat: 'vec3 c = mix(vec3(.72,.76,.78), vec3(.22,.30,.36), smoothstep(-.1,.75,u.y)); c *= .85+.3*vn(u*vec2(60.,18.)); if (f) c = vec3(.18,.22,.25);',
  },
};
const EYE =
  'if (!f) { vec2 e = (u-vec2(.105,.34))*vec2(1.,AR); float r = length(e); c = mix(c, vec3(.55,.50,.38), smoothstep(.026,.022,r)); c = mix(c, vec3(.004), smoothstep(.017,.014,r)); c *= 1.-.45*smoothstep(.006,.0,abs(u.x-.225-.05*(1.-u.y*u.y)))*step(abs(u.y),.75); }';
export function fishGeo(S, lo) {
  const M = new Mesher();
  loft(M, { hp: S.hp, wp: S.wp, n: lo ? 13 : 22, sides: lo ? 8 : 12, sq: 0.85 });
  const top = t => interp(S.hp, t);
  const ridge = ([a, b, h], sg) =>
    fin(
      M,
      t => {
        const u = lerp(a, b, t);
        return [0, sg * (top(u) + h * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.12)) ** 0.7), 0.5 - u - 0.03 * t];
      },
      t => {
        const u = lerp(a, b, t);
        return [0, sg * top(u) * 0.82, 0.5 - u];
      },
      12,
      2
    );
  ridge(S.dorsal, 1);
  ridge(S.anal, -1);
  const [tl, th, fork] = S.tail;
  for (const s of [-1, 1])
    fin(
      M,
      bez([0, s * 0.02, -0.46], [0, s * th * 0.75, -0.52], [0, s * th, -0.5 - tl]),
      bez([0, 0, -0.47], [0, s * 0.02, -0.5 - tl + fork], [0, s * th * 0.85, -0.5 - tl * 0.98]),
      8,
      3
    );
  for (const s of [-1, 1])
    fin(
      M,
      bez([s * 0.05, -0.02, 0.24], [s * 0.12, -0.02, 0.2], [s * 0.15, -0.06, 0.1]),
      bez([s * 0.05, -0.06, 0.22], [s * 0.08, -0.1, 0.16], [s * 0.12, -0.09, 0.07]),
      5,
      2
    );
  return M.geo();
}
const PATH = `uniform vec4 uPC, uPR; uniform vec4 uPS; attribute vec4 aB; vec3 path_(float a){ return uPC.xyz + vec3(cos(a)*uPR.x + cos(a*3.+uPC.w)*uPR.x*.12, sin(a*2.+uPC.w)*uPR.y, sin(a)*uPR.z + sin(a*2.+1.3)*uPR.z*.16); }`; // uPS: speed rad/s, along-spread, width, height
export function swimmer(
  world,
  geo,
  {
    n = 1,
    c = [0, 6, -20],
    r = [16, 2, 10],
    ph = 0,
    speed = 0.5,
    spread = [0.2, 2, 1.2],
    size = 1,
    beat = 9,
    amp = 0.1,
    vary = 0.5,
    bend = 'x',
    deform = '',
    mat = {},
    frag,
    cast = false,
    wob = 0.25,
  }
) {
  const g = new THREE.InstancedBufferGeometry();
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(geo.index);
  const R = rng(n * 31 + Math.round(ph * 100) + 5),
    a = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) a[i] = R();
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const u = {
    uPC: { value: new THREE.Vector4(...c, ph) },
    uPR: { value: new THREE.Vector4(...r, 0) },
    uPS: { value: new THREE.Vector4(speed / Math.max(r[0], r[2]), ...spread) },
    uSz: { value: size },
    uGo: { value: 0 },
  };
  const m = makeMaterial(world, {
    two: true,
    tint: [1, 1, 1],
    r: [0, 0.42],
    foliage: 1,
    trans: 0.25,
    u,
    frag,
    ...mat,
    vpars: PATH + ' uniform float uSz, uGo; varying float vTop;',
    pars: 'varying float vTop;' + (mat.pars || ''),
    vert: `{ float a = uTime*uPS.x + uGo + ${ph.toFixed(3)} - aB.x*uPS.y; vec3 P = path_(a), d = normalize(path_(a+.02*sign(uPS.x+1e-6))-P), s = normalize(cross(vec3(0.,1.,0.),d)), u = cross(d,s); vec3 d3 = normalize(path_(a+.12*sign(uPS.x+1e-6))-P); float bank = clamp(dot(d3,s)*1.4,-.6,.6); vec3 s1 = s*cos(bank)-u*sin(bank); u = u*cos(bank)+s*sin(bank); s = s1; float tt = uTime + aB.w*50.; P += s*((aB.y-.5)*uPS.z + sin(tt*.7+aB.x*30.)*${wob.toFixed(2)}) + vec3(0.,1.,0.)*((aB.z-.5)*uPS.w + sin(tt*.53+aB.y*30.)*${(wob * 0.6).toFixed(2)}); float sz = uSz*(1.-${(vary / 2).toFixed(2)}+${vary.toFixed(2)}*aB.w); vec3 q = position, nn0 = normal; float k = clamp(.5-position.z,0.,1.4); float w_ = uTime*${beat.toFixed(2)}*(.85+.3*aB.w)+aB.x*60.; vTop = normal.y; ${deform || `q.${bend} += sin(w_-k*3.6)*${amp.toFixed(3)}*k*k; { float sl = cos(w_-k*3.6)*${(amp * 2).toFixed(3)}*k; nn0 = normalize(nn0+vec3(${bend === 'x' ? '0.,0.,nn0.x*sl' : '0.,0.,nn0.y*sl'})); }`} q *= sz; wpos = vec4(P+s*q.x+u*q.y+d*q.z,1.); vec3 nn = nn0.x*s+nn0.y*u+nn0.z*d; vNormal = normalize((viewMatrix*vec4(nn,0.)).xyz); vRnd = aB.w; }`,
  });
  const x = world.mesh(g, m, { cast, cull: false });
  x.userData.u = u;
  return x;
}
export function school(world, kind, o) {
  const S = FISH[kind],
    ar = (S.hp[1] * 1).toFixed(3);
  return swimmer(world, fishGeo(S, o.n > 60), {
    size: S.len,
    spread: [0.35, 2.2, 1.4],
    ...o,
    mat: { spec: 1.6, r: [0, 0.3], ...o.mat },
    frag: {
      albedo: `{ vec2 u = vU; bool f = u.y > 1.5; ${S.pat} ${EYE.replace('AR', ar)} float sc = vn(u*vec2(150.,22.)); c *= .82+.36*sc; if (f) c *= .75+.5*step(.5,fract(u.x*26.)); alb = c; rgh = f ? .6 : .26+.2*sc; }`,
    },
  });
}
export function shark(world, o) {
  const M = new Mesher();
  loft(M, {
    hp: [0.006, 0.045, 0.078, 0.092, 0.088, 0.07, 0.045, 0.024, 0.018],
    wp: [0.008, 0.052, 0.078, 0.086, 0.078, 0.056, 0.034, 0.017, 0.011],
    yc: [0, 0.002, 0.004, 0, 0, 0.004, 0.008, 0.012, 0.014],
    n: 36,
    sides: 20,
  });
  fin(M, bez([0, 0.085, 0.08], [0, 0.17, 0.0], [0, 0.2, -0.045]), bez([0, 0.075, -0.05], [0, 0.1, -0.05], [0, 0.185, -0.07]), 8, 4);
  fin(M, bez([0, 0.04, -0.27], [0, 0.07, -0.3], [0, 0.072, -0.32]), bez([0, 0.04, -0.32], [0, 0.045, -0.32], [0, 0.066, -0.335]), 4, 2);
  fin(M, bez([0, 0.02, -0.46], [0, 0.1, -0.52], [0, 0.21, -0.62]), bez([0, 0.005, -0.49], [0, 0.05, -0.535], [0, 0.195, -0.63]), 8, 4);
  fin(
    M,
    bez([0, 0.005, -0.46], [0, -0.05, -0.5], [0, -0.095, -0.535]),
    bez([0, 0.008, -0.5], [0, -0.03, -0.52], [0, -0.088, -0.545]),
    6,
    3
  );
  for (const s of [-1, 1]) {
    fin(
      M,
      bez([s * 0.07, -0.045, 0.22], [s * 0.17, -0.06, 0.12], [s * 0.235, -0.085, 0.0]),
      bez([s * 0.065, -0.05, 0.1], [s * 0.12, -0.065, 0.055], [s * 0.222, -0.085, -0.02]),
      8,
      4
    );
    fin(
      M,
      bez([s * 0.04, -0.055, -0.16], [s * 0.07, -0.075, -0.2], [s * 0.085, -0.085, -0.23]),
      bez([s * 0.035, -0.055, -0.22], [s * 0.055, -0.07, -0.23], [s * 0.08, -0.085, -0.24]),
      4,
      2
    );
  }
  return swimmer(world, M.geo(), {
    size: 3.1,
    beat: 2.6,
    amp: 0.1,
    speed: 1.1,
    spread: [5, 6, 2],
    vary: 0.3,
    wob: 0.1,
    ...o,
    frag: {
      albedo: `{ vec2 u = vU; bool f = u.y > 1.5; float t = smoothstep(-.12,.10,(f ? vTop*.4 : u.y)+.10*(vn(u*vec2(26.,5.))-.5)); vec3 c = mix(vec3(.50,.52,.50), vec3(.085,.105,.115), t); c *= .86+.28*vn(u*vec2(90.,30.)); if (!f) { for (int i=0;i<5;i++) c *= 1.-.65*smoothstep(.0035,.0,abs(u.x-.235-float(i)*.017))*step(abs(u.y+.05),.42); vec2 e = (u-vec2(.085,.12))*vec2(1.,.06); c = mix(c, vec3(.003), smoothstep(.009,.006,length(e))); c = mix(c, vec3(.02), smoothstep(.010,.004,abs(u.x-.10-.05*u.y*u.y))*step(u.y,-.55)); } else c *= mix(1.,.55,smoothstep(.75,1.,u.x)); alb = c; rgh = .48; }`,
    },
  });
}
export function manta(world, o) {
  const M = new Mesher(),
    rows = [],
    N = 36,
    K = 14;
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * 2 - 1,
      ax = Math.abs(x),
      lead = 0.3 - 0.42 * ax ** 1.5 + 0.05 * Math.cos(Math.min(ax, 0.3) * 10),
      trail = -0.3 + 0.2 * Math.sin(Math.min(1, ax * 1.15) * Math.PI * 0.62) - 0.12 * ax ** 3,
      th = 0.085 * Math.max(0, 1 - ax * 1.02) ** 1.25 + 0.003,
      r = [];
    for (let j = 0; j <= K * 2; j++) {
      const top = j <= K,
        k = top ? j / K : 2 - j / K,
        z = lerp(lead, Math.min(trail, lead - 0.004), k),
        y = Math.sin(Math.PI * Math.min(1, k * 0.98 + 0.01)) ** 0.7 * th * (top ? 1 : -0.75);
      r.push([x * 0.55, y, z, x, top ? k : k - 2, [1, 1, 1]]);
    }
    rows.push(r);
  }
  M.strip(rows, false);
  M.tube(
    curve(t => V3(0, 0.01, -0.28 - t * 0.85), 10),
    t => 0.01 * (1 - t) + 0.001,
    6,
    { tint: [0.2, 0.2, 0.2] }
  );
  for (const s of [-1, 1])
    M.strip(
      [0, 0.33, 0.66, 1].map(t => [
        [s * (0.095 + 0.01 * Math.sin(t * 3)), 0.015, 0.33 + t * 0.11, 0, 0.1, [1, 1, 1]],
        [s * (0.105 + 0.01 * Math.sin(t * 3)), -0.03 * (1 - t * 0.5), 0.33 + t * 0.11, 0, 0.1, [1, 1, 1]],
      ])
    );
  return swimmer(world, M.geo(), {
    size: 3.6,
    speed: 1.0,
    spread: [2.4, 6, 3],
    vary: 0.3,
    wob: 0.2,
    ...o,
    deform:
      'float ax = abs(q.x)/.55; float w2 = uTime*1.35+aB.x*60.; float fl = sin(w2-ax*1.5+q.z*1.2); q.y += fl*ax*ax*.24+.02*ax; q.x *= 1.-.10*ax*ax*fl*fl; nn0 = normalize(nn0-vec3(sign(q.x)*cos(w2-ax*1.5)*0.+sign(q.x)*fl*ax*.7*sign(nn0.y),0.,0.));',
    frag: {
      albedo: `{ vec2 u = vU; float top = step(0.,u.y); float ax = abs(u.x); float n = fbm(vec2(ax*7.,u.y*5.)+3.); vec3 c = mix(vec3(.60,.62,.60), vec3(.022,.026,.030), top); if (top > .5) { float sh = smoothstep(.10,.0,abs(u.y-.16-ax*.5+.05*n)-.04)*smoothstep(.05,.14,ax)*smoothstep(.62,.35,ax); c = mix(c, vec3(.48,.50,.50), sh*.85); } else { c = mix(c, vec3(.03), smoothstep(.56,.72,n+ax*.28)); c = mix(c, vec3(.05), smoothstep(.62,.95,ax)); for (int i=0;i<5;i++) c *= 1.-.7*smoothstep(.008,.0,abs(u.y+1.72+float(i)*-.055))*step(ax,.14)*step(.04,ax); } alb = c*(.85+.3*vn(u*70.)); rgh = .45; }`,
    },
  });
}
export function turtle(world, o) {
  const M = new Mesher(),
    shell = (sg, h) => {
      const rows = [];
      for (let i = 0; i <= 14; i++) {
        const p = i / 14,
          r = [];
        for (let j = 0; j <= 24; j++) {
          const a = (j / 24) * 6.2832,
            e = Math.sin((p * Math.PI) / 2),
            z = Math.cos(a) * e,
            x = Math.sin(a) * e * (0.86 + 0.1 * Math.cos(a));
          r.push([x * 0.36, sg * h * Math.cos((p * Math.PI) / 2) ** 0.8, z * 0.42 - 0.02, x, z + (sg > 0 ? 0 : 10), [1, 1, 1]]);
        }
        rows.push(r);
      }
      M.strip(rows, sg < 0);
    };
  shell(1, 0.15);
  shell(-1, 0.06);
  M.tube(
    curve(t => V3(0, 0.02 + 0.03 * Math.sin(t * 2), 0.36 + t * 0.2), 8),
    t => 0.045 + 0.03 * Math.sin(t * 3.1) - 0.02 * t * t,
    12,
    { tint: [0.7, 0.75, 0.6], uv: 20 }
  );
  const flip = (s, f) => {
    const L = f ? 0.46 : 0.22,
      z0 = f ? 0.26 : -0.32,
      sw = f ? -0.3 : -0.14,
      rows = [];
    for (let i = 0; i <= 9; i++) {
      const t = i / 9,
        c = (f ? 0.085 : 0.07) * (1 - t * 0.72),
        x = s * ((f ? 0.24 : 0.2) + t * L),
        z = z0 + (f ? 0.06 * Math.sin(t * 3) : 0) + sw * t * t;
      rows.push([
        [x, 0.0, z + c, 30 + t * 3, 0, [1, 1, 1]],
        [x, 0.018 * (1 - t), z, 30 + t * 3, 0.5, [1, 1, 1]],
        [x, 0, z - c, 30 + t * 3, 1, [1, 1, 1]],
      ]);
    }
    M.strip(rows, s < 0);
  };
  for (const s of [-1, 1]) {
    flip(s, 1);
    flip(s, 0);
  }
  return swimmer(world, M.geo(), {
    size: 1.15,
    speed: 0.5,
    spread: [3, 7, 3],
    vary: 0.2,
    wob: 0.1,
    ...o,
    deform:
      'float ax = max(0.,abs(q.x)-.24)*step(.0,q.z+.12)+max(0.,abs(q.x)-.20)*step(q.z,-.12)*.6; float w2 = uTime*1.7+aB.x*60.; q.y += sin(w2)*ax*.85; q.z += cos(w2)*ax*.42;',
    frag: {
      albedo: `{ vec2 u = vU; vec3 c; if (u.x > 15. || u.x < -5.) { vec2 q = u*vec2(9.,9.); vec2 i = floor(q), f = fract(q); float d = 9.; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 g = vec2(x,y); d = min(d, length(g+h22(i+g)-f)); } c = mix(vec3(.055,.045,.025), vec3(.42,.36,.20), smoothstep(.35,.75,d)); } else if (u.y > 5.) c = vec3(.52,.44,.24)*(.8+.4*vn(u*9.)); else { vec2 q = vec2(u.x*2.6, u.y*2.4); vec2 i = floor(q), f = fract(q); float d1 = 9., d2 = 9.; vec2 id; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 g = vec2(x,y); vec2 o = g+.5+(h22(i+g)-.5)*.35-f; float d = dot(o,o); if (d < d1) { d2 = d1; d1 = d; id = i+g; } else d2 = min(d2,d); } float e = sqrt(d2)-sqrt(d1); vec2 v = u*13.; c = mix(vec3(.10,.062,.024), vec3(.26,.17,.06), vn(v+h21(id)*9.)); c = mix(vec3(.38,.31,.16), c, smoothstep(.02,.09,e)); c *= .7+.5*fbm(u*4.); c = mix(c, vec3(.10,.13,.05), smoothstep(.5,.75,fbm(u*3.+7.))*.6); } alb = c; rgh = .5; }`,
    },
  });
}
export function whale(world, o) {
  const M = new Mesher();
  loft(M, {
    hp: [0.02, 0.062, 0.092, 0.108, 0.104, 0.08, 0.05, 0.026, 0.016],
    wp: [0.03, 0.07, 0.095, 0.104, 0.096, 0.07, 0.04, 0.02, 0.01],
    yc: [-0.01, -0.006, 0, 0, 0.004, 0.012, 0.02, 0.024, 0.026],
    n: 40,
    sides: 26,
  });
  for (const s of [-1, 1]) {
    fin(
      M,
      bez([s * 0.085, -0.04, 0.24], [s * 0.2, -0.1, 0.18], [s * 0.34, -0.14, -0.02]),
      bez([s * 0.08, -0.05, 0.17], [s * 0.18, -0.11, 0.1], [s * 0.325, -0.14, -0.045]),
      14,
      4
    );
    fin(
      M,
      bez([s * 0.008, 0.026, -0.44], [s * 0.09, 0.03, -0.47], [s * 0.175, 0.03, -0.565]),
      bez([0, 0.026, -0.49], [s * 0.05, 0.028, -0.515], [s * 0.165, 0.03, -0.578]),
      10,
      4
    );
  }
  fin(M, bez([0, 0.085, -0.1], [0, 0.12, -0.15], [0, 0.125, -0.18]), bez([0, 0.08, -0.2], [0, 0.085, -0.2], [0, 0.118, -0.19]), 5, 2);
  return swimmer(world, M.geo(), {
    size: 13,
    speed: 1.6,
    spread: [0, 0, 0],
    vary: 0,
    wob: 0,
    beat: 0.9,
    amp: 0.1,
    bend: 'y',
    ...o,
    frag: {
      albedo: `{ vec2 u = vU; bool f = u.y > 1.5; vec3 c = vec3(.028,.036,.042)*(.8+.5*fbm(u*vec2(22.,7.))); if (!f) { float g = smoothstep(.55,.85,sin(u.y*70.))*step(u.y,-.12)*smoothstep(.56,.46,u.x)*step(.03,u.x); c = mix(c, vec3(.34,.36,.35), smoothstep(-.35,-.8,u.y+.35*(fbm(u*vec2(14.,4.))-.5))*.8); c *= 1.-.6*g; vec2 e = (u-vec2(.165,-.02))*vec2(1.,.12); c = mix(c, vec3(.002), smoothstep(.0055,.004,length(e))); c = mix(c, vec3(.10), smoothstep(.004,.0,abs(u.x*.55+u.y*.10-.075))*step(u.x,.17)*.4); float kn = smoothstep(.80,.9,vn(u*vec2(60.,13.)))*step(u.x,.17); c += kn*.05; } else c = mix(c, vec3(.42,.44,.43), smoothstep(.45,.65,fbm(u*vec2(6.,3.))+.25*step(0.,-vTop))*.8); c = mix(c, vec3(.40,.38,.34), smoothstep(.83,.88,vn(u*vec2(120.,34.)))*.6); alb = c; rgh = .5; }`,
    },
  });
}
export function jellies(world, { n = 18, c = [0, 7, -20], r = [14, 5, 12], size = 0.35, col = [0.85, 0.72, 0.95] } = {}) {
  const M = new Mesher(),
    rows = [];
  for (let i = 0; i <= 12; i++) {
    const p = i / 12,
      a = p * 1.75,
      R = Math.sin(a),
      y = Math.cos(a) * 0.72,
      q = [];
    for (let j = 0; j <= 28; j++) {
      const t = (j / 28) * 6.2832,
        k = 1 + 0.03 * p * p * Math.cos(t * 14);
      q.push([Math.cos(t) * R * k, y, Math.sin(t) * R * k, j / 28, p, [1, 1, 1]]);
    }
    rows.push(q);
  }
  M.strip(rows);
  const R = rng(9);
  for (let i = 0; i < 26; i++) {
    const t = (i / 26) * 6.2832,
      l = 1.6 + R() * 1.6,
      a = [],
      w = 0.012;
    for (let k = 0; k <= 12; k++) {
      const s = k / 12,
        x = Math.cos(t) * 0.96,
        z = Math.sin(t) * 0.96;
      a.push([
        [x - Math.sin(t) * w, -0.13 - s * l, z + Math.cos(t) * w, 0.5, 1 + s, [1, 1, 1]],
        [x + Math.sin(t) * w, -0.13 - s * l, z - Math.cos(t) * w, 0.5, 1 + s, [1, 1, 1]],
      ]);
    }
    M.strip(a);
  }
  for (let i = 0; i < 5; i++) {
    const t = (i / 5) * 6.2832,
      a = [];
    for (let k = 0; k <= 14; k++) {
      const s = k / 14,
        x = Math.cos(t) * 0.22,
        z = Math.sin(t) * 0.22,
        w = 0.16 * (1 - s) * (1 + 0.35 * Math.sin(k * 2.1 + i)) + 0.01;
      a.push([
        [x - w, 0.1 - s * 1.7, z, 0, 1 + s, [1, 1, 1]],
        [x + w, 0.1 - s * 1.7, z + w * 0.4, 1, 1 + s, [1, 1, 1]],
      ]);
    }
    M.strip(a);
  }
  const b = M.geo(),
    g = new THREE.InstancedBufferGeometry();
  for (const k in b.attributes) g.setAttribute(k, b.attributes[k]);
  g.setIndex(b.index);
  const a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = R();
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...world.u, uC: { value: V3(...col) } },
    vertexShader: `attribute vec4 aB; uniform float uTime; varying vec3 vN, vV; varying vec2 q; varying float vL; void main(){ float t = uTime*(.7+.3*aB.w)*2.2+aB.x*40.; float pu = sin(t); vec3 p = position; float dn = max(0.,-p.y); float bell = step(uv.y,1.); float rim = uv.y*uv.y; p.xz *= mix(1., 1.-.20*pu*rim, bell); p.y *= mix(1., 1.+.14*pu, bell); if (bell < .5) { p.xz *= 1.-.18*pu; p.x += sin(t-dn*2.6+uv.x*9.)*.10*dn; p.z += cos(t*.8-dn*2.1+uv.x*7.)*.10*dn; } vec3 c = vec3(${c.join(',')})+(aB.xyz-.5)*2.*vec3(${r.join(',')}); c += vec3(sin(uTime*.05+aB.y*9.)*2.5, sin(uTime*.11+aB.x*9.)*1.5+pu*.05, cos(uTime*.043+aB.z*9.)*2.5); float tl = .25*sin(uTime*.2+aB.x*7.); p.xy = mat2(cos(tl),sin(tl),-sin(tl),cos(tl))*p.xy; vec3 w = c+p*${size.toFixed(2)}*(.5+aB.w); vN = normal; vV = cameraPosition-w; vL = length(vV); q = uv; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader:
      'varying vec3 vN, vV; varying vec2 q; varying float vL; uniform vec3 uC, uSunE, uFogC; uniform vec3 uFogB; uniform float uPre; void main(){ float f = 1.-abs(dot(normalize(vN),normalize(vV))); float b = step(q.y,1.); float rad = .5+.5*cos(q.x*6.2832*16.); float a = mix(.16*(2.-q.y), .07+.42*f*f+.10*pow(rad,6.)*q.y+.35*smoothstep(.9,1.,q.y), b); float cl = b*smoothstep(.20,.12,abs(q.y-.26))*pow(abs(cos(q.x*6.2832*2.)),2.)*.35; a += cl; a *= exp(-vL*uFogB.x*1.1); gl_FragColor = vec4(uC*(uSunE*.10+uFogC*1.2)*a*1.7*uPre, a*.55); }',
  });
  const x = new THREE.Mesh(g, m);
  x.frustumCulled = false;
  x.renderOrder = 24;
  x.matrixAutoUpdate = false;
  world.scene.add(x);
  return x;
}
// Sun shafts: broad soft sheets that hang from the surface and shimmer with it.
export function shafts(world, { n = 26, top = 26, h = 34, range = 46, k = 0.1, col = [0.55, 0.95, 1] } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const R = rng(77),
    a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = R();
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { ...world.u },
    vertexShader: `attribute vec4 aB; uniform float uTime; uniform vec3 uSunDir; varying vec2 q; varying vec3 wp; varying float s, vD; void main(){ vec2 R = vec2(${range.toFixed(1)}); vec2 c = mod((aB.xy-.5)*2.*R - cameraPosition.xz + R, 2.*R) - R + cameraPosition.xz; vec3 up = uSunDir/uSunDir.y; vec3 o = vec3(c.x, ${top.toFixed(1)}, c.y) - up*${h.toFixed(1)}*(1.-position.y); vec3 v = normalize(vec3(c.x,cameraPosition.y,c.y)-cameraPosition), sd = normalize(cross(normalize(up),v)); float w = (1.1+2.6*aB.z)*(1.3-.3*position.y); vec3 p = o+sd*position.x*w; wp = p; q = position.xy; s = aB.w; vD = length(c-cameraPosition.xz); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec2 q; varying vec3 wp; varying float s, vD; uniform float uTime, uPre; uniform vec3 uSunE; ${world.fogPars || ''} float h(float n){ return fract(sin(n*91.7)*4373.5); } float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f); } void main(){ ${world.fogPars ? 'for (int i=0;i<4;i++) if (all(greaterThan(wp,uDry0[i]))&&all(lessThan(wp,uDry1[i]))) discard;' : ''} float e = 1.-q.x*q.x; float r = n1(q.x*4.+s*40.+uTime*.35)*n1(q.x*9.-uTime*.5+s*17.)*2.2; float a = e*e*r*(.35+.65*n1(uTime*.4+s*50.))*smoothstep(0.,.55,q.y)*smoothstep(1.,.8,q.y)*smoothstep(3.,12.,vD)*smoothstep(${range.toFixed(1)},${(range * 0.6).toFixed(1)},vD); gl_FragColor = vec4(vec3(${col.join(',')})*uSunE*a*${k.toFixed(3)}*uPre, 1.); }`,
  });
  const x = new THREE.Mesh(g, m);
  x.frustumCulled = false;
  x.renderOrder = 23;
  x.matrixAutoUpdate = false;
  world.scene.add(x);
  return x;
}
// Rising bubbles in a column; returns an intensity uniform.
export function bubbles(world, { p, n = 60, h = 20, r = 0.3, size = 0.03, speed = 0.16 }) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const R = rng(n + 3),
    a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = R();
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const uK = { value: 1 };
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...world.u, uK },
    vertexShader: `attribute vec4 aB; uniform float uTime, uK; varying vec2 q; varying float vA; void main(){ float k = fract(aB.x+uTime*${speed.toFixed(3)}*(.7+.6*aB.y)); vec3 c = vec3(${p.map(v => v.toFixed(2)).join(',')}); c.y += k*${h.toFixed(1)}; float s = ${size.toFixed(3)}*(.4+1.6*aB.z*aB.z)*(1.+k*1.4); c.xz += vec2(sin(aB.w*6.28+k*14.+uTime),cos(aB.w*6.28+k*11.+uTime*1.3))*${r.toFixed(2)}*(aB.y+k); vec4 v = viewMatrix*vec4(c,1.); v.xy += position.xy*s*vec2(1.12,.92); q = position.xy; vA = smoothstep(0.,.02,k)*smoothstep(1.,.9,k)*step(aB.w,uK)*exp(v.z*.05); gl_Position = projectionMatrix*v; }`,
    fragmentShader:
      'varying vec2 q; varying float vA; uniform vec3 uSunE, uFogC; uniform float uPre; void main(){ float r = length(q); if (r > 1.) discard; float rim = smoothstep(.55,.98,r)*smoothstep(1.,.96,r); float hl = smoothstep(.28,.0,length(q-vec2(-.35,.42)))+.4*smoothstep(.2,.0,length(q-vec2(.3,-.45))); gl_FragColor = vec4((uSunE*.16+uFogC*2.)*uPre*(.35+hl*2.2+rim), (rim*.65+hl*.8+.05)*vA); }',
  });
  const x = new THREE.Mesh(g, m);
  x.frustumCulled = false;
  x.renderOrder = 25;
  x.matrixAutoUpdate = false;
  world.scene.add(x);
  return uK;
}

// ---- corals -------------------------------------------------------------------------------------------------------
export const CORAL = {
  staghorn(seed, q = 0) {
    const r = rng(seed),
      M = new Mesher();
    const grow = (p, d, L, R, lv) => {
      const e = p.clone().addScaledVector(d, L),
        m = p
          .clone()
          .lerp(e, 0.5)
          .add(V3(r.range(-0.03, 0.03), 0, r.range(-0.03, 0.03))),
        c = new THREE.CatmullRomCurve3([p, m, e]);
      if (!q || lv < 3)
        M.tube(
          q ? ([p, m, e].slice(lv > 1 ? 1 : 0).length < 3 ? [p, e] : [p, m, e]) : c.getPoints(3),
          t => R * (q && lv === 2 ? 1.25 : 1) * (1 - 0.42 * t),
          q ? 4 : 5,
          { uv: 20, tint: lv > 2 || (q && lv > 1) ? [1.0, 0.97, 0.9] : [0.78, 0.72, 0.66], cap: !q }
        );
      if (lv > 2) return;
      const n = lv === 0 ? 4 : 2 + (r() < 0.6);
      for (let i = 0; i < n; i++) {
        const q = V3(r.range(-1, 1), r.range(0.1, 0.9), r.range(-1, 1)).normalize(),
          k = lv === 0 ? 0.4 + i * 0.2 : i ? r.range(0.55, 0.95) : 1;
        grow(
          p.clone().lerp(e, k),
          d.clone().multiplyScalar(0.75).add(q.multiplyScalar(0.75)).normalize(),
          L * r.range(0.62, 0.82),
          R * 0.66,
          lv + 1
        );
      }
    };
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + r(),
        k = i ? 0.9 : 0.1;
      grow(
        V3(Math.cos(a) * 0.1 * k, -0.05, Math.sin(a) * 0.1 * k),
        V3(Math.cos(a) * k, r.range(0.8, 1.3), Math.sin(a) * k).normalize(),
        0.24,
        0.034,
        0
      );
    }
    return M.geo();
  },
  table(seed, q0 = 0) {
    const r = rng(seed),
      M = new Mesher();
    for (let q = 0; q < 2; q++) {
      const R0 = q ? 0.55 : 0.9,
        y0 = q ? 0.3 : 0.52,
        ox = q ? 0.55 : 0,
        ph = r() * 9;
      M.tube(
        curve(t => V3(ox * (0.3 + 0.7 * t), -0.1 + t * y0, 0.1 * q), 6),
        t => 0.13 - 0.05 * t + 0.14 * t ** 4,
        10,
        { uv: 4, tint: [0.6, 0.56, 0.52] }
      );
      const edge = a => R0 * (1 + 0.1 * Math.sin(a * 3 + ph) + 0.06 * Math.sin(a * 7 + ph) + 0.03 * Math.sin(a * 17));
      for (const s of [1, -1]) {
        const rows = [];
        for (let i = 0; i <= 9; i++) {
          const k = i / 9,
            row = [];
          for (let j = 0; j <= 48; j++) {
            const a = (j / 48) * 6.2832,
              e = edge(a) * k;
            row.push([
              ox + Math.cos(a) * e,
              y0 + 0.1 * k * k + (s > 0 ? 0.02 : -0.035 * (1 - k)) + 0.015 * Math.sin(a * 9 + k * 8),
              0.1 * q + Math.sin(a) * e,
              Math.cos(a) * k * 5,
              Math.sin(a) * k * 5,
              k > 0.88 ? [1.25, 1.2, 1.1] : [0.85, 0.82, 0.78],
            ]);
          }
          rows.push(row);
        }
        M.strip(rows, s < 0);
      }
      for (let i = 0; i < 260; i++) {
        const a = r() * 6.2832,
          k = Math.sqrt(r()) * 0.97,
          u0 = r(),
          u1 = r();
        if (q0) continue;
        const u2 = 0,
          e = edge(a) * k,
          x = ox + Math.cos(a) * e,
          z = 0.1 * q + Math.sin(a) * e,
          y = y0 + 0.1 * k * k + 0.01;
        M.tube(
          [V3(x, y, z), V3(x + Math.cos(a) * 0.012, y + 0.03 + u0 * 0.03 + u1 * u2, z + Math.sin(a) * 0.012)],
          t => 0.014 - 0.006 * t,
          4,
          { uv: 30, tint: [1.05, 1, 0.92], cap: true }
        );
      }
    }
    return M.geo();
  },
  brain(seed, q = 0) {
    const r = rng(seed),
      M = new Mesher(),
      ph = r() * 9;
    const rows = [];
    const ni = q ? 9 : 20,
      nj = q ? 18 : 40;
    for (let i = 0; i <= ni; i++) {
      const p = (i / ni) * 1.95,
        row = [];
      for (let j = 0; j <= nj; j++) {
        const a = (j / nj) * 6.2832,
          k = 1 + 0.08 * Math.sin(a * 2 + ph) * Math.sin(p) + 0.05 * Math.sin(a * 5 + p * 3 + ph);
        row.push([
          Math.sin(p) * Math.cos(a) * 0.55 * k,
          Math.cos(p) * 0.42 * k + 0.05,
          Math.sin(p) * Math.sin(a) * 0.55 * k,
          a * 2,
          p * 2,
          [0.9, 0.85, 0.7],
        ]);
      }
      rows.push(row);
    }
    M.strip(rows);
    return M.geo();
  },
  sponge(seed, q0 = 0) {
    const r = rng(seed),
      M = new Mesher();
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        d = 0.05 + 0.04 * i,
        h = r.range(0.35, 1.0),
        R = r.range(0.05, 0.085),
        lx = Math.cos(a) * (d + 0.16),
        lz = Math.sin(a) * (d + 0.16),
        P = t => V3(lerp(Math.cos(a) * d, lx, t * t), -0.05 + t * h, lerp(Math.sin(a) * d, lz, t * t));
      const rf = t => R * (0.72 + 0.4 * t + 0.05 * Math.sin(t * 23));
      M.tube(curve(P, q0 ? 4 : 10), rf, q0 ? 7 : 14, { uv: 3, tint: [1, 1, 1], cap: false });
      const rows = [];
      for (let k = 0; k <= (q0 ? 2 : 4); k++) {
        const t = 1 - k * 0.09,
          c = P(t),
          rr = k === 0 ? rf(1) : rf(t) * 0.74,
          row = [];
        const js = q0 ? 7 : 14;
        for (let j = 0; j <= js; j++) {
          const q = (j / js) * 6.2832;
          row.push([
            c.x + Math.cos(q) * rr,
            c.y + (k === 0 ? 0 : k === 1 ? 0.008 + 0.09 * h : 0),
            c.z + Math.sin(q) * rr,
            j,
            k,
            k ? [0.25 / k, 0.25 / k, 0.25 / k] : [1.2, 1.2, 1.2],
          ]);
        }
        rows.push(row);
      }
      M.strip(rows);
    }
    return M.geo();
  },
  fan(seed, q = 0) {
    const r = rng(seed),
      M = new Mesher();
    const grow = (x, y, a, L, R, lv) => {
      let px = x,
        py = y;
      const n = 3,
        pts = [V3(x, y, r.range(-0.01, 0.01))];
      for (let i = 0; i < n; i++) {
        a += r.range(-0.16, 0.16);
        px += (Math.sin(a) * L) / n;
        py += (Math.cos(a) * L) / n;
        pts.push(V3(px, py, r.range(-0.012, 0.012)));
      }
      M.tube(q ? [pts[0], pts[3]] : pts, t => R * (q ? 1.3 : 1) * (1 - 0.35 * t), q ? 3 : 4, { uv: 20, tint: [1, 1, 1], cap: false });
      if (lv > 5) return;
      const k = lv < 2 ? 3 : 2;
      for (let i = 0; i < k; i++) grow(px, py, a + (i - (k - 1) / 2) * r.range(0.42, 0.66), L * r.range(0.72, 0.92), R * 0.72, lv + 1);
    };
    grow(0, -0.05, 0, 0.16, 0.022, 0);
    return M.geo();
  },
  fingers(seed, q = 0) {
    const r = rng(seed),
      M = new Mesher();
    for (let i = 0; i < 34; i++) {
      const a = r() * 6.283,
        d = Math.sqrt(r()) * 0.34,
        h = r.range(0.16, 0.42) * (1.15 - d),
        x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      M.tube(
        curve(t => V3(x * (1 + t * 0.5), -0.04 + t * h, z * (1 + t * 0.5) + 0.02 * Math.sin(t * 5 + i)), q ? 3 : 6),
        t => 0.036 * (1 - 0.15 * t) * Math.sqrt(1 - Math.max(0, t - 0.82) / 0.19),
        q ? 4 : 8,
        { uv: 9, tint: [0.85 + 0.3 * r(), 0.85, 0.9], cap: true }
      );
    }
    return M.geo();
  },
  anemone(seed, q = 0) {
    const r = rng(seed),
      M = new Mesher();
    M.tube([V3(0, -0.05, 0), V3(0, 0.07, 0)], t => 0.15 + 0.05 * t, 16, { tint: [0.5, 0.35, 0.4] });
    for (let i = 0; i < 130; i += q ? 2 : 1) {
      const k = Math.sqrt(i / 130),
        a = i * 2.39996,
        d = k * 0.2,
        h = r.range(0.14, 0.22),
        o = 0.5 + k;
      M.tube(
        curve(
          t => V3(Math.cos(a) * (d + t * t * 0.09 * o), 0.06 + t * h * (1.1 - k * 0.4), Math.sin(a) * (d + t * t * 0.09 * o)),
          q ? 2 : 5
        ),
        t => 0.0085 * (q ? 1.4 : 1) * (1 + 0.55 * smooth01(t, 0.75, 0.95)),
        q ? 3 : 5,
        { uv: 10, tint: [0.7, 0.66, 0.55], tint2: [1.35, 1.1, 1.2], cap: !q }
      );
    }
    return M.geo();
  },
  kelp(seed, h = 9) {
    const r = rng(seed),
      M = new Mesher();
    for (let s = 0; s < 3; s++) {
      const x0 = r.range(-0.2, 0.2),
        z0 = r.range(-0.2, 0.2),
        H = h * r.range(0.7, 1),
        P = t => V3(x0 + 0.3 * Math.sin(t * 5 + s), t * H - 0.1, z0 + 0.3 * Math.cos(t * 4 + s * 2));
      M.tube(curve(P, 18), () => 0.012, 5, { tint: [0.5, 0.42, 0.18] });
      const n = Math.round(H * 4.2);
      for (let i = 1; i < n; i++) {
        const p = P(i / n),
          a = i * 2.4 + s,
          L = r.range(0.45, 0.85),
          w = 0.055,
          rows = [],
          dx = Math.cos(a),
          dz = Math.sin(a);
        for (let k = 0; k <= 5; k++) {
          const t = k / 5,
            ww = w * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) ** 0.6,
            cx = p.x + dx * t * L,
            cy = p.y + 0.12 * Math.sin(t * 2.6) + 0.1 * t + 0.015 * Math.sin(t * 18 + i),
            cz = p.z + dz * t * L;
          rows.push([
            [cx - dz * ww, cy, cz + dx * ww, 0, t, [1, 0.9, 0.6]],
            [cx + dz * ww, cy + 0.01, cz - dx * ww, 1, t, [1, 0.9, 0.6]],
          ]);
        }
        M.strip(rows);
      }
    }
    return M.geo();
  },
};
const smooth01 = (t, a, b) => {
  const k = clamp((t - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
export const PAL = {
  staghorn: ['.62,.42,.20', '.20,.30,.62', '.55,.50,.38'],
  table: ['.42,.34,.20', '.32,.36,.22', '.50,.36,.34'],
  brain: ['.42,.36,.14', '.30,.36,.16', '.46,.30,.22'],
  sponge: ['.70,.46,.05', '.46,.16,.50', '.72,.26,.10'],
  fan: ['.52,.10,.30', '.70,.30,.05', '.44,.12,.52'],
  fingers: ['.58,.42,.40', '.62,.50,.24', '.40,.32,.52'],
  anemone: ['.50,.42,.28', '.42,.50,.30', '.58,.36,.46'],
};
export function coralMat(world, kind, x = {}) {
  const p = PAL[kind],
    sway = { fan: 0.9, fingers: 0.5, anemone: 2.4 }[kind];
  return makeMaterial(world, {
    two: true,
    vc: 1,
    tint: [1, 1, 1],
    r: [0, 0.78],
    foliage: 1,
    trans: kind === 'anemone' || kind === 'fan' ? 0.7 : 0.22,
    ...(sway ? { wind: 'leaf', flex: sway } : {}),
    frag: {
      albedo: `{ vec3 c = vRnd < .4 ? vec3(${p[0]}) : vRnd < .72 ? vec3(${p[1]}) : vec3(${p[2]}); c *= .72+.56*fract(vRnd*17.3); float n = vn(vU*31.+vWP.xz*3.); ${kind === 'brain' ? 'vec2 q = vWP.xz*13.+vWP.y*9.; q += vec2(vn(q*.45),vn(q*.45+7.))*4.2; float m = abs(sin(q.x*1.1)+sin(q.y*1.05+q.x*.4))*.5; float rd = smoothstep(.12,.5,m); c = mix(c*.42, c*1.35, rd);' : ''} alb *= c*(.74+.5*n); alb = mix(alb, vec3(.10,.10,.06), smoothstep(.62,.8,fbm(vWP.xz*2.+vWP.y))*.35); rgh = .7+.2*n; }`,
      normal:
        kind === 'brain' || kind === 'table' || kind === 'sponge'
          ? '{ vec2 q = vU*26.; vec2 g = vec2(vn(q+vec2(.1,0.))-vn(q-vec2(.1,0.)), vn(q+vec2(0.,.1))-vn(q-vec2(0.,.1)))*2.2; normal = normalize(normal + (viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*.5); }'
          : '',
    },
    ...x,
  });
}
