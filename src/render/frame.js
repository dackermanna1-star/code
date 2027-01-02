// The per-frame uniform block shared by every program, and the GLSL that goes with it.
export const ROWS = [['VP', 'mat4'], ['iVP', 'mat4'], ['pVP', 'mat4'], ['V', 'mat4'], ['cam', 'vec4'], ['camF', 'vec4'], ['res', 'vec4'], ['jit', 'vec4'], ['sunDir', 'vec4'], ['sunCol', 'vec4'], ['sky', 'vec4', 5], ['sunGI', 'vec4'],
  ['casc', 'mat4', 4], ['cascI', 'vec4', 4], ['fMat', 'mat4'], ['fPos', 'vec4'], ['fDir', 'vec4'], ['fCol', 'vec4'], ['tPos', 'vec4'], ['tCol', 'vec4'], ['tAmb', 'vec4'], ['vpl', 'vec4'], ['vplN', 'vec4'], ['vplC', 'vec4'],
  ['wx', 'vec4'], ['wind', 'vec4'], ['rainM', 'vec4'], ['cloud', 'vec4'], ['cloudOff', 'vec4'], ['fog', 'vec4'], ['fogC', 'vec4'], ['lutS', 'vec4'], ['rooms', 'vec4', 360]];
/* cam.w time | camF forward, w frame | res render w,h,1/w,1/h | jit xy ndc jitter, z mip bias | sunDir.w 1 when moon | sunCol.w direct strength 0/1
   sky[i].rgb lobes (+x,-x,+z,-z,up) | sunGI rgb illuminance, w key index | cascI: texel size m, atlas ox, oy, depth range m | fCol.w tan outer | tPos.w radius | wx: wetness, puddle level, rain rate, splash clock
   wind: dir x,z, speed 0..1, phase | rainM: centre x,z, half extent, top y | cloud: coverage, thickness, shadow strength, base km | cloudOff xy, blend old/new | fog: density, mist, height, visibility  | fogC rgb | lutS: sky scale, cloud scale new, cloud scale old, star level */
export const COMMON = `
const float PI=3.14159265; const float TAU=6.2831853;
float sat(float x){return clamp(x,0.,1.);} vec3 sat3(vec3 x){return clamp(x,0.,1.);}
float ign(vec2 p){ p+=5.588238*mod(camF.w,64.); return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 h31(float p){ vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 wpos(vec2 uv,float z){ vec4 p=iVP*vec4(uv*2.-1.,z*2.-1.,1.); return p.xyz/p.w; }
`;
export const SKY_LOOK = `
vec3 skyLum(vec3 d){ float e=asin(clamp(d.y,-1.,1.))*.63661977; return texture(skyLUT,vec2(atan(d.x,-d.z)*.15915494,.5+.5*sign(e)*sqrt(abs(e)))).rgb*lutS.x; }
vec2 hemi(vec3 d){ vec2 p=d.xz/(abs(d.x)+abs(d.y)+abs(d.z)); return vec2(p.x+p.y,p.x-p.y)*.5+.5; }
vec4 clouds(vec3 d,float lod){ if(d.y<.004)return vec4(0,0,0,1); vec2 u=hemi(d); float px=1./float(textureSize(cloudMap,0).x); vec2 e=vec2(.9,.35)*px,k=vec2(-.35,.9)*px; vec4 a=(textureLod(cloudOld,u+e,lod)+textureLod(cloudOld,u-e,lod)+textureLod(cloudOld,u+k,lod)+textureLod(cloudOld,u-k,lod))*.25,b=(textureLod(cloudMap,u+e,lod)+textureLod(cloudMap,u-e,lod)+textureLod(cloudMap,u+k,lod)+textureLod(cloudMap,u-k,lod))*.25; a.rgb*=lutS.z; b.rgb*=lutS.y; vec4 c=mix(a,b,cloudOff.z); float h=smoothstep(.004,.05,d.y); return vec4(c.rgb*h,mix(1.,c.a,h)); }
vec3 skyFull(vec3 d,float lod){ vec3 u=vec3(d.x,max(d.y,.003),d.z); vec4 c=clouds(u,lod); return (skyLum(u)+sky[4].w)*c.a+c.rgb; }
`;
