// Lookup into the baked 64^3 noise volume (see tools/gen_noise.py). One fetch gives two trilinear fields.
uniform sampler2D NoiseVolume;

vec2 volumeNoise(vec3 p) {
    p = fract(p * (1.0 / 64.0)) * 64.0;
    float slice = floor(p.z);
    vec2 tile = vec2(mod(slice, 8.0), floor(slice * 0.125));
    // Texel centres: the bake samples the lattice at integer coordinates, plus one texel of wrap border.
    vec2 uv = (tile * 66.0 + p.xy + 1.5) * (1.0 / 528.0);
    vec4 s = textureLod(NoiseVolume, uv, 0.0);
    return mix(s.rb, s.ga, p.z - slice);
}
