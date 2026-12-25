#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:dynamictransforms.glsl>
#moj_import <minecraft:projection.glsl>

in vec3 Position;
in vec4 Color;
in vec2 UV0;  // position sideways and upwards from the lamp, in metres
in ivec2 UV1; // distance ahead of the lamp in 1/512 m, and 1 for main beam
in ivec2 UV2;
in vec3 Normal; // surface normal along the lamp's axes

out float sphericalVertexDistance;
out float cylindricalVertexDistance;
out vec4 vertexColor;
out vec3 fromLamp;
out vec3 lampNormal;
flat out float high;

void main() {
    gl_Position = ProjMat * ModelViewMat * vec4(Position, 1.0);
    sphericalVertexDistance = fog_spherical_distance(Position);
    cylindricalVertexDistance = fog_cylindrical_distance(Position);
    vertexColor = Color;
    fromLamp = vec3(UV0, float(UV1.x) / 512.0);
    lampNormal = Normal;
    high = float(UV1.y);
}
