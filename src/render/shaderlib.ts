/**
 * Global shader extensions.
 *
 * Every lit three.js material in the project (static architecture, actors, foliage, artifacts) goes through the same
 * patched chunks, so these features are available everywhere without per-material plumbing:
 *
 *  - sun shadows in two cascades: a near map that follows the visitor and a far map that is refreshed only when needed
 *  - an ambient visibility volume (3D texture baked on the GPU when a world loads) that occludes sky light indoors,
 *    in alleys and under canopies, plus a second volume holding one blurred bounce of sunlight
 *  - aerial perspective that samples the same sky model the dome uses, with height fog
 *  - drifting cloud shadows, surface wetness, snow
 *  - the evidence lens (colours the reconstruction by how well it is supported)
 */
import * as THREE from 'three';

const tex3 = (() => {
  const t = new THREE.Data3DTexture(new Uint8Array([255, 128, 255, 128]), 1, 1, 1);
  t.format = THREE.RGBAFormat; t.needsUpdate = true; return t;
})();
const tex2 = (() => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t;
})();

export const G = {
  uTime: { value: 0 },
  uNoise: { value: tex2 as THREE.Texture },
  uSkyLut: { value: tex2 as THREE.Texture },
  uOver: { value: new THREE.Vector4( 1, 1, 1, 0 ) }, uCloudSun: { value: new THREE.Color() }, uSkyGain: { value: 1 },
  /** rgb = fog tint, a = enabled */
  uFogTint: { value: new THREE.Vector4(1, 1, 1, 0) },
  /** x = base density, y = height falloff (1/m), z = base height, w = max opacity */
  uFogP: { value: new THREE.Vector4(0.0006, 0.02, 0, 1) },
  /** local ground mist: x = density, y = top height, z = falloff */
  uMist: { value: new THREE.Vector4(0, 0, 1, 0) },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color(1, 1, 1) },
  uAmb: { value: tex3 as THREE.Texture },
  uBounce: { value: tex3 as THREE.Texture },
  uAmbMin: { value: new THREE.Vector3() },
  uAmbInv: { value: new THREE.Vector3(1, 1, 1) },
  /** x = enabled, y = normal offset (m), z = minimum indoor ambient, w = bounce gain */
  uAmbP: { value: new THREE.Vector4(0, 0.5, 0.03, 0.5) },
  uInteriorTint: { value: new THREE.Color(1, 0.93, 0.84) },
  /** x = wetness, y = snow, z = cloud shadow strength, w = cloud cover */
  uWx: { value: new THREE.Vector4(0, 0, 0, 0.3) },
  uWind: { value: new THREE.Vector4(1, 0, 0.3, 0) }, // dir.x, dir.z, strength, gust phase
  uCloudOff: { value: new THREE.Vector2() },
  uLens: { value: 0 },
  uDirt: { value: new THREE.Color(0.35, 0.27, 0.19) },
};

export const LENS_COLORS = { A: '#3fb98f', B: '#4f8fe0', C: '#e0a63a', D: '#d4568c' } as const;

const PARS = /* glsl */ `
varying vec3 vWPos;
uniform float uTime;
uniform sampler2D uNoise;
uniform sampler2D uSkyLut;
uniform float uSkyGain; uniform vec4 uOver; uniform vec3 uCloudSun;
uniform vec4 uFogTint;
uniform vec4 uFogP;
uniform vec4 uMist;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform highp sampler3D uAmb;
uniform highp sampler3D uBounce;
uniform vec3 uAmbMin;
uniform vec3 uAmbInv;
uniform vec4 uAmbP;
uniform vec3 uInteriorTint;
uniform vec4 uWx;
uniform vec2 uCloudOff;
uniform float uLens;
uniform float uEvi;
uniform vec3 uDirt;

vec3 ttSky( vec3 d ) {
  float el = asin( clamp( d.y, 0.0, 1.0 ) ) * 0.63661977;
  vec3 c = texture2D( uSkyLut, vec2( atan( d.z, d.x ) * 0.15915494 + 0.5, sqrt( el ) * 0.984375 + 0.0078125 ) ).rgb * uSkyGain; return mix( c, uOver.rgb * ( 0.5 + 0.5 * max( d.y, 0.0 ) ), smoothstep( 0.72, 0.99, uWx.w ) );
}
/* fraction of sky light that reaches p for a surface facing n (x) / seen along r (y), and sunlight bounce (z) */
vec3 ttAmbient( vec3 p, vec3 n, vec3 r ) {
  if ( uAmbP.x < 0.5 ) return vec3( 1.0, 1.0, 0.0 );
  vec3 q = ( p + n * uAmbP.y - uAmbMin ) * uAmbInv;
  vec3 e = min( q, 1.0 - q );
  float inside = smoothstep( 0.0, 0.04, min( e.x, e.z ) ) * step( q.y, 1.0 );
  q.y = max( q.y, 0.0 );
  vec4 v = texture( uAmb, q.xzy );
  vec3 dir = v.xyz * 2.0 - 1.0;
  float g = 0.35;
  float dn = 0.5 - 0.5 * n.y, up = 0.5 + 0.5 * n.y;
  float a = ( 0.5 * v.w + dot( dir, n ) + g * v.w * dn ) / ( up + g * dn );
  float s = ( 0.5 * v.w + dot( dir, r ) + g * v.w * ( 0.5 - 0.5 * r.y ) ) / ( 0.5 + 0.5 * r.y + g * ( 0.5 - 0.5 * r.y ) );
  float b = texture( uBounce, q.xzy ).r;
  return mix( vec3( 1.0, 1.0, 0.0 ), vec3( clamp( a, 0.0, 1.0 ), clamp( s * s * 1.1, 0.0, 1.0 ), b * ( 1.0 - 0.65 * v.w ) ), inside );
}
float ttCloudShadow( vec3 p ) {
  if ( uWx.z < 0.01 ) return 1.0;
  vec2 q = ( p.xz + uSunDir.xz / max( uSunDir.y, 0.15 ) * ( 900.0 - p.y ) ) * 0.00042 + uCloudOff;
  float n = texture2D( uNoise, q ).r * 0.7 + texture2D( uNoise, q * 3.1 ).g * 0.3;
  return 1.0 - uWx.z * smoothstep( 0.62 - 0.45 * uWx.w, 0.8 - 0.35 * uWx.w, n );
}
vec3 ttFog( vec3 col, vec3 wp ) {
  if ( uFogTint.a < 0.5 ) return col;
  vec3 v = wp - cameraPosition;
  float d = length( v );
  vec3 dir = v / max( d, 1e-4 );
  float k = uFogP.y;
  float h0 = exp( - k * max( cameraPosition.y - uFogP.z, -4.0 ) );
  float t = k * v.y;
  float integ = abs( t ) > 1e-3 ? ( 1.0 - exp( - clamp( t, -30.0, 30.0 ) ) ) / t : 1.0;
  float od = uFogP.x * d * h0 * clamp( integ, 0.0, 40.0 );
  if ( uMist.x > 0.0 ) {
    float y0 = cameraPosition.y - uMist.y, y1 = wp.y - uMist.y;
    float ya = 0.5 * ( exp( - max( y0, 0.0 ) * uMist.z ) + exp( - max( y1, 0.0 ) * uMist.z ) );
    float n = texture2D( uNoise, wp.xz * 0.006 + uTime * vec2( 0.0016, 0.0009 ) ).r;
    od += uMist.x * d * ya * ( 0.45 + 1.1 * n );
  }
  float f = min( 1.0 - exp( - od ), uFogP.w );
  vec3 fd = normalize( vec3( dir.x, max( dir.y, 0.0 ) + 0.045, dir.z ) );
  float g = pow( max( dot( dir, uSunDir ), 0.0 ), 9.0 );
  vec3 fc = ttSky( fd ) * uFogTint.rgb + uSunCol * g * 0.018;
  return mix( col, fc, f );
}
vec3 ttLens( vec3 col, float evi ) {
  if ( uLens < 0.01 ) return col;
  float l = dot( col, vec3( 0.25, 0.65, 0.1 ) );
  vec3 c = evi < 0.5 ? vec3( 0.75 ) : evi < 1.5 ? vec3( 0.05, 0.49, 0.27 ) * 2.0 : evi < 2.5 ? vec3( 0.08, 0.27, 0.75 ) * 2.0 : evi < 3.5 ? vec3( 0.75, 0.38, 0.04 ) * 1.7 : vec3( 0.66, 0.09, 0.26 ) * 2.0;
  return mix( col, l * c * 1.35, uLens * 0.88 );
}
`;

const FOG_FRAG = /* glsl */ `
#ifndef TT_NO_LENS
  #ifdef TT_EVI
    gl_FragColor.rgb = ttLens( gl_FragColor.rgb, TT_EVI );
  #else
    gl_FragColor.rgb = ttLens( gl_FragColor.rgb, uEvi );
  #endif
#endif
#ifndef TT_NO_FOG
  gl_FragColor.rgb = ttFog( gl_FragColor.rgb, vWPos );
#endif
`;

const SUN_BLOCK = /* glsl */ `
#if ! defined( TT_BAKED ) && ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight = directionalLights[ 0 ];
	getDirectionalLightInfo( directionalLight, directLight );
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
	if ( receiveShadow && dot( geometryNormal, directLight.direction ) > -0.3 ) {
		vec3 c0 = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
		vec3 c1 = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
		vec2 e0 = abs( c0.xy * 2.0 - 1.0 );
		vec2 e1 = abs( c1.xy * 2.0 - 1.0 );
		float w0 = 1.0 - smoothstep( 0.86, 0.98, max( e0.x, e0.y ) );
		float w1 = 1.0 - smoothstep( 0.9, 0.99, max( e1.x, e1.y ) );
		float s = 1.0, sf = 1.0;
		if ( w0 > 0.0 ) s = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, 1.0, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
		if ( w0 < 1.0 && w1 > 0.0 ) sf = mix( 1.0, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1.0, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), w1 );
		directLight.color *= mix( sf, s, w0 );
	}
	#endif
	directLight.color *= ttCloudShadow( vWPos );
	#ifdef TT_TRANSLUCENT
		float ttBack = saturate( - dot( geometryNormal, directLight.direction ) ) * 0.55 + pow( saturate( dot( - geometryViewDir, directLight.direction ) ), 4.0 ) * 0.5;
		reflectedLight.directDiffuse += directLight.color * ttBack * material.diffuseColor * TT_TRANSLUCENT * RECIPROCAL_PI;
	#endif
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	#if NUM_DIR_LIGHTS > 2
	for ( int i = 2; i < NUM_DIR_LIGHTS; i ++ ) {
		getDirectionalLightInfo( directionalLights[ i ], directLight );
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#endif
#endif
`;

const AMBIENT_BLOCK = /* glsl */ `
#if defined( RE_IndirectDiffuse ) && defined( STANDARD )
{
  vec3 ttN = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
  vec3 ttR = transformNormalByInverseViewMatrix( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
  #ifdef TT_BAKED
  ttBaked( vWPos, normalize( transformNormalByInverseViewMatrix( nonPerturbedNormal, viewMatrix ) ), ttN, ttR, material.roughness, iblIrradiance, radiance );
  #else
  vec3 ttA = ttAmbient( vWPos, ttN, ttR );
  float ttFloor = uAmbP.z;
  #if defined( USE_ENVMAP )
    vec3 ttAvg = iblIrradiance;
    iblIrradiance = iblIrradiance * ttA.x + ttAvg * ttFloor * uInteriorTint * ( 1.0 - ttA.x );
    iblIrradiance += uSunCol * uInteriorTint * ttA.z * uAmbP.w;
    radiance *= mix( ttA.x, ttA.y, 0.75 ) + ttFloor * 0.5;
  #endif
  #endif
}
#endif
`;

let installed = false;
export function installShaderLib() {
  if (installed) return; installed = true;
  const C = THREE.ShaderChunk as Record<string, string>;
  C.fog_pars_vertex = 'varying vec3 vWPos;\n';
  C.fog_vertex = 'vWPos = cameraPosition + transpose( mat3( viewMatrix ) ) * mvPosition.xyz;\n';
  C.fog_pars_fragment = PARS;
  C.fog_fragment = FOG_FRAG;

  const src = C.lights_fragment_begin;
  const a = src.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const b = src.indexOf('#pragma unroll_loop_end', a);
  const end = src.indexOf('#endif', b) + '#endif'.length;
  if (a < 0 || b < 0) throw new Error('three.js lighting chunk changed; update shaderlib.ts');
  C.lights_fragment_begin = src.slice(0, a) + SUN_BLOCK + src.slice(end);
  C.lights_fragment_maps = C.lights_fragment_maps + AMBIENT_BLOCK;

  // surface weather, applied to every standard material after its own maps have been read
  C.lights_physical_fragment = /* glsl */ `
  {
    vec3 ttWN = transformNormalByInverseViewMatrix( normal, viewMatrix );
    float ttExp = ttAmbient( vWPos, vec3( 0.0, 1.0, 0.0 ), vec3( 0.0, 1.0, 0.0 ) ).x;
    float ttW = uWx.x * smoothstep( 0.15, 0.6, ttExp ) * ( 0.45 + 0.55 * saturate( ttWN.y ) );
    #ifndef TT_NO_WET
    if ( ttW > 0.01 ) {
      diffuseColor.rgb *= 1.0 - 0.42 * ttW;
      float pud = smoothstep( 0.5, 0.72, texture2D( uNoise, vWPos.xz * 0.07 ).r + ( ttWN.y - 1.0 ) * 6.0 ) * ttW;
      roughnessFactor = mix( roughnessFactor, mix( roughnessFactor * 0.55, 0.06, pud ), ttW );
      normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), pud * 0.9 ) );
    }
    #endif
    if ( uWx.y > 0.01 ) {
      float sn = smoothstep( 0.35, 0.75, ttWN.y + ( texture2D( uNoise, vWPos.xz * 0.21 ).g - 0.5 ) * 0.5 ) * uWx.y * smoothstep( 0.2, 0.6, ttExp );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.84, 0.88, 0.93 ), sn );
      roughnessFactor = mix( roughnessFactor, 0.75, sn );
    }
  }
  ` + C.lights_physical_fragment;

  const proto = THREE.Material.prototype as any;
  proto.onBeforeCompile = function (shader: any) { bindGlobals(shader, this); };
  proto.customProgramCacheKey = function () { return 'tt'; };
}

/** Attach the shared uniforms. Call this from any custom onBeforeCompile. */
export function bindGlobals(shader: any, material: THREE.Material) {
  for (const k in G) shader.uniforms[k] = (G as any)[k];
  const e = material.userData.evidence as string | undefined;
  shader.uniforms.uEvi = material.userData.uEvi ??= { value: e ? 'ABCD'.indexOf(e) + 1 : 0 };
}
/** For raw ShaderMaterials that want sky/fog/volume functions: prepend to the fragment shader. */
export const TT_PARS = PARS;
export const TT_VERT = 'varying vec3 vWPos;\n';
