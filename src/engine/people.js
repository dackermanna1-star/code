// Crowds: skinned, dressed pedestrians drawn in a handful of instanced calls. The skeleton is animated here and stored in a texture; the GPU does the rest.
import { THREE, V3, fetchBuf, rng, lerp, clamp } from './core.js';
import { makeMaterial } from './materials.js';

const FR = 32,
  CLIPS = 4;
let pack = null; // clips: 0 walk, 1 stand, 2 on the phone, 3 sit
const load = () =>
  (pack ||= fetchBuf('people/people.bin').then(ab => {
    const n = new DataView(ab).getUint32(4, true),
      h = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, n))),
      b = 8 + n;
    for (const p of h.people)
      p.geo = p.lods.map(l => {
        const g = new THREE.BufferGeometry(),
          A = (T, o, c, k, nm) => new THREE.BufferAttribute(new T(ab, b + o, l.n * k), k, nm);
        const q = new Int16Array(ab, b + l.pos, l.n * 3),
          f = new Float32Array(l.n * 3);
        for (let i = 0; i < f.length; i++) f[i] = q[i] / 14000;
        g.setAttribute('position', new THREE.BufferAttribute(f, 3));
        const nn = new Int8Array(ab, b + l.nor, l.n * 4),
          nf = new Float32Array(l.n * 3);
        for (let i = 0; i < l.n; i++) for (let k = 0; k < 3; k++) nf[i * 3 + k] = nn[i * 4 + k] / 127;
        g.setAttribute('normal', new THREE.BufferAttribute(nf, 3));
        const c = new Uint8Array(ab, b + l.col, l.n * 2),
          uv = new Float32Array(l.n * 2);
        for (let i = 0; i < l.n; i++) {
          uv[i * 2] = c[i * 2];
          uv[i * 2 + 1] = c[i * 2 + 1] / 255;
        }
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        g.setAttribute('aSI', A(Uint8Array, l.si, 0, 4, false));
        g.setAttribute('aSW', A(Uint8Array, l.sw, 0, 4, true));
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(ab, b + l.ix, l.t), 1));
        return g;
      });
    return h;
  }));
const wrap = p => p - Math.floor(p),
  bumpf = (p, c, w) => {
    let d = Math.abs(wrap(p) - c);
    d = Math.min(d, 1 - d);
    return Math.exp((-d * d) / (w * w));
  };
// absolute direction of every bone for clip c at phase p; x left, y up, z forward
function pose(c, p, fem) {
  const T = Math.PI * 2,
    D = {},
    dir = (a, s = 0) => V3(s, -Math.cos(a), Math.sin(a));
  let py = 0,
    px = 0,
    tw = 0,
    lean = 0,
    head = 0;
  for (const s of [1, -1]) {
    const k = s > 0 ? '_l' : '_r',
      q = wrap(p + (s > 0 ? 0 : 0.5));
    let hip,
      kn,
      an,
      sh,
      el,
      sx = 0.06 * s,
      ex = 0;
    if (c === 0) {
      hip = 0.36 * Math.cos(q * T) + 0.06 + 0.1 * bumpf(q, 0.86, 0.1);
      kn = 0.06 + 0.26 * bumpf(q, 0.14, 0.09) + 1.08 * bumpf(q, 0.73, 0.115);
      an = -0.05 + 0.1 * bumpf(q, 0.06, 0.05) + 0.16 * bumpf(q, 0.42, 0.12) - 0.4 * bumpf(q, 0.62, 0.07) + 0.05 * bumpf(q, 0.9, 0.1);
      sh = -0.4 * Math.cos(q * T) - 0.02;
      el = 0.3 + 0.22 * Math.max(0, -Math.cos(q * T));
      sx = 0.1 * s + (fem ? 0.02 : 0.05) * s;
      ex = -0.06 * s;
    } else if (c === 3) {
      hip = 1.5;
      kn = 1.42;
      an = 0;
      sh = 0.42;
      el = 0.95;
      sx = 0.07 * s;
      ex = -0.18 * s;
    } else {
      hip = s > 0 ? 0.03 : -0.03;
      kn = 0.05;
      an = 0;
      sh = 0.06 + 0.03 * Math.sin(p * T);
      el = 0.22;
      sx = 0.12 * s;
      if (c === 2 && s < 0) {
        sh = 0.55;
        el = 1.75;
        ex = 0.22;
      }
    }
    const ts = hip - kn;
    D['thigh' + k] = dir(hip, (c === 3 ? 0.13 : 0.012) * s);
    D['calf' + k] = dir(ts, c === 3 ? 0.02 * s : 0);
    const fa = c === 3 ? 0 : ts + an + (c ? 0 : 0.04);
    D['foot' + k] = V3(0.1 * s, Math.sin(fa), Math.cos(fa));
    const ta = fa + (c ? 0 : 0.55 * bumpf(q, 0.6, 0.07));
    D['toe' + k] = V3(0.1 * s, Math.sin(ta), Math.cos(ta));
    D['uarm' + k] = dir(sh, sx);
    D['farm' + k] = dir(sh + el, ex);
    D['hand' + k] = dir(sh + el * 1.05, ex * 0.6);
    D['kf' + k] = c ? 0 : 1;
  }
  if (c === 0) {
    py = -0.02 + 0.022 * Math.cos((p - 0.27) * 2 * T);
    px = 0.016 * Math.sin(p * T + 0.5);
    tw = 0.1 * Math.cos(p * T);
    lean = 0.035;
  } else if (c === 3) {
    lean = -0.1;
  } else {
    py = -0.004;
    px = 0.012;
    lean = 0.01 + 0.008 * Math.sin(p * T);
    head = c === 2 ? -0.42 : 0.05 * Math.sin(p * T);
  }
  D.pelvis = V3(px * 0.4, 1, lean * 0.4);
  D.spine = V3(-px * 0.3, 1, lean);
  D.chest = V3(-px * 0.4, 1, lean * 1.1);
  D.neck = V3(0, 1, 0.22 + (c === 2 ? 0.12 : 0));
  D.head = V3(c === 1 ? 0.04 * Math.sin(p * T) : 0, 1, 0.02 - head);
  D.tw = tw;
  D.py = py;
  D.px = px;
  return D;
}
function animTexture(h) {
  // three texels per bone and frame: rows of the skinning matrix
  const nB = h.bones.length,
    W = nB * 3,
    H = FR * CLIPS * h.people.length,
    a = new Float32Array(W * H * 4),
    q = new THREE.Quaternion(),
    qy = new THREE.Quaternion(),
    Y = V3(0, 1, 0),
    m = new THREE.Matrix4(),
    ch = h.bones.map((_, i) => h.parent.indexOf(i));
  h.people.forEach((P, pi) => {
    const J = P.joints.map(j => V3(...j)),
      tip = P.tip.map(j => V3(...j)),
      fem = P.name[0] === 'f';
    const rest = h.bones.map((n, i) => {
      const k = n.replace(/_[lr]$/, '');
      if (k === 'head') return V3(0, 1, 0);
      if (k === 'hand') {
        const t = tip[0].clone();
        if (n.endsWith('r')) t.x *= -1;
        return t.sub(J[i]).normalize();
      }
      if (k === 'foot' || k === 'toe') return V3(n.endsWith('l') ? 0.1 : -0.1, 0, 1).normalize();
      if (k === 'chest') return J[3].clone().sub(J[2]).normalize();
      return J[ch[i]].clone().sub(J[i]).normalize();
    });
    for (let c = 0; c < CLIPS; c++)
      for (let f = 0; f < FR; f++) {
        const D = pose(c, f / FR, fem),
          pos = [],
          R = [];
        h.bones.forEach((n, i) => {
          const par = h.parent[i],
            want = D[n].clone().normalize(),
            k = n.replace(/_[lr]$/, '');
          let base = rest[i];
          if (['pelvis', 'spine', 'chest', 'neck'].includes(k)) {
            const d = V3(0, 1, 0),
              e = want;
            q.setFromUnitVectors(d, k === 'neck' ? V3(e.x, 1, e.z - 0.22).normalize() : e);
            void base;
          } else q.setFromUnitVectors(base, want);
          const tw = { pelvis: D.tw, spine: 0, chest: -D.tw * 1.2, neck: -D.tw * 0.2, head: 0 }[n];
          if (tw != null) q.multiply(qy.setFromAxisAngle(Y, tw));
          if (/thigh|calf/.test(k)) q.premultiply(qy.setFromAxisAngle(Y, D.tw * 0.3));
          R[i] = q.clone();
          pos[i] =
            par < 0
              ? J[i].clone().add(V3(D.px, c === 3 ? -(J[0].y - 0.52) : D.py, 0))
              : J[i].clone().sub(J[par]).applyQuaternion(R[par]).add(pos[par]);
        });
        if (c === 0) {
          let low = 1e9;
          for (const s of [13, 17]) {
            const toe = pos[s + 1],
              y = Math.min(toe.y - J[s + 1].y, pos[s].y - J[s].y + V3(0, -J[s].y, -0.05).applyQuaternion(R[s]).y + J[s].y);
            low = Math.min(low, y);
          }
          for (const q2 of pos) q2.y -= low;
        }
        h.bones.forEach((_, i) => {
          m.makeRotationFromQuaternion(R[i]);
          const e = m.elements,
            j = J[i],
            t = [0, 1, 2].map(r => pos[i].getComponent(r) - (e[r] * j.x + e[4 + r] * j.y + e[8 + r] * j.z)),
            o = ((pi * CLIPS + c) * FR + f) * W * 4 + i * 12;
          for (let r = 0; r < 3; r++) a.set([e[r], e[4 + r], e[8 + r], t[r]], o + r * 4);
        });
      }
  });
  const t = new THREE.DataTexture(a, W, H, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}
const VERT = `{ float row = uWho*${(FR * CLIPS).toFixed(1)} + floor(aJ.y+.5)*${FR.toFixed(1)}, f_ = fract(aJ.x)*${FR.toFixed(1)}, f0 = floor(f_), k_ = f_-f0, f1 = mod(f0+1.,${FR.toFixed(1)}); vec4 r0 = vec4(0.), r1 = vec4(0.), r2 = vec4(0.); for (int i=0;i<4;i++) { float w_ = aSW[i]; if (w_ < .004) continue; int b = int(aSI[i]+.5)*3; int y0 = int(row+f0), y1 = int(row+f1); r0 += w_*mix(texelFetch(uAnim,ivec2(b,y0),0),texelFetch(uAnim,ivec2(b,y1),0),k_); r1 += w_*mix(texelFetch(uAnim,ivec2(b+1,y0),0),texelFetch(uAnim,ivec2(b+1,y1),0),k_); r2 += w_*mix(texelFetch(uAnim,ivec2(b+2,y0),0),texelFetch(uAnim,ivec2(b+2,y1),0),k_); }
  vec4 p4 = vec4(position,1.); vec3 q = vec3(dot(r0,p4),dot(r1,p4),dot(r2,p4)), n_ = vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal)); q *= aJ.w; float c_ = cos(aI.w), s_ = sin(aI.w); wpos = vec4(aI.x+q.x*c_+q.z*s_, aI.y+q.y, aI.z-q.x*s_+q.z*c_, 1.); n_ = vec3(n_.x*c_+n_.z*s_, n_.y, -n_.x*s_+n_.z*c_); vNormal = normalize((viewMatrix*vec4(n_,0.)).xyz); vRnd = aJ.z; vLoc = position; vReg = uv.x; vN0 = normal; }`;
const LOOK = `{ float g = floor(vReg+.5), a = vRnd, s1 = fract(a*17.31), s2 = fract(a*41.7), s3 = fract(a*93.1); vec3 skin = mix(mix(vec3(.62,.36,.25),vec3(.50,.27,.16),smoothstep(0.,.5,s1)), vec3(.13,.062,.034), smoothstep(.45,1.,s1));
  vec3 top = s2 < .16 ? vec3(.022,.024,.030) : s2 < .30 ? vec3(.045,.058,.095) : s2 < .42 ? vec3(.30,.22,.13) : s2 < .52 ? vec3(.12,.13,.13) : s2 < .60 ? vec3(.10,.018,.022) : s2 < .70 ? vec3(.055,.075,.045) : s2 < .80 ? vec3(.48,.45,.40) : s2 < .88 ? vec3(.22,.10,.045) : s2 < .95 ? vec3(.25,.30,.38) : vec3(.42,.20,.05);
  vec3 bot = s3 < .30 ? vec3(.035,.050,.095) : s3 < .5 ? vec3(.022,.023,.026) : s3 < .65 ? vec3(.085,.12,.19) : s3 < .8 ? vec3(.20,.165,.115) : vec3(.075,.078,.082); vec3 hair = s1 > .55 ? vec3(.012,.009,.008) : s3 < .35 ? vec3(.055,.028,.014) : s3 < .55 ? vec3(.24,.14,.055) : s3 < .7 ? vec3(.30,.29,.28) : vec3(.020,.014,.010); float sh = vU.y; vec3 p = vLoc; rgh = .75;
  if (g < .5) { alb = skin*(.92+.16*vn(p.xy*70.)); rgh = .46; if (p.z > uF0.z+.004) { vec2 e_ = vec2(abs(p.x)-uF0.x, p.y-uF0.y); float brow = smoothstep(.006,.0025,abs(e_.y-.0195+e_.x*e_.x*9.))*smoothstep(.0215,.012,abs(e_.x-.001)); alb = mix(alb, hair*.8, brow*.85); vec2 m_ = vec2(p.x, p.y-uF1.x); float lip = smoothstep(1.15,.75,length(m_/vec2(.0235,.0085))); alb = mix(alb, skin*vec3(.80,.42,.40), lip*.8); rgh = mix(rgh,.33,lip); alb *= 1.-.55*lip*smoothstep(.0014,.0004,abs(m_.y)); alb = mix(alb, skin*vec3(1.05,.80,.74), .5*smoothstep(.03,.0,length(vec2(abs(p.x)-.038,p.y-uF0.y+.035)))); if (s2 < .5 && uF1.z > -1. && uWhoF < 2.5 && p.y < uF0.y-.03) alb = mix(alb, hair, .30*smoothstep(.45,.6,vn(p.xy*900.))); } } else if (g < 1.5) { float kn = s2 > .42 && s2 < .8 ? .5+.5*sin(p.y*420.) : 1.; alb = top*(.88+.12*kn)*(.90+.2*vn(p.xy*vec2(300.,300.))); rgh = s2 < .16 ? .42 : .82; if (uF1.z > .5) { float cy = p.y-uF1.y, wd = clamp(.012+cy*.20,.0,.075); if (vN0.z > .2 && abs(p.x) < wd && cy > -.05) alb = s3 < .5 ? vec3(.60,.59,.57) : vec3(.05,.055,.07); else if (vN0.z > .2) { alb *= 1.-.6*smoothstep(.004,.001,abs(abs(p.x)-wd)); if (cy <= -.05 && cy > -.62) { alb *= 1.-.65*smoothstep(.003,.001,abs(p.x-.012)); vec2 b_ = vec2(p.x+.006, fract(cy*9.)/9.-.05); alb = mix(alb, vec3(.03), smoothstep(.0085,.0070,length(b_))); } } } } else if (g < 2.5) { alb = bot*(.82+.36*vn(vec2(p.x*420.+p.z*380.,p.y*90.))); alb *= 1.+.35*smoothstep(.10,.0,abs(p.y-.72))*step(s3,.3); rgh = .86; } else if (g < 3.5) { alb = s2 > .7 ? vec3(.62) : vec3(.030,.022,.018); rgh = s2 > .7 ? .6 : .32; } else if (g < 4.5) { alb = hair*(.7+.8*vn(vec2(p.x*260.+p.z*210.,p.y*22.))); rgh = .42; } else if (g < 5.5) { vec2 e_ = vec2(abs(p.x)-uF0.x, p.y-uF0.y); float q_ = length(e_); alb = mix(vec3(.40,.37,.34)*(.45+.55*smoothstep(.010,.002,abs(e_.y+.001))), s1 > .4 ? vec3(.05,.022,.010) : vec3(.10,.17,.20), smoothstep(.0066,.0058,q_)*step(uF0.z,p.z)); alb = mix(alb, vec3(.004), smoothstep(.0030,.0024,q_)*step(uF0.z,p.z)); rgh = .06; } else if (g < 6.5) { alb = skin*vec3(.92,.50,.48); rgh = .35; } else if (g < 7.5) { alb = mix(hair,vec3(.02,.014,.010),.5); rgh = .3; } else if (g < 8.5) { alb = s3 < .6 ? vec3(.018) : skin; rgh = .5; } else if (g < 9.5) { alb = s2 > .7 ? vec3(.5) : vec3(.02); rgh = .9; } else { alb = s3 < .5 ? vec3(.60,.59,.57) : vec3(.05,.055,.07); }
  alb *= mix(.42,1.04,sh); }`;
export class Crowd {
  static async create(world, { max = 70, near = 11, far = 130, x = {} } = {}) {
    const h = await load(),
      c = new Crowd();
    c.w = world;
    c.near = near;
    c.far = far;
    c.h = h;
    const tex = (h.tex ||= animTexture(h));
    c.set = h.people.map((P, i) =>
      P.geo.map((g0, l) => {
        const g = new THREE.InstancedBufferGeometry();
        for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]);
        g.setIndex(g0.index);
        const A = k => {
            const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
            a.setUsage(THREE.DynamicDrawUsage);
            g.setAttribute(k, a);
            return a;
          },
          aI = A('aI'),
          aJ = A('aJ');
        g.instanceCount = 0;
        const m = makeMaterial(world, {
          ...x,
          tint: [1, 1, 1],
          r: [0, 0.7],
          spec: 0.7,
          u: {
            uAnim: { value: tex },
            uWho: { value: i },
            uF0: { value: V3(...P.face.slice(0, 3)) },
            uF1: { value: V3(...P.face.slice(3, 6)) },
          },
          vpars:
            'flat varying float vReg; attribute vec4 aSI, aSW, aI, aJ; uniform highp sampler2D uAnim; uniform float uWho; varying vec3 vLoc, vN0;',
          pars: 'flat varying float vReg; varying vec3 vLoc, vN0; uniform vec3 uF0, uF1; uniform float uWho; \n#define uWhoF uWho\n',
          vert: VERT,
          frag: { albedo: LOOK },
        });
        const me = world.mesh(g, m, { cast: true, cull: false });
        return { g, aI, aJ, me, m, n: 0 };
      })
    );
    c.max = max;
    return c;
  }
  // people: [{who, x, y, z, yaw, ph, clip, seed, s}]
  draw(list, eye) {
    for (const s of this.set) for (const l of s) l.n = 0;
    for (const p of list) {
      const d = Math.hypot(p.x - eye.x, p.z - eye.z);
      if (d > this.far) continue;
      const l = this.set[p.who][d < this.near ? 0 : 1];
      if (l.n >= this.max) continue;
      l.aI.setXYZW(l.n, p.x, p.y, p.z, p.yaw);
      l.aJ.setXYZW(l.n, p.ph, p.clip, p.seed, p.s);
      l.n++;
    }
    for (const s of this.set)
      for (const l of s) {
        l.g.instanceCount = l.n;
        l.me.visible = l.n > 0;
        if (l.n) {
          l.aI.needsUpdate = l.aJ.needsUpdate = true;
        }
      }
  }
}
export const STRIDE = 1.38; // metres per walk cycle
void rng;
void lerp;
void clamp;
