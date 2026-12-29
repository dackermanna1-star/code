#version 330

// Light scattered towards the camera by dust and moisture inside flashlight beams. Added on top of the finished world.

#moj_import <umbralight:umbra_common.glsl>

uniform sampler2D DepthSampler;

layout(std140) uniform UmbraBeam {
    mat4 InverseViewProjection; // clip space -> camera-relative world position
    vec4 BeamParams;            // x: density, y: time, z: step count
};

in vec2 texCoord;

out vec4 fragColor;

float interleaved(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}

float dust(vec3 p) {
    vec3 q = sin(p * vec3(1.7, 2.3, 1.9) + sin(p.yzx * 1.3 + BeamParams.y * vec3(0.23, 0.17, 0.29)));
    return 1.0 + 0.35 * q.x * q.y * q.z;
}

void main() {
    float depth = texture(DepthSampler, texCoord).r;
    vec4 clip = vec4(vec3(texCoord, depth) * 2.0 - 1.0, 1.0);
    vec4 world = InverseViewProjection * clip;
    vec3 end = world.xyz / world.w;
    float sceneDist = length(end);
    vec3 dir = end / max(sceneDist, 1.0e-4);
    float jitter = interleaved(gl_FragCoord.xy);
    vec3 total = vec3(0.0);

    for (int i = 0; i < umbra_Mode.y; ++i) {
        vec3 apex = umbra_SpotPos[i].xyz;
        vec3 axis = umbra_SpotDir[i].xyz;
        float cosOuter = umbra_SpotDir[i].w;
        float reach = min(umbra_SpotPos[i].w, 34.0);

        // Clip the view ray to the cone: solve dot(p - apex, axis) = cosOuter * |p - apex|.
        vec3 rel = -apex;
        float da = dot(dir, axis);
        float ra = dot(rel, axis);
        float c2 = cosOuter * cosOuter;
        float A = da * da - c2;
        float B = da * ra - c2 * dot(dir, rel);
        float C = ra * ra - c2 * dot(rel, rel);
        float disc = B * B - A * C;
        float t0 = 0.0;
        float t1 = min(sceneDist, reach + length(apex));
        bool inside = C > 0.0 && ra > 0.0;
        if (disc <= 0.0) {
            if (!inside) continue;
        } else {
            float root = sqrt(disc);
            float x0 = (-B - root) / A;
            float x1 = (-B + root) / A;
            float nearHit = min(x0, x1);
            float farHit = max(x0, x1);
            if (inside) {
                if (nearHit > 0.0) t1 = min(t1, nearHit);
                else if (farHit > 0.0) t1 = min(t1, farHit);
            } else {
                // Entering from outside: take the first crossing that lies in front of the lamp.
                float candidate = nearHit;
                if (candidate <= 0.0 || ra + da * candidate <= 0.0) candidate = farHit;
                if (candidate <= 0.0 || ra + da * candidate <= 0.0) continue;
                t0 = candidate;
                if (farHit > t0 && ra + da * farHit > 0.0) t1 = min(t1, farHit);
            }
        }
        if (t1 <= t0) continue;

        int steps = int(BeamParams.z);
        float previous = t0;
        vec3 sum = vec3(0.0);
        for (int s = 0; s < steps; ++s) {
            // Quadratic spacing: scattering is strongest close to the lamp.
            float f = (float(s) + 1.0) / float(steps);
            float t = t0 + (t1 - t0) * f * f;
            float at = mix(previous, t, jitter);
            vec3 p = dir * at;
            vec3 from = p - apex;
            float d2 = dot(from, from);
            float d = sqrt(d2) + 1.0e-4;
            float cosAngle = dot(from, axis) / d;
            if (cosAngle > cosOuter && d < reach) {
                float edge = sqrt((1.0 - cosAngle) / (1.0 - cosOuter));
                // Squared, so that the haze has no visible outline and only the core of the beam shows.
                float beam = umbra_beam_profile(edge, umbra_SpotColor[i].w * 0.35, 0.0);
                beam *= beam * smoothstep(0.4, 3.0, d);
                float window = 1.0 - d / reach;
                // Henyey-Greenstein phase, mildly forward scattering, as for fine dust (g = 0.3).
                float mu = dot(from / d, -dir);
                float phase = 0.05 / pow(1.09 - 0.6 * mu, 1.5);
                float visible = 1.0;
                if (umbra_SpotInfo[i].z > 1.5 && umbra_VolWrap.w == 1 && s % 2 == 0) {
                    visible = umbra_march(p + umbra_VolOffset.xyz, -from / d, d - 0.3) >= 0.0 ? 0.0 : 1.0;
                }
                sum += (t - previous) * beam * window * phase * visible * dust(p + umbra_VolOffset.xyz) / (d2 + 1.2);
            }
            previous = t;
        }
        total += umbra_SpotColor[i].rgb * sum * umbra_SpotInfo[i].w;
    }

    total *= BeamParams.x * umbra_BaseAmbient.w * (1.0 - umbra_Tone.w);
    // Added to an image that is already display-referred. Without a gamma curve the beam fades out without an outline.
    vec3 shown = 0.3 * (1.0 - exp(-total * 1.33));
    shown += (jitter - 0.5) * umbra_Tone.y * step(0.0005, max(total.r, max(total.g, total.b)));
    fragColor = vec4(max(shown, vec3(0.0)), 1.0);
}
