#version 330

#moj_import <wherespaceexists:frame.glsl>
#moj_import <wherespaceexists:depth.glsl>

uniform sampler2D PlanetColor;

in vec2 uv;
out vec4 fragColor;

// Dissolves distant real chunks into the planet beneath them. Anything close by, such as another traveller, is kept.
void main() {
    float scene = texelFetch(SceneDepth, ivec2(gl_FragCoord.xy), 0).r;
    if (scene >= 1.0 || distanceFrom(InvSceneProj, uv, scene) < 96.0) discard;
    fragColor = vec4(texelFetch(PlanetColor, ivec2(gl_FragCoord.xy), 0).rgb, ChunkMask.w);
}
