package dev.wherespaceexists.client.compat;

import dev.wherespaceexists.PlanetGeometry;
import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;

/**
 * Sodium skips chunks further below the camera than the render distance. Climbing would make the ground vanish long
 * before the planet takes over, so it is asked to look further down.
 */
public final class SodiumReach {
	private static final boolean LOADED = FabricLoader.getInstance().isModLoaded("sodium");
	private static boolean extended;

	private SodiumReach() {
	}

	/** Called by Sodium for every search. Only chunks that are loaded anyway become eligible, so this costs little. */
	public static float extend(float distance) {
		extended = true;
		Minecraft minecraft = Minecraft.getInstance();
		double altitude = PlanetGeometry.altitude(minecraft.gameRenderer.getMainCamera().position().y);
		if (altitude <= 0.0 || altitude > PlanetGeometry.CHUNK_FADE_END || !PlanetRenderer.get().isDrawing()) {
			return distance;
		}
		return (float) Math.hypot(distance, altitude + 128.0);
	}

	/** Whether real ground this far below the camera is actually being drawn. */
	public static boolean covers(double below, int renderDistance) {
		return !LOADED || extended || below < renderDistance * 16 - 24;
	}
}
