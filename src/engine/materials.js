// One physically based uber-shader (a patched MeshStandardMaterial) used by every universe.
import { THREE, shared, texture, flatNormal, white } from './core.js';
const lin = c => c.map(v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
let uid = 0;
const keys = new Map();

export const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+17.1)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
`;
export const WIND = /* glsl */ `
vec3 windAt(vec3 wp, float flex, float phase){ float t = uTime; vec2 d = uWind.xy; float g = .55 + .45*sin(dot(wp.xz, d)*.13 - t*1.1) + .25*sin(dot(wp.xz,d.yx)*.31 + t*.73);
  float s = sin(t*1.9 + phase*6.28 + wp.x*.35 + wp.z*.21); vec3 o = vec3(d.x, -.12, d.y)*(g*uWind.z)*(1.+.35*s); return o*flex; }
vec3 flutter(vec3 wp, float a){ float t=uTime; return vec3(sin(t*5.3+wp.x*4.1+wp.y*3.), sin(t*4.7+wp.z*5.2)*.7, sin(t*6.1+wp.y*4.7+wp.x*2.))*a*uWind.z; }
`;
const FOG = /* glsl */ `
vec3 applyFog(vec3 c, vec3 wp){ vec3 d = wp - cameraPosition; float L = length(d); vec3 v = d/max(L,1e-4);
  float b = uFogB.x, k = uFogB.y; float od; if (k > 1e-5) { float vy = abs(v.y) < 1e-4 ? 1e-4 : v.y; od = b*exp(-k*(cameraPosition.y-uFogB.z))*(1.-exp(-min(k*vy*L, 60.)))/(k*vy); } else od = b*L;
  float f = 1.-exp(-max(od,0.)); float s = pow(max(dot(v, uSunDir),0.), 6.); return mix(c, uFogC + uFogS*s, f); }
`;
// Worlds may patch the shared shader (dry volumes, second sun, curved ground); the patch is part of the program's identity.
const worldSig = w => [w.fogPars, w.fogGlsl, w.sunGlsl, w.lightGlsl, w.bendGlsl, w.dual && 'dual'].filter(Boolean).join('~');
// kind: how indirect light arrives. 'lm' lightmap, 'vl' baked per vertex, 'env' probes/sky.
export function makeMaterial(world, o = {}) {
  const mk = o.c?.startsWith('tex/') && shared.texMeta?.[o.c.slice(4, -7)]?.avg,
    av0 = lin(mk || o.avg || [0.5, 0.5, 0.5]),
    gy = av0[0] * 0.2126 + av0[1] * 0.7152 + av0[2] * 0.0722,
    avg = av0.map(v => v + (gy - v) * (o.desat || 0)),
    tint = o.tint ? (o.c ? o.tint.map((t, i) => t / Math.max(avg[i], 0.012)) : o.tint) : [1, 1, 1];
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
    side: o.two ? THREE.DoubleSide : THREE.FrontSide,
    transparent: !!o.transparent,
    depthWrite: o.depthWrite ?? !o.transparent,
    alphaToCoverage: !!o.cut,
  });
  if (o.shadowSide) m.shadowSide = o.shadowSide;
  if (o.offset) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = o.offset;
    m.polygonOffsetUnits = o.offset;
  }
  if (o.env) {
    m.envMap = o.env;
  }
  m.envMapIntensity = 1;
  const D = {
    CTEX: !!(o.c || o.u?.uCol),
    NTEX: !!o.n,
    CUT: !!o.cut,
    MA: !!o.ma,
    KIND_LM: o.kind === 'lm',
    KIND_VL: o.kind === 'vl',
    OPENAIR: !!o.openAir,
    BOXENV: !!o.box,
    SLAB: !!o.slab,
    SHEEN2: !!o.sheen,
    VTINT: !!o.vc,
    FOLIAGE: !!o.foliage,
    DOORG: !o.noDoor,
    ['INDOOR ' + (world.indoor?.length || 0)]: !!world.indoor?.length && !o.outdoor,
    WIND_LEAF: o.wind === 'leaf',
    WIND_BEND: o.wind === 'bend',
    FLATMIX: o.flat != null || o.desat != null,
    TRI: !!o.tri,
    GLASS: !!o.glass,
    CLIPY: !!o.clipY,
    [`TCOL vec3(${(o.tcol || [1.15, 1.2, 0.55]).map(v => v.toFixed(3)).join(',')})`]: !!o.foliage,
  };
  const U = (m.userData.u = {
    uTint: { value: new THREE.Vector3(...tint) },
    uAvg: { value: new THREE.Vector3(...avg) },
    uFlat: { value: new THREE.Vector2(o.flat || 0, o.desat || 0) },
    uR: { value: new THREE.Vector2(...(o.c || o.n ? o.r || [1, 0] : [0, o.r ? o.r[1] || o.r[0] : 0.6])) },
    uMetal: { value: o.m || 0 },
    uUV: { value: new THREE.Vector4(1 / (o.s || 1), 1 / (o.sy || o.s || 1), 0, 0) },
    uNS: { value: o.ns ?? 1 },
    uSlab: { value: o.slab || 1 },
    uEmit: { value: new THREE.Vector3(...(o.e || [0, 0, 0])) },
    uCol: { value: o.c ? texture(o.c, { srgb: true, res: o.res, stream: world.texStream, owner: world, wrap: o.wrap ?? true }) : white },
    uNrm: { value: o.n ? texture(o.n, { res: o.res, stream: world.texStream, owner: world, wrap: o.wrap ?? true }) : flatNormal },
    uTrans: { value: o.trans ?? 0.55 },
    uFlex: { value: o.flex ?? 1 },
    uOp: { value: o.op ?? 1 },
    uSpec: { value: o.spec ?? 1 },
    ...(o.u || {}),
  });
  if (o.kind) Object.assign(U, o.lightU);
  if (o.box) Object.assign(U, { uB0: { value: o.box[0] }, uB1: { value: o.box[1] }, uBP: { value: o.box[2] } });
  const defs = Object.entries(D)
      .filter(e => e[1])
      .map(e => `#define ${e[0]}\n`)
      .join(''),
    F = o.frag || {},
    vs = o.vert || '',
    code = defs + '|' + vs + '|' + (o.pars || '') + '|' + (o.vpars || '') + JSON.stringify(F) + worldSig(world);
  if (!keys.has(code)) keys.set(code, 'hiu' + uid++);
  const key = keys.get(code);
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, world.u, U);
    const need = o.kind === 'lm';
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${defs}
      varying vec2 vU; varying vec3 vWP; varying vec3 vTintC; varying float vRnd; uniform float uTime, uFlex; uniform vec4 uWind, uUV; attribute vec3 aTint;
      #ifdef KIND_LM\n attribute vec2 uv1; varying vec2 vL; \n#endif\n#ifdef KIND_VL\n attribute vec3 aDay, aLamp; varying vec3 vDay, vLamp; \n#endif
      ${WIND} ${world.bendPars || ''} ${o.vpars || ''}`
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>\n vU = uv*uUV.xy + uUV.zw; vTintC = vec3(1.);\n#ifdef VTINT\n vTintC = aTint; \n#endif\n#ifdef KIND_LM\n vL = uv1; \n#endif\n#ifdef KIND_VL\n vDay = aDay*aDay; vLamp = aLamp*aLamp; \n#endif`
      )
      .replace(
        '#include <project_vertex>',
        `
        mat4 mI = modelMatrix;\n#ifdef USE_INSTANCING\n mI = modelMatrix*instanceMatrix; \n#endif
        vec4 wpos = mI*vec4(transformed,1.); vec3 wOrg = mI[3].xyz; vRnd = fract(sin(dot(wOrg.xz, vec2(12.9898,78.233)))*43758.5453);
        #ifdef WIND_LEAF\n { float h = max(0., wpos.y-wOrg.y); wpos.xyz += windAt(wOrg, uFlex*h*h*.0035, vRnd) + flutter(wpos.xyz, .018*uFlex*min(1.,h*.4)); }\n#endif
        #ifdef WIND_BEND\n { float h = max(0., wpos.y-wOrg.y); wpos.xyz += windAt(wOrg, uFlex*h*h, vRnd) + flutter(wpos.xyz, .05*uFlex*h); }\n#endif
        ${vs}
        ${world.bendGlsl || ''}
        vWP = wpos.xyz; vec4 mvPosition = viewMatrix*wpos; gl_Position = projectionMatrix*mvPosition;`
      )
      .replace('#include <worldpos_vertex>', '#if defined(USE_SHADOWMAP) || defined(USE_ENVMAP)\n vec4 worldPosition = wpos;\n#endif');
    let f = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${defs}
      varying vec2 vU; varying vec3 vWP; varying vec3 vTintC; varying float vRnd; uniform sampler2D uCol, uNrm; uniform vec3 uTint, uAvg, uEmit, uSunDir, uSunE, uFogC, uFogS, uFogB; uniform vec2 uR, uFlat; uniform float uPre, uMetal, uNS, uSlab, uTime, uTrans, uOp, uSpec; uniform vec4 uWind;
      uniform vec3 uDoorP, uDoorN, uDoorC, uDoorB0, uDoorB1;
      #ifdef INDOOR
 uniform vec3 uIn0[INDOOR], uIn1[INDOOR], uInP[INDOOR], uInC[INDOOR]; uniform vec4 uInA[INDOOR]; vec2 inR; vec3 inL; 
#endif
      #ifdef KIND_LM\n varying vec2 vL; uniform sampler2D uLmDay, uLmLamp; \n#endif\n#ifdef KIND_VL\n varying vec3 vDay, vLamp; \n#endif
      #if defined(KIND_LM) || defined(KIND_VL)\n uniform vec3 uLK; uniform float uFade; \n#endif
      #ifdef BOXENV\n uniform vec3 uB0, uB1, uBP; \n#endif
      ${NOISE} ${world.fogPars || ''} ${world.dual ? 'uniform float uFlip;' : ''} ${world.fogGlsl ? FOG.replace('vec3 v = d/max(L,1e-4);', 'vec3 v = d/max(L,1e-4); vec3 fc_ = uFogC; ' + world.fogGlsl).replace('mix(c, uFogC +', 'mix(c, fc_ +') : FOG}
      vec4 T_(sampler2D t, vec2 u){ return texture2D(t,u); }
      #ifdef TRI\n vec4 triS(sampler2D t, vec3 p, vec3 w){ return texture2D(t,p.zy)*w.x + texture2D(t,p.xz)*w.y + texture2D(t,p.xy)*w.z; } \n#endif
      vec3 bump(vec3 N, vec2 nxy, vec2 u, float s){ vec3 q0=dFdx(vViewPosition), q1=dFdy(vViewPosition); vec2 a=dFdx(u), b=dFdy(u); vec3 q1p=cross(q1,N), q0p=cross(N,q0); vec3 Tt=q1p*a.x+q0p*b.x, B=q1p*a.y+q0p*b.y; float d=max(dot(Tt,Tt),dot(B,B)); float k = d==0.?0.:inversesqrt(d); return normalize(N - (Tt*nxy.x + B*nxy.y)*k*s); }
      ${o.pars || ''}`
      )
      .replace(
        '#include <envmap_physical_pars_fragment>',
        THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
          'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );',
          `
        #ifdef BOXENV\n vec3 wp_ = vWP + reflectVec*.001; vec3 ia = (uB1-wp_)/reflectVec, ib = (uB0-wp_)/reflectVec; vec3 mx = max(ia,ib); float ds = max(min(min(mx.x,mx.y),mx.z), 0.); reflectVec = normalize(mix(wp_ + reflectVec*ds - uBP, reflectVec, roughness*roughness*.5)); \n#endif
        vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );`
        )
      )
      .replace(
        '#include <map_fragment>',
        `
        vec2 cu = vU; vec4 tc = vec4(1.), tn = vec4(.5,.5,.7,1.); float joint = 0.;
        #ifdef SLAB\n { vec2 g = vU/uSlabUV; vec2 id = floor(g), q = abs(fract(g)-.5); float e = max(q.x,q.y); vec2 fw = fwidth(g); joint = smoothstep(.5-.0022/uSlab-max(fw.x,fw.y), .5-.0009/uSlab, e)*(1.-smoothstep(.02,.35,max(fw.x,fw.y))); vec2 r = h22(id+3.7); cu = (fract(g)-.5)*uSlabUV; if (r.x>.5) cu = vec2(-cu.y,cu.x); if (r.y>.5) cu = -cu; cu += r*7.; } \n#endif
        #ifdef CTEX\n#ifdef SLAB\n tc = textureGrad(uCol, cu, dFdx(vU), dFdy(vU)); tn = textureGrad(uNrm, cu, dFdx(vU), dFdy(vU)); \n#else\n tc = texture2D(uCol, cu); tn = texture2D(uNrm, cu); \n#endif\n#endif
        #ifdef CUT\n { float a = tc.a; vec2 ts = vec2(textureSize(uCol,0)); vec2 dx = dFdx(cu*ts), dy = dFdy(cu*ts); float lod = max(0., .5*log2(max(dot(dx,dx),dot(dy,dy)))); a *= 1.+lod*.28; diffuseColor.a = clamp((a-.5)/max(fwidth(a),1e-4)+.5, 0., 1.); if (diffuseColor.a < .05) discard; } \n#endif
        vec3 alb = tc.rgb; float metal_ = uMetal;
        #ifdef MA\n metal_ = clamp((1.-tc.a)/.78, 0., 1.); \n#endif
        #ifdef FLATMIX\n { float l = dot(alb, vec3(.2126,.7152,.0722)), la = dot(uAvg, vec3(.2126,.7152,.0722)); alb = mix(alb, uAvg*(l/la), uFlat.y); alb = mix(alb, uAvg, uFlat.x); } \n#endif
        alb *= uTint*vTintC; float rgh = tn.b*uR.x + uR.y; vec3 emit_ = uEmit; float ao_ = 1.; vec3 Ng = normalize(vNormal); vec3 gN = normalize(cross(dFdx(vWP), dFdy(vWP)));
        #ifdef SLAB\n alb *= 1.-.32*joint; rgh = mix(rgh, .8, joint); \n#endif
        ${F.albedo || ''}
        diffuseColor.rgb = alb;\n#ifdef GLASS\n diffuseColor.a = uOp; \n#endif`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rgh, .03, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal_;')
      .replace(
        '#include <normal_fragment_maps>',
        `
        #ifdef CTEX\n normal = bump(normal, tn.xy*2.-1., vU, uNS*faceDirection); \n#endif
        ${F.normal || ''}`
      )
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = emit_; ${F.emissive || ''}`)
      .replace(
        '#include <lights_fragment_begin>',
        `
        vec3 geometryPosition = -vViewPosition, geometryNormal = normal, geometryViewDir = normalize(vViewPosition), geometryClearcoatNormal = vec3(0.); IncidentLight directLight; float sunVis = 1.; vec3 sunC = vec3(0.);
        #if NUM_DIR_LIGHTS > 0
          DirectionalLight dl = directionalLights[0]; ${world.dual ? `float up_ = step(${world.dual.toFixed(1)}, vWP.y); dl.direction = normalize((viewMatrix*vec4(uSunDir.x, abs(uSunDir.y)*(1.-2.*up_), uSunDir.z, 0.)).xyz);` : ''} directLight.direction = dl.direction; directLight.visible = true; sunC = dl.color;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          { DirectionalLightShadow ds = directionalLightShadows[0]; vec4 sc = vDirectionalShadowCoord[0]; vec3 c = abs(sc.xyz/sc.w*2.-1.); float e = max(c.x,c.y);
            float s0 = e < 1. && receiveShadow ? getShadow(directionalShadowMap[0], ds.shadowMapSize, 1., ds.shadowBias, ds.shadowRadius, sc) : 1.;
            #if NUM_DIR_LIGHT_SHADOWS > 1
              DirectionalLightShadow d2 = directionalLightShadows[1]; vec4 s2 = vDirectionalShadowCoord[1]; float sf = receiveShadow && e > .82 ? getShadow(directionalShadowMap[1], d2.shadowMapSize, 1., d2.shadowBias, d2.shadowRadius, s2) : 1.; s0 = mix(s0, sf, smoothstep(.84,.98,e));
            #endif
            sunVis = s0; ${world.dual ? `{ float nv = step(abs(up_-uFlip),.5), fr_ = receiveShadow ? getShadow(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, 1., directionalLightShadows[1].shadowBias, directionalLightShadows[1].shadowRadius, vDirectionalShadowCoord[1]) : 1.; sunVis = mix(mix(1., fr_, up_), sunVis, nv*(1.-smoothstep(.84,.98,e)*(1.-up_))); }` : ''} }
          #endif
          ${F.shadow || ''} ${world.sunGlsl || ''}
          directLight.color = sunC*sunVis; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          #ifdef FOLIAGE\n { float bk = max(0., dot(-geometryNormal, dl.direction)); float fwd = pow(max(0., dot(-geometryViewDir, dl.direction)), 5.); reflectedLight.directDiffuse += sunC*sunVis*material.diffuseColor*TCOL*RECIPROCAL_PI*uTrans*(bk*.8 + fwd*.9); } \n#endif
          #if NUM_DIR_LIGHTS > 2\n directLight.direction = directionalLights[2].direction; directLight.color = directionalLights[2].color; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); \n#endif
        #endif
        #if NUM_POINT_LIGHTS > 0
          PointLight pl;\n#pragma unroll_loop_start\n for (int i = 0; i < NUM_POINT_LIGHTS; i++) { pl = pointLights[i]; getPointLightInfo(pl, geometryPosition, directLight); RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }\n#pragma unroll_loop_end
        #endif
        #ifdef INDOOR
 inR = vec2(1.); inL = vec3(0.); for (int k=0;k<INDOOR;k++) { vec4 A = uInA[k]; vec2 pr = vWP.xz; float ca = cos(A.z), sa = sin(A.z); vec2 q2 = pr - uInP[k].xz; vec3 lp = vec3(q2.x*ca-q2.y*sa, vWP.y, q2.x*sa+q2.y*ca); vec3 a0 = lp-uIn0[k], b0 = uIn1[k]-lp; float ins = smoothstep(-.02,.02,min(min(min(a0.x,a0.y),a0.z),min(min(b0.x,b0.y),b0.z))); vec3 dl_ = uInP[k]-vWP; float d2_ = dot(dl_,dl_)+.15; inR = mix(inR, vec2(A.x, A.y), ins); inL += ins*uInC[k]*(.30+.70*max(0.,dot(inverseTransformDirection(normal,viewMatrix),dl_*inversesqrt(d2_))))/(1.+d2_*.55); }
#endif
        vec3 iblIrradiance = vec3(0.), irradiance = getAmbientLightIrradiance(ambientLightColor), radiance = vec3(0.), clearcoatRadiance = vec3(0.); vec3 wN = inverseTransformDirection(geometryNormal, viewMatrix);
        #if NUM_HEMI_LIGHTS > 0\n irradiance += getHemisphereLightIrradiance(hemisphereLights[0], geometryNormal); \n#endif
        #ifdef DOORG
        if (uDoorC.x + uDoorC.y > .0001) { vec3 q = vWP - uDoorP; vec3 inb = step(uDoorB0, vWP)*step(vWP, uDoorB1); float d2 = dot(q,q)+.12; vec3 l = -q*inversesqrt(d2); irradiance += uDoorC*(inb.x*inb.y*inb.z)*max(0.,dot(-l,uDoorN))*max(0.,dot(wN,l)*.85+.15)*(2.1/(d2+1.2)); }
        #endif
 ${world.lightGlsl || ''}`
      )
      .replace(
        '#include <lights_fragment_maps>',
        `
        #if defined(KIND_LM) || defined(KIND_VL)
          { vec3 bd, bl;\n#ifdef KIND_LM\n bd = texture2D(uLmDay, vL).rgb; bl = texture2D(uLmLamp, vL).rgb; bd *= bd; bl *= bl; \n#else\n bd = vDay; bl = vLamp; \n#endif
            
#ifdef OPENAIR
 bd = mix(vec3(dot(bd,vec3(.3,.6,.1))), bd, .28)*vec3(1.05,1.10,1.22); 
#endif
 vec3 baked = (bd*uLK.x + bl*uLK.y)*PI; vec3 eN = textureCubeUV(envMap, envMapRotation*wN, 1.).rgb;
            #ifdef USE_ENVMAP\n vec3 e0 = textureCubeUV(envMap, envMapRotation*normalize(inverseTransformDirection(Ng, viewMatrix)), 1.).rgb; float rel = dot(eN,vec3(.33))/max(dot(e0,vec3(.33)),1e-4); baked *= clamp(rel, .35, 1.9); baked = mix(baked, eN*PI, uFade); \n#endif
            irradiance += baked; float occ = 1.; radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness); float bl_ = dot(baked, vec3(.33))/PI, el = dot(e0, vec3(.33)); radiance *= mix(clamp(bl_/max(el,1e-4), .12, 1.35), 1., .35 + .4*(1.-material.roughness)); }
        #else
          iblIrradiance += getIBLIrradiance(geometryNormal); radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness);
        #endif
        #ifdef INDOOR
 iblIrradiance *= inR.x; radiance = radiance*inR.y + inL*.10*(1.-material.roughness*.8); irradiance += inL; 
#endif
        iblIrradiance *= ao_; irradiance *= mix(1., ao_, .7); radiance *= mix(1., ao_, .8)*uSpec; ${F.ambient || ''}`
      )
      .replace(
        '#include <aomap_fragment>',
        `
        #ifdef SHEEN2\n { float fr = pow(1.-saturate(dot(geometryNormal, geometryViewDir)), 3.); vec3 sh = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse); reflectedLight.indirectDiffuse += sh*fr*.55 + dot(sh,vec3(.33))*fr*.06; } \n#endif`
      )
      .replace(
        '#include <opaque_fragment>',
        `
        #ifdef GLASS\n { float fr = .04 + .96*pow(1.-saturate(dot(geometryNormal, geometryViewDir)), 5.); outgoingLight = (totalSpecular); diffuseColor.a = clamp(uOp + fr*.6, 0., 1.); outgoingLight += uTint*uOp*.25*irradiance*RECIPROCAL_PI; } \n#endif
        ${F.out || ''}
        gl_FragColor = vec4(outgoingLight, diffuseColor.a);`
      )
      .replace(
        '#include <fog_fragment>',
        `${F.nofog ? '' : 'gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWP);'}
        #ifdef GLASS\n gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0., 40.); \n#endif
        gl_FragColor.rgb = min(gl_FragColor.rgb*uPre, vec3(60.));`
      );
    if (o.slab) f = f.replaceAll('uSlabUV', 'vec2(uSlab*uSlabS)').replace('uniform float uPre', 'uniform float uSlabS; uniform float uPre');
    s.fragmentShader = f;
    s.uniforms.uSlabS = { value: 1 / (o.s || 1) };
    m.userData.shader = s;
  };
  if (o.glass) {
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.OneFactor;
    m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  }
  if (o.wind || o.cut || vs) m.userData.depth = depthMaterial(world, o, U, vs);
  return m;
}
// Matching depth pass so wind-blown and alpha-cut geometry casts correct shadows.
function depthMaterial(world, o, U, vs) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: o.two ? THREE.DoubleSide : THREE.FrontSide });
  const defs =
      (o.wind === 'leaf' ? '#define WIND_LEAF\n' : o.wind === 'bend' ? '#define WIND_BEND\n' : '') + (o.cut ? '#define CUT\n' : ''),
    code = 'D' + defs + vs + (o.vpars || '') + (world.bendGlsl || '');
  if (!keys.has(code)) keys.set(code, 'hiud' + uid++);
  const key = keys.get(code);
  d.customProgramCacheKey = () => key;
  d.onBeforeCompile = s => {
    Object.assign(s.uniforms, world.u, U);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${defs} varying vec2 vU; varying float vRnd; varying vec3 vWP; vec3 vNormalD; uniform float uTime, uFlex; uniform vec4 uWind, uUV; ${WIND} ${world.bendPars || ''} ${o.vpars || ''}`
      )
      .replace(
        '#include <project_vertex>',
        `vU = uv*uUV.xy+uUV.zw; mat4 mI = modelMatrix;\n#ifdef USE_INSTANCING\n mI = modelMatrix*instanceMatrix; \n#endif
      vec4 wpos = mI*vec4(transformed,1.); vec3 wOrg = mI[3].xyz; vRnd = fract(sin(dot(wOrg.xz, vec2(12.9898,78.233)))*43758.5453);
      #ifdef WIND_LEAF\n { float h = max(0., wpos.y-wOrg.y); wpos.xyz += windAt(wOrg, uFlex*h*h*.0035, vRnd); }\n#endif\n#ifdef WIND_BEND\n { float h = max(0., wpos.y-wOrg.y); wpos.xyz += windAt(wOrg, uFlex*h*h, vRnd); }\n#endif
      ${vs.replaceAll('vNormal', 'vNormalD').replaceAll('transformedNormal', 'vNormalD')} ${(world.bendGlsl || '').replaceAll('vNormal', 'vNormalD')} vWP = wpos.xyz; vec4 mvPosition = viewMatrix*wpos; gl_Position = projectionMatrix*mvPosition;`
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${defs} varying vec2 vU; uniform sampler2D uCol;`)
      .replace('#include <map_fragment>', '#ifdef CUT\n if (texture2D(uCol, vU).a < .4) discard;\n#endif');
  };
  return d;
}
// Material for a packed model's material record.
export function modelMaterial(world, info, name, x = {}) {
  if (info.glass)
    return makeMaterial(world, { glass: 1, transparent: true, op: 0.08, tint: [0.9, 0.95, 0.95], r: [0, 0.04], two: true, ...x.glassOpts });
  const cut = info.op === 1;
  return makeMaterial(world, {
    c: info.tex && `models/${info.tex}_c.webp`,
    n: info.tex && `models/${info.tex}_n.jpg`,
    res: info.size < 0.09 ? 256 : info.size < 0.62 ? 512 : 0,
    avg: info.avg,
    tint: null,
    ma: info.ma,
    m: info.ma ? 0 : info.metal > 0.5 ? info.metal : 0,
    cut,
    two: cut || info.two === 1,
    r: [1, 0],
    ...(info.tex ? {} : { tint: info.color ? info.color.slice(0, 3) : [0.5, 0.5, 0.5], r: [0, info.rough], m: info.metal }),
    ...(info.emissive && !info.tex ? { e: info.emissive.map(v => v * 4) } : {}),
    ...x,
  });
}
