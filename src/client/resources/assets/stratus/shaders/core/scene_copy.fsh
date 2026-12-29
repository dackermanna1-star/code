#version 330

uniform sampler2D SceneSampler;

in vec2 texCoord;
out vec4 fragColor;

void main() {
    fragColor = vec4(textureLod(SceneSampler, texCoord, 0.0).rgb, 1.0);
}
