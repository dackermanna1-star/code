#version 330

#moj_import <criticality:frame.glsl>
#moj_import <criticality:detonation.glsl>
#moj_import <criticality:particles.glsl>

// Soft sprites drawn into the volumetric layer: smoke and flames of the ground fires, and the trails of burning debris.
#define PUFFS 12
#define LICKS 4
#define TRAIL 26

const int SMOKE = 0;
const int FLAME = 1;
const int ARC = 2;

out vec2 spriteA;
out vec2 spriteB;
out float blend;
out vec4 tint;      // rgb: albedo times light, a: opacity
out vec4 heat;      // rgb: emission, a: soft particle range
out vec3 position;
flat out int kind;

void hide() {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    tint = vec4(0.0);
    heat = vec4(0.0);
    spriteA = spriteB = vec2(0.0);
    blend = 0.0;
    position = vec3(0.0);
}

vec2 cell(int index, vec2 corner) {
    index &= 15;
    // Half a texel of inset keeps neighbouring cells from bleeding in.
    vec2 uv = mix(vec2(0.004), vec2(0.996), corner * 0.5 + 0.5);
    return (vec2(index & 3, index >> 2) + vec2(uv.x, 1.0 - uv.y)) * 0.25;
}

void main() {
    kind = int(Field.x);
    int id = gl_VertexID >> 2;
    int c = gl_VertexID & 3;
    vec2 corner = vec2(c == 0 || c == 3 ? -1.0 : 1.0, c < 2 ? -1.0 : 1.0);
    float time = D.Origin.w;

    vec3 p;             // relative to ground zero
    vec2 size;
    float spin = 0.0;
    float opacity;
    heat = vec4(0.0);
    blend = 0.0;
    vec4 r = rand(uint(id), 11u + uint(kind));

    if (kind == ARC) {
        uint a = uint(id / TRAIL);
        int k = id % TRAIL;
        Arc path = arc(a, 91u);
        float start = Scale.z * (0.10 + 0.35 * rand(a, 5u).w);
        float emitted = path.land * (float(k) + r.x) / float(TRAIL);
        float age = time - start - emitted;
        float life = 3.5 + 5.0 * r.y;
        if (age < 0.0 || age > life) {
            hide();
            return;
        }
        float x = age / life;
        float grain = clamp(Scale.x * 0.045, 0.5, 3.0);
        p = along(path, emitted) + (r.yzw - 0.5) * grain * (0.5 + 2.0 * x) + Wind.xyz * age * 0.5 + vec3(0.0, age * 0.35, 0.0);
        size = vec2(grain * (0.7 + 3.2 * sqrt(x)));
        opacity = 0.62 * (1.0 - x) * (1.0 - x) * smoothstep(0.0, 0.05, age);
        spin = r.z * 6.28 + age * (r.w - 0.5);
        float fresh = exp(-age * 2.6);
        tint.rgb = mix(D.Smoke.rgb * 0.45, D.Dust.rgb * 0.8, 0.4) * ambientAt(p);
        heat.rgb = incandescence(1.9 * fresh) * step(0.25, fresh) * 0.9;
        spriteA = spriteB = cell(id * 7 + 3, corner);
    } else {
        int per = kind == SMOKE ? PUFFS : LICKS;
        vec4 e = Emitters[id / per];
        int k = id % per;
        if (e.w <= 0.01) {
            hide();
            return;
        }
        if (kind == SMOKE) {
            float life = 9.0 + 4.0 * rand(uint(id / per), 3u).x;
            float at = Clock.x / life + (float(k) + 0.6 * r.x) / float(per);
            float x = fract(at);
            r = rand(uint(id) + uint(floor(at)) * 977u, 12u);
            float grow = 0.75 + 0.6 * e.w;
            p = e.xyz + vec3(r.x - 0.5, 0.0, r.y - 0.5) * 1.4;
            p.y += (1.0 + 17.0 * pow(x, 0.82)) * grow;
            // Plumes bend over as they climb into faster air.
            p.xz += Wind.xz * life * x * (0.35 + 1.1 * x);
            p.xz += vec2(sin(x * 7.0 + r.z * 6.28), cos(x * 6.0 + r.w * 6.28)) * x * 1.8;
            size = vec2((1.5 + 7.5 * sqrt(x) * (0.35 + 0.65 * x)) * grow);
            opacity = clamp(e.w, 0.0, 1.0) * smoothstep(0.0, 0.10, x) * pow(1.0 - x, 1.3) * 0.50;
            spin = r.z * 6.28 + x * (r.w - 0.5) * 3.0;
            // Soot from fuel fires, pale steam when it rains.
            tint.rgb = mix(vec3(0.115, 0.105, 0.10), vec3(0.62), 0.55 * LightColor.w) * (0.92 + 0.16 * r.y) * ambientAt(p);
            heat.rgb = incandescence(1.05) * exp(-x * 13.0) * 0.9;
            spriteA = spriteB = cell(id * 5 + int(floor(at)), corner);
        } else {
            float beat = Clock.x * (6.5 + 2.0 * r.x) + r.y * 16.0;
            int frame = int(floor(beat));
            blend = smoothstep(0.35, 1.0, fract(beat));
            float tall = (1.3 + 1.7 * r.z) * (0.55 + 0.6 * e.w);
            size = vec2(tall * 0.62, tall);
            p = e.xyz + vec3((r.x - 0.5) * 1.5, tall * 0.86, (r.w - 0.5) * 1.5);
            p.xz += Wind.xz * 0.10 * (corner.y + 1.0) * tall * 0.4;
            opacity = clamp(e.w * 1.2, 0.0, 1.0);
            tint.rgb = vec3(0.0);
            heat.rgb = vec3(1.0);
            spriteA = cell(frame * 5 + id * 3, corner);
            spriteB = cell(frame * 5 + 5 + id * 3, corner);
        }
    }

    // The volume is blended between the sprites behind and in front of its axis.
    vec3 q = D.Origin.xyz + p;
    if (Field.w != 0.0) {
        float axis = dot(D.Origin.xz, D.Origin.xz);
        float side = dot(q.xz, D.Origin.xz) > axis ? -1.0 : 1.0;
        if (side != Field.w) {
            hide();
            return;
        }
    }
    float distance = length(q);
    vec3 forward = q / max(distance, 1e-3);
    vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)) + vec3(1e-5, 0.0, 0.0));
    vec3 up = kind == FLAME ? vec3(0.0, 1.0, 0.0) : cross(right, forward);
    vec2 o = corner;
    if (spin != 0.0) {
        o = vec2(cos(spin) * o.x - sin(spin) * o.y, sin(spin) * o.x + cos(spin) * o.y);
    }
    position = q + (right * o.x * size.x + up * o.y * size.y);
    // Fade out before a sprite can cover the whole view.
    opacity *= smoothstep(0.6, 3.5, distance) * Field.z * D.Bounds.w;
    float haze = 1.0 - exp(-distance * Haze.w);
    tint = vec4(mix(tint.rgb, Haze.rgb, haze), opacity);
    heat = vec4(heat.rgb * (1.0 - haze), max(size.x * 0.5, 0.4));
    gl_Position = ViewProj * vec4(position, 1.0);
}
