#version 330

uniform sampler2D Source;

out vec4 fragColor;

void main() {
    fragColor = texelFetch(Source, ivec2(gl_FragCoord.xy), 0);
}
