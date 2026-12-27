#version 330

#moj_import <wherespaceexists:frame.glsl>
#moj_import <wherespaceexists:atmosphere.glsl>

// No vertex buffers. Every vertex works out which terrain sample it stands on from its own index, so moving across the
// world never rebuilds a mesh. The only traffic to the GPU is a small texture update when new terrain scrolls in.
uniform sampler2D HeightMap;      // rg = height, b = surface, a = slope x
uniform sampler2D ColorMap;       // rgb = colour, a = slope z
uniform sampler2D Transmittance;
#ifdef MASKED
#moj_import <wherespaceexists:chunks.glsl>
#endif

layout(std140) uniform Patches {
    vec4 Patch[1000];             // pairs: (offset x, offset z, level, -), (texel origin, coarser texel origin)
};

out vec3 position;     // relative to the camera
out vec3 albedo;       // as it would appear in vanilla
out vec3 normal;
out vec3 sunlight;     // colour of direct sun reaching this point
out vec3 through;      // fraction of surface light surviving the trip to the camera
out float water;       // 0 for land, 1 for open water
out float shade;       // brightness vanilla would give a face with this slope
out vec2 arc;          // blocks along the ground from the camera
out float elevation;   // world height of the surface
#ifdef BLOCKY
out vec2 cell;         // position in the terrain texture, in samples
out vec2 melt;         // how far this ring has blended into the next, and the part of it that smooths blocks away
out vec2 middle;       // centre of this cell, in blocks from the camera
flat out ivec3 ring;   // level, coarser texel origin minus half the fine one
#endif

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
    return Sample(heightOf(h), max(h.b * 255.0 - 128.0, 0.0) / 127.0, c.rgb, vec2(h.a, c.a) * 2.0 - 1.0);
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
    // Two vertices per cell in each direction, one for either edge, both at that cell's own height. The strip between
    // one cell's far edge and the next cell's near edge has no width, so it stands up as a wall.
    ivec2 id = ivec2(gl_VertexID % 65, gl_VertexID / 65);
    ivec2 owner = id >> 1;
    ivec2 vertex = owner + (id & 1);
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
    middle = place.xy + (vec2(owner) + 0.5) * spacing;
#ifdef MASKED
    // Finished chunks are cut out of the planet. Sinking the ground there leaves a full wall around the hole, so a cave or an
    // overhanging tree at the edge of a real chunk never looks out into nothing.
    // Where the game draws only the upper part of a chunk, the ground sinks just to where that part ends.
    uint sections = sectionsAt(middle);
    if (isFinished(sections)) {
        s.height -= 96.0;
    } else if (sections != 0u) {
        float section = sectionOf(s.height);
        for (int i = 0; i < 8 && hasSection(sections, section); i++) {
            s.height = section * 16.0;
            section -= 1.0;
        }
    }
#endif
#else
    Sample s = fetchSample(level, fineOrigin + vertex);
    if (morph > 0.0) {
        s = blend(s, coarser(level, coarseOrigin, vertex), morph);
    }
#endif

    elevation = s.height;
#ifdef BLOCKY
    cell = texels.xy + vec2(vertex);
    melt = vec2(morph, coarserIsBlocky ? 0.0 : morph);
    ring = ivec3(level, coarseOrigin - (fineOrigin >> 1));
#endif

    vec3 n = vec3(s.slope.x, sqrt(max(0.0, 1.0 - dot(s.slope, s.slope))), s.slope.y);
    water = s.water;
    shade = n.x * n.x * 0.6 + n.y * n.y + n.z * n.z * 0.8;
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

    float dist = max(length(position), 1e-3);
    float cosView = position.y / dist;
    float km = max(Air.y, 0.0);
    through = exp(-opticalDepth(km, cosView, dist * Air.x));

    gl_Position = ViewProj * vec4(position, 1.0);
}
