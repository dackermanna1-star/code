#version 330

// Vertex displacement by wind. Everything is a continuous function of world position, so blocks that share a corner
// move together and no gaps open, while neighbouring plants are always slightly out of phase.

#define ST_MOTION_LEAVES 1
#define ST_MOTION_PLANT 2
#define ST_MOTION_HANGING 3
#define ST_MOTION_AQUATIC 4
#define ST_MOTION_WATER 5
#define ST_MAX_REACH 4.0

// Local wind speed including the gust front passing over this position. Matches WindSimulator.speedAt().
float st_wind_speed(sampler2D noiseTex, vec2 worldXZ) {
    float gust = textureLod(noiseTex, (worldXZ - StScroll.xy) / 256.0, 0.0).b;
    return StWind.z * mix(1.0, 0.35 + 1.5 * gust, StWind.w);
}

vec3 st_water_wave(vec3 world, float strength) {
    float t = StCamera.w;
    float wave = sin(dot(world.xz, vec2(0.61, 0.37)) + t * 1.7) * 0.5
               + sin(dot(world.xz, vec2(-0.43, 0.83)) + t * 2.3) * 0.3
               + sin(dot(world.xz, vec2(1.31, 0.97)) + t * 3.1) * 0.2;
    // Only ever lowers the surface, so it cannot poke through the block above or reveal the block edge.
    return vec3(0.0, (wave - 1.0) * (0.018 + 0.045 * strength) * StMotion.z, 0.0);
}

vec3 st_wind_offset(sampler2D noiseTex, sampler2D groundMap, vec3 world, int motion, float weight, float skyLight, float cameraDistance) {
    float fade = 1.0 - smoothstep(StMotion.y * 0.75, StMotion.y, cameraDistance);
    if (fade <= 0.0) return vec3(0.0);

    float t = StCamera.w;
    if (motion == ST_MOTION_AQUATIC) {
        float reach = weight * ST_MAX_REACH;
        float phase = dot(world.xz, vec2(0.71, 0.53)) + world.y * 0.45;
        return vec3(sin(t * 0.9 + phase), 0.0, cos(t * 0.7 + phase * 1.3)) * 0.07 * min(reach, 2.0) * fade * min(StMotion.x, 1.5);
    }

    // Skylight stands in for exposure: plants in caves and greenhouses are sheltered.
    float exposure = smoothstep(0.35, 0.92, skyLight);
    float speed = st_wind_speed(noiseTex, world.xz) * exposure;
    float strength = min(speed / 14.0, 1.4);
    if (motion == ST_MOTION_WATER) {
        return weight > 0.5 ? st_water_wave(world, min(strength, 1.0) * exposure) * fade : vec3(0.0);
    }

    vec2 dir = StWind.xy;
    vec2 side = vec2(-dir.y, dir.x);
    // Low-frequency variation decorrelates trees; the travelling term lets motion run downwind.
    float local = textureLod(noiseTex, world.xz / 128.0, 0.0).b * 6.2832;
    float phase = local * 2.0 - dot(world.xz, dir) * 0.35;
    float slow = sin(t * 1.25 + phase);
    float mid = sin(t * 2.35 + phase * 1.7 + world.y * 0.31);
    float fast = sin(t * 5.3 + dot(world, vec3(1.7, 2.3, 1.1)) + local);
    float flutter = sin(t * 11.0 + dot(world, vec3(4.1, 3.3, 5.7)));
    // Raindrops make foliage nod in short, irregular twitches.
    float patter = StMotion.w * exposure * max(sin(t * 7.0 + dot(world, vec3(9.1, 5.3, 7.7))), 0.0) * max(sin(t * 3.1 + local * 5.0), 0.0);

    vec3 offset = vec3(0.0);
    if (motion == ST_MOTION_LEAVES) {
        // Crowns move further than low branches.
        float ground = st_decode_height(textureLod(groundMap, (world.xz) / 256.0, 0.0).rg);
        float height = clamp((world.y - ground) / 14.0, 0.0, 1.0);
        float crown = (0.45 + 0.55 * height) * weight;
        float lean = strength * strength * 0.10 * crown;
        float sway = (0.6 * slow + 0.4 * mid) * strength * 0.10 * crown;
        offset.xz = dir * (lean + sway) + side * (0.6 * mid - 0.4 * slow) * strength * 0.05 * crown;
        float shiver = (0.6 * fast + 0.4 * flutter * strength) * (0.006 + 0.028 * strength) * weight;
        offset += vec3(shiver, shiver * 0.7, -shiver * 0.8);
        offset.y -= patter * 0.035 * weight;
    } else if (motion == ST_MOTION_PLANT) {
        float reach = weight * ST_MAX_REACH;
        float bend = strength * (0.16 + 0.16 * slow + 0.08 * mid) + (0.012 + 0.035 * strength) * fast;
        float across = strength * 0.07 * mid + 0.010 * flutter * strength;
        // Quadratic near the root, linear further up: the stem stays planted while the tip travels.
        float lever = reach * min(reach * 0.75 + 0.35, 1.0);
        vec2 push = (dir * bend + side * across) * lever;
        float len = length(push);
        push *= min(1.0, 0.75 * reach / max(len, 1.0e-4));
        offset.xz = push;
        offset.y = -0.5 * dot(push, push) / max(reach, 0.25) - patter * 0.05 * min(reach, 1.0);
    } else if (motion == ST_MOTION_HANGING) {
        float reach = weight * ST_MAX_REACH;
        vec2 swing = (dir * (strength * 0.10 + 0.10 * strength * slow) + side * strength * 0.06 * mid) * reach;
        offset.xz = swing;
        offset.y = 0.5 * dot(swing, swing) / max(reach, 0.25);
    }

    return offset * fade * StMotion.x;
}
