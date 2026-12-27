#version 330

#moj_import <wherespaceexists:frame.glsl>
#moj_import <wherespaceexists:atmosphere.glsl>

uniform sampler2D Transmittance;
uniform sampler2D MultiScatter;

in vec2 uv;
out vec4 fragColor;

// Fills the sky table: light scattered towards the camera along every direction, computed once per frame at low
// resolution instead of once per pixel.
void main() {
    float km = max(Air.y, 0.002);
    float r = EARTH + km;
    Horizon h = horizonAt(km);

    vec2 texel = floor(uv * SKY_SIZE * vec2(1.0, 2.0));
    bool airOnly = texel.y >= SKY_SIZE.y;
    if (airOnly) texel.y -= SKY_SIZE.y;
    float azimuth = texel.x / (SKY_SIZE.x - 1.0);
    azimuth = azimuth * azimuth * PI;
    float halfHeight = SKY_SIZE.y * 0.5;
    float zenith;
    bool ground = texel.y < halfHeight;
    if (ground) {
        float c = (halfHeight - 1.0 - texel.y) / (halfHeight - 1.0);
        zenith = h.angle + max(c * c, 1e-7) * (PI - h.angle);
    } else {
        float c = (texel.y - halfHeight) / (halfHeight - 1.0);
        zenith = h.angle - max(c * c, 1e-7) * h.skyRange;
    }

    float cosView = cos(zenith);
    float sinView = sin(zenith);
    vec3 dir = vec3(sinView * cos(azimuth), cosView, sinView * sin(azimuth));
    vec3 sun = vec3(sqrt(max(0.0, 1.0 - Sun.y * Sun.y)), Sun.y, 0.0);

    float start = km > AIR_TOP - EARTH ? toSphere(km, cosView, AIR_TOP, false) : 0.0;
    float end = ground ? toSphere(km, cosView, EARTH, false) : toSphere(km, cosView, AIR_TOP, true);
    // A ray that only just grazes the ground can round to a miss.
    if (ground && end < 0.0) end = sqrt((r - EARTH) * (r + EARTH));
    if (start < 0.0 || end <= start) {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    float cosSun = dot(dir, sun);
    float rayleighPhase = 3.0 / (16.0 * PI) * (1.0 + cosSun * cosSun);
    const float g = 0.8;
    float miePhase = 3.0 / (8.0 * PI) * ((1.0 - g * g) * (1.0 + cosSun * cosSun))
            / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * cosSun, 1.5));

    const int STEPS = 32;
    vec3 light = vec3(0.0);
    vec3 through = vec3(1.0);
    float previous = 0.0;
    for (int i = 0; i < STEPS; i++) {
        // Short steps near the camera on the ground, even steps through the limb from space.
        float f = (float(i) + 1.0) / float(STEPS);
        float next = start > 0.0 ? f : f * f;
        float t = start + (end - start) * mix(previous, next, 0.5);
        float dt = (end - start) * (next - previous);
        previous = next;

        vec3 p = vec3(0.0, r, 0.0) + dir * t;
        float pr = length(p);
        float altitude = pr - EARTH;
        vec3 air = airAt(altitude);
        float cosZenith = dot(p, sun) / pr;
        vec3 sunlight = sunThroughAir(Transmittance, altitude, cosZenith);
        vec3 bounced = texture(MultiScatter, airUv(altitude, cosZenith, vec2(32.0))).rgb;

        vec3 rayleigh = RAYLEIGH * air.x;
        float mie = MIE_SCATTER * air.y;
        vec3 source = sunlight * (rayleigh * rayleighPhase + mie * miePhase) + bounced * (rayleigh + mie);
        // Starlight and airglow, so nights are deep blue rather than dead black.
        source += Sun.w * vec3(0.30, 0.45, 1.0) * (air.x * 1.6e-5 + air.y * 4e-6);

        vec3 absorb = max(extinction(air), 1e-7);
        vec3 stepThrough = exp(-absorb * dt);
        light += through * source * (1.0 - stepThrough) / absorb;
        through *= stepThrough;
    }
    // Film and eyes both exaggerate twilight. A true rendering of it looks oddly grey.
    float grey = dot(light, vec3(0.30, 0.55, 0.15));
    light = max(mix(vec3(grey), light, 1.0 + 0.7 * (1.0 - smoothstep(0.0, 0.35, abs(Sun.y + 0.05)))), 0.0);
    if (airOnly) light /= max(1.0 - through, 1e-6);
    fragColor = vec4(light * Air.z, 1.0);
}
