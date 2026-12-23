// Transparent-pass effects: projected decals, particles, glass panes with persistent shards, falling snow and dust, and dynamic point lights.
import * as THREE from 'three';
import { U } from './materials.js';
import { NOISE, FRAME, PROBE, LIGHTS, SHADE } from './glsl.js';
import { rng } from '../core/math.js';

const u = v => ({ value: v });
const HEAD = `precision highp float; precision highp int; ${FRAME} ${NOISE} ${PROBE} ${LIGHTS} ${SHADE}`;
const PREMUL = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
};
const quadGeo = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return g;
};
const prep = (m, scene, order) => {
  m.frustumCulled = false;
  m.matrixAutoUpdate = false;
  m.renderOrder = order;
  scene.add(m);
  return m;
};

export const BLOOD = { splat: [0, 1, 2, 3, 4], spray: [5, 6, 7], drip: [8, 9], pool: [10, 11], hand: 12, shoe: 13, smear: 14, gore: 15 };
export const MARK = { wall: 10, metal: 11, wood: 12, glass: 13, scorch: 14 };

// ── decals ────────────────────────────────────────────────────────────────────────────────
class DecalLayer {
  constructor(scene, tex, blood, cap, order) {
    this.cap = cap;
    this.n = 0;
    this.head = 0;
    this.fixed = 0;
    this.data = new Float32Array(cap * 16);
    const g = quadGeo(),
      b = (this.buf = new THREE.InstancedInterleavedBuffer(this.data, 16));
    b.setUsage(THREE.DynamicDrawUsage);
    ['iPos', 'iNrm', 'iInfo', 'iTime'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
    g.instanceCount = 0;
    this.g = g;
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      ...PREMUL,
      defines: blood ? { BLOOD: 1 } : {},
      uniforms: { ...U, tA: u(tex) },
      side: THREE.DoubleSide,
      vertexShader: `precision highp float; precision highp int; ${FRAME} in vec4 iPos,iNrm,iInfo,iTime; out vec3 vW; flat out vec3 vN,vT; out vec2 vUv,vPuv; flat out vec4 vI; flat out vec4 vTm; out vec4 vPre;
        void main(){ vec3 n=iNrm.xyz; vec3 t=abs(n.y)>.7?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),n)); t=normalize(t-n*dot(t,n)); vec3 b=cross(n,t); float c=cos(iNrm.w),s=sin(iNrm.w); vec2 q=position.xy*vec2(iPos.w,iInfo.x); vec2 r=vec2(q.x*c-q.y*s,q.x*s+q.y*c); vec3 w=iPos.xyz+t*r.x+b*r.y+n*.004; vW=w; vN=n; vT=normalize(t*c+b*s); vPuv=position.xy; float id=iInfo.y; vUv=(vec2(mod(id,4.),floor(id/4.))+vec2(position.x+.5,.5-position.y)*.985+.0075)/4.; vI=iInfo; vTm=iTime; vPre=uPVP*vec4(w,1.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z-=.00035*gl_Position.w; }`,
      fragmentShader: `${HEAD} in vec3 vW; flat in vec3 vN,vT; in vec2 vUv,vPuv; flat in vec4 vI,vTm; in vec4 vPre; uniform sampler2D tA; layout(location=0) out vec4 o;
        void main(){ vec4 t=texture(tA,vUv); vec3 alb; float a,rough,age=uTime-vTm.x; vec3 n=vN; Surf s; s.metal=0.;
        #ifdef BLOOD
          float th=t.r; float edge=vTm.y>0.?mix(.92,.10,1.-exp(-age/vTm.y*2.6)):.12; a=smoothstep(edge,edge+.09,th); if(a<.01) discard; float dry=smoothstep(60.,420.,age); float body=smoothstep(edge,edge+.45,th);
          alb=mix(vec3(.21,.009,.006),vec3(.080,.0035,.0025),body); alb=mix(alb,vec3(.068,.017,.009),dry*.75); rough=mix(mix(.34,.07,body),.55,dry); vec2 nn=(t.gb*2.-1.)*mix(.9,.35,step(.001,vTm.y)); vec3 b=cross(vN,vT); n=normalize(vN+vT*nn.x+b*nn.y); a*=mix(.80,.98,body)*vTm.z;
        #else
          a=t.a*vTm.z; if(a<.01) discard; alb=t.rgb; rough=.82;
        #endif
          vec4 r_,g_,b_; probeSH(vW+vN*.3,int(vI.w),r_,g_,b_); vec3 amb=shEval(r_,g_,b_,n); vec2 puv=vPre.xy/vPre.w*.5+.5; s.p=vW; s.n=n; s.ng=vN; s.alb=alb; s.rough=rough; s.room=int(vI.w); s.ao=1.; s.em=vec3(0.); s.wrap=0.; s.ssrW=0.; vec3 c=shade(s,amb,gl_FragCoord.xy,puv,1.); o=vec4(min(c,vec3(30.))*a,a); }`,
    });
    this.mesh = prep(new THREE.Mesh(g, m), scene, order);
  }
  // d: {x,y,z,nx,ny,nz,w,h,tile,rot,room,grow,alpha,birth}
  add(d) {
    const i = this.head;
    this.head++;
    if (this.head >= this.cap) this.head = this.fixed;
    this.n = Math.max(this.n, i + 1);
    this.data.set(
      [d.x, d.y, d.z, d.w, d.nx, d.ny, d.nz, d.rot || 0, d.h ?? d.w, d.tile, 0, d.room ?? 0, d.birth ?? U.uTime.value, d.grow || 0, d.alpha ?? 1, rng.next()],
      i * 16,
    );
    this.buf.addUpdateRange(i * 16, 16);
    this.buf.needsUpdate = true;
    this.g.instanceCount = this.n;
    return i;
  }
  freezeBase() {
    this.fixed = this.head;
  }
  clear() {
    this.head = this.n = this.fixed;
    this.g.instanceCount = this.n;
  }
}
export class Decals {
  constructor(scene, atlasTex, bloodTex, view, world) {
    this.view = view;
    this.world = world;
    this.marks = new DecalLayer(scene, atlasTex, false, 900, 1);
    this.blood = new DecalLayer(scene, bloodTex, true, 1400, 2);
    this.puddles = [];
  }
  loadLevel(list) {
    for (const d of list) {
      const l = d.a === 'blood' ? this.blood : this.marks,
        [x, y, z] = d.p,
        [nx, ny, nz] = d.n;
      l.add({ x, y, z, nx, ny, nz, w: d.w, h: d.h, tile: d.t, rot: d.rot, room: this.view.roomAt(x + nx * 0.2, y + ny * 0.3, z + nz * 0.2), birth: -9999 });
      if (d.a === 'blood' && BLOOD.pool.includes(d.t)) this.puddles.push({ x, y, z, r: d.w * 0.3, born: -9999, grow: 0 });
    }
    this.marks.freezeBase();
    this.blood.freezeBase();
  }
  // shrink a decal until its corners touch the same surface
  fit(x, y, z, nx, ny, nz, w) {
    const W = this.world;
    for (let k = 0; k < 4; k++, w *= 0.68) {
      let ok = true;
      const t = Math.abs(ny) > 0.7 ? [1, 0, 0] : [nz, 0, -nx],
        b = [ny * t[2] - nz * t[1], nz * t[0] - nx * t[2], nx * t[1] - ny * t[0]];
      for (const [i, j] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const f = w * 0.32,
          px = x + (t[0] * i + b[0] * j) * f,
          py = y + (t[1] * i + b[1] * j) * f,
          pz = z + (t[2] * i + b[2] * j) * f;
        if (ny > 0.7) {
          if (Math.abs(W.ground(px, py + 0.1, pz, 0.3).y - y) > 0.06) {
            ok = false;
            break;
          }
        } else {
          const h = W.ray(px + nx * 0.08, py + ny * 0.08, pz + nz * 0.08, -nx, -ny, -nz, 0.16);
          if (!h) {
            ok = false;
            break;
          }
        }
      }
      if (ok) return w;
    }
    return 0;
  }
  bloodAt(h, w, tiles, o = {}) {
    const s = this.fit(h.x, h.y, h.z, h.nx, h.ny, h.nz, w);
    if (s < 0.04) return;
    const tile = Array.isArray(tiles) ? rng.pick(tiles) : tiles;
    this.blood.add({
      x: h.x,
      y: h.y,
      z: h.z,
      nx: h.nx,
      ny: h.ny,
      nz: h.nz,
      w: s,
      h: s * (o.ratio || 1),
      tile,
      rot: o.rot ?? rng.next() * 6.283,
      room: this.view.roomAt(h.x + h.nx * 0.2, h.y + h.ny * 0.3, h.z + h.nz * 0.2),
      grow: o.grow,
      alpha: o.alpha,
    });
  }
  mark(h, w, tile, o = {}) {
    const s = this.fit(h.x, h.y, h.z, h.nx, h.ny, h.nz, w);
    if (s < 0.015) return;
    this.marks.add({
      x: h.x,
      y: h.y,
      z: h.z,
      nx: h.nx,
      ny: h.ny,
      nz: h.nz,
      w: s,
      tile,
      rot: o.rot ?? rng.next() * 6.283,
      room: this.view.roomAt(h.x + h.nx * 0.2, h.y + h.ny * 0.3, h.z + h.nz * 0.2),
      alpha: o.alpha,
    });
  }
  // blood leaving a wound travels on and lands on whatever is behind and below it
  spatter(x, y, z, dx, dy, dz, k = 1) {
    const W = this.world,
      n = Math.round(2 + 3 * k);
    for (let i = 0; i < n; i++) {
      let a = dx + rng.gauss() * 0.5,
        b = dy + rng.gauss() * 0.4 - 0.12,
        c = dz + rng.gauss() * 0.5;
      const l = Math.hypot(a, b, c);
      a /= l;
      b /= l;
      c /= l;
      const h = W.ray(x, y, z, a, b, c, 3.2);
      if (h && h.t > 0.05) {
        const wall = Math.abs(h.ny) < 0.5;
        this.bloodAt(
          h,
          (0.16 + 0.34 * rng.next()) * k * (1 - h.t * 0.15),
          wall && rng.chance(0.35) ? BLOOD.drip : BLOOD.splat,
          wall ? { rot: rng.gauss() * 0.15 } : {},
        );
      }
    }
    const g = W.ground(x, y, z, 0.2);
    if (g.y > -1e8) {
      const d = Math.hypot(dx, dz) || 1,
        r = 0.25 + rng.next() * 0.5;
      this.bloodAt(
        { x: x + (dx / d) * r, y: W.ground(x + (dx / d) * r, y, z + (dz / d) * r, 0.2).y, z: z + (dz / d) * r, nx: 0, ny: 1, nz: 0 },
        (0.35 + 0.3 * rng.next()) * k,
        BLOOD.spray,
        { rot: Math.atan2(-dz, dx) },
      );
    }
  }
  drip(x, y, z, w = 0.07) {
    const g = this.world.ground(x, y, z, 0.2);
    if (g.y > -1e8 && y - g.y < 3) this.bloodAt({ x, y: g.y, z, nx: 0, ny: 1, nz: 0 }, w * (0.7 + rng.next() * 0.7), BLOOD.splat);
  }
  pool(x, y, z, w = 1.1) {
    const g = this.world.ground(x, y + 0.3, z, 0.2);
    if (g.y < -1e8) return;
    const h = { x, y: g.y, z, nx: 0, ny: 1, nz: 0 };
    this.bloodAt(h, w, BLOOD.pool, { grow: 14 + rng.next() * 10 });
    this.puddles.push({ x, y: g.y, z, r: w * 0.3, born: U.uTime.value, grow: 14 });
    if (this.puddles.length > 60) this.puddles.splice(20, 1);
  }
  clear() {
    this.marks.clear();
    this.blood.clear();
    this.puddles = this.puddles.filter(p => p.born < 0);
  }
  inPuddle(x, y, z) {
    for (const p of this.puddles)
      if (Math.abs(p.y - y) < 0.3) {
        const k = p.grow ? Math.min(1, (U.uTime.value - p.born) / p.grow) : 1;
        if (U.uTime.value - p.born > 400 && p.born > 0) continue;
        if (p.born > 0 && Math.hypot(p.x - x, p.z - z) < p.r * k) return true;
      }
    return false;
  }
}

// ── particles ─────────────────────────────────────────────────────────────────────────────
export const P = { SMOKE: 0, MIST: 1, SPARK: 2, DROP: 3, CHIP: 4, FLASH: 5, EMBER: 6, FLAME: 7 };
export class Particles {
  constructor(scene, view, cap = 640) {
    this.cap = cap;
    this.view = view;
    this.list = [];
    this.data = new Float32Array(cap * 16);
    const g = quadGeo(),
      b = (this.buf = new THREE.InstancedInterleavedBuffer(this.data, 16));
    b.setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
    g.instanceCount = 0;
    this.g = g;
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      ...PREMUL,
      uniforms: { ...U },
      vertexShader: `precision highp float; precision highp int; ${FRAME} ${PROBE} ${LIGHTS} in vec4 iA,iB,iC,iD; out vec2 vP; out vec4 vCol; flat out float vK,vS; out float vZ; out vec3 vL;
        void main(){ vec3 c=iA.xyz; vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), V=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec2 q=position.xy; vP=q*2.; float k=iB.w; vK=k; vS=iD.x; vec3 w; if(k>1.5&&k<4.5){ vec3 d=iB.xyz; float l=length(d); vec3 f=normalize(cameraPosition-c); vec3 a=l>1e-3?d/l:V; vec3 sd=normalize(cross(a,f)); w=c+a*q.y*(iA.w+l*.022)+sd*q.x*iA.w; } else { float r=iD.x*6.283+iD.y; float cs=cos(r),sn=sin(r); if(k>6.5){cs=1.;sn=0.;} vec2 e=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs)*iA.w; w=c+R*e.x+V*e.y; }
        vCol=iC; vec4 r_,g_,b_; probeSH(c,int(iD.z),r_,g_,b_); vL=vec3(max(r_.x,0.),max(g_.x,0.),max(b_.x,0.)); if(uFlOn>0.){ vec3 l=c-uFlPos; float d=length(l); vL+=uFlCol*flCone(l/d,d)*.55; } if(uSunCol.x>0.){ vec4 s=uSunM*vec4(c,1.); vec3 e=s.xyz*.5+.5; if(all(greaterThan(e.xy,vec2(0.)))&&all(lessThan(e.xy,vec2(1.)))) vL+=uSunCol*texture(tSun,vec3(e.xy,e.z-.001))*.6; } for(int i=0;i<uPtN;i++){ vec3 l=uPt[i].xyz-c; float d2=dot(l,l),r=uPt[i].w; if(d2<r*r){ float f=1.-d2/(r*r); vL+=uPtC[i]*f*f/(d2+.3)*.5; } }
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); vZ=gl_Position.w; }`,
      fragmentShader: `precision highp float; precision highp int; ${NOISE} uniform sampler2D tPrevZ; uniform vec2 uRes; uniform float uTime; in vec2 vP; in vec4 vCol; flat in float vK,vS; in float vZ; in vec3 vL; layout(location=0) out vec4 o;
        void main(){ float r=length(vP), a; float soft=clamp((texture(tPrevZ,gl_FragCoord.xy/uRes).r-vZ)*4.+.35,0.,1.);
          if(vK<.5){ float n=vn3(vec3(vP*1.6+vS*31.,vS*17.+uTime*.12))*.6+vn3(vec3(vP*3.7-vS*13.,uTime*.2))*.4; a=smoothstep(1.,.15,r+(n-.5)*.9)*vCol.a*soft; o=vec4(vCol.rgb*vL*a,a); }
          else if(vK<1.5){ float n=vn3(vec3(vP*3.+vS*40.,vS*9.)); a=smoothstep(1.,.1,r+(n-.5)*1.3)*vCol.a*soft; o=vec4(vCol.rgb*(vL+.002)*a,a); }
          else if(vK<2.5){ a=smoothstep(1.,.2,abs(vP.x))*smoothstep(1.,.3,abs(vP.y))*vCol.a; o=vec4(vCol.rgb*a,0.); }
          else if(vK<4.5){ a=smoothstep(1.,.7,r)*vCol.a; o=vec4(vCol.rgb*vL*a,a); }
          else if(vK<5.5){ float an=atan(vP.y,vP.x); float st=pow(abs(cos(an*2.5+vS*9.)),6.)*.7+.3; float c=exp(-r*r*18.)*2.2+smoothstep(st,0.,r)*exp(-r*2.6); o=vec4(vCol.rgb*c*vCol.a,0.); }
          else if(vK<6.5){ a=smoothstep(1.,0.,r)*vCol.a; o=vec4(vCol.rgb*a,0.); }
          else { vec2 q=vP; q.y+=.75; float t=uTime*1.9+vS*20.; float n=vn3(vec3(q.x*2.2,q.y*1.5-t*1.4,vS*9.+t*.2))*.62+vn3(vec3(q.x*4.8,q.y*3.2-t*2.4,t*.35))*.38; float w=.55*(1.-q.y*.52); float f=smoothstep(w,w*.15,abs(q.x+(n-.5)*.6*q.y))*smoothstep(1.75,.2,q.y+n*.95)*smoothstep(-.02,.14,q.y); a=f*vCol.a*soft; o=vec4(mix(vec3(1.,.22,.03),vec3(1.,.72,.30),smoothstep(.25,.95,f))*vCol.rgb*a,a*.25); } }`,
    });
    this.mesh = prep(new THREE.Mesh(g, m), scene, 6);
  }
  // p: {k,x,y,z,vx,vy,vz,s,s1,life,c:[r,g,b],a,g(ravity),drag,spin}
  add(p) {
    if (this.list.length >= this.cap) this.list.shift();
    p.t = 0;
    p.seed = rng.next();
    p.room = this.view.roomAt(p.x, p.y, p.z);
    this.list.push(p);
    return p;
  }
  update(dt, world, decals) {
    let n = 0;
    const L = this.list,
      D = this.data;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      p.t += dt;
      if (p.t >= p.life) continue;
      const d = Math.exp(-(p.drag || 0) * dt);
      p.vx *= d;
      p.vy = p.vy * d - (p.g || 0) * dt;
      p.vz *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.floor !== undefined && p.y < p.floor) {
        if (p.k === P.DROP) {
          if (rng.chance(0.55)) decals.drip(p.x, p.floor + 0.1, p.z, 0.05 + p.s * 2.2);
          continue;
        }
        p.y = p.floor;
        p.vy *= -0.35;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      const t = p.t / p.life,
        s = p.s + ((p.s1 ?? p.s) - p.s) * (1 - (1 - t) * (1 - t)),
        o = n * 16,
        fade = p.fin ? Math.min(1, t / p.fin) * (1 - t) : p.k === P.FLASH ? 1 - t : 1 - t * t;
      D[o] = p.x;
      D[o + 1] = p.y;
      D[o + 2] = p.z;
      D[o + 3] = s;
      D[o + 4] = p.vx;
      D[o + 5] = p.vy;
      D[o + 6] = p.vz;
      D[o + 7] = p.k;
      D[o + 8] = p.c[0];
      D[o + 9] = p.c[1];
      D[o + 10] = p.c[2];
      D[o + 11] = p.a * fade;
      D[o + 12] = p.seed;
      D[o + 13] = (p.spin || 0) * p.t;
      D[o + 14] = p.room;
      D[o + 15] = t;
      L[n++] = p;
    }
    L.length = n;
    this.g.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) {
      this.buf.clearUpdateRanges();
      this.buf.addUpdateRange(0, n * 16);
      this.buf.needsUpdate = true;
    }
  }
  smoke(x, y, z, o = {}) {
    this.add({
      k: P.SMOKE,
      x,
      y,
      z,
      vx: rng.gauss() * 0.2 + (o.vx || 0),
      vy: 0.15 + (o.vy || 0),
      vz: rng.gauss() * 0.2 + (o.vz || 0),
      s: o.s || 0.1,
      s1: o.s1 || 0.5,
      life: o.life || 1.1,
      c: o.c || [0.5, 0.48, 0.45],
      a: o.a || 0.25,
      drag: 2.2,
      spin: rng.gauss() * 0.8,
      fin: o.fin,
    });
  }
  impact(h, kind) {
    // debris thrown from a bullet or blow on a surface
    const metal = kind === 'metal',
      wood = kind === 'wood',
      c = wood ? [0.3, 0.2, 0.11] : metal ? [0.4, 0.4, 0.42] : [0.55, 0.53, 0.49],
      fl = h.y - 6;
    for (let i = 0; i < (metal ? 12 : 9); i++) {
      const a = h.nx + rng.gauss() * 0.9,
        b = h.ny + rng.gauss() * 0.9,
        d = h.nz + rng.gauss() * 0.9,
        v = 1.5 + rng.next() * (metal ? 5.5 : 2.8);
      this.add(
        metal
          ? {
              k: P.SPARK,
              x: h.x,
              y: h.y,
              z: h.z,
              vx: a * v,
              vy: b * v,
              vz: d * v,
              s: 0.006,
              life: 0.15 + rng.next() * 0.4,
              c: [9, 4.6, 1.6],
              a: 1,
              g: 9,
              drag: 1.5,
            }
          : {
              k: P.CHIP,
              x: h.x,
              y: h.y,
              z: h.z,
              vx: a * v,
              vy: b * v + 0.6,
              vz: d * v,
              s: 0.006 + rng.next() * 0.012,
              life: 0.5 + rng.next() * 0.5,
              c,
              a: 1,
              g: 9.8,
              drag: 0.6,
              floor: fl,
            },
      );
    }
    if (!metal)
      for (let i = 0; i < 3; i++)
        this.smoke(h.x + h.nx * 0.05, h.y + h.ny * 0.05, h.z + h.nz * 0.05, {
          vx: h.nx * (0.6 + i * 0.5),
          vy: h.ny * 0.6,
          vz: h.nz * (0.6 + i * 0.5),
          s: 0.05,
          s1: 0.35 + i * 0.12,
          life: 0.9 + i * 0.3,
          a: wood ? 0.16 : 0.34,
          c: wood ? [0.42, 0.34, 0.26] : [0.62, 0.6, 0.57],
        });
  }
  blood(x, y, z, dx, dy, dz, k, floor) {
    for (let i = 0; i < 3 + 3 * k; i++)
      this.add({
        k: P.MIST,
        x,
        y,
        z,
        vx: dx * (1 + rng.next() * 2) + rng.gauss() * 0.6,
        vy: dy * 1.6 + rng.gauss() * 0.5 + 0.2,
        vz: dz * (1 + rng.next() * 2) + rng.gauss() * 0.6,
        s: 0.035,
        s1: (0.14 + rng.next() * 0.16) * (0.7 + k * 0.4),
        life: 0.22 + rng.next() * 0.28,
        c: [0.21, 0.008, 0.006],
        a: 0.8,
        g: 2.5,
        drag: 5,
        spin: rng.gauss() * 2,
      });
    for (let i = 0; i < 6 + 10 * k; i++) {
      const v = 1.2 + rng.next() * 3.2;
      this.add({
        k: P.DROP,
        x,
        y,
        z,
        vx: dx * v + rng.gauss() * 1.2,
        vy: dy * v + rng.next() * 1.6,
        vz: dz * v + rng.gauss() * 1.2,
        s: 0.004 + rng.next() * 0.009,
        life: 1.6,
        c: [0.16, 0.006, 0.004],
        a: 1,
        g: 9.8,
        drag: 0.3,
        floor,
      });
    }
  }
}

// ── glass ─────────────────────────────────────────────────────────────────────────────────
export class Glass {
  constructor(scene, view, world) {
    this.view = view;
    this.world = world;
    const L = view.L.glass,
      N = L.length;
    this.list = L;
    const g = quadGeo();
    this.data = new Float32Array(N * 12);
    L.forEach((p, i) => {
      p.i = i;
      this.write(p);
    });
    const b = (this.buf = new THREE.InstancedInterleavedBuffer(this.data, 12));
    ['iA', 'iB', 'iC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
    g.instanceCount = N;
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      ...PREMUL,
      uniforms: { ...U },
      side: THREE.DoubleSide,
      vertexShader: `precision highp float; precision highp int; ${FRAME} in vec4 iA,iB,iC; out vec3 vW; flat out vec3 vN; out vec2 vP; flat out vec4 vI; flat out vec2 vWH; void main(){ float c=cos(iA.w),s=sin(iA.w); vec2 q=position.xy; vec3 t=vec3(c,0.,-s); vec3 w=iA.xyz+t*q.x*iB.x+vec3(0.,(q.y+.5)*iB.y+q.x*iB.x*iC.x,0.); vW=w; vN=vec3(s,0.,c); vP=(q+.5)*iB.xy; vWH=iB.xy; vI=vec4(iB.z,iB.w,iC.yz); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `${HEAD} in vec3 vW; flat in vec3 vN; in vec2 vP; flat in vec4 vI; flat in vec2 vWH; uniform sampler2D tNoise; layout(location=0) out vec4 o;
        vec2 h2(vec2 p){ return vec2(h12(p),h12(p+37.7)); }
        void main(){ vec3 v=normalize(cameraPosition-vW), n=dot(vN,v)<0.?-vN:vN; float edge=min(min(vP.x,vWH.x-vP.x),min(vP.y,vWH.y-vP.y)); float ed=0.;
          if(vI.x>.5){ vec2 q=vP*3.6+vI.z*17.; vec2 ip=floor(q); float d1=9.,d2=9.; vec2 id=vec2(0.),cp=vec2(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=ip+vec2(x,y); vec2 p=c+h2(c+vI.z*31.); float d=length((p-q)*vec2(1.,.62)); if(d<d1){d2=d1;d1=d;id=c;cp=p;} else if(d<d2) d2=d; } vec2 ce=(cp-vI.z*17.)/3.6; float e2=min(min(ce.x,vWH.x-ce.x),min(ce.y*1.3,(vWH.y-ce.y)*.8)); if(e2>.10+.22*h12(id+9.)*vI.w) discard; ed=smoothstep(.09,.0,d2-d1); if(d2-d1<.025) discard; }
          ed=max(ed,smoothstep(.012,.0,edge)*.6); vec4 a=texture(tNoise,vW.xy*.45+vW.zy*.45), b=texture(tNoise,(vW.xy+vW.zy)*1.9); float grime=smoothstep(.38,.8,a.r*.6+b.g*.4)*.30+smoothstep(.35,.0,vP.y)*.18+.025; vec3 nn=normalize(n+vec3(b.r-.5,b.g-.5,b.b-.5)*.018); float nv=clamp(dot(nn,v),0.,1.), fr=.04+.96*pow(1.-nv,5.); fr=min(fr*1.7,1.); vec3 avg; vec3 e=envTap(vW,reflect(-v,nn),int(vI.y),.04,avg)*uEnvOn; vec4 r_,g_,b_; probeSH(vW+n*.35,int(vI.y),r_,g_,b_); vec3 am=shEval(r_,g_,b_,n)+.6*shEval(r_,g_,b_,-n);
          vec3 c=e*fr; float al=fr; Surf s; s.p=vW; s.n=nn; s.ng=n; s.alb=vec3(.30,.30,.28); s.rough=.6; s.metal=0.; s.room=int(vI.y); s.ao=1.; s.em=vec3(0.); s.wrap=.6; s.ssrW=0.; float d=clamp(grime+ed*.35,0.,.7); vec3 dc=s.alb*am; if(uFlOn>0.){ vec3 l=uFlPos-vW; float q=length(l); l/=q; dc+=uFlCol*flCone(-l,q)*(s.alb*.5); float sp=pow(max(dot(reflect(-l,nn),v),0.),700.)*6.; c+=uFlCol*flCone(-l,q)*sp; } c+=dc*d; al+=(1.-al)*d; c+=vec3(.10,.22,.17)*am*ed*.6; o=vec4(c,min(al,.97)); }`,
    });
    this.mesh = prep(new THREE.Mesh(g, m), scene, 4);
    this.colOf = new Map();
    for (const c of world.cols)
      if (c.glass !== undefined) {
        const a = this.colOf.get(c.glass) || [];
        a.push(c);
        this.colOf.set(c.glass, a);
      }
    this.shards = new Shards(scene, view, world);
    for (const p of L) if (p.broken) this.shards.litter(p);
    this.wasBroken = L.map(p => p.broken);
    this.shards.keep();
  }
  write(p) {
    this.data.set([p.x, p.y, p.z, p.yaw, p.w, p.h, p.broken ? 1 : 0, p.room, p.shear || 0, (p.i * 0.6180339) % 1, 1, 0], p.i * 12);
  }
  reset(physics) {
    this.list.forEach((p, i) => {
      if (p.broken !== this.wasBroken[i]) {
        p.broken = this.wasBroken[i];
        for (const c of this.colOf.get(i) || [])
          if (c.off) {
            c.off = 0;
            physics.addCollider(c);
          }
      }
      this.write(p);
    });
    this.buf.clearUpdateRanges();
    this.buf.needsUpdate = true;
    this.shards.restore();
  }
  // returns the pane when a ray collider belongs to intact glass
  paneOf(c) {
    return c.glass !== undefined ? this.list[c.glass] : null;
  }
  break(p, hx, hy, hz, dx, dz, k = 1) {
    if (p.broken) return false;
    p.broken = 1;
    this.write(p);
    this.buf.clearUpdateRanges();
    this.buf.needsUpdate = true;
    for (const c of this.colOf.get(p.i) || []) if (!p.rail) c.off = 1;
    this.onBreak?.(p, this.colOf.get(p.i) || []);
    this.shards.burst(p, hx, hy, hz, dx, dz, k);
    return true;
  }
}
class Shards {
  constructor(scene, view, world, cap = 1500) {
    this.cap = cap;
    this.world = world;
    this.view = view;
    this.n = 0;
    this.head = 0;
    this.live = [];
    this.data = new Float32Array(cap * 12);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, -0.4, 0.55, 0, -0.25, 0.1, 0, 0.5, -0.35, 0, 0.35]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const b = (this.buf = new THREE.InstancedInterleavedBuffer(this.data, 12));
    b.setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iB', 'iC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
    g.instanceCount = 0;
    this.g = g;
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      ...PREMUL,
      uniforms: { ...U },
      side: THREE.DoubleSide,
      vertexShader: `precision highp float; precision highp int; ${FRAME} in vec4 iA,iB,iC; out vec3 vW,vN; flat out vec2 vI; vec3 qr(vec4 q,vec3 v){ vec3 t=2.*cross(q.xyz,v); return v+q.w*t+cross(q.xyz,t); } void main(){ vec3 p=position*vec3(iA.w,1.,iA.w*iC.y); vec3 w=qr(iB,p)+iA.xyz; vN=qr(iB,vec3(0.,1.,0.)); vW=w; vI=iC.xz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z-=.0002*gl_Position.w; }`,
      fragmentShader: `${HEAD} in vec3 vW,vN; flat in vec2 vI; layout(location=0) out vec4 o; void main(){ vec3 v=normalize(cameraPosition-vW), n=normalize(vN); if(dot(n,v)<0.) n=-n; n=normalize(n+vec3(h12(vec2(vI.y,1.))-.5,0.,h12(vec2(vI.y,2.))-.5)*.3); float fr=.05+.95*pow(1.-clamp(dot(n,v),0.,1.),5.); vec3 avg; vec3 e=envTap(vW,reflect(-v,n),int(vI.x),.08,avg)*uEnvOn; vec4 r_,g_,b_; probeSH(vW+vec3(0.,.3,0.),int(vI.x),r_,g_,b_); vec3 am=shEval(r_,g_,b_,vec3(0.,1.,0.)); vec3 c=e*min(fr*2.2,1.)+am*vec3(.10,.15,.135)*.35; if(uFlOn>0.){ vec3 l=uFlPos-vW; float d=length(l); l/=d; float sp=pow(max(dot(normalize(l+v),n),0.),90.); c+=uFlCol*flCone(-l,d)*(sp*5.+.03); } float a=min(fr*2.2,1.)*.8+.14; o=vec4(c,a); }`,
    });
    this.mesh = prep(new THREE.Mesh(g, m), scene, 3);
  }
  keep() {
    this.base = { n: this.n, head: this.head, data: this.data.slice(0, this.n * 12) };
  }
  restore() {
    this.live = [];
    this.n = this.base.n;
    this.head = this.base.head;
    this.data.set(this.base.data);
    this.g.instanceCount = this.n;
    this.buf.clearUpdateRanges();
    this.buf.needsUpdate = true;
  }
  put(s) {
    const o = s.i * 12;
    this.data.set([s.x, s.y, s.z, s.s, ...s.q, s.room, s.r, s.seed, 0], o);
    this.lo = Math.min(this.lo ?? 1e9, o);
    this.hiI = Math.max(this.hiI ?? 0, o + 12);
  }
  make(x, y, z, s) {
    const i = this.head;
    this.head = (this.head + 1) % this.cap;
    this.n = Math.max(this.n, i + 1);
    const a = rng.next() * 6.283;
    return { i, x, y, z, s, r: 0.5 + rng.next() * 0.8, seed: rng.next() * 100, q: [0, Math.sin(a / 2), 0, Math.cos(a / 2)], room: this.view.roomAt(x, y, z) };
  }
  litter(p) {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      side = p.i & 1 ? 1 : -1;
    for (let i = 0; i < 9; i++) {
      const t = (rng.next() - 0.5) * p.w,
        d = (rng.gauss() * 0.45 + 0.25) * side,
        x = p.x + c * t + s * d,
        z = p.z - s * t + c * d,
        g = this.world.ground(x, p.y + 0.4, z, 0.5);
      if (g.y < p.y - 0.6) continue;
      const q = this.make(x, g.y + 0.004, z, 0.03 + rng.next() * 0.09);
      this.put(q);
    }
    this.g.instanceCount = this.n;
    this.buf.needsUpdate = true;
  }
  burst(p, hx, hy, hz, dx, dz, k) {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      n = Math.round(Math.min(70, 18 + p.w * p.h * 16));
    for (let i = 0; i < n; i++) {
      const u1 = rng.next() - 0.5,
        v = rng.next(),
        x = p.x + c * u1 * p.w,
        y = p.y + v * p.h + u1 * p.w * (p.shear || 0),
        z = p.z - s * u1 * p.w,
        d = Math.hypot(x - hx, y - hy, z - hz),
        f = (2.6 * k) / (0.5 + d * d * 2),
        sh = this.make(x, y, z, 0.03 + rng.next() * rng.next() * 0.17);
      sh.vx = dx * f * (0.6 + rng.next()) + rng.gauss() * 0.4;
      sh.vy = rng.gauss() * 0.5 + f * 0.15;
      sh.vz = dz * f * (0.6 + rng.next()) + rng.gauss() * 0.4;
      sh.w = [rng.gauss() * 9, rng.gauss() * 5, rng.gauss() * 9];
      sh.wait = d * 0.035;
      this.live.push(sh);
    }
    this.g.instanceCount = this.n;
  }
  update(dt) {
    if (!this.live.length) return;
    const L = this.live;
    let n = 0;
    for (const s of L) {
      if (s.wait > 0) {
        s.wait -= dt;
        this.put(s);
        L[n++] = s;
        continue;
      }
      s.vy -= 9.8 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const [x, y, z, w] = s.q,
        [a, b, c] = s.w,
        h = dt * 0.5;
      s.q = [x + h * (a * w + b * z - c * y), y + h * (b * w + c * x - a * z), z + h * (c * w + a * y - b * x), w - h * (a * x + b * y + c * z)];
      const l = Math.hypot(...s.q);
      s.q = s.q.map(v => v / l);
      if (s.floor === undefined || Math.abs(s.vx) + Math.abs(s.vz) > 0.3) s.floor = this.world.ground(s.x, s.y + 0.15, s.z, 0.1).y;
      let rest = false;
      if (s.y < s.floor + 0.006) {
        s.y = s.floor + 0.006;
        if (s.vy < -1.1) {
          s.vy *= -0.22;
          s.vx *= 0.55;
          s.vz *= 0.55;
          s.w = s.w.map(v => v * 0.5);
        } else {
          rest = true;
          const a2 = rng.next() * 6.283;
          s.q = [rng.gauss() * 0.05, Math.sin(a2 / 2), rng.gauss() * 0.05, Math.cos(a2 / 2)];
          const m = Math.hypot(...s.q);
          s.q = s.q.map(v => v / m);
          s.y = s.floor + 0.004;
        }
      }
      this.put(s);
      if (!rest) L[n++] = s;
    }
    L.length = n;
    this.buf.clearUpdateRanges();
    this.buf.needsUpdate = true;
  }
}

// ── snow through the broken skylight, and dust in the air ─────────────────────────────────
export class Motes {
  constructor(scene, view) {
    const h = view.L.pois.sky.hole,
      N1 = 900,
      N2 = 700,
      N = N1 + N2,
      g = quadGeo(),
      d = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) d.set([Math.random(), Math.random(), Math.random(), i < N1 ? 0 : 1], i * 4);
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(d, 4));
    g.instanceCount = N;
    this.u = { ...U, uHole: u(new THREE.Vector4(...h)), uSnowOn: u(1), uDust: u(1) };
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      ...PREMUL,
      uniforms: this.u,
      vertexShader: `precision highp float; precision highp int; ${FRAME} ${PROBE} ${LIGHTS} uniform vec4 uHole; uniform float uSnowOn,uDust; in vec4 iA; out vec2 vP; out vec4 vC;
        void main(){ vec3 c; float s,a; float t=uTime; if(iA.w<.5){ float sp=.55+iA.y*.5; float f=fract(iA.y*7.13+iA.x*3.7-t*sp/12.6); c.y=f*12.6; float fall=1.-f; c.x=mix(uHole.x,uHole.y,iA.x)+sin(t*.7+iA.z*40.)*.25*(.3+fall)+fall*(iA.z-.5)*3.; c.z=mix(uHole.z,uHole.w,iA.z)+cos(t*.6+iA.x*37.)*.25*(.3+fall)+fall*(iA.x-.5)*2.6; s=.010+.012*iA.y; a=.85*uSnowOn*smoothstep(0.,.02,f); if(uSnowOn<.01) a=0.; }
          else { vec3 b=vec3(9.,5.,9.); vec3 q=iA.xyz*b+vec3(sin(t*.13+iA.y*30.)*.4+t*.035,sin(t*.17+iA.x*20.)*.3-t*.02,cos(t*.11+iA.z*25.)*.4); vec3 rel=mod(q-cameraPosition+b*.5,b)-b*.5; c=cameraPosition+rel; s=.0035+.004*iA.y; a=.5*uDust*smoothstep(4.5,2.5,length(rel))*smoothstep(.25,.8,length(rel)); }
          vec3 p=c; if(p.y>4.59&&p.y<5.67) p.y=p.y<5.15?4.59:5.67; vec3 e=((clamp((p-uP0)/uPC,vec3(0.),uPN-1.)+.5)/uPN).xzy; vec3 L=max(vec3(texture(tSHR,e).x,texture(tSHG,e).x,texture(tSHB,e).x),0.); if(uSunCol.x>0.){ vec4 k=uSunM*vec4(c,1.); vec3 z=k.xyz*.5+.5; if(all(greaterThan(z.xy,vec2(0.)))&&all(lessThan(z.xy,vec2(1.)))) L+=uSunCol*texture(tSun,vec3(z.xy,z.z-.001))*1.2; } if(uFlOn>0.){ vec3 l=c-uFlPos; float d=length(l); vec4 k=uFlM*vec4(c,1.); vec3 z=k.xyz/k.w*.5+.5; L+=uFlCol*flCone(l/d,d)*(k.w>0.?texture(tFl,vec3(z.xy,z.z-.0003)):0.)*1.4; }
          vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), V=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec3 w=c+(R*position.x+V*position.y)*s*2.; vP=position.xy*2.; vC=vec4(L*.8,a); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); if(a<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `precision highp float; in vec2 vP; in vec4 vC; layout(location=0) out vec4 o; void main(){ float a=smoothstep(1.,.2,length(vP))*vC.a; o=vec4(vC.rgb*a,a*.6); }`,
    });
    this.mesh = prep(new THREE.Mesh(g, m), scene, 5);
  }
}

// ── point lights: the six that matter most this frame ─────────────────────────────────────
export class PointLights {
  constructor() {
    this.list = new Set();
    this.tmp = [];
  }
  // l: {x,y,z,r,c:[r,g,b],k,life?}
  add(l) {
    l.t = 0;
    l.k ??= 1;
    this.list.add(l);
    return l;
  }
  remove(l) {
    this.list.delete(l);
  }
  update(dt, cam) {
    const T = this.tmp;
    T.length = 0;
    for (const l of this.list) {
      l.t += dt;
      let k = l.k;
      if (l.life) {
        if (l.t > l.life) {
          this.list.delete(l);
          continue;
        }
        k *= 1 - l.t / l.life;
      }
      if (l.flick) k *= l.flick(U.uTime.value);
      if (k <= 0.001) continue;
      const d = Math.hypot(l.x - cam.x, l.y - cam.y, l.z - cam.z);
      if (d > 26 + l.r) continue;
      l.s = (k * (l.c[0] + l.c[1] + l.c[2]) * l.r) / (1 + d * d * 0.02) + (l.life ? 1e3 : 0);
      l.kk = k;
      T.push(l);
    }
    T.sort((a, b) => b.s - a.s);
    const n = Math.min(6, T.length);
    U.uPtN.value = n;
    for (let i = 0; i < n; i++) {
      const l = T[i];
      U.uPt.value[i].set(l.x, l.y, l.z, l.r);
      U.uPtC.value[i].set(l.c[0] * l.kk, l.c[1] * l.kk, l.c[2] * l.kk);
    }
  }
}
