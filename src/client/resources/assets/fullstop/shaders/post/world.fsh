#version 330

// World-space distortion: shockwaves are real expanding spheres that bend whatever is behind them,
// and the Comma is a real sphere in which colour has drained away.

uniform sampler2D Scene;
uniform sampler2D SceneDepth;

layout(std140) uniform WorldFx {
    mat4 InvViewProj;
    vec4 Pause;        // centre (camera relative), radius
    vec4 PauseInfo;    // amount, edge glow, time, aspect
    vec4 Ripple[8];    // centre, radius
    vec4 RippleInfo[8];// strength, thickness, refract air (0/1), unused
    vec4 Heroes[4];    // feet, present
};

in vec2 texCoord;
out vec4 fragColor;

vec3 unproject(vec2 uv, float depth) {
    vec4 p = InvViewProj * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
}

void main() {
    float depth = texture(SceneDepth, texCoord).r;
    vec3 pos = unproject(texCoord, depth);
    float dist = length(pos);
    vec3 ray = pos / dist;
    if (depth >= 0.99999) dist = 1e5;

    // screen-space axes in world space, for turning a 3D push into a 2D offset
    vec3 px = normalize(unproject(texCoord + vec2(0.01, 0.0), 0.9) - unproject(texCoord - vec2(0.01, 0.0), 0.9));
    vec3 py = normalize(unproject(texCoord + vec2(0.0, 0.01), 0.9) - unproject(texCoord - vec2(0.0, 0.01), 0.9));

    vec2 offset = vec2(0.0);
    float crest = 0.0;
    for (int i = 0; i < 8; i++) {
        float strength = RippleInfo[i].x;
        if (strength <= 0.0) continue;
        vec3 c = Ripple[i].xyz;
        float r = Ripple[i].w;
        float w = RippleInfo[i].y;

        // the wave washing over solid ground
        vec3 d = pos - c;
        float band = (length(d) - r) / w;
        float ground = exp(-band * band) * (depth < 0.99999 ? 1.0 : 0.0);
        vec3 push = normalize(d + 1e-4) * ground;

        // the silhouette of the sphere itself, hanging in the air
        float along = dot(c, ray);
        vec3 nearest = ray * along - c;
        float miss = length(nearest);
        float front = along - sqrt(max(0.0, r * r - miss * miss));
        if (miss < r && max(front, along * 0.5) < dist && along > -r) {
            float rim = pow(clamp(miss / r, 0.0, 1.0), 14.0) * smoothstep(1.0, 0.985, miss / r);
            push += normalize(nearest + 1e-4) * rim * 1.4 * RippleInfo[i].z;
        }
        float falloff = strength / (1.0 + dist * 0.012);
        offset += vec2(dot(push, px), dot(push, py)) * falloff;
        crest += dot(push, push) * falloff;
    }
    offset = clamp(offset, vec2(-0.09), vec2(0.09));

    vec3 col;
    if (dot(offset, offset) > 1e-8) {
        col.r = texture(Scene, texCoord - offset * 1.12).r;
        col.g = texture(Scene, texCoord - offset).g;
        col.b = texture(Scene, texCoord - offset * 0.88).b;
        col += min(crest * 1.2, 0.22) * vec3(0.8, 1.0, 1.0);
    } else {
        col = texture(Scene, texCoord).rgb;
    }

    if (PauseInfo.x > 0.0) {
        float d = length(pos - Pause.xyz);
        bool sky = depth >= 0.99999;
        float eyeInside = 1.0 - smoothstep(Pause.w - 3.0, Pause.w, length(Pause.xyz));
        float inside = sky ? eyeInside : 1.0 - smoothstep(Pause.w - 1.2, Pause.w, d);
        float grey = dot(col, vec3(0.3, 0.59, 0.11));
        vec3 still = mix(vec3(0.055, 0.07, 0.157), vec3(0.93, 0.945, 0.93), smoothstep(0.02, 0.9, grey));
        still = mix(still, col, 0.16);
        for (int i = 0; i < 4 && !sky; i++) {
            vec3 q = pos - Heroes[i].xyz;
            float body = smoothstep(1.05, 0.8, length(q.xz)) * smoothstep(0.02, 0.06, q.y) * smoothstep(2.5, 2.2, q.y);
            still = mix(still, col, body * Heroes[i].w);
        }
        col = mix(col, still, inside * PauseInfo.x);
        if (!sky) {
            float edge = exp(-pow((d - Pause.w) / 0.55, 2.0));
            col += edge * PauseInfo.y * vec3(0.24, 0.96, 0.88);
        }
        // the skin of the bubble, seen edge-on
        float along = dot(Pause.xyz, ray);
        float miss = length(ray * along - Pause.xyz);
        if (along > 0.0 && miss < Pause.w && along < dist) {
            float rim = pow(miss / Pause.w, 24.0);
            col += rim * PauseInfo.y * 0.7 * vec3(0.24, 0.96, 0.88);
        }
    }
    fragColor = vec4(col, 1.0);
}
