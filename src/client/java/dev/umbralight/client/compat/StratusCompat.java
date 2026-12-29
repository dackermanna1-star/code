package dev.umbralight.client.compat;

import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;

import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.multiplayer.ClientLevel;
import org.jspecify.annotations.Nullable;

import dev.umbralight.Umbralight;

/**
 * Takes the weather from the mod Stratus, which lets rain build up and clear over a minute. The sun has to fade
 * together with its clouds, and its lightning has to light the world.
 */
public final class StratusCompat {
	private static final @Nullable StratusCompat INSTANCE = find();

	private final Object client;
	private final MethodHandle isActive;
	private final MethodHandle rain;
	private final MethodHandle thunder;
	private final MethodHandle skyFlash;

	private StratusCompat(Object client, MethodHandle isActive, MethodHandle rain, MethodHandle thunder, MethodHandle skyFlash) {
		this.client = client;
		this.isActive = isActive;
		this.rain = rain;
		this.thunder = thunder;
		this.skyFlash = skyFlash;
	}

	private static @Nullable StratusCompat find() {
		if (!FabricLoader.getInstance().isModLoaded("stratus")) {
			return null;
		}
		try {
			MethodHandles.Lookup lookup = MethodHandles.publicLookup();
			Class<?> type = Class.forName("dev.stratus.client.StratusClient");
			Class<?> simulatorType = Class.forName("dev.stratus.client.sim.WeatherSimulator");
			Object client = lookup.findStatic(type, "get", MethodType.methodType(type)).invoke();
			Object simulator = lookup.findVirtual(type, "simulator", MethodType.methodType(simulatorType)).invoke(client);
			MethodType value = MethodType.methodType(float.class);
			return new StratusCompat(
				client,
				lookup.findVirtual(type, "isActive", MethodType.methodType(boolean.class, ClientLevel.class)),
				lookup.findVirtual(simulatorType, "visualRain", value).bindTo(simulator),
				lookup.findVirtual(simulatorType, "visualThunder", value).bindTo(simulator),
				lookup.findVirtual(type, "skyFlash", value).bindTo(client)
			);
		} catch (Throwable e) {
			Umbralight.LOGGER.warn("Could not read the weather of Stratus; Umbralight follows the vanilla weather instead", e);
			return null;
		}
	}

	public static float rain(ClientLevel level, float partialTick) {
		float vanilla = level.getRainLevel(partialTick);
		return INSTANCE == null ? vanilla : INSTANCE.read(INSTANCE.rain, level, vanilla);
	}

	public static float thunder(ClientLevel level, float partialTick) {
		float vanilla = level.getThunderLevel(partialTick);
		return INSTANCE == null ? vanilla : INSTANCE.read(INSTANCE.thunder, level, vanilla);
	}

	/** Strength of Stratus's lightning at the camera, 0 without it. */
	public static float skyFlash(ClientLevel level) {
		return INSTANCE == null ? 0.0F : INSTANCE.read(INSTANCE.skyFlash, level, 0.0F);
	}

	private float read(MethodHandle handle, ClientLevel level, float fallback) {
		try {
			return (boolean) this.isActive.invoke(this.client, level) ? (float) handle.invoke() : fallback;
		} catch (Throwable e) {
			return fallback;
		}
	}
}
