// Values every shader shares. One object, mutated in place, spread into each program's uniforms.
import * as THREE from 'three'
// buildings have ids 0 to 30; 31 marks geometry that belongs to none
export const NOH=31
export const WORLD={x0:-72,z0:-56,w:144,d:112}            // metres covered by the light field / blood map
export const U={
  uTime:{value:0},uLF0:{value:null},uLF1:{value:null},uOcc:{value:null},uPaint:{value:null},uScar:{value:null},uStone:{value:null},uMask:{value:null},uNoise:{value:null},
  uWorld:{value:new THREE.Vector4(WORLD.x0,WORLD.z0,1/WORLD.w,1/WORLD.d)},
  uPlayer:{value:new THREE.Vector3()},uCam:{value:new THREE.Vector3()},uCamF:{value:new THREE.Vector2(0,-1)},
  uCut:{value:new Float32Array(32)},uCutTop:{value:9}/*above the tallest roof*/,uPower:{value:1},uWet:{value:0},uNow:{value:0},uIndoor:{value:.22},uLightning:{value:0},
  uPrevC:{value:null},uPrevD:{value:null},uPrevVP:{value:new THREE.Matrix4()},uSSR:{value:1},uSkyCol:{value:new THREE.Color(.02,.03,.05)},
  uWind:{value:new THREE.Vector3(.8,.3,.5)},uShk:{value:[...Array(3)].map(()=>new THREE.Vector4(0,0,-1,0))}/*blast waves crossing the street: x,z,radius,push*/,uBend:{value:[...Array(12)].map(()=>new THREE.Vector4(0,-99,0,0))}
}
// two low beams: d = where the point is seen from the middle of the car (left, up, ahead), s = half the distance between the lamps.
// A hot band just under the cut-off that reaches far down the road, a wide soft skirt, hardly anything above
export const GLSL_BEAM=/*glsl*/`float carBeam(vec3 d,float s,float dip){float I=0.;for(int i=0;i<2;i++){float o=i==0?s:-s,z=max(d.z,.05),a=(d.x-o)/z,e=d.y/z-dip;a-=.03*sign(-o);float k=smoothstep(.02,-.012,e+.012*smoothstep(.0,-.25,a));float hot=exp(-a*a/.035)*exp(-(e+.03)*(e+.03)/.0028),wide=.26*exp(-a*a/.34)/(1.+e*e/.007);I+=(hot+wide)*k+.012*exp(-a*a/.3)*exp(-max(e,0.)*9.);if(s<.01)break;}return I*step(0.,d.z);}
`
export const GLSL_WORLD=/*glsl*/`
uniform sampler2D uLF0,uLF1,uOcc,uPaint,uMask,uNoise;uniform vec4 uWorld;uniform vec3 uPlayer,uCam,uSkyCol,uWind;uniform vec2 uCamF;uniform float uTime,uWet,uNow,uIndoor,uLightning,uSSR;
vec2 wuv(vec2 xz){return (xz-uWorld.xy)*uWorld.zw;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`
// broken stuff lying close-packed: distance to the nearest fragment's edge, two random numbers of its own.
// Worked out once into a tile of 16 by 16 fragments; shaders only look it up
export const STONE_BAKE=/*glsl*/`varying vec2 vUv;float rh(vec2 p){p=mod(p,16.);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}vec2 rh2(vec2 p){return vec2(rh(p),rh(p+vec2(5.,9.)));}
void main(){vec2 x=vUv*16.,c=floor(x),f=fract(x);float a=9.,b=9.;vec2 id=c;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=rh2(c+g)*.86+.07-f+g;float d=dot(o,o);if(d<a){b=a;a=d;id=c+g;}else if(d<b)b=d;}gl_FragColor=vec4((sqrt(b)-sqrt(a))*.8,rh(id+vec2(3.,1.)),rh(id+vec2(7.,12.)),1.);}`
export const GLSL_STONES=/*glsl*/`uniform sampler2D uStone;vec3 stones(vec2 x){vec3 s=texture2D(uStone,x*.0625).rgb;return vec3(s.r*1.25,s.gb);}
`
