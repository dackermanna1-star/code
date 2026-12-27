package dev.wherespaceexists.client.compat;

import dev.wherespaceexists.PlanetGeometry;
import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;

import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;

/**
 * Sodium skips chunks further below the camera than the render distance. Climbing would make the ground vanish long
 * before the planet takes over, so it is asked to look further down.
 */
public final class SodiumReach {
	private static final boolean LOADED = FabricLoader.getInstance().isModLoaded("sodium");
	private static boolean extended;
	private static Object manager;
	private static MethodHandle isSectionVisible;

	private SodiumReach() {
	}

	/** Called by Sodium for every search. Only chunks that are loaded anyway become eligible, so this costs little. */
	public static float extend(float distance, Object sections) {
		extended = true;
		if (sections != manager) {
			manager = sections;
			try {
				isSectionVisible = MethodHandles.publicLookup()
						.findVirtual(sections.getClass(), "isSectionVisible", MethodType.methodType(boolean.class, int.class, int.class, int.class))
						.asType(MethodType.methodType(boolean.class, Object.class, int.class, int.class, int.class));
			} catch (ReflectiveOperationException e) {
				isSectionVisible = null;
			}
		}
		Minecraft minecraft = Minecraft.getInstance();
		double altitude = PlanetGeometry.altitude(minecraft.gameRenderer.getMainCamera().position().y);
		if (altitude <= 0.0 || altitude > PlanetGeometry.CHUNK_FADE_END || !PlanetRenderer.get().isDrawing()) {
			return distance;
		}
		return (float) Math.hypot(distance, altitude + 128.0);
	}

	public static boolean isLoaded() {
		return LOADED;
	}

	/** Whether {@link #draws} has a real answer. */
	public static boolean knows() {
		return isSectionVisible != null;
	}

	/** Whether Sodium has this section on its list for the current frame. True when it cannot be asked. */
	public static boolean draws(int x, int y, int z) {
		if (isSectionVisible == null) {
			return true;
		}
		try {
			return (boolean) isSectionVisible.invokeExact(manager, x, y, z);
		} catch (Throwable e) {
			isSectionVisible = null;
			return true;
		}
	}

	/** Whether real ground this far below the camera is actually being drawn. */
	public static boolean covers(double below, int renderDistance) {
		return !LOADED || extended || below < renderDistance * 16 - 24;
	}
}
