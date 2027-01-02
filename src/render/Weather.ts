/** Weather states with slow transitions; rain, snow and dust particles that respect roofs. */
import * as THREE from 'three';
import { G } from './shaderlib.ts';
import type { Sky } from './Sky.ts';
import { clamp, lerp } from '../kit/noise.ts';

export interface WeatherState { cover: number; density?: number; cirrus?: number; /** fog density multiplier */ haze?: number; mist?: number; rain?: number; snow?: number; dust?: number; wind?: number; /** ground wetness it leads to */ wet?: number; snowCover?: number }
export const WEATHER: Record<string, WeatherState> = {
  clear: { cover: 0.16, density: 0.6, cirrus: 0.45, haze: 1, wind: 0.3, wet: 0 },
  fair: { cover: 0.47, density: 0.85, cirrus: 0.3, haze: 1, wind: 0.45, wet: 0 },
  cloudy: { cover: 0.68, density: 1.15, cirrus: 0.2, haze: 1.3, wind: 0.6, wet: 0 },
  overcast: { cover: 0.95, density: 1.3, cirrus: 0, haze: 1.9, wind: 0.5, wet: 0.1 },
  rain: { cover: 1.02, density: 1.7, cirrus: 0, haze: 3, rain: 1, wind: 0.9, wet: 1 },
  drizzle: { cover: 0.97, density: 1.4, cirrus: 0, haze: 3.2, rain: 0.35, wind: 0.35, wet: 0.7 },
  mist: { cover: 0.35, density: 0.8, cirrus: 0.5, haze: 2.5, mist: 1, wind: 0.12, wet: 0.25 },
  dust: { cover: 0.2, density: 0.6, cirrus: 0.2, haze: 7, dust: 1, wind: 1.15, wet: 0 },
  snow: { cover: 1, density: 1.1, cirrus: 0, haze: 3.4, snow: 1, wind: 0.4, wet: 0, snowCover: 1 },
};
const full = (w: WeatherState): Required<WeatherState> => ({ cover: w.cover, density: w.density ?? 1, cirrus: w.cirrus ?? 0, haze: w.haze ?? 1, mist: w.mist ?? 0, rain: w.rain ?? 0, snow: w.snow ?? 0, dust: w.dust ?? 0, wind: w.wind ?? 0.4, wet: w.wet ?? 0, snowCover: w.snowCover ?? 0 });

export class Weather {
  name = 'fair'; cur = full(WEATHER.fair); private to = full(WEATHER.fair); wet = 0; snowCover = 0; baseFog = 0.0006; baseMist = 0; fogTint = new THREE.Color(1, 1, 1); auto = true; table: [string, number][] = [['fair', 1]]; private timer = 200; private pts: THREE.Mesh; private pm: THREE.ShaderMaterial; readonly group = new THREE.Group(); speed = 0.03; particles = 1;
  constructor() {
    const n = 5200; const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(n * 4); let seed = 1; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n * 4; i++) s[i] = r(); q.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); q.instanceCount = n;
    this.pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { ...G, uMode: { value: 0 }, uAmt: { value: 0 }, tRoof: { value: null }, uRoof: { value: new THREE.Matrix4() }, uRoofOn: { value: 0 }, uLum: { value: new THREE.Color() } },
      vertexShader: /* glsl */ `attribute vec4 aS; uniform float uTime, uMode, uAmt, uRoofOn; uniform vec4 uWind; uniform sampler2D tRoof; uniform mat4 uRoof; varying vec2 vU; varying float vA;
      void main(){ vU = position.xy + vec2( 0.5, 0.0 ); vec3 box = uMode < 0.5 ? vec3( 22.0, 14.0, 22.0 ) : uMode < 1.5 ? vec3( 18.0, 10.0, 18.0 ) : vec3( 16.0, 7.0, 16.0 ); vec3 vel = uMode < 0.5 ? vec3( uWind.x * uWind.z * 2.6, -9.0, uWind.y * uWind.z * 2.6 ) : uMode < 1.5 ? vec3( uWind.x * uWind.z * 1.6, -1.05, uWind.y * uWind.z * 1.6 ) : vec3( uWind.x * ( 0.15 + uWind.z * 1.6 ), 0.02, uWind.y * ( 0.15 + uWind.z * 1.6 ) );
        vec3 p = aS.xyz * box + vel * uTime * ( 0.85 + 0.3 * aS.w ); if ( uMode > 0.5 ) p += vec3( sin( uTime * ( 0.6 + aS.x ) + aS.y * 40.0 ), sin( uTime * 0.5 + aS.z * 30.0 ) * 0.5, cos( uTime * ( 0.5 + aS.z ) + aS.x * 40.0 ) ) * 0.35; vec3 c = cameraPosition; p = mod( p - c + box * 0.5, box ) - box * 0.5 + c; p.y += box.y * 0.12; float dist = distance( p, c );
        vA = step( aS.w, uAmt ) * smoothstep( box.x * 0.5, box.x * 0.3, dist ) * smoothstep( 0.4, 1.4, dist ); if ( uRoofOn > 0.5 && uMode < 1.6 ) { vec4 q = uRoof * vec4( p, 1.0 ); vec3 u = q.xyz * 0.5 + 0.5; if ( texture2D( tRoof, u.xy ).r < u.z - 0.0004 ) vA = 0.0; }
        vec3 v = normalize( c - p ); vec3 up = uMode < 0.5 ? normalize( vel ) : vec3( 0.0, 1.0, 0.0 ); vec3 rt = normalize( cross( up, v ) ); if ( uMode > 0.5 ) up = cross( v, rt ); vec2 sz = uMode < 0.5 ? vec2( 0.0045, 0.34 ) : uMode < 1.5 ? vec2( 0.022, 0.022 ) * ( 0.7 + aS.w ) : vec2( 0.006, 0.006 ) * ( 0.6 + aS.w ); vec3 w = p + rt * position.x * sz.x * ( 1.0 + dist * 0.06 ) + up * ( position.y - ( uMode < 0.5 ? 0.0 : 0.5 ) ) * sz.y; gl_Position = vA > 0.001 ? projectionMatrix * viewMatrix * vec4( w, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 ); }`,
      fragmentShader: /* glsl */ `varying vec2 vU; varying float vA; uniform float uMode; uniform vec3 uLum; void main(){ float a; if ( uMode < 0.5 ) a = ( 1.0 - abs( vU.x * 2.0 - 1.0 ) ) * sin( vU.y * 3.14159 ) * 0.34; else { float r = length( vU - 0.5 ) * 2.0; a = smoothstep( 1.0, 0.2, r ) * ( uMode < 1.5 ? 0.9 : 0.35 ); } gl_FragColor = vec4( uLum, a * vA ); }` });
    this.pm.onBeforeCompile = () => {}; this.pts = new THREE.Mesh(q, this.pm); this.pts.frustumCulled = false; this.pts.renderOrder = 80; this.pts.visible = false; this.group.add(this.pts);
  }
  setRoof(t: THREE.Texture | null, m?: THREE.Matrix4) { this.pm.uniforms.tRoof.value = t; this.pm.uniforms.uRoofOn.value = t ? 1 : 0; if (m) this.pm.uniforms.uRoof.value.copy(m); }
  set(name: string, instant = false) { if (!WEATHER[name]) return; this.name = name; this.to = full(WEATHER[name]); if (instant) { this.cur = { ...this.to }; this.wet = this.to.wet; this.snowCover = this.to.snowCover; } }
  update(dt: number, sky: Sky, rnd = Math.random) {
    if (this.auto && (this.timer -= dt) < 0) { this.timer = 150 + rnd() * 260; const tot = this.table.reduce((a, b) => a + b[1], 0); let x = rnd() * tot; for (const [n, w] of this.table) if ((x -= w) <= 0) { this.set(n); break; } }
    const k = 1 - Math.exp(-dt * this.speed * 2); for (const q in this.cur) (this.cur as any)[q] = lerp((this.cur as any)[q], (this.to as any)[q], k); const c = this.cur; this.wet += clamp(c.wet * (c.rain > 0.1 || this.to.wet < this.wet ? 1 : 0.4) - this.wet, -dt * 0.008, dt * 0.03 * Math.max(0.2, c.rain)); this.snowCover += clamp(c.snowCover - this.snowCover, -dt * 0.01, dt * 0.02);
    sky.cover = c.cover; sky.density = c.density; sky.cirrus = c.cirrus; G.uWx.value.set(clamp(this.wet), clamp(this.snowCover), 0.75 * clamp((c.cover - 0.12) * 2) * (1 - THREE.MathUtils.smoothstep(c.cover, 0.72, 0.95)), c.cover); G.uFogP.value.x = this.baseFog * c.haze; G.uFogTint.value.set(this.fogTint.r * (1 + c.dust * 0.25), this.fogTint.g, this.fogTint.b * (1 - c.dust * 0.3), 1); G.uMist.value.x = this.baseMist * (0.25 + c.mist * 1.5 + c.rain * 0.3);
    const w = c.wind; G.uWind.value.z = w; const s = G.uCloudOff.value; s.x += G.uWind.value.x * dt * 0.0006 * (0.6 + w); s.y += G.uWind.value.y * dt * 0.0006 * (0.6 + w);
    const mode = c.rain > 0.03 ? 0 : c.snow > 0.03 ? 1 : 2; const amt = (mode === 0 ? c.rain : mode === 1 ? c.snow : 0.035 + c.dust * 0.5) * this.particles; this.pts.visible = amt > 0.002; this.pm.uniforms.uMode.value = mode; this.pm.uniforms.uAmt.value = amt; const a = 0.35 * (1 - sky.night) + 0.01; this.pm.uniforms.uLum.value.setRGB(a, a, a * 1.05).add(new THREE.Color().copy(sky.sunColor).multiplyScalar(mode === 2 ? 0.12 : 0.05));
  }
  dispose() { this.pts.geometry.dispose(); this.pm.dispose(); }
}
