#version 330

#moj_import <wherespaceexists:frame.glsl>
#moj_import <wherespaceexists:atmosphere.glsl>

// No vertex buffers. Every vertex works out which terrain sample it stands on from its own index, so moving across the
// world never rebuilds a mesh. The only traffic to the GPU is a small texture update when new terrain scrolls in.
uniform sampler2D HeightMap;      // rg = height, b = water, a = slope x
uniform sampler2D ColorMap;       // rgb = colour, a = slope z
uniform sampler2D Transmittance;

layout(std140) uniform Patches {
    vec4 Patch[1000];             // pairs: (offset x, offset z, level, -), (texel origin, coarser texel origin)
};

out vec3 position;     // relative to the camera
out vec3 albedo;       // as it would appear in vanilla
out vec3 normal;
out vec3 sunlight;     // colour of direct sun reaching this point
out vec3 through;      // fraction of surface light surviving the trip to the camera
out vec3 haze;         // fraction of the sky's light in front of this point
out vec2 surface;      // water 0..1, vanilla face shading
out vec2 arc;          // blocks along the ground from the camera

const int ATLAS_COLUMNS = 4;

ivec2 atlas(int level, ivec2 texel) {
    return (texel & 511) + ivec2(level % ATLAS_COLUMNS, level / ATLAS_COLUMNS) * 512;
}

float heightOf(vec4 t) {
    return dot(floor(t.rg * 255.0 + 0.5), vec2(256.0, 1.0)) / 32.0 - 512.0;
}

struct Sample {
    float height;
    float water;
    vec3 color;
    vec2 slope;
};

Sample fetchSample(int level, ivec2 texel) {
    ivec2 at = atlas(level, texel);
    vec4 h = texelFetch(HeightMap, at, 0);
    vec4 c = texelFetch(ColorMap, at, 0);
    return Sample(heightOf(h), h.b, c.rgb, vec2(h.a, c.a) * 2.0 - 1.0);
}

Sample blend(Sample a, Sample b, float t) {
    return Sample(mix(a.height, b.height, t), mix(a.water, b.water, t), mix(a.color, b.color, t), mix(a.slope, b.slope, t));
}

// The next level out, evaluated where this vertex stands. Halfway points average the two ends of the coarse edge they
// sit on, so a fully blended ring lies exactly on its neighbour and the seam cannot open.
Sample coarser(int level, ivec2 origin, ivec2 grid) {
    ivec2 a = origin + (grid >> 1);
    Sample s = fetchSample(level + 1, a);
    ivec2 odd = grid & 1;
    if (odd != ivec2(0)) {
        s = blend(s, fetchSample(level + 1, a + odd), 0.5);
    }
    return s;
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

void main() {
    vec4 place = Patch[gl_InstanceID * 2];
    vec4 texels = Patch[gl_InstanceID * 2 + 1];
    int level = int(place.z);
    ivec2 fineOrigin = ivec2(texels.xy);
    ivec2 coarseOrigin = ivec2(texels.zw);
    vec4 info = Levels[level];
    float spacing = info.x;
    bool hasCoarser = info.w > 0.5;
    bool coarserIsBlocky = Levels[level + 1].z > 0.5;

#ifdef BLOCKY
    // Twelve vertices per cell: a flat top, then walls down to the neighbours at +x and +z.
    int cell = gl_VertexID / 12;
    int part = (gl_VertexID % 12) / 4;
    int corner = gl_VertexID % 4;
    ivec2 grid = ivec2(cell % 32, cell / 32);
    ivec2 offset = ivec2(corner & 1, corner >> 1);
    ivec2 owner = grid;
    if (part == 1) {
        owner = grid + ivec2(offset.y, 0);
        offset = ivec2(1, offset.x);
    } else if (part == 2) {
        owner = grid + ivec2(0, offset.y);
        offset = ivec2(offset.x, 1);
    }
    ivec2 vertex = grid + offset;
#else
    ivec2 vertex = ivec2(gl_VertexID % 33, gl_VertexID / 33);
#endif

    vec2 ground = place.xy + vec2(vertex) * spacing;
    vec2 cells = abs(ground) / spacing;
    float morph = 0.0;
    if (hasCoarser) {
        morph = smoothstep(Viewport.z, 188.0, max(cells.x, cells.y));
        morph = max(morph, 1.0 - info.y);
    }

#ifdef BLOCKY
    Sample s = fetchSample(level, fineOrigin + owner);
    if (morph > 0.0) {
        Sample target = coarserIsBlocky ? fetchSample(level + 1, coarseOrigin + (owner >> 1)) : coarser(level, coarseOrigin, vertex);
        s = blend(s, target, morph);
    }
    // Vanilla's fixed brightness per face direction.
    float shade = part == 0 ? 1.0 : part == 1 ? 0.6 : 0.8;
    // Where blocks melt into the smooth mesh, their shading has to follow.
    float smoothness = coarserIsBlocky ? 0.0 : morph;
#else
    Sample s = fetchSample(level, fineOrigin + vertex);
    if (morph > 0.0) {
        s = blend(s, coarser(level, coarseOrigin, vertex), morph);
    }
    float shade = 1.0;
    const float smoothness = 1.0;
#endif

    vec3 n = vec3(s.slope.x, sqrt(max(0.0, 1.0 - dot(s.slope, s.slope))), s.slope.y);
    n = normalize(mix(vec3(0.0, 1.0, 0.0), n, 1.0));
    float slopeShade = n.x * n.x * 0.6 + n.y * n.y + n.z * n.z * 0.8;
    surface = vec2(s.water, mix(shade, slopeShade, smoothness));
    albedo = s.color;

    // Wrap the flat world around the sphere, keeping true distance and direction from the point beneath the camera.
    float radius = Planet.x;
    float reach = length(ground);
    vec2 heading = reach > 1e-4 ? ground / reach : vec2(1.0, 0.0);
    float angle = reach / radius;
    float height = (s.height - 63.0) * Planet.z;
    float sinA = sin(angle);
    float cosA = cos(angle);
    float sinHalf = sin(angle * 0.5);
    vec2 across = heading * (radius + height) * sinA;
    position = vec3(across.x, height * cosA - 2.0 * radius * sinHalf * sinHalf - Planet.y, across.y);
    arc = ground;

    vec3 up = vec3(heading.x * sinA, cosA, heading.y * sinA);
    vec3 outward = vec3(heading.x * cosA, -sinA, heading.y * cosA);
    vec3 side = vec3(-heading.y, 0.0, heading.x);
    normal = outward * dot(n.xz, heading) + side * dot(n.xz, vec2(-heading.y, heading.x)) + up * n.y;

    float altitude = max(height, 0.0) * Air.x;
    sunlight = sunThroughAir(Transmittance, altitude, dot(up, Sun.xyz));

    // Air between here and the camera. Splitting it into "light lost" and "sky gained" lets the fragment shader finish
    // the job with a single lookup.
    float dist = max(length(position), 1e-3);
    float cosView = position.y / dist;
    float km = max(Air.y, 0.0);
    vec3 depth = opticalDepth(km, cosView, dist * Air.x);
    through = exp(-depth);
    float reachEnd = toSphere(km, cosView, EARTH, false);
    if (cosView > 0.0 || reachEnd < 0.0) {
        reachEnd = max(toSphere(km, cosView, AIR_TOP, true), dist * Air.x);
    }
    vec3 whole = 1.0 - exp(-opticalDepth(km, cosView, max(reachEnd, dist * Air.x)));
    haze = clamp((1.0 - through) / max(whole, 1e-5), 0.0, 1.0);

    gl_Position = ViewProj * vec4(position, 1.0);
}
