package dev.stratus.client.render;

import net.minecraft.resources.Identifier;

/**
 * Names shared between the shaders and the Java side. Kept apart from {@link StratusPipelines} because they are needed
 * while the vanilla pipelines are still being constructed.
 */
public final class StratusTerrainInputs {
	public static final Identifier TERRAIN_SHADER = Identifier.withDefaultNamespace("core/terrain");
	public static final String ENV_UNIFORM = "StratusEnv";
	public static final String NOISE_SAMPLER = "StratusNoise";
	public static final String TOP_SAMPLER = "StratusTop";
	public static final String GROUND_SAMPLER = "StratusGround";

	private StratusTerrainInputs() {
	}
}
