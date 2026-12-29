#version 330

// Rain and snow without any CPU-side particles: every drop is derived from gl_VertexID and time, wraps around the
// camera and is hidden below the surface map. Compiled twice, with and without SNOW.

#moj_import <stratus:env.glsl>
#moj_import <stratus:surface.glsl>

uniform sampler2D StratusTop;
uniform sampler2D StratusGround;

out vec2 stUv;
flat out vec4 stColor;

const vec2 CORNERS[6] = vec2[](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));

void main() {
    int id = gl_VertexID / 6;
    vec2 corner = CORNERS[gl_VertexID % 6];
    vec3 h = st_hash31(float(id) + 0.5);
    vec3 h2 = st_hash31(float(id) * 1.37 + 91.7);
    float t = StCamera.w;

    // Nested boxes concentrate drops near the eye while still filling the middle distance. Sizes divide 4096.
    float pick = h2.x;
#ifdef SNOW
    float box = pick < 0.62 ? 16.0 : 32.0;
    float fall = mix(0.9, 1.9, h2.y);
    vec2 drift = StDrift.zw;
    vec2 horizontal = StWind.xy * StWind.z * 0.85;
#else
    float box = pick < 0.52 ? 16.0 : (pick < 0.84 ? 32.0 : 64.0);
    float fall = mix(8.0, 11.5, h2.y);
    vec2 drift = StDrift.xy;
    vec2 horizontal = StWind.xy * StWind.z * 0.55;
#endif

    float boxY = min(box, 32.0);
    float y = h.y * boxY - fall * t - StCamera.y;
    float cycle = floor(y / boxY);
    float relY = y - cycle * boxY - boxY * 0.42;
    // A new column every time a drop wraps, otherwise the same streaks would repeat.
    vec2 xz = st_hash22(vec2(h.x * 511.0 + mod(cycle, 256.0), h.z * 509.0)) * box + drift;
    vec2 relXZ = mod(xz - StCamera.xz, box) - box * 0.5;
    vec3 velocity = vec3(horizontal.x, -fall, horizontal.y);
#ifdef SNOW
    float a = t * mix(0.7, 1.7, h.z) + h.x * 6.2832;
    relXZ += vec2(sin(a), cos(a * 0.83)) * 0.35;
    velocity.xz += vec2(cos(a), -sin(a * 0.83)) * 0.4;
#endif
    vec3 relative = vec3(relXZ.x, relY, relXZ.y);
    vec3 world = relative + StCamera.xyz;

    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    stUv = corner;
    stColor = vec4(0.0);

    StColumn column = st_column(StratusTop, world.xz);
#ifdef SNOW
    if (column.precipitation != 2) return;
#else
    if (column.precipitation != 1) return;
#endif
    if (world.y < column.top) return;
    // Also test where the drop came from, so slanted rain does not appear inside covered walkways.
    vec3 origin = world - velocity * (1.6 / fall);
    if (origin.y < st_column(StratusTop, origin.xz).top) return;

    float distance = length(relative);
    float fade = 1.0 - smoothstep(0.36, 0.49, max(length(relXZ) / box, abs(relY) / boxY * 0.8));
    // Do not draw streaks across the lens.
    fade *= smoothstep(0.8, 2.4, distance);

    vec3 apparent = velocity - StCameraMotion.xyz * 0.8;
    float speed = max(length(apparent), 0.1);
    vec3 axis = apparent / speed;
    float pixel = distance * 1.5 / StFrame.w;
#ifdef SNOW
    float size = mix(0.018, 0.042, h.z);
    float halfLength = size + speed * 0.0045;
    float halfWidth = size;
    float coverage = clamp(size / max(pixel, 1.0e-4), 0.25, 1.0);
    float opacity = 0.92 * coverage;
#else
    float thickness = mix(0.0032, 0.0065, h.z) * (box > 40.0 ? 2.4 : 1.0);
    float halfLength = speed * mix(0.013, 0.021, h2.z);
    float halfWidth = max(thickness, pixel * 0.75);
    float coverage = clamp(thickness / halfWidth, 0.0, 1.0);
    float opacity = mix(0.30, 0.52, h.z) * sqrt(coverage);
#endif
    halfWidth = max(halfWidth, pixel * 0.6);

    vec3 side = normalize(cross(axis, relative / max(distance, 1.0e-3)));
    vec3 vertex = relative + axis * corner.y * halfLength + side * corner.x * halfWidth;
    // Cut the streak at the surface instead of letting it stab through.
    vertex.y = max(vertex.y, column.top - StCamera.y);

    float fog = exp(-distance * (StFog.x + StFogFx.x * 0.6 + StFog.y * 0.5));
    vec3 tint = mix(StHorizon.rgb, StZenith.rgb, 0.25) * 1.12 + vec3(0.05) * StSunColor.w;
    vec4 ground = texelFetch(StratusGround, ivec2(floor(world.xz)) & (ST_MAP_SIZE - 1), 0);
    tint += st_lamp_light(ground, world.y - st_decode_height(ground.rg)) * 0.9;
    tint = max(tint, vec3(0.13, 0.14, 0.17));
    tint += vec3(0.78, 0.86, 1.0) * StLightning.w * 0.8;
#ifdef SNOW
    tint = tint * 1.06 + vec3(0.06) * StSunColor.w;
#endif
    stColor = vec4(min(tint, 1.0), opacity * fade * fog);
    if (stColor.a > 0.004) {
        gl_Position = StViewProj * vec4(vertex, 1.0);
    }
}
