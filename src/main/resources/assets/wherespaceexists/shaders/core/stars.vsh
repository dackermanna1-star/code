#version 330

#moj_import <wherespaceexists:frame.glsl>
#moj_import <wherespaceexists:atmosphere.glsl>

uniform sampler2D SkyView;

out vec2 local;
out vec3 light;

uint state;

float random() {
    state = state * 747796405u + 2891336453u;
    uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
    return float((word >> 22u) ^ word) / 4294967296.0;
}

// Six vertices per star. Position, brightness and colour all come from the star's number, so there is nothing to store.
void main() {
    int star = gl_VertexID / 6;
    int corner = gl_VertexID % 6;
    state = uint(star) * 1664525u + 1013904223u;
    random();

    float z = random() * 2.0 - 1.0;
    float a = random() * 2.0 * PI;
    // A third of the stars crowd towards the galactic plane.
    float r = sqrt(1.0 - z * z);
    vec3 d = vec3(r * cos(a), r * sin(a), z);
    vec3 pole = normalize(vec3(0.45, 0.35, 0.82));
    if (random() < 0.35) d = normalize(d - pole * dot(d, pole) * 0.86);
    float turn = Viewport.w;
    vec3 dir = vec3(d.x * cos(turn) - d.y * sin(turn), d.y * cos(turn) + d.x * sin(turn), d.z);

    // Few bright stars, many faint ones.
    float magnitude = pow(random(), 7.0);
    float warmth = random();
    vec3 tint = warmth < 0.5 ? mix(vec3(0.68, 0.79, 1.0), vec3(1.0), warmth * 2.0) : mix(vec3(1.0), vec3(1.0, 0.77, 0.55), warmth * 2.0 - 1.0);

    Horizon h = horizonAt(Air.y);
    float sky = dot(skyRadiance(SkyView, h, dir, Sun.xyz), vec3(0.3, 0.6, 0.1));
    float seen = exp(-sky * 90.0) * step(acos(clamp(dir.y, -1.0, 1.0)), h.angle);
    seen *= 1.0 - Weather.x * (1.0 - Air.w);
    // Air makes stars shimmer. In space they are perfectly steady.
    float air = exp(-Air.y / 8.0);
    seen *= 1.0 - air * 0.35 * (0.5 + 0.5 * sin(Planet.w * (3.0 + warmth * 5.0) + float(star)));

    light = tint * (0.10 + 1.5 * magnitude) * seen;
    vec4 clip = ViewProj * vec4(dir * 1000.0, 1.0);
    local = vec2(corner == 1 || corner == 2 || corner == 4 ? 1.0 : -1.0, corner == 2 || corner == 4 || corner == 5 ? 1.0 : -1.0);
    float size = (1.5 + 2.6 * magnitude) * max(Viewport.y / 1080.0, 0.75);
    clip.xy += local * size * 2.0 / Viewport.xy * clip.w;
    clip.z = clip.w;
    gl_Position = seen < 0.004 || clip.w <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : clip;
}
