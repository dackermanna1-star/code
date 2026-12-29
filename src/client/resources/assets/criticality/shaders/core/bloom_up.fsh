#version 330

#moj_import <criticality:hdr.glsl>

// Tent upsample: adds the blurred coarser level onto the finer one.
uniform sampler2D Source;
uniform sampler2D Coarser;

layout(std140) uniform CriticalityBloom {
    vec4 Bloom; // xy: coarser texel size, z: unused, w: coarse weight
};

in vec2 texCoord;
out vec4 fragColor;

void main() {
    vec2 t = Bloom.xy;
    vec3 c = unpackHdr(texture(Coarser, texCoord)).rgb * 0.25;
    c += (unpackHdr(texture(Coarser, texCoord + vec2(t.x, 0.0))).rgb + unpackHdr(texture(Coarser, texCoord - vec2(t.x, 0.0))).rgb
            + unpackHdr(texture(Coarser, texCoord + vec2(0.0, t.y))).rgb + unpackHdr(texture(Coarser, texCoord - vec2(0.0, t.y))).rgb) * 0.125;
    c += (unpackHdr(texture(Coarser, texCoord + t)).rgb + unpackHdr(texture(Coarser, texCoord - t)).rgb
            + unpackHdr(texture(Coarser, texCoord + vec2(t.x, -t.y))).rgb + unpackHdr(texture(Coarser, texCoord + vec2(-t.x, t.y))).rgb) * 0.0625;
    fragColor = packHdr(vec4(unpackHdr(texture(Source, texCoord)).rgb + c * Bloom.w, 1.0));
}
