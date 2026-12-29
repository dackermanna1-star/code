// Shared by the sprite passes. Particles have no state: every position is a closed-form function of the vertex index and
// the age of the detonation, so thousands of them cost one draw call and no uploads. Mirrors ParticleRenderer.java.
#define MAX_EMITTERS 64

layout(std140) uniform CriticalityParticles {
    Detonation D;
    vec4 Field;         // x: kind, y: sprite count, z: opacity, w: side (-1 behind the cloud axis, 1 in front, 0 all)
    vec4 Scale;         // x: fireball radius, y: blast radius, z: fireball seconds, w: burst height
    vec4 Wind;          // xyz: blocks per second, w: time since the shock front passed the camera (negative before)
    vec4 Gust;          // xy: horizontal unit vector away from ground zero, z: peak speed, w: emitter count
    vec4 Anchor;        // xyz: camera position wrapped to 256 blocks, w: seconds since ash began to fall
    vec4 Canopy;        // xyz: origin of the canopy map relative to the camera, w: its size in blocks
    vec4 Emitters[MAX_EMITTERS]; // xyz: position relative to ground zero, w: strength
};

uniform sampler2D GroundMap;

uint hash(uint x) {
    x = x * 747796405u + 2891336453u;
    x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
    return (x >> 22u) ^ x;
}

vec4 rand(uint n, uint salt) {
    uint a = hash(n * 4u + salt * 8191u + uint(D.Ground.w * 65535.0));
    uint b = hash(a + 1u);
    uint c = hash(b + 2u);
    uint d = hash(c + 3u);
    return vec4(a & 0xFFFFu, b & 0xFFFFu, c & 0xFFFFu, d & 0xFFFFu) / 65535.0;
}

float groundHeight(vec2 xz) {
    if (D.Terrain.y < 0.5) {
        return 0.0;
    }
    vec2 uv = clamp(xz / D.Terrain.x * 0.5 + 0.5, 0.0, 1.0);
    return (textureLod(GroundMap, uv, 0.0).r * 255.0 - 128.0) * 0.5;
}

const float GRAVITY = 15.0;

struct Arc {
    vec3 from;
    vec3 velocity;
    float land; // seconds until it hits the terrain
};

// Ejecta thrown out of the crater rim. The range grows with the fireball, so large bursts throw slow, heavy arcs.
Arc arc(uint id, uint salt) {
    vec4 r = rand(id, salt);
    vec4 s = rand(id, salt + 7u);
    float range = Scale.x * (0.9 + 2.6 * r.x * r.x);
    float elevation = mix(0.55, 1.25, r.y);
    float speed = sqrt(range * GRAVITY / sin(2.0 * elevation));
    float around = r.z * 2.0 * PI;
    vec2 away = vec2(cos(around), sin(around));
    Arc a;
    vec2 at = away * Scale.x * (0.15 + 0.35 * s.x);
    a.from = vec3(at.x, groundHeight(at) + 0.5, at.y);
    a.velocity = vec3(away.x * cos(elevation), sin(elevation), away.y * cos(elevation)) * speed;
    float h = 0.0;
    for (int i = 0; i < 3; i++) {
        float under = a.velocity.y * a.velocity.y + 2.0 * GRAVITY * (a.from.y - h);
        a.land = (a.velocity.y + sqrt(max(under, 0.0))) / GRAVITY;
        h = groundHeight(a.from.xz + a.velocity.xz * a.land);
    }
    return a;
}

vec3 along(Arc a, float t) {
    t = min(t, a.land);
    return a.from + a.velocity * t - vec3(0.0, 0.5 * GRAVITY * t * t, 0.0);
}

// Light reaching a small body in open air.
vec3 ambientAt(vec3 fromOrigin) {
    vec3 l = D.GlowPos.xyz - fromOrigin;
    float g = 1.0 / (1.0 + 2.0 * dot(l, l) / (D.Glow.w * D.Glow.w));
    return SkyLight.rgb * 0.8 + LightColor.rgb * LightDir.w * 0.45 + D.Glow.rgb * g * 0.35;
}
