#version 330

// Which 16-block sections of the world the game itself is drawing. Every texel is a chunk, and every bit of it a section,
// repeating every 31. The last bit means the whole chunk is finished.
uniform sampler2D ChunkMap;

uint sectionsAt(vec2 spot) {
    uvec4 t = uvec4(textureLod(ChunkMap, (spot + ChunkMask.xy) * ChunkMask.z, 0.0) * 255.0 + 0.5);
    return t.r | t.g << 8 | t.b << 16 | t.a << 24;
}

bool isFinished(uint sections) {
    return (sections >> 31) != 0u;
}

// A surface at a whole height belongs to the block below it.
float sectionOf(float height) {
    return floor((height - 0.02) / 16.0);
}

bool hasSection(uint sections, float section) {
    return isFinished(sections) || (sections >> uint(section - 31.0 * floor(section / 31.0) + 0.5) & 1u) != 0u;
}
