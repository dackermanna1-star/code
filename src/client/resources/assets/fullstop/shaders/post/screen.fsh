#version 330

// Camera-space drama: ink impact frames, radial blur, aberration, vignette and letterbox.

uniform sampler2D Scene;

layout(std140) uniform ScreenFx {
    vec4 Size;       // width, height, time, aspect
    vec4 Focus;      // focus uv, radial blur, chromatic aberration
    vec4 Ink;        // amount, inverted, seed, speed-line density
    vec4 Tone;       // vignette, letterbox, flash, desaturate
    vec4 FlashColor;
};

in vec2 texCoord;
out vec4 fragColor;

const vec3 NAVY = vec3(0.045, 0.06, 0.15);
const vec3 IVORY = vec3(0.965, 0.95, 0.90);

float hash(float n) {
    return fract(sin(n * 127.1) * 43758.5453);
}

void main() {
    vec2 uv = texCoord;
    vec2 d = uv - Focus.xy;
    vec3 col = vec3(0.0);
    float len = length(d * vec2(Size.w, 1.0));

    if (Focus.z > 0.001 || Focus.w > 0.001) {
        float jitter = hash(dot(gl_FragCoord.xy, vec2(0.0671, 0.00583))) - 0.5;
        vec3 sum = vec3(0.0);
        for (int i = 0; i < 12; i++) {
            float k = (float(i) + jitter) / 12.0 * Focus.z * smoothstep(0.03, 0.7, len);
            vec2 at = uv - d * k;
            vec2 ca = d * Focus.w * len;
            sum.r += texture(Scene, at - ca).r;
            sum.g += texture(Scene, at).g;
            sum.b += texture(Scene, at + ca).b;
        }
        col = sum / 12.0;
    } else {
        col = texture(Scene, uv).rgb;
    }

    float grey = dot(col, vec3(0.3, 0.59, 0.11));
    col = mix(col, vec3(grey), Tone.w);

    if (Ink.x > 0.001) {
        // two-tone print: posterise, with halftone dots carrying the mid greys
        vec2 px = 1.5 / Size.xy;
        float gx = dot(texture(Scene, uv + vec2(px.x, 0.0)).rgb - texture(Scene, uv - vec2(px.x, 0.0)).rgb, vec3(0.333));
        float gy = dot(texture(Scene, uv + vec2(0.0, px.y)).rgb - texture(Scene, uv - vec2(0.0, px.y)).rgb, vec3(0.333));
        float edge = smoothstep(0.05, 0.16, length(vec2(gx, gy)));
        vec2 g = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / (Size.y / 150.0);
        float dots = length(fract(g) - 0.5) * 1.35;
        float tone = smoothstep(dots - 0.08, dots + 0.08, clamp(grey * 1.7, 0.0, 1.0));
        float v = tone * (1.0 - edge);

        float ang = atan(d.y, d.x * Size.w) * 26.0;
        float cell = floor(ang);
        float h = hash(cell + Ink.z);
        float width = abs(fract(ang) - 0.5) * 2.0;
        float reach = mix(0.32, 0.95, hash(cell * 1.7 + Ink.z));
        float line = step(1.0 - Ink.w, h) * step(width, smoothstep(reach, reach + 0.7, len) * 1.3);
        v = mix(v, 0.0, line);
        v = mix(v, 1.0 - v, Ink.y);
        col = mix(col, mix(NAVY, IVORY, v), Ink.x);
    }

    vec2 q = (uv - 0.5) * vec2(1.0, 0.86);
    col *= 1.0 - Tone.x * smoothstep(0.22, 0.72, length(q));
    col = mix(col, FlashColor.rgb, clamp(Tone.z, 0.0, 1.0));
    col *= step(Tone.y, min(uv.y, 1.0 - uv.y));
    fragColor = vec4(col, 1.0);
}
