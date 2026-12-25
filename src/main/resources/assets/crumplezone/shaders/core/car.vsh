#version 330

#moj_import <minecraft:fog.glsl>
#moj_import <minecraft:dynamictransforms.glsl>
#moj_import <minecraft:projection.glsl>

in vec3 Position;
in vec4 Color;
in vec2 UV0;
in ivec2 UV1; // normal, octahedral
in ivec2 UV2; // low bytes: block and sky light; high bytes: sun angle and strength
in vec3 Normal; // finish, damage, glow

uniform sampler2D Sampler2;

out float sphericalVertexDistance;
out float cylindricalVertexDistance;
out vec4 vertexColor;
out vec2 texCoord0;
out vec3 worldNormal;
out vec3 viewRay;
out vec3 lightColor;
out vec3 state; // damage, glow, sky light
flat out int finish;
flat out vec4 sun; // direction and strength

void main() {
    gl_Position = ProjMat * ModelViewMat * vec4(Position, 1.0);
    sphericalVertexDistance = fog_spherical_distance(Position);
    cylindricalVertexDistance = fog_cylindrical_distance(Position);

    vec2 e = vec2(UV1) / 32767.0;
    vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
    float t = max(-n.z, 0.0);
    n.xy += vec2(n.x >= 0.0 ? -t : t, n.y >= 0.0 ? -t : t);
    worldNormal = normalize(n);

    vec2 light = vec2(UV2 & 0xff);
    lightColor = texture(Sampler2, clamp((light + 8.0) / 256.0, 0.5 / 16.0, 15.5 / 16.0)).rgb;
    float angle = float((UV2.x >> 8) & 0xff) / 256.0 * 6.2831853;
    sun = vec4(-sin(angle), cos(angle), 0.0, float((UV2.y >> 8) & 0xff) / 255.0);

    viewRay = Position;
    vertexColor = Color;
    texCoord0 = UV0;
    state = vec3(max(Normal.y, 0.0), max(Normal.z, 0.0), light.y / 240.0);
    finish = int(round(Normal.x * 127.0));
}
