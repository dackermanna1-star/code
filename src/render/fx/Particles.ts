import * as THREE from 'three';
import { U } from '../shared';

export const PK = { smoke: 0, spark: 1, shard: 2, drop: 3, glow: 4, dust: 5, flake: 6, star: 7 } as const;
export interface Emit { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; size?: number; grow?: number; life?: number; r?: number; g?: number; b?: number; a?: number; kind?: number; drag?: number; grav?: number; bounce?: number; spin?: number; add?: number }
const N = 1600, G = 320;

/** CPU-stepped billboards in one draw call. Premultiplied output lets smoke and sparks share a batch. */
export class Particles {
  private p = new Float32Array(N * 3); private v = new Float32Array(N * 3); private c = new Float32Array(N * 4); private life = new Float32Array(N); private max = new Float32Array(N); private size = new Float32Array(N); private grow = new Float32Array(N); private kind = new Uint8Array(N); private drag = new Float32Array(N); private grav = new Float32Array(N); private bounce = new Float32Array(N); private rot = new Float32Array(N); private spin = new Float32Array(N); private add = new Float32Array(N); /** road height under a cloud, so it thins out instead of being sliced by the ground */ private floor = new Float32Array(N);
  private head = 0; mesh: THREE.Mesh; private aP: THREE.InstancedBufferAttribute; private aC: THREE.InstancedBufferAttribute; private aV: THREE.InstancedBufferAttribute; private geo = new THREE.InstancedBufferGeometry(); private gn = 0; private gb = new Float32Array(G * 12); budget = 1;
  constructor(scene: THREE.Object3D, private ground: (x: number, y: number, z: number) => number) {
    const q = new THREE.PlaneGeometry(1, 1); this.geo.index = q.index; this.geo.setAttribute('position', q.getAttribute('position')); const mk = (k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array((N + G) * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aP = mk(4); this.aC = mk(4); this.aV = mk(4); this.geo.setAttribute('aP', this.aP); this.geo.setAttribute('aC', this.aC); this.geo.setAttribute('aV', this.aV); this.geo.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uNoise: U.uNoise, uSunCol: U.uSunCol, uAmb: U.uAmb, uSunDir: U.uSunDir, uNight: U.uNight, uFogD: U.uFogD, uFogCol: U.uFogCol, uTime: U.uTime },
      vertexShader: `attribute vec4 aP,aC,aV; varying vec2 vU; varying vec4 vC; varying vec2 vK; varying float vD; varying float vR; varying vec3 vW; varying float vG;
        void main(){ vG=1.; float k=floor(aV.w*.1+.001), add=aV.w-k*10.; vK=vec2(k,add); vC=aC; vU=position.xy*2.; vec4 mv=viewMatrix*vec4(aP.xyz,1.); float s=aP.w; vR=aV.x;
          if(k==1.||k==3.){ vec3 vel=(viewMatrix*vec4(aV.xyz,0.)).xyz; float sp=length(vel); vec2 d=length(vel.xy)>.05?normalize(vel.xy):vec2(0.,1.); float L=k==1.?clamp(sp*.022,.02,.7):clamp(sp*.014,.02,.4); mv.xy+=d*position.y*(L+s)+vec2(-d.y,d.x)*position.x*s; vR=0.; }
          else if(k==4.||k==7.){ mv.xy+=position.xy*s; mv.xyz*=1.-min(.35/max(-mv.z,.4),.4)*step(k,4.5); }
          else { float c=cos(aV.x),n=sin(aV.x); vec2 q=position.xy*s; if(k==2.||k==6.) q.x*=max(abs(cos(aV.x*3.1+aV.y)),.12); q=mat2(c,n,-n,c)*q; mv.xy+=q; if(k==0.||k==5.) vG=(aP.y+dot(q,viewMatrix[1].xy)-aV.z)/clamp(s*.45,.12,.7); }
          vD=-mv.z; vW=aP.xyz; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying vec2 vK; varying float vD; varying float vR; varying vec3 vW; varying float vG; uniform sampler2D uNoise; uniform vec3 uSunCol,uAmb,uSunDir,uFogCol; uniform float uNight,uFogD,uTime;
        void main(){ float r=length(vU), a=0.; vec3 c=vC.rgb; float k=vK.x;
          if(k==0.||k==5.){ vec2 q=vU*.16+vec2(vR*.31,vR*.17); float n=texture2D(uNoise,q+uTime*.006).r*.62+texture2D(uNoise,q*2.7-uTime*.01).g*.38; a=smoothstep(1.,.15,r+(n-.5)*.9)*smoothstep(1.,.7,r)*vC.a; float sh=.72+.28*clamp(-vU.y*-.5+.5,0.,1.); vec3 L=uAmb*1.05+uSunCol*.085*(sh+.25)+vec3(1.,.72,.45)*uNight*.16; c*=L*(.75+.5*n); a*=smoothstep(.4,3.6,vD)*smoothstep(0.,1.,vG); }
          else if(k==1.){ a=smoothstep(1.,.1,abs(vU.x))*smoothstep(1.,.3,abs(vU.y))*vC.a; }
          else if(k==2.||k==6.){ a=step(abs(vU.x)+abs(vU.y)*.7,.8)*vC.a; vec3 L=uAmb*.9+uSunCol*.05+vec3(1.,.72,.45)*uNight*.12; float gl=k==2.?step(.93,fract(vR*1.7))*2.2:0.; c=c*L+gl*(uSunCol*.25+uAmb); }
          else if(k==3.){ a=smoothstep(1.,.2,abs(vU.x))*smoothstep(1.,.2,abs(vU.y))*vC.a; c*=uAmb*1.3+uSunCol*.07+vec3(1.,.72,.45)*uNight*.2; }
          else if(k==4.){ float g=exp(-r*r*5.5)*(1.-smoothstep(.75,1.,r)); a=g*vC.a+pow(max(0.,1.-r*3.2),2.)*vC.a*1.5; }
          else { float s=max(0.,1.-abs(vU.y)*26.)*pow(max(0.,1.-abs(vU.x)),3.); a=(exp(-r*r*16.)+s*.8)*vC.a; }
          if(a<.004) discard; float f=exp(-uFogD*vD*(k==4.||k==7.?.5:1.)); if(k!=4.&&k!=7.) c=mix(uFogCol,c,f); else c*=f; gl_FragColor=vec4(c*a,a*(1.-vK.y)); }` });
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
  }
  emit(o: Emit) {
    if (this.budget < 1 && Math.random() > this.budget) return; const i = this.head; this.head = (i + 1) % N; const a = i * 3; this.p[a] = o.x; this.p[a + 1] = o.y; this.p[a + 2] = o.z; this.v[a] = o.vx ?? 0; this.v[a + 1] = o.vy ?? 0; this.v[a + 2] = o.vz ?? 0; const b = i * 4; this.c[b] = o.r ?? 1; this.c[b + 1] = o.g ?? 1; this.c[b + 2] = o.b ?? 1; this.c[b + 3] = o.a ?? 1; this.life[i] = this.max[i] = o.life ?? 1; this.size[i] = o.size ?? 0.2; this.grow[i] = o.grow ?? 0; this.kind[i] = o.kind ?? 0; this.drag[i] = o.drag ?? 0; this.grav[i] = o.grav ?? 0; this.bounce[i] = o.bounce ?? -1; this.rot[i] = Math.random() * 6.28; this.spin[i] = o.spin ?? 0; this.add[i] = o.add ?? 0; if (this.kind[i] === PK.smoke || this.kind[i] === PK.dust) this.floor[i] = this.ground(o.x, o.y + 0.5, o.z);
  }
  /** Drawn for one frame only. */
  glow(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a = 1, star = false) { if (this.gn >= G) return; const o = this.gn++ * 12, B = this.gb; B[o] = x; B[o + 1] = y; B[o + 2] = z; B[o + 3] = size; B[o + 4] = r; B[o + 5] = g; B[o + 6] = b; B[o + 7] = a; B[o + 11] = (star ? PK.star : PK.glow) * 10 + 1; }
  step(dt: number, cam: THREE.Vector3, windX = 0, windZ = 0) {
    let n = 0; const P = this.aP.array as Float32Array, C = this.aC.array as Float32Array, V = this.aV.array as Float32Array;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) continue; this.life[i] -= dt; if (this.life[i] <= 0) continue; const a = i * 3, k = this.kind[i], d = Math.exp(-this.drag[i] * dt); this.v[a] *= d; this.v[a + 1] = this.v[a + 1] * d - this.grav[i] * dt; this.v[a + 2] *= d; const w = k === PK.smoke || k === PK.dust ? 1 : 0;
      this.p[a] += (this.v[a] + windX * w) * dt; this.p[a + 1] += this.v[a + 1] * dt; this.p[a + 2] += (this.v[a + 2] + windZ * w) * dt;
      if (this.bounce[i] >= 0) { const h = this.ground(this.p[a], this.p[a + 1] + 0.5, this.p[a + 2]) + 0.015; if (this.p[a + 1] < h) { this.p[a + 1] = h; if (this.v[a + 1] < -0.6) this.v[a + 1] *= -this.bounce[i]; else { this.v[a + 1] = 0; this.spin[i] = 0; } this.v[a] *= 0.55; this.v[a + 2] *= 0.55; } }
      this.size[i] += this.grow[i] * dt; this.rot[i] += this.spin[i] * dt; const t = this.life[i] / this.max[i], x = this.p[a] - cam.x, z = this.p[a + 2] - cam.z; if (x * x + z * z > 32000) continue; const o = n * 4, b = i * 4; P[o] = this.p[a]; P[o + 1] = this.p[a + 1]; P[o + 2] = this.p[a + 2]; P[o + 3] = this.size[i];
      const fade = k === PK.smoke || k === PK.dust ? Math.min(1, (1 - t) * 7) * t * (1.6 - 0.6 * t) : k === PK.shard || k === PK.flake ? Math.min(1, t * 6) : t; C[o] = this.c[b]; C[o + 1] = this.c[b + 1] * (k === PK.spark ? 0.35 + 0.65 * t : 1); C[o + 2] = this.c[b + 2] * (k === PK.spark ? t * t : 1); C[o + 3] = this.c[b + 3] * fade;
      if (k === PK.spark || k === PK.drop) { V[o] = this.v[a]; V[o + 1] = this.v[a + 1]; V[o + 2] = this.v[a + 2]; } else { V[o] = this.rot[i]; V[o + 1] = i; V[o + 2] = this.floor[i]; } V[o + 3] = k * 10 + this.add[i]; n++;
    }
    for (let i = 0; i < this.gn; i++) { const s = i * 12, o = n * 4, B = this.gb; for (let q = 0; q < 4; q++) { P[o + q] = B[s + q]; C[o + q] = B[s + 4 + q]; V[o + q] = B[s + 8 + q]; } n++; }
    this.gn = 0; this.geo.instanceCount = n; for (const x of [this.aP, this.aC, this.aV]) { x.clearUpdateRanges(); x.addUpdateRange(0, n * 4); x.needsUpdate = true; }
  }
  clear() { this.life.fill(0); }
}

const SK = 2200;
/** Tyre marks as one ring-buffered strip mesh laid just above the road. */
export class Skids {
  mesh: THREE.Mesh; private pos = new Float32Array(SK * 12); private al = new Float32Array(SK * 4); private uv = new Float32Array(SK * 8); private head = 0; private last = new Map<number, { l: number[]; r: number[]; a: number; d: number }>(); private g = new THREE.BufferGeometry(); private lo = SK; private hi = -1;
  /** col = brightness of the mark; bright and thin for metal gouges, near black for rubber. */
  constructor(scene: THREE.Object3D, col = 0.012, groove = false) {
    const idx = new Uint32Array(SK * 6); for (let i = 0; i < SK; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); this.g.setIndex(new THREE.BufferAttribute(idx, 1)); this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.g.setAttribute('aA', new THREE.BufferAttribute(this.al, 1)); this.g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, uniforms: { uNoise: U.uNoise, uFogD: U.uFogD, uWet: U.uWet, uCol: { value: new THREE.Vector3(col, col * 0.98, col * 0.94) }, uAmb: U.uAmb, uSunCol: U.uSunCol, uGr: { value: groove ? 1 : 0 } }, vertexShader: 'attribute float aA; varying float vA; varying vec2 vU; varying float vD; void main(){ vA=aA; vU=uv; vec4 p=viewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float vA; varying vec2 vU; varying float vD; uniform sampler2D uNoise; uniform float uFogD,uWet,uGr; uniform vec3 uCol,uAmb,uSunCol; void main(){ float n=texture2D(uNoise,vec2(vU.y*.21,vU.x*.13)).r; float tr=.72+.28*smoothstep(.25,.4,abs(fract(vU.x*3.)-.5)); float e=smoothstep(0.,.12,vU.x)*smoothstep(1.,.88,vU.x); if(uGr>.5){ float l=0.; for(int i=0;i<4;i++){ float f=float(i), c=.14+.24*f+.09*sin(vU.y*(1.1+f*.7)+f*9.); l=max(l,smoothstep(.055,.02,abs(vU.x-c))*step(.3,texture2D(uNoise,vec2(vU.y*.13+f*.37,f*.21)).g)); } tr=l; e=1.; } float a=vA*e*tr*(.55+.8*n)*exp(-uFogD*vD)*(1.-uWet*.6); vec3 c=uGr>.5?uCol*(uAmb+uSunCol*.3):uCol; gl_FragColor=vec4(c,clamp(a,0.,.82)); }' });
    this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  /** key identifies a wheel. intensity 0 lifts the pen. */
  mark(key: number, x: number, y: number, z: number, dx: number, dz: number, w: number, a: number) {
    const L = this.last.get(key); if (a < 0.03) { if (L) this.last.delete(key); return; } const nx = dz * w * 0.5, nz = -dx * w * 0.5, l = [x + nx, y + 0.012, z + nz], r = [x - nx, y + 0.012, z - nz]; if (!L) { this.last.set(key, { l, r, a: 0, d: 0 }); return; }
    const step = Math.hypot((l[0] + r[0]) / 2 - (L.l[0] + L.r[0]) / 2, (l[2] + r[2]) / 2 - (L.l[2] + L.r[2]) / 2); if (step < 0.16) return; if (step > 4) { this.last.set(key, { l, r, a: 0, d: 0 }); return; }
    const i = this.head; this.head = (i + 1) % SK; this.pos.set([...L.l, ...L.r, ...r, ...l], i * 12); this.al.set([L.a, L.a, a, a], i * 4); this.uv.set([0, L.d, 1, L.d, 1, L.d + step, 0, L.d + step], i * 8); this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); this.last.set(key, { l, r, a, d: L.d + step });
  }
  flush() { if (this.hi < 0) return; for (const [n, k] of [['position', 12], ['aA', 4], ['uv', 8]] as const) { const a = this.g.getAttribute(n) as THREE.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(this.lo * k, (this.hi - this.lo + 1) * k); a.needsUpdate = true; } this.lo = SK; this.hi = -1; }
  clear() { this.al.fill(0); this.lo = 0; this.hi = SK - 1; this.last.clear(); }
}

/** Picks the most important moving lights each frame and packs them for the world shaders. */
export class DynLights {
  private l: { p: number; d: number[] }[] = []; max = 6;
  add(x: number, y: number, z: number, range: number, r: number, g: number, b: number, prio = 1, beam = false, dx = 0, dy = 0, dz = 0) { this.l.push({ p: prio, d: [x, y, z, range, r, g, b, beam ? 1 : 0, dx, dy, dz, 0] }); }
  commit(cam: THREE.Vector3) { for (const q of this.l) q.p = (q.p * q.d[3]) / (12 + Math.hypot(q.d[0] - cam.x, q.d[2] - cam.z)); this.l.sort((a, b) => b.p - a.p); const n = Math.min(this.l.length, this.max, 8); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) U.uDyn.value[i * 3 + k].fromArray(this.l[i].d, k * 4); U.uDynN.value = n; this.l.length = 0; }
}

/** GPU rain: streaks wrapped around the camera, slanted by wind and relative speed. */
export class Rain {
  mesh: THREE.Mesh; private g = new THREE.InstancedBufferGeometry(); private m: THREE.ShaderMaterial; private vel = new THREE.Vector3(); shelter = 0; count = 3600;
  constructor(scene: THREE.Object3D) {
    const q = new THREE.PlaneGeometry(1, 1); this.g.index = q.index; this.g.setAttribute('position', q.getAttribute('position')); const s = new Float32Array(6000 * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); this.g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: { value: 0 }, uV: { value: this.vel }, uCamV: { value: new THREE.Vector3() }, uA: { value: 0 }, uAmb: U.uAmb, uNight: U.uNight, uDyn: U.uDyn, uDynN: U.uDynN, uOff: { value: new THREE.Vector3() } },
      vertexShader: `attribute vec4 aS; uniform vec3 uV,uCamV,uOff,uAmb; uniform float uT,uNight,uA; uniform vec4 uDyn[24]; uniform int uDynN; varying vec2 vU; varying vec4 vC; void main(){ vec3 B=vec3(34.,17.,34.); vec3 p=fract(aS.xyz+uOff/B)*B-B*.5; p+=cameraPosition; vec3 rv=(uV*(.85+.3*aS.w)-uCamV); vec3 d=normalize(rv); float L=clamp(length(rv)*.026,.18,1.3); vec3 c=normalize(p-cameraPosition); vec3 s=normalize(cross(d,c)); float dist=length(p-cameraPosition); float w=.0035+dist*.00065; vec3 q=p+d*position.y*L+s*position.x*w; vU=uv; vec3 col=uAmb*.9+vec3(1.,.72,.45)*uNight*.10; for(int i=0;i<uDynN&&i<4;i++){ vec3 e=p-uDyn[i*3].xyz; float r=length(e); if(r<uDyn[i*3].w*.7){ vec4 C=uDyn[i*3+1]; float k=1./(r*r+6.); if(C.w>.5){ float f=dot(e/r,uDyn[i*3+2].xyz); k*=smoothstep(.72,.97,f)*1.4; } col+=C.rgb*k*.09; } } vC=vec4(col,uA*smoothstep(.6,2.5,dist)*smoothstep(17.,9.,dist)); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){ float a=smoothstep(0.,.35,vU.x)*smoothstep(1.,.65,vU.x)*smoothstep(0.,.3,vU.y)*smoothstep(1.,.6,vU.y)*vC.a; gl_FragColor=vec4(vC.rgb*a,a*.55); }' });
    this.mesh = new THREE.Mesh(this.g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh);
  }
  update(dt: number, amount: number, camV: THREE.Vector3, wx: number, wz: number) { const a = amount * (1 - this.shelter); this.mesh.visible = a > 0.01; if (!this.mesh.visible) return; this.vel.set(wx, -9.5, wz); const u = this.m.uniforms; u.uCamV.value.copy(camV).clampLength(0, 45); u.uOff.value.x += (wx - camV.x) * dt; u.uOff.value.y += (-9.5 - camV.y) * dt; u.uOff.value.z += (wz - camV.z) * dt; u.uA.value = 0.28 + 0.4 * a; this.g.instanceCount = Math.floor(this.count * Math.min(1, 0.25 + a)); }
}
