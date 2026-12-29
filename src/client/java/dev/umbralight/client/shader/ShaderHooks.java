package dev.umbralight.client.shader;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;

import com.mojang.blaze3d.shaders.ShaderType;
import net.minecraft.resources.Identifier;
import org.jspecify.annotations.Nullable;

import dev.umbralight.Umbralight;

/** Connects {@link ShaderPatcher} to the vanilla and Sodium shader loaders and remembers whether patching works. */
public final class ShaderHooks {
	private static @Nullable ShaderPatcher patcher;
	private static @Nullable String failure;
	private static String driverMessage = "";
	private static boolean sodiumPatched;

	private ShaderHooks() {
	}

	public static synchronized ShaderPatcher patcher() {
		if (patcher == null) {
			patcher = new ShaderPatcher(ShaderHooks::loadInclude);
		}
		return patcher;
	}

	public static String loadInclude(String name) {
		return loadResource("/assets/umbralight/shaders/include/" + name);
	}

	public static String loadResource(String path) {
		try (InputStream stream = ShaderHooks.class.getResourceAsStream(path)) {
			if (stream == null) {
				throw new IOException("Missing resource " + path);
			}
			return new String(stream.readAllBytes(), StandardCharsets.UTF_8);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	public static boolean isTarget(Identifier id) {
		return id.getNamespace().equals("minecraft") && ShaderPatcher.isTarget(id.getPath());
	}

	/** Returns patched source for a core shader, or null if it should be compiled as it is. */
	public static @Nullable String patchCore(Identifier id, ShaderType type, @Nullable String source) {
		if (failure != null || source == null || !isTarget(id)) {
			return null;
		}
		ShaderPatcher.Stage stage = type == ShaderType.VERTEX ? ShaderPatcher.Stage.VERTEX : ShaderPatcher.Stage.FRAGMENT;
		String patched = patcher().patchVanilla(id.getPath(), stage, source);
		if (patched == null && !(id.getPath().equals("core/lightmap") && stage == ShaderPatcher.Stage.VERTEX)) {
			// The two stages of a program have to agree, so one unknown stage turns the lighting hook off entirely.
			reportFailure(id + " (" + type.getName() + ") does not have the expected structure, probably because a resource pack replaces it");
		}
		return patched;
	}

	public static String patchSodium(Identifier id, String source) {
		if (failure != null || !id.getNamespace().equals("sodium") || !id.getPath().startsWith("blocks/block_layer_opaque")) {
			return source;
		}
		ShaderPatcher.Stage stage = id.getPath().endsWith(".vsh") ? ShaderPatcher.Stage.VERTEX : ShaderPatcher.Stage.FRAGMENT;
		String patched = patcher().patchSodium(stage, source);
		if (patched == null) {
			reportFailure("this Sodium version uses an unknown chunk shader (" + id + ")");
			return source;
		}
		sodiumPatched = true;
		return patched;
	}

	public static void reportFailure(String reason) {
		if (failure == null) {
			failure = reason;
			Umbralight.LOGGER.error("Realistic lighting is off and vanilla lighting is used instead: {}", reason);
		}
	}

	/** Called before shaders are reloaded, for example after the user removes an incompatible resource pack. */
	public static void reset() {
		failure = null;
	}

	public static boolean hasFailed() {
		return failure != null;
	}

	/** Why patching failed, for the player, or null if it did not. */
	public static @Nullable String failure() {
		return failure;
	}

	/** Remembers what the driver said about the last shader it rejected. */
	public static void driverMessage(@Nullable String message) {
		driverMessage = message == null ? "" : message.strip().lines().findFirst().orElse("");
	}

	/** Like {@link #reportFailure}, with the driver's own words. */
	public static void reportDriverFailure(String reason) {
		reportFailure(driverMessage.isEmpty() ? reason : reason + ": " + driverMessage);
	}

	public static boolean isSodiumPatched() {
		return sodiumPatched;
	}
}
