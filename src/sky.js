// Panoramic HDR sky dome with an analytic sun, optional second sky to blend towards (night), and a haze band where the city meets the air.
import * as THREE from 'three';
import { COMMON } from './shaders.js';
import { img } from './world.js';
const U = v => ({ value: v }); let geo; export let SKIES = null; export const loadSkies = async b => SKIES ||= await (await fetch(b + 'assets/skies.json')).json();
const VS = 'varying vec3 vD;uniform mat3 uRot;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(uRot*position,1.);gl_Position=p.xyww;}';
export const SKYFN = `uniform sampler2D tSky,tSky2;uniform vec4 uS1,uS2;uniform float uMix;
vec3 skyTex(sampler2D t,vec3 d,vec4 s){float el=asin(clamp(d.y,-1.,1.));el=el+s.w*sin(clamp(el,0.,1.5708)*2.);float v=(.5-el/PI)/s.z;vec2 u=vec2(atan(d.x,-d.z)/(2.*PI)+.5+s.y,min(v,.995));vec2 g=vec2(fwidth(u.x),0.);vec3 c=textureLod(t,u,0.).rgb;return c*c*s.x;}`;
export function makeSky(world, o) {
  geo ||= new THREE.SphereGeometry(1, 48, 32); const S = SKIES[o.sky], b = world.sim.base + 'assets/'; const par = (s, az, el) => new THREE.Vector4(s.scale * (o.gain ?? 1), 0, s.top, 0); const dir = o.sun || world.env.uSunDir.value;
  const u = { tSky: img(b + S.file, undefined, { wrapS: 1 }), tSky2: o.sky2 ? img(b + SKIES[o.sky2].file, undefined, { wrapS: 1 }) : U(null), uS1: U(par(S)), uS2: U(o.sky2 ? par(SKIES[o.sky2]) : new THREE.Vector4()), uMix: U(0), uSunDir: o.rot ? U(dir) : world.env.uSunDir, uSunC2: U(new THREE.Color(...(o.sunC || [1, .85, .6]))), uSunSz: U(o.sunSize ?? .0047), uGlow: U(o.glow ?? 1), uTintS: U(new THREE.Color(...(o.tint || [1, 1, 1]))), uGround: U(new THREE.Color(...(o.ground || S.hor))), uHaze: U(new THREE.Vector4(...(o.haze || S.hor), o.hazeK ?? 0)), uT: world.sim.G.uT, uRot: U(new THREE.Matrix3()) };
  if (o.rot) u.uRot.value.copy(o.rot); const align = (v, s, d) => { v.y = s.sunAz / 360 - (Math.atan2(d.x, -d.z) / (2 * Math.PI) + .5); const el = Math.asin(d.y), se = s.sunEl * Math.PI / 180; v.w = o.keepEl ? 0 : (se - el) / Math.max(.2, Math.sin(2 * el)); };
  align(u.uS1.value, S, dir); if (o.sky2) align(u.uS2.value, SKIES[o.sky2], dir); if (o.az2) u.uS2.value.y += o.az2; if (o.az) u.uS1.value.y += o.az;
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth, toneMapped: false, uniforms: u, vertexShader: VS, fragmentShader: `${COMMON}${SKYFN}varying vec3 vD;uniform vec3 uSunDir,uSunC2,uTintS,uGround;uniform vec4 uHaze;uniform float uSunSz,uGlow,uT;${o.pars || ''}
void main(){vec3 d=normalize(vD);vec3 c=skyTex(tSky,d,uS1);${o.sky2 ? 'if(uMix>0.)c=mix(c,skyTex(tSky2,d,uS2),uMix);' : ''}c*=uTintS;float sd=dot(d,uSunDir);float a=acos(clamp(sd,-1.,1.));vec3 sc=uSunC2*(1.-uMix);c+=sc*(smoothstep(uSunSz*1.25,uSunSz*.8,a)*60.*uGlow+uGlow*(.9*exp(-a*26.)+.18*exp(-a*7.)));
c=mix(c,uGround,smoothstep(.012,-.06,d.y));c=mix(c,uHaze.rgb,uHaze.w*exp(-max(d.y,0.)*11.));c*=.985+.03*hash(d.xy*3517.+d.z*911.);${o.extra || ''}gl_FragColor=vec4(c,1.);}` });
  const mesh = new THREE.Mesh(geo, m); mesh.name = 'sky'; mesh.renderOrder = 900; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.userData = { sky: 1 }; m.stencilWrite = false; world.addItem(o.room || 'ext', mesh, null, { always: true }); return { mesh, u, align: (d) => align(u.uS1.value, S, d) };
}
