#version 330

// Vanilla 1.21.11 terrain vertex shader extended with wind-driven motion and material data for the fragment stage.

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:globals.glsl>
#moj_import <minecraft:chunksection.glsl>
#moj_import <minecraft:projection.glsl>
#moj_import <stratus:env.glsl>
#moj_import <stratus:wind.glsl>

in vec3 Position;
in vec4 Color;
in vec2 UV0;
in ivec2 UV2;
in vec3 Normal;

uniform sampler2D Sampler2;
uniform sampler2D StratusNoise;
uniform sampler2D StratusGround;

out float sphericalVertexDistance;
out float cylindricalVertexDistance;
out vec4 vertexColor;
out vec2 texCoord0;
out vec3 stRelative;
out vec3 stTint;
out float stSkyLight;
flat out vec3 stNormal;
flat out int stKind;

vec4 minecraft_sample_lightmap(sampler2D lightMap, ivec2 uv) {
    return texture(lightMap, clamp((uv / 256.0) + 0.5 / 16.0, vec2(0.5 / 16.0), vec2(15.5 / 16.0)));
}

void main() {
    // The high bytes carry the block class and motion weight written by SectionTagger.
    ivec2 light = UV2 & 0xFF;
    int blockClass = (UV2.x >> 8) & 0x7F;
    float weight = float((UV2.y >> 8) & 0x7F) / 127.0;
    int motion = blockClass & 15;

    vec3 pos = Position + (ChunkPosition - CameraBlockPos) + CameraOffset;
    stSkyLight = float(light.y) / 240.0;
    if (motion != 0 && weight > 0.0 && StMotion.x + StMotion.z > 0.0) {
        pos += st_wind_offset(StratusNoise, StratusGround, pos + StCamera.xyz, motion, weight, stSkyLight, length(pos));
    }

    gl_Position = ProjMat * ModelViewMat * vec4(pos, 1.0);

    sphericalVertexDistance = fog_spherical_distance(pos);
    cylindricalVertexDistance = fog_cylindrical_distance(pos);
    vertexColor = Color * minecraft_sample_lightmap(Sampler2, light);
    texCoord0 = UV0;
    stRelative = pos;
    stTint = Color.rgb;
    stNormal = Normal;
    stKind = blockClass >> 4;
}
