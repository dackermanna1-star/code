#version 330

#moj_import <wherespaceexists:frame.glsl>
#moj_import <wherespaceexists:atmosphere.glsl>
#moj_import <wherespaceexists:clouds.glsl>
#moj_import <wherespaceexists:depth.glsl>

uniform sampler2D SkyView;
uniform sampler2D CloudMap;
uniform sampler2D Transmittance;

in vec2 uv;
out vec4 fragColor;

// Near and far crossings of the sphere at `altitude`. x > y means the ray misses it.
vec2 shell(float cosView, float altitude) {
    float r = Planet.x + Planet.y;
    float b = r * cosView;
    float c = (Planet.y - altitude) * (2.0 * Planet.x + Planet.y + altitude);
    float d = b * b - c;
    if (d < 0.0) return vec2(1.0, -1.0);
    d = sqrt(d);
    float q = -(b + (b >= 0.0 ? d : -d));
    float other = abs(q) > 1e-6 ? c / q : 0.0;
    return vec2(min(q, other), max(q, other));
}

// Altitude and ground position of a point along the view ray.
vec3 locate(vec3 dir, float t) {
    float r = Planet.x + Planet.y;
    vec3 p = dir * t;
    float c = t * t + 2.0 * r * t * dir.y;
    float altitude = Planet.y + c / (sqrt(max(r * r + c, 0.0)) + r);
    float flat_ = length(p.xz);
    float reach = atan(flat_, r + p.y) * Planet.x;
    return vec3(flat_ > 1e-3 ? p.xz / flat_ * reach : vec2(0.0), altitude);
}

float density(vec2 arc, float level, float footprint, float detail) {
    // Flat bases, rounded tops: the higher into the layer, the more cover it takes to reach.
    float needed = 0.52 + 0.24 * level * level + 0.30 * max(0.0, 0.12 - level);
    vec2 lean = vec2(level * 14.0, level * 9.0);
    return clamp((cloudCover(CloudMap, arc + lean, footprint, detail) - needed) * 6.5, 0.0, 1.0);
}

void main() {
    ivec2 pixel = ivec2(uv * Viewport.xy);
    vec4 far = InvViewProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
    vec3 dir = normalize(far.xyz / far.w);
    float limit = sceneDistance(uv, pixel);

    float base = Weather.y;
    float top = base + Weather.z;
    vec2 outer = shell(dir.y, top);
    vec2 inner = shell(dir.y, base);
    fragColor = vec4(0.0);
    if (outer.y <= 0.0 || Weather.w <= 0.0) return;

    float start = max(outer.x, 0.0);
    float end = outer.y;
    if (Planet.y < base) {
        start = inner.y;
    } else if (inner.x > 0.0) {
        end = inner.x;
    }
    end = min(end, limit);
    if (end <= start) return;

    // Long shallow paths near the horizon would need endless steps for clouds that are only pixels tall.
    float span = min(end - start, 60.0 * Weather.z);
    int steps = int(clamp(span / Weather.z * 7.0, 7.0, 18.0));
    float dt = span / float(steps);
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

    vec3 first = locate(dir, start + dt * 0.5);
    float km = first.z * Air.x;
    vec3 p0 = dir * (start + dt * 0.5) + vec3(0.0, Planet.x + Planet.y, 0.0);
    vec3 up = normalize(p0);
    float sunHeight = dot(up, Sun.xyz);
    vec3 sunColor = sunThroughAir(Transmittance, km, sunHeight) * 1.25;
    float cosSun = dot(dir, Sun.xyz);
    // Bright rims towards the sun, soft everywhere else.
    float phase = 0.72 + 0.9 * pow(max(cosSun, 0.0), 12.0) + 0.28 * (1.0 - cosSun) * 0.5;
    vec3 ambientTop = vec3(0.33, 0.40, 0.52) * smoothstep(-0.14, 0.30, sunHeight);
    vec3 night = vec3(0.006, 0.008, 0.014) * (0.35 + Moon.w * Moon.w * max(dot(up, Moon.xyz), 0.0) * 1.7);
    vec2 toSun = Sun.xz / max(abs(Sun.y), 0.20) * Weather.z * 0.30;

    vec3 light = vec3(0.0);
    float through = 1.0;
    float hit = 0.0;
    for (int i = 0; i < steps && through > 0.02; i++) {
        float t = start + (float(i) + jitter) * dt;
        vec3 at = locate(dir, t);
        float level = clamp((at.z - base) / Weather.z, 0.0, 1.0);
        float footprint = t * 1.4 / Viewport.y;
        float detail = 1.0 / (1.0 + footprint * footprint * 0.05);
        float d = density(at.xy, level, footprint, detail);
        if (d <= 0.0) continue;

        float toward = density(at.xy + toSun, min(level + 0.30, 1.0), footprint, 0.0) + density(at.xy + toSun * 2.2, min(level + 0.66, 1.0), footprint, 0.0);
        float shade = exp(-toward * 1.15) * mix(0.55, 1.0, level);
        vec3 lit = sunColor * phase * mix(0.22, 1.0, shade) + ambientTop * mix(0.55, 1.0, level) + night;
        lit = mix(lit, lit * vec3(0.42, 0.44, 0.48), Weather.x);
        float opacity = 1.0 - exp(-d * dt * 0.085);
        hit += t * opacity * through;
        light += lit * opacity * through;
        through *= 1.0 - opacity;
    }

    float alpha = 1.0 - through;
    if (alpha < 0.004) return;
    vec3 color = light / alpha;
    float reached = hit / alpha * Air.x;
    vec3 clear = exp(-opticalDepth(max(Air.y, 0.0), dir.y, reached));
    Horizon h = horizonAt(Air.y);
    float whole = dir.y > cos(h.angle) ? toSphere(max(Air.y, 0.0), dir.y, AIR_TOP, true) : toSphere(max(Air.y, 0.0), dir.y, EARTH, false);
    vec3 total = 1.0 - exp(-opticalDepth(max(Air.y, 0.0), dir.y, max(whole, reached)));
    color = color * clear + skyRadiance(SkyView, h, dir, Sun.xyz) * clamp((1.0 - clear) / max(total, 1e-5), 0.0, 1.0);

    // Clouds dissolve into the haze rather than ending at a line.
    alpha *= mix(1.0, smoothstep(0.0, 0.05, clear.g), 1.0 - Air.w) * Weather.w;
    fragColor = vec4(dither(toDisplay(color), gl_FragCoord.xy) * alpha, alpha);
}
