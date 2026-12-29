package dev.umbralight.client.compat;

import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;

import net.fabricmc.loader.api.FabricLoader;
import org.jspecify.annotations.Nullable;

import dev.umbralight.Umbralight;

/** Shader packs replace the whole lighting model, so Umbralight steps aside while one is active. */
public final class IrisCompat {
	private static final @Nullable MethodHandle SHADER_PACK_IN_USE = find();

	private IrisCompat() {
	}

	private static @Nullable MethodHandle find() {
		if (!FabricLoader.getInstance().isModLoaded("iris")) {
			return null;
		}
		try {
			Class<?> api = Class.forName("net.irisshaders.iris.api.v0.IrisApi");
			MethodHandles.Lookup lookup = MethodHandles.publicLookup();
			Object instance = lookup.findStatic(api, "getInstance", MethodType.methodType(api)).invoke();
			return lookup.findVirtual(api, "isShaderPackInUse", MethodType.methodType(boolean.class)).bindTo(instance);
		} catch (Throwable e) {
			Umbralight.LOGGER.warn("Could not access the Iris API; turn Umbralight's lighting off manually when using shader packs", e);
			return null;
		}
	}

	public static boolean isShaderPackActive() {
		if (SHADER_PACK_IN_USE == null) {
			return false;
		}
		try {
			return (boolean) SHADER_PACK_IN_USE.invoke();
		} catch (Throwable e) {
			return false;
		}
	}
}
