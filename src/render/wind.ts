/** Shared vertex wind: trunks, leaves, reeds, cloth all move with the same gusts. */
export const WIND = /* glsl */ `
vec3 ttWind( vec3 wp, float w, vec3 root ) {
  if ( w < 0.002 ) return vec3( 0.0 ); float t = uTime; vec2 d = uWind.xy; float ph = dot( root.xz, vec2( 0.13, 0.17 ) );
  float gust = 0.55 + 0.45 * sin( t * 0.37 + dot( root.xz, d ) * 0.045 ) + 0.25 * sin( t * 0.91 + ph );
  float s = uWind.z * gust; vec3 o = vec3( d.x, 0.0, d.y ) * s * w * w * ( 0.55 + 0.22 * sin( t * 1.3 + ph * 3.0 ) );
  float f = sin( t * 4.1 + dot( wp, vec3( 1.9, 2.3, 1.7 ) ) ) * 0.5 + sin( t * 6.7 + dot( wp, vec3( -2.1, 1.1, 2.9 ) ) ) * 0.3; o += vec3( f, f * 0.4, - f * 0.8 ) * 0.035 * s * min( w * 2.0, 1.0 ); return o; }`;
