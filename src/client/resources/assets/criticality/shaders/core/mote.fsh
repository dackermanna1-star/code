#version 330

#moj_import <criticality:frame.glsl>
#moj_import <criticality:hdr.glsl>

uniform sampler2D Volume;

in vec2 local;
in vec4 tint;
in vec4 look;
flat in int kind;
out vec4 fragColor;

void main() {
    float alpha = tint.a;
    vec3 rgb = tint.rgb;
    if (look.w > 0.5) {
        // Glowing point with a soft halo; adds light and occludes nothing.
        float d = length(local);
        float core = smoothstep(0.36, 0.20, d);
        float halo = exp(-d * d * 7.0) * 0.30 * (1.0 - smoothstep(0.7, 1.0, d));
        rgb = incandescence(look.x) * (core + halo) * alpha;
        alpha = 0.0;
    } else {
        if (kind == 0) {
            // Irregular shard with a lit upper facet.
            vec2 p = abs(local + vec2(0.18, -0.12) * (look.y - 0.5) * 2.0);
            if (p.x + p.y * (0.55 + 0.5 * look.y) > 1.12 || p.x * (0.4 + 0.5 * look.y) + p.y > 1.0) {
                discard;
            }
            rgb *= local.y * (0.5 + look.y) > local.x * 0.6 ? 1.25 : 0.7;
        } else {
            alpha *= smoothstep(1.0, 0.55, max(abs(local.x), abs(local.y)));
        }
        rgb = (rgb + incandescence(look.x) * step(0.3, look.x)) * alpha;
    }
    if (look.z > 0.0) {
        float hidden = 1.0 - unpackHdr(textureLod(Volume, gl_FragCoord.xy / Screen.zw, 0.0)).a * look.z;
        rgb *= hidden;
        alpha *= hidden;
    }
    if (max(alpha, max(rgb.r, rgb.g)) < 0.004) {
        discard;
    }
    fragColor = vec4(min(rgb, vec3(1.0)), alpha);
}
