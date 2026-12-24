// Stateless GPU particles: position is a closed-form function of time and seed, so an emitter costs one draw call and no CPU.
import * as THREE from 'three';
import { G, LIB, LIB_U, bindGlobals } from '../core/glsl.js';
const VS = /* glsl */`
uniform float uTime,uCurl,uLife,uGrav,uGrow,uStretch,uOn,uT0,uDrag,uFade;uniform vec3 uO,uV,uS,uSV;uniform vec2 uSize;uniform vec4 uWind;uniform float uWindK;attribute vec4 seed;varying vec2 vQ;varying float vA;varying vec3 vWP;varying float vSd;
void main(){float t,al=1.;if(uT0>=0.){t=(uTime-uT0)*(.8+.4*seed.w);al=step(t,uLife);}else t=fract(uTime/uLife*(.85+.3*seed.w)+seed.x*7.13)*uLife;float u=t/uLife;
 vec3 r=seed.xyz*2.-1.;float ds=sqrt(seed.y),da=seed.x*6.2831*5.;vec3 o=uO+vec3(cos(da)*ds*uS.x,r.z*uS.y,sin(da)*ds*uS.z);vec3 v=uV+vec3(fract(seed.x*31.7)*2.-1.,fract(seed.y*17.3)*2.-1.,fract(seed.z*23.1)*2.-1.)*uSV;
 float td=uDrag>0.?(1.-exp(-t*uDrag))/uDrag:t;vec3 p=o+v*td+vec3(0.,-.5*uGrav*t*t,0.)+vec3(uWind.x,0.,uWind.y)*uWind.z*uWindK*t;vec3 vel=v*exp(-t*uDrag)+vec3(0.,-uGrav*t,0.);
 float s=mix(uSize.x,uSize.y,pow(u,uGrow))*(.6+.8*seed.z);vA=al*uOn*smoothstep(0.,uFade,u)*smoothstep(1.,1.-uFade*2.,u);vQ=position.xy*2.;vSd=seed.w;
 vec4 c=viewMatrix*vec4(p,1.);if(uStretch>0.){vec3 vv=(viewMatrix*vec4(vel,0.)).xyz;vec2 d=length(vv.xy)>1e-3?normalize(vv.xy):vec2(0.,1.);c.xy+=d*position.y*(s+length(vv.xy)*uStretch)+vec2(-d.y,d.x)*position.x*s;}else{float a=seed.x*6.28+t*(seed.y-.5)*.6;c.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*s;}
 vWP=(inverse(viewMatrix)*c).xyz;gl_Position=projectionMatrix*c;}`;
const FS = 'precision highp sampler3D;' + LIB_U + LIB + /* glsl */`
uniform vec4 uCol;uniform float uSoft,uEmit;varying vec2 vQ;varying float vA;varying vec3 vWP;varying float vSd;
void main(){float r=length(vQ);if(r>1.||vA<.004)discard;float a;if(uSoft>.5){float n=texture(uNoise,vQ*.16+vSd*3.).r;a=smoothstep(1.,.1,r+(n-.5)*.7);}else a=smoothstep(1.,.5,r);a*=vA*uCol.a;
 vec3 V=normalize(vWP-cameraPosition);vec3 li=gi(vWP,vec3(0.,1.,0.)).rgb*.32+uSunCol*(.06+.35*pow(max(0.,dot(V,uSunDir)),10.))*(isDry(vWP)?.12:1.);vec3 c=mix(li,vec3(1.),uEmit)*uCol.rgb;vec3 d=vWP-cameraPosition;float L=length(d);c=airFog(c,cameraPosition,d/L,L);gl_FragColor=vec4(c,a);}`;
export class Puffs {
  constructor(o) { // o: n,pos,vel,spread,spreadV,life,size:[a,b],grav,stretch,color,alpha,soft,add,wind
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(o.n * 4); for (let i = 0; i < s.length; i++)s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = o.n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...o.pos), o.bound || 8);
    const v = a => new THREE.Vector3(...(a || [0, 0, 0])); const U = this.u = { uO: { value: v(o.pos) }, uV: { value: v(o.vel) }, uS: { value: v(o.spread) }, uSV: { value: v(o.spreadV) }, uLife: { value: o.life }, uSize: { value: new THREE.Vector2(...o.size) }, uGrav: { value: o.grav || 0 }, uGrow: { value: o.grow || .7 }, uStretch: { value: o.stretch || 0 }, uOn: { value: o.on ?? 1 }, uT0: { value: o.burst ? 0 : -1 }, uDrag: { value: o.drag || 0 }, uFade: { value: o.fade ?? .2 }, uWindK: { value: o.wind || 0 }, uCol: { value: new THREE.Vector4(...(o.color || [1, 1, 1]), o.alpha ?? .4) }, uSoft: { value: o.soft === false ? 0 : 1 }, uEmit: { value: o.emit || 0 } };
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: {}, transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending }); bindGlobals(m, U); this.m = new THREE.Mesh(g, m); this.m.layers.set(o.layer || 4); this.m.renderOrder = o.order || 30; this.m.frustumCulled = !o.nocull; this.m.name = 'puffs'; if (o.on === 0 || o.burst) this.m.visible = false; this.life = o.life; this.k = o.on ?? 1; (o.parent).add(this.m);
  }
  set(on) { this.t = on ? 1 : 0; this.m.visible = true; } // eased by step
  step(dt) { if (this.t === undefined) return; this.k += (this.t - this.k) * Math.min(1, dt * 4); this.u.uOn.value = this.k; if (!this.t && this.k < .01) this.m.visible = false; }
  at(x, y, z) { this.u.uO.value.set(x, y, z); this.m.geometry.boundingSphere.center.set(x, y, z); return this; }
  fire(x, y, z, vy, on = 1) { this.at(x, y, z); this.u.uT0.value = G.uTime.value; this.u.uOn.value = on; if (vy !== undefined) this.u.uV.value.y = vy; this.m.visible = true; this.end = G.uTime.value + this.life * 1.3; }
}
export class FX {
  constructor(scene) { this.scene = scene; this.l = []; this.bursts = []; for (let i = 0; i < 6; i++)this.bursts.push(this.add({ n: 90, pos: [0, 0, 0], vel: [0, 2.6, 0], spread: [.25, .02, .25], spreadV: [1.5, 1.1, 1.5], life: 1.1, size: [.03, .012], grav: 9.8, stretch: .02, alpha: .75, soft: false, burst: 1, bound: 3, fade: .02 })); this.bi = 0; this.sheets = []; for (let i = 0; i < 3; i++)this.sheets.push(this.add({ n: 22, pos: [0, 0, 0], vel: [0, 1.3, 0], spread: [.4, .02, .4], spreadV: [.8, .6, .8], life: 1.0, size: [.25, .9], grav: 3, alpha: .30, burst: 1, bound: 3, fade: .1 })); }
  add(o) { const p = new Puffs({ parent: this.scene, ...o }); this.l.push(p); return p; }
  splash(x, y, z, k = 1) { const p = this.bursts[this.bi++ % 6]; p.u.uS.value.set(.2 * k + .05, .02, .2 * k + .05); p.u.uSV.value.set(1.2 * k + .3, 1 * k, 1.2 * k + .3); p.fire(x, y, z, 1.2 + 1.9 * k, Math.min(1, .4 + k)); if (k > .5) { const s = this.sheets[this.bi % 3]; s.fire(x, y, z, 1.4 * k); } }
  shower(x, y, z, floor, r) { const h = y - floor; const a = this.add({ n: 420, pos: [x, y, z], vel: [0, -2.4, 0], spread: [r, .01, r], spreadV: [.12, .3, .12], life: h / 4.3, size: [.0032, .0032], grav: 5, stretch: .022, alpha: .5, soft: false, on: 0, bound: 2.5, fade: .01, layer: 4 }), b = this.add({ n: 26, pos: [x, floor + .5, z], vel: [0, .28, 0], spread: [.35, .4, .35], spreadV: [.12, .1, .12], life: 4.5, size: [.35, 1.1], alpha: .085, on: 0, bound: 3 }), c = this.add({ n: 120, pos: [x, floor + .01, z], vel: [0, .9, 0], spread: [r * 1.5, 0, r * 1.5], spreadV: [.7, .4, .7], life: .3, size: [.006, .003], grav: 9, alpha: .5, soft: false, on: 0, bound: 2, fade: .05 }); return { set: v => { a.set(v); b.set(v); c.set(v); } }; }
  steam(x, y, z, s = 1, parent) { return this.add({ n: 16, pos: [x, y, z], vel: [0, .30 * s, 0], spread: [.03 * s, .01, .03 * s], spreadV: [.05, .06, .05], life: 2.4, size: [.03 * s, .30 * s], alpha: .20, on: 0, bound: 1.5 }); }
  step(dt) { const t = G.uTime.value; for (const p of this.l) { p.step(dt); if (p.end && t > p.end) { p.end = 0; p.m.visible = false; } } }
}
