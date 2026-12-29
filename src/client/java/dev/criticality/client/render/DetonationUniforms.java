package dev.criticality.client.render;

import dev.criticality.client.sim.CloudState;

/** Packs a {@link CloudState} into the std140 layout of the {@code Detonation} struct in {@code detonation.glsl}. */
public final class DetonationUniforms {
	/** Number of floats in one struct: 17 vec4 members, so there is no padding to worry about. */
	public static final int FLOATS = 17 * 4;
	public static final int BYTES = FLOATS * Float.BYTES;

	private DetonationUniforms() {
	}

	/**
	 * @param ox            ground zero relative to the camera
	 * @param mapHalfExtent half size of the ground map in blocks, or 0 if there is none
	 * @param sight         0..1 line of sight between the camera and the fireball
	 */
	public static void write(float[] dst, int at, CloudState s, float ox, float oy, float oz, float mapHalfExtent, float sight) {
		int i = at;
		i = vec4(dst, i, ox, oy, oz, s.age);
		i = vec4(dst, i, s.capX, s.capY, s.capZ, s.ringRadius);
		i = vec4(dst, i, s.tubeRadius, s.squash, s.domeRise, s.billow);
		i = vec4(dst, i, s.roll, s.updraught, s.flowPeriod, s.noiseWavelength);
		i = vec4(dst, i, s.stemRadius, s.stemFlare, s.stemCollar, s.stemDensity);
		i = vec4(dst, i, s.skirtRadius, s.skirtHeight, s.skirtDensity, 0.0F);
		i = vec4(dst, i, s.frontRadius, s.frontThickness, s.frontDust, s.frontHeight);
		i = vec4(dst, i, s.wilsonRadius, s.wilsonThickness, s.wilsonDensity, s.pileusDensity);
		i = vec4(dst, i, s.ringsHeight, s.ringsRadius, s.ringsDensity, s.ringsThickness);
		i = vec4(dst, i, s.smokeR, s.smokeG, s.smokeB, s.extinction);
		i = vec4(dst, i, s.dustR, s.dustG, s.dustB, s.erosion);
		i = vec4(dst, i, s.fireR, s.fireG, s.fireB, s.temperature);
		i = vec4(dst, i, s.glowR, s.glowG, s.glowB, s.glowRadius);
		i = vec4(dst, i, s.glowX, s.glowY, s.glowZ, s.flash * sight);
		i = vec4(dst, i, s.scorchRadius, s.groundHeat, s.craterRadius, s.seed);
		i = vec4(dst, i, s.boundRadius, s.boundTop, s.boundBottom, s.opacity);
		vec4(dst, i, Math.max(mapHalfExtent, 1.0F), mapHalfExtent > 0.0F ? 1.0F : 0.0F, s.frontRefraction, sight);
	}

	private static int vec4(float[] dst, int i, float x, float y, float z, float w) {
		dst[i] = x;
		dst[i + 1] = y;
		dst[i + 2] = z;
		dst[i + 3] = w;
		return i + 4;
	}
}
