#version 330

// Impacts of rain drops. Like the drops themselves they are generated from gl_VertexID; the surface map supplies the
// height and material of whatever is hit.

#moj_import <stratus:env.glsl>
#moj_import <stratus:surface.glsl>

uniform sampler2D StratusTop;
uniform sampler2D StratusGround;

out vec2 stUv;
flat out vec4 stColor;
flat out vec3 stShape;  // x: age, y: 1 for a ring on water, z: seed

const vec2 CORNERS[6] = vec2[](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));

void main() {
    int id = gl_VertexID / 6;
    vec2 corner = CORNERS[gl_VertexID % 6];
    vec3 h = st_hash31(float(id) + 0.25);
    float box = h.x < 0.6 ? 16.0 : 32.0;
    float cycles = StCamera.w / mix(0.26, 0.42, h.y) + h.z * 19.0;
    float cycle = floor(cycles);
    float age = cycles - cycle;
    vec2 xz = st_hash22(vec2(float(id & 4095) * 0.731 + 3.1, mod(cycle, 512.0) + h.y * 37.0)) * box;
    vec2 relXZ = mod(xz - StCamera.xz, box) - box * 0.5;

    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    stUv = corner;
    stColor = vec4(0.0);
    stShape = vec3(age, 0.0, h.z);

    vec2 worldXZ = relXZ + StCamera.xz;
    StColumn column = st_column(StratusTop, worldXZ);
    if (column.precipitation != 1 || column.kind == ST_KIND_INERT) return;
    float relY = column.top - StCamera.y;
    if (abs(relY) > 20.0) return;

    float distance = length(vec3(relXZ.x, relY, relXZ.y));
    float fade = (1.0 - smoothstep(0.36, 0.49, length(relXZ) / box)) * exp(-distance * (StFog.x + StFogFx.x));
    vec3 tint = mix(StHorizon.rgb, StZenith.rgb, 0.2) * 1.2 + vec3(0.06) * StSunColor.w + vec3(0.7, 0.8, 1.0) * StLightning.w;
    vec4 ground = texelFetch(StratusGround, ivec2(floor(worldXZ)) & (ST_MAP_SIZE - 1), 0);
    tint += st_lamp_light(ground, column.top - st_decode_height(ground.rg)) * 0.9;
    // Water catches what little light there is; it never looks darker than the ground it hits.
    tint = max(tint, vec3(0.19, 0.20, 0.25));

    vec3 vertex;
    if (column.kind == ST_KIND_WATER) {
        float radius = mix(0.03, 0.20, age) * (0.7 + 0.6 * h.y);
        vertex = vec3(relXZ.x + corner.x * radius, relY + 0.015, relXZ.y + corner.y * radius);
        stShape.y = 1.0;
        stColor = vec4(min(tint, 1.0), 0.55 * fade * (1.0 - age));
    } else {
        // Hard surfaces throw a crown of droplets, leaves and soil only a small one.
        float force = column.kind == ST_KIND_STONE || column.kind == ST_KIND_SMOOTH ? 1.0 : (column.kind == ST_KIND_FOLIAGE ? 0.55 : 0.72);
        float size = mix(0.045, 0.095, h.y) * force * (0.6 + 0.7 * age);
        vec3 toCamera = normalize(vec3(-relXZ.x, 0.0, -relXZ.y) + vec3(1.0e-4, 0.0, 0.0));
        vec3 side = vec3(-toCamera.z, 0.0, toCamera.x);
        vertex = vec3(relXZ.x, relY + 0.01, relXZ.y) + side * corner.x * size + vec3(0.0, (corner.y * 0.5 + 0.5) * size * 1.5, 0.0);
        stColor = vec4(min(tint, 1.0), 0.75 * fade * (1.0 - age * age));
    }

    gl_Position = StViewProj * vec4(vertex, 1.0);
    // Nudge towards the viewer so rings do not fight with the surface.
    gl_Position.z -= 0.0004 * gl_Position.w / max(distance, 1.0);
}
