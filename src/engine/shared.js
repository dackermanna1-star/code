// Values every shader shares. One object, mutated in place, spread into each program's uniforms.
import * as THREE from 'three'
export const WORLD={x0:-72,z0:-56,w:144,d:112}            // metres covered by the light field / blood map
export const U={
  uTime:{value:0},uLF0:{value:null},uLF1:{value:null},uOcc:{value:null},uPaint:{value:null},uMask:{value:null},uNoise:{value:null},
  uWorld:{value:new THREE.Vector4(WORLD.x0,WORLD.z0,1/WORLD.w,1/WORLD.d)},
  uPlayer:{value:new THREE.Vector3()},uCam:{value:new THREE.Vector3()},uCamF:{value:new THREE.Vector2(0,-1)},
  uCut:{value:new Float32Array(10)},uWet:{value:0},uNow:{value:0},uIndoor:{value:.22},uLightning:{value:0},
  uPrevC:{value:null},uPrevD:{value:null},uPrevVP:{value:new THREE.Matrix4()},uSSR:{value:1},uSkyCol:{value:new THREE.Color(.02,.03,.05)},
  uWind:{value:new THREE.Vector3(.8,.3,.5)},uBend:{value:[...Array(12)].map(()=>new THREE.Vector4(0,-99,0,0))}
}
export const GLSL_WORLD=/*glsl*/`
uniform sampler2D uLF0,uLF1,uOcc,uPaint,uMask,uNoise;uniform vec4 uWorld;uniform vec3 uPlayer,uCam,uSkyCol,uWind;uniform vec2 uCamF;uniform float uTime,uWet,uNow,uIndoor,uLightning,uSSR;
vec2 wuv(vec2 xz){return (xz-uWorld.xy)*uWorld.zw;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`
