#version 330

// Rayleigh, Mie and ozone, per km at sea level. Values from Hillaire 2020.
const vec3 RAYLEIGH = vec3(5.802, 13.558, 33.1) * 1e-3;
const float MIE_SCATTER = 3.996e-3;
const float MIE_EXTINCT = 4.40e-3;
const vec3 OZONE = vec3(0.650, 1.881, 0.085) * 1e-3;
const float RAYLEIGH_HEIGHT = 8.0;
const float MIE_HEIGHT = 1.2;

// Rayleigh density, Mie density, ozone density
vec3 airAt(float km) {
    km = max(km, 0.0);
    return vec3(exp(-km / RAYLEIGH_HEIGHT), exp(-km / MIE_HEIGHT), max(0.0, 1.0 - abs(km - 25.0) / 15.0));
}

vec3 extinction(vec3 air) {
    return RAYLEIGH * air.x + vec3(MIE_EXTINCT) * air.y + OZONE * air.z;
}

// Both lookup tables share this layout: x = cosine of the zenith angle, y = altitude, denser near the ground.
vec2 airUv(float km, float cosZenith, vec2 size) {
    vec2 uv = vec2(0.5 + 0.5 * sign(cosZenith) * sqrt(abs(cosZenith)), sqrt(clamp(km / 100.0, 0.0, 1.0)));
    return (uv * (size - 1.0) + 0.5) / size;
}

vec3 sunThroughAir(sampler2D transmittance, float km, float cosZenith) {
    return texture(transmittance, airUv(km, cosZenith, vec2(256.0, 64.0))).rgb;
}

// The sky is stored by direction: angle from the horizon (finest near it) and angle from the sun. Because the picture
// is anchored to the horizon rather than to straight up, one small table is sharp both on the ground and in orbit.
struct Horizon {
    float angle;     // zenith angle of the horizon
    float skyRange;  // angle from the horizon to the end of visible air
};

Horizon horizonAt(float km) {
    float r = EARTH + max(km, 0.002);
    Horizon h;
    h.angle = PI - asin(EARTH / r);
    h.skyRange = r > AIR_TOP ? h.angle - (PI - asin(AIR_TOP / r)) : h.angle;
    return h;
}

// Size of one picture. The table holds two, one above the other: the light of the whole sky, and the colour of the air
// itself. The second is what makes haze simple: however far away something is, the air in front of it adds
// airColor * (1 - light surviving), with no jump between looking just above and just below the horizon.
const vec2 SKY_SIZE = vec2(192.0, 144.0);

vec2 skyUv(Horizon h, vec3 dir, vec3 sun, out float beyondAir) {
    float zenith = acos(clamp(dir.y, -1.0, 1.0));
    float v;
    beyondAir = 0.0;
    if (zenith < h.angle) {
        float c = (h.angle - zenith) / h.skyRange;
        beyondAir = step(1.0, c);
        v = 0.5 + (0.5 + sqrt(min(c, 1.0)) * (SKY_SIZE.y * 0.5 - 1.0)) / SKY_SIZE.y;
    } else {
        float c = (zenith - h.angle) / (PI - h.angle);
        v = 0.5 - (0.5 + sqrt(min(c, 1.0)) * (SKY_SIZE.y * 0.5 - 1.0)) / SKY_SIZE.y;
    }
    vec2 a = dir.xz;
    vec2 b = sun.xz;
    float lengths = length(a) * length(b);
    float azimuth = lengths > 1e-6 ? acos(clamp(dot(a, b) / lengths, -1.0, 1.0)) : 0.0;
    float u = (sqrt(azimuth / PI) * (SKY_SIZE.x - 1.0) + 0.5) / SKY_SIZE.x;
    return vec2(u, v);
}

vec3 skyRadiance(sampler2D sky, Horizon h, vec3 dir, vec3 sun) {
    float beyondAir;
    vec2 uv = skyUv(h, dir, sun, beyondAir);
    return texture(sky, vec2(uv.x, uv.y * 0.5)).rgb * (1.0 - beyondAir);
}

vec3 airColor(sampler2D sky, Horizon h, vec3 dir, vec3 sun) {
    float beyondAir;
    vec2 uv = skyUv(h, dir, sun, beyondAir);
    return texture(sky, vec2(uv.x, 0.5 + uv.y * 0.5)).rgb;
}

// Distance from altitude `km` along a ray to a sphere of radius `target`, or -1. Written to stay precise when the
// altitude is a tiny fraction of the radius.
float toSphere(float km, float cosZenith, float target, bool far) {
    float r = EARTH + km;
    float b = r * cosZenith;
    float c = (r - target) * (r + target);
    float d = b * b - c;
    if (d < 0.0) return -1.0;
    d = sqrt(d);
    float q = -(b + (b >= 0.0 ? d : -d));
    float t0 = q;
    float t1 = abs(q) > 1e-9 ? c / q : 0.0;
    float lo = min(t0, t1);
    float hi = max(t0, t1);
    if (far) return hi;
    return lo >= 0.0 ? lo : hi;
}

// Light lost along a path, by real-Earth altitude at each end's true curve.
vec3 opticalDepth(float km, float cosZenith, float dist) {
    const int STEPS = 6;
    float r = EARTH + km;
    vec3 total = vec3(0.0);
    float previous = 0.0;
    for (int i = 1; i <= STEPS; i++) {
        float f = float(i) / float(STEPS);
        float next = km < 60.0 ? f * f : 1.0 - (1.0 - f) * (1.0 - f);
        float t = dist * (previous + next) * 0.5;
        // Exact altitude above the sphere, without subtracting two huge numbers.
        float c = t * t + 2.0 * r * t * cosZenith;
        float altitude = km + c / (sqrt(r * r + c) + r);
        total += extinction(airAt(altitude)) * dist * (next - previous);
        previous = next;
    }
    return total;
}
