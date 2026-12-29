#version 330

#moj_import <criticality:frame.glsl>
#moj_import <criticality:detonation.glsl>
#moj_import <criticality:particles.glsl>

// Small crisp particles drawn at full resolution on top of the finished image.
const int CHUNK = 0;
const int EMBER = 1;
const int ASH = 2;
const int GUST = 3;

uniform sampler2D CanopyMap;

out vec2 local;
out vec4 tint;      // rgb: colour, a: opacity
out vec4 look;      // x: heat, y: random, z: share hidden by the volume, w: glow falloff
flat out int kind;

void hide() {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    local = vec2(0.0);
    tint = look = vec4(0.0);
}

void main() {
    kind = int(Field.x);
    uint id = uint(gl_VertexID >> 2);
    int c = gl_VertexID & 3;
    vec2 corner = vec2(c == 0 || c == 3 ? -1.0 : 1.0, c < 2 ? -1.0 : 1.0);
    vec4 r = rand(id, 31u + uint(kind));
    vec4 s = rand(id, 47u + uint(kind));
    float time = D.Origin.w;

    vec3 q;                         // camera relative
    vec3 streak = vec3(0.0);        // elongation, in blocks
    float size;
    float opacity = 1.0;
    float hot = 0.0;
    float spin = 0.0;
    vec3 color;

    if (kind == CHUNK) {
        Arc a = arc(id, 63u);
        float t = time - Scale.z * (0.05 + 0.5 * s.x);
        float rest = 14.0 + 16.0 * s.y;
        if (t < 0.0 || t > a.land + rest) {
            hide();
            return;
        }
        vec3 p = along(a, t);
        bool flying = t < a.land;
        size = mix(0.10, 0.42, s.z * s.z * s.z) * clamp(Scale.x * 0.07, 0.8, 2.6);
        p.y += flying ? 0.0 : size * 0.4;
        q = D.Origin.xyz + p;
        hot = 1.9 * exp(-t * (0.35 + 0.5 * s.w)) * step(0.35, r.w);
        spin = (flying ? t : a.land) * (4.0 + 9.0 * r.x) + r.y * 6.0;
        if (flying) {
            streak = (a.velocity - vec3(0.0, GRAVITY * t, 0.0)) * 0.012;
        }
        opacity = smoothstep(a.land + rest, a.land + rest * 0.8, t);
        color = mix(D.Dust.rgb, vec3(0.16), 0.65) * (0.35 + 0.5 * r.z) * ambientAt(p);
    } else if (kind == EMBER) {
        float life = 3.5 + 4.5 * s.x;
        float at = Clock.x / life + s.y;
        float x = fract(at);
        r = rand(id + uint(floor(at)) * 1597u, 32u);
        int fires = int(Gust.w);
        float strength;
        vec3 p;
        if (fires > 0 && (id & 3u) != 0u) {
            vec4 e = Emitters[int(id >> 2) % fires];
            strength = e.w;
            p = e.xyz + vec3(r.x - 0.5, 0.3, r.y - 0.5) * 3.0;
        } else {
            // Sparks torn out of the burning surroundings of the fireball while it still radiates.
            strength = smoothstep(0.18, 0.9, D.Fire.w) * smoothstep(0.0, 1.5, time);
            float around = r.x * 2.0 * PI;
            float radius = Scale.x * (0.5 + 1.8 * sqrt(r.y));
            vec2 at2 = vec2(cos(around), sin(around)) * radius;
            p = vec3(at2.x, groundHeight(at2) + 0.5, at2.y);
        }
        if (strength < 0.02) {
            hide();
            return;
        }
        float climb = life * x;
        p.y += climb * (1.4 + 3.2 * r.z);
        p.xz += Wind.xz * climb * (0.7 + 0.5 * r.w);
        p += vec3(sin(climb * 2.3 + r.z * 9.0), sin(climb * 1.7 + r.w * 9.0) * 0.6, cos(climb * 2.0 + r.y * 9.0)) * 0.55 * (0.3 + x);
        q = D.Origin.xyz + p;
        hot = mix(1.65, 0.55, x) * (0.8 + 0.35 * sin(Clock.x * (9.0 + 14.0 * r.w) + r.x * 40.0));
        size = 0.045 + 0.05 * r.w;
        opacity = strength * smoothstep(0.0, 0.05, x) * smoothstep(1.0, 0.65, x);
        color = vec3(0.0);
    } else {
        // Both fill a box that wraps around the camera and never needs respawning.
        vec3 box = kind == ASH ? vec3(44.0, 26.0, 44.0) : vec3(40.0, 14.0, 40.0);
        vec3 drift;
        if (kind == ASH) {
            float fall = 0.55 + 0.8 * r.w + 1.2 * LightColor.w;
            drift = Wind.xyz * 0.8 * Clock.x + vec3(sin(Clock.x * 0.7 + s.x * 9.0), 0.0, cos(Clock.x * 0.6 + s.y * 9.0)) * 0.7;
            drift.y -= fall * Clock.x;
        } else {
            // Blast wind: hits at full speed, dies away, then the suction phase pulls everything back a little.
            float t = Wind.w;
            float speed = Gust.z * (0.6 + 0.6 * r.w);
            float path = speed * (1.0 - exp(-t * 0.9)) / 0.9 - speed * 0.30 * smoothstep(1.6, 5.0, t) * 2.0;
            drift = vec3(Gust.x, 0.03, Gust.y) * path;
            streak = vec3(Gust.x, 0.02, Gust.y) * speed * exp(-t * 0.9) * 0.022;
        }
        q = mod(r.xyz * box + drift - Anchor.xyz, box) - box * 0.5;
        vec3 edge = smoothstep(vec3(0.5), vec3(0.36), abs(q / box));
        opacity = edge.x * edge.y * edge.z * smoothstep(1.2, kind == ASH ? 4.0 : 6.0, length(q));
        // Nothing falls through roofs.
        vec2 uv = (q.xz - Canopy.xz) / Canopy.w;
        float roof = Canopy.y + textureLod(CanopyMap, uv, 0.0).r * 255.0 - 128.0;
        if (q.y < roof || opacity < 0.01) {
            hide();
            return;
        }
        vec3 fromOrigin = q - D.Origin.xyz;
        if (kind == ASH) {
            size = 0.016 + 0.030 * s.z * s.z;
            spin = Clock.x * (s.w - 0.5) * 4.0 + s.x * 6.0;
            opacity *= 0.85;
            color = vec3(0.50, 0.485, 0.47) * (0.55 + 0.5 * s.w) * ambientAt(fromOrigin);
            // A few flakes still glow while the fires are fresh.
            hot = step(0.93, s.y) * 1.1 * exp(-Anchor.w * 0.02);
        } else {
            size = 0.018 + 0.045 * s.z * s.z;
            opacity *= 0.55 * smoothstep(0.0, 0.06, Wind.w) * smoothstep(5.0, 1.6, Wind.w);
            color = D.Dust.rgb * (0.6 + 0.5 * s.w) * ambientAt(fromOrigin);
        }
    }

    float distance = length(q);
    vec3 forward = q / max(distance, 1e-3);
    vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)) + vec3(1e-5, 0.0, 0.0));
    vec3 up = cross(right, forward);

    // Keep a footprint of about a pixel and trade the lost coverage for opacity, which stops distant shimmer.
    float pixel = distance * 1.4 / Screen.w;
    float grown = max(size, pixel * 0.8);
    opacity *= size / grown * min(size / grown * 2.0, 1.0);
    size = grown;
    look.w = kind == EMBER ? 1.0 : 0.0;
    if (kind == EMBER) {
        size *= 3.2; // room for the halo
    }

    vec2 o = vec2(cos(spin) * corner.x - sin(spin) * corner.y, sin(spin) * corner.x + cos(spin) * corner.y);
    q += (right * o.x + up * o.y) * size;
    if (dot(streak, streak) > 1e-6) {
        q += streak * (dot(right * o.x + up * o.y, normalize(streak)) > 0.0 ? 1.0 : -1.0);
    }

    opacity *= horizonVeil(q.y - D.Origin.y, q);
    float haze = 1.0 - exp(-distance * Haze.w);
    // Hidden by the cloud once behind its near side.
    float toAxis = length(D.Origin.xz);
    float near = max(toAxis - D.Bounds.x * 0.8, 0.0);
    look.x = hot;
    look.y = r.w;
    look.z = kind == ASH || kind == GUST ? 0.0 : smoothstep(near, max(toAxis, near + 1.0), distance);
    local = corner;
    tint = vec4(mix(color, Haze.rgb, haze), clamp(opacity * Field.z, 0.0, 1.0));
    gl_Position = ViewProj * vec4(q, 1.0);
}
