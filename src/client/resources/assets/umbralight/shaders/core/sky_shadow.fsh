#version 330

// Renders the sun/moon shadow map by marching each texel's ray through the voxel volume. No scene geometry is drawn,
// so the cost does not depend on render distance, and the map is only refreshed when the light or the world changes.

#moj_import <umbralight:umbra_common.glsl>

uniform vec3 Origin;   // centre of texel (0, 0) on the light-side plane, relative to the window origin
uniform vec3 AxisU;    // full extent of the map along u
uniform vec3 AxisV;    // full extent of the map along v
uniform vec3 Travel;   // direction the light travels
uniform float Depth;   // distance covered by the depth range

in vec2 texCoord;

void main() {
    vec3 start = Origin + AxisU * texCoord.x + AxisV * texCoord.y;
    vec3 dir = mix(Travel, vec3(1.0e-5), lessThan(abs(Travel), vec3(1.0e-5)));
    vec3 inv = 1.0 / dir;
    vec3 a = -start * inv;
    vec3 b = (vec3(umbra_VolMask.xyz + 1) - start) * inv;
    vec3 lo = min(a, b);
    vec3 hi = max(a, b);
    float enter = max(max(lo.x, lo.y), max(lo.z, 0.0));
    float leave = min(min(hi.x, hi.y), hi.z);
    float depth = 1.0;
    if (enter < leave) {
        enter += 0.002;
        float hit = umbra_march(start + dir * enter, dir, leave - enter);
        if (hit >= 0.0) depth = clamp((enter + hit) / Depth, 0.0, 1.0);
    }
    gl_FragDepth = depth;
}
