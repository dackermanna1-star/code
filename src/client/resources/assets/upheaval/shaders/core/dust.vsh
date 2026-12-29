#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:dynamictransforms.glsl>
#moj_import <minecraft:projection.glsl>

in vec3 Position;
in vec4 Color;
in vec2 UV0;
in ivec2 UV1;
in ivec2 UV2;
in vec3 Normal;

uniform sampler2D Sampler2;

out vec4 dustColor;
out vec3 ambient;
out vec2 texCoord0;
out vec3 lightDir;
out float erosion;
out float heat;
out float softness;
out float viewDepth;
out float sphericalVertexDistance;
out float cylindricalVertexDistance;

void main() {
    vec4 view = ModelViewMat * vec4(Position, 1.0);
    gl_Position = ProjMat * view;
    viewDepth = -view.z;
    sphericalVertexDistance = fog_spherical_distance(Position);
    cylindricalVertexDistance = fog_cylindrical_distance(Position);
    texCoord0 = UV0;
    dustColor = Color;
    ambient = texelFetch(Sampler2, UV2 / 16, 0).rgb;
    // Sun direction in the billboard's own frame.
    lightDir = Normal;
    erosion = float(UV1.x & 255) / 255.0;
    softness = float(UV1.x >> 8) / 16.0;
    heat = float(UV1.y) / 1000.0;
}
