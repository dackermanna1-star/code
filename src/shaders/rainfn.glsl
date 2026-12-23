// Which places the rain reaches: depth map drawn from the clouds along the fall direction.
uniform highp sampler2DShadow tRain;
float rainAt(vec3 P) { vec3 q = (uRainVP * vec4(P, 1.0)).xyz * 0.5 + 0.5; if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0; return textureLod(tRain, vec3(q.xy, q.z - 0.0022), 0.0); }
