// Sky radiance lookup shared by the sky pass, fog, GI misses and the environment map.
uniform sampler2D tSkyView; uniform sampler2D tCloud;
vec3 skyLut(vec3 d, vec3 L) {
  float el = asin(clamp(d.y, -1.0, 1.0)), v = sign(el) * sqrt(abs(el) / (PI * 0.5)) * 0.5 + 0.5; vec2 a = d.xz, b = L.xz; float la = dot(a, a), lb = dot(b, b), az = 0.0;
  if (la > 1e-8 && lb > 1e-8) az = atan(a.y * b.x - a.x * b.y, dot(a, b)) / (2.0 * PI);
  return textureLod(tSkyView, vec2(fract(az + 1.0), v), 0.0).rgb;
}
vec4 cloudMap(vec3 d) { // premultiplied radiance, transmittance in a. Azimuthal projection of the upper hemisphere.
  if (d.y < 0.015 && uOver.w < 0.01) return vec4(0, 0, 0, 1); float dy = d.y; if (uOver.w > 0.0) d = normalize(vec3(d.x, max(d.y, 0.035), d.z)); vec2 p = d.xz / (1.0 + d.y) ; vec4 c = textureLod(tCloud, p * 0.5 + 0.5, 0.0); float f = max(smoothstep(0.015, 0.10, dy), sat(uOver.w * 1.6 - 0.3)); return vec4(c.rgb * f, mix(1.0, c.a, f));
}
vec3 cityGlow(vec3 d) { float h = 1.0 - sat(d.y); return uNight.x * (vec3(0.0032, 0.0040, 0.0062) + vec3(0.0175, 0.0120, 0.0082) * pow(h, 6.0) + vec3(0.004, 0.0032, 0.003) * h) * (1.0 - uOver.w) + uNight.x * uOver.w * vec3(0.036, 0.0285, 0.0225) * (0.55 + 0.9 * h * h); } // light of the basin on the marine layer
vec3 skyNoSun(vec3 d) { vec3 c = skyLut(d, uSun.xyz) * uNight.w + cityGlow(d); vec4 k = cloudMap(d); return c * k.a + k.rgb; }
vec3 hazeSky(vec3 d) { vec3 c = skyLut(d, uSun.xyz) * uNight.w; return mix(c, uOver.rgb * 0.52, uOver.w) + cityGlow(d); } // what distant air fades into
