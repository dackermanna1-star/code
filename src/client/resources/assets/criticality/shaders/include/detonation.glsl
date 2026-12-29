// Evolving state of one detonation, evaluated on the CPU by CloudModel and packed by DetonationUniforms.java.
// The shaders know nothing about yields or stages: they only render this parametric state.
struct Detonation {
    vec4 Origin;      // xyz: ground zero (camera relative), w: age in seconds
    vec4 Cap;         // xyz: vortex centre relative to Origin, w: major radius of the vortex ring
    vec4 CapShape;    // x: tube radius, y: vertical squash, z: dome rise, w: billow amplitude
    vec4 Flow;        // x: poloidal roll speed, y: stem updraught, z: flow map period, w: noise wavelength
    vec4 Stem;        // x: waist radius, y: base flare, z: collar flare, w: density
    vec4 Skirt;       // x: outer radius, y: height, z: density, w: unused
    vec4 Front;       // x: blast front radius, y: front thickness, z: dust density, w: dust height
    vec4 Vapour;      // x: Wilson dome radius, y: thickness, z: density, w: pileus density
    vec4 Rings;       // x: ring height, y: ring radius, z: ring density, w: ring thickness
    vec4 Smoke;       // rgb: cap smoke albedo, w: extinction per block
    vec4 Dust;        // rgb: lofted soil albedo, w: erosion (0 fresh .. 1 dissolved)
    vec4 Fire;        // rgb: incandescence tint, w: core temperature
    vec4 Glow;        // rgb: light cast on surroundings, w: radius of the luminous source
    vec4 GlowPos;     // xyz: luminous centre relative to Origin, w: raw flash intensity
    vec4 Ground;      // x: scorch radius, y: ground heat, z: crater radius, w: random seed
    vec4 Bounds;      // x: bounding radius, y: top, z: bottom, w: overall opacity
    vec4 Terrain;     // x: half extent of the ground map, y: 1 if the map is usable, z: refraction strength, w: line of sight
};
