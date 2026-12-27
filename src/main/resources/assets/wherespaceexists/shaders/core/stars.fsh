#version 330

in vec2 local;
in vec3 light;
out vec4 fragColor;

void main() {
    float d = dot(local, local);
    fragColor = vec4(light * max(0.0, exp(-d * 3.2) - 0.04), 1.0);
}
