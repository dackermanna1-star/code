// Architectural glass. Blend = reflection + background * transmittance: double-surface Fresnel, room or terrace reflections, green edge tint,
// fingerprints and dried water spots that only show against light, and live rain beads and runs on the weather side.
import * as THREE from 'three';
import { mat, streamTex } from '../core/materials.js'; import { G } from '../core/glsl.js';
export const EXT = 12; // probe slot captured on the south terrace
const FP = /* glsl */`
uniform float uFogG;
vec4 drops(vec2 p,float k){ // xy = lens offset, z = mask, w = trail
  vec3 r=vec3(0.);float tr=0.;
  for(int L=0;L<2;L++){float s=L==0?46.:21.;vec2 q=p*s+float(L)*9.7,c=floor(q);vec2 h=h22(c);float life=fract(h.x*7.+uTime*(.015+.05*h.y)*(.3+uRain));float sz=(.16+.28*h.y)*smoothstep(0.,.12,life)*smoothstep(1.,.8,life)*step(h12(c+4.4),k*(L==0?.85:.6));vec2 d=fract(q)-.5-(h-.5)*.45;d.y*=.86;float m=smoothstep(sz,sz*.72,length(d));r.xy=mix(r.xy,d/max(sz,.01),m);r.z=max(r.z,m);}
  float cx=floor(p.x*9.);float h=h11(cx+3.7);float sp=(.10+.35*h)*(.3+uRain);float y=p.y*.42+uTime*sp*.42+h*13.;float id=floor(y),f=fract(y);float on=step(h11(cx*1.3+id*7.1),k*.55);float wob=(texture(uNoise,vec2(p.y*.21,cx*.13+h)).g-.5)*.055;float dx=p.x-(cx+.5+(h-.5)*.5)/9.-wob;float head=on*smoothstep(.0075,.0045,length(vec2(dx,(f-.12)*2.2*.11)));tr=on*smoothstep(.0045,.0015,abs(dx))*step(.12,f)*smoothstep(.95,.2,f)*.8;r.xy=mix(r.xy,vec2(dx/.006,(f-.12)*8.),head);r.z=max(r.z,head);
  return vec4(r,tr);}
`;
export function glassMat(o = {}) {
  const m = mat({ color: 0xffffff, rough: .02, transparent: true, double: true, nolocal: true, wet: false, map: streamTex('assets/tex/smudge.jpg', { mean: [0, 0, 0], pri: 3 }), uniforms: { uFogG: { value: o.frost || 0 } }, hooks: {
    key: 'glass' + (o.frost ? 'f' : '') + (o.rail ? 'r' : ''), fpars: FP, color: 'vec3 smg=diffuseColor.rgb;diffuseColor=vec4(1.);', final: /* glsl */`
{vec3 V=vW,N=nW;vec2 guv=vMapUv*vec2(1.9,1.9);float sky=giv.a;bool inC=isDry(cameraPosition);float wet=uWet*rainOpen(vWP+vec3(0.,.0,0.)+(inC?-V:V)*.25);
 vec4 dr=vec4(0.);if(wet>.01)dr=drops(guv,wet);
 vec2 sm=smg.rg;float far=smoothstep(26.,5.,length(vViewPosition));
 float c0=abs(dot(N,V));float F=.04+.96*pow(1.-c0,5.);F=2.*F/(1.+F);
 vec3 R=reflect(-V,N);vec3 P=vWP+V*.35;int rm=roomAt(P);vec3 rf;
 vec3 wob=vec3(texture(uNoise,guv*.05).r-.5,0.,texture(uNoise,guv*.05+.5).r-.5)*.006;R=normalize(R+wob);
 float rg=${o.frost ? '.55' : '.02'};
 if(rm>=1&&uPrPos[rm].w>.5)rf=specEnv(P,R,rg,1.,giv.rgb);else if(rm<0&&uPrPos[${EXT}].w>.5&&vWP.z>4.){vec3 d=R;if(d.y<-.001){float t=min((vWP.y+.02)/-d.y,60.);d=vWP+d*t-uPrPos[${EXT}].xyz;}rf=atlas(${EXT},normalize(d),rg);}
 else if(rm>=0)rf=giv.rgb*.3;else rf=mix(giv.rgb*.12,skyRefl(R,rg),smoothstep(-.1,.08,R.y));
 vec3 c=rf*F;float T=(1.-F)*.90*mix(1.,.9,pow(1.-c0,3.));
 // grease and mineral spots scatter whatever light crosses the pane
 float grease=sm.r*far,spot=sm.g*far;float fw=pow(max(0.,dot(-V,uSunDir)),48.);vec3 li=giv.rgb*.10+keyC*(.012+.55*fw);c+=li*(grease*.55+spot*.42+.0025);T*=1.-grease*.16-spot*.12;
 if(dr.z>0.){vec3 X=normalize(cross(vec3(0.,1.,0.),N));vec3 dn=normalize(N*sign(dot(N,V))+(X*dr.x+vec3(0.,1.,0.)*dr.y)*.75);vec3 rr=refract(-V,dn,1./1.33);rr=normalize(mix(-V,rr,2.4));vec3 th=rr.y>-.05?skyRefl(rr,.12):mix(uPrPos[${EXT}].w>.5?atlas(${EXT},rr,.2):giv.rgb*.2,skyRefl(vec3(rr.x,.02,rr.z),.2),.35);float rim=smoothstep(.55,1.,length(dr.xy));c=mix(c,th*(1.-.55*rim)+rf*.05,dr.z*.86);T=mix(T,.10,dr.z*.86);}
 T*=1.-dr.w*.10;c+=giv.rgb*dr.w*.012;
 ${o.frost ? 'c+=giv.rgb*.115;T*=.10;' : ''}
 outgoingLight=c;diffuseColor.a=T;}`, compile: sh => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor.rgb=applyAtmos(min(gl_FragColor.rgb,vec3(400.)),vWP);', '{vec3 d=vWP-cameraPosition;float L=length(d);d/=L;float w=waterPath(cameraPosition,d,L);gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(200.))*exp(-L*uFog.x*1.2-L*uFog.z)*exp(-w*.09);if(w<=0.&&L>6.)gl_FragColor.rgb+=airFog(vec3(0.),cameraPosition,d,L)*(1.-gl_FragColor.a);}'); } } });
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.SrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.depthWrite = false; m.forceSinglePass = true; return m;
}
export const uvPane = (g, s = 1) => g;
