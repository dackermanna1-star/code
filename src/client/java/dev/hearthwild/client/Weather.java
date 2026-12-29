package dev.hearthwild.client;

import dev.hearthwild.Hearthwild;
import dev.hearthwild.HearthwildConfig;
import java.util.Optional;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.util.Mth;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.biome.Biome;

/**
 * Wind and wetness around the camera. Both follow the weather with some inertia: gusts build up before the rain is at
 * its heaviest, and stone stays dark for a while after it stops. The terrain shader and the ambience read them here.
 */
public final class Weather {
	private static final Identifier TERRAIN = Identifier.withDefaultNamespace("shaders/core/terrain.vsh");
	private static final int DRYING_TICKS = 1500;
	private static final int SOAKING_TICKS = 200;

	private static float wind;
	private static float wetness;
	private static boolean shaderActive;

	private Weather() {
	}

	/** 0 (still) to 1 (storm), before the user's strength setting. */
	public static float wind() {
		return wind;
	}

	public static float wetness() {
		return wetness;
	}

	/** Other packs may replace the terrain shader; only ours understands the packed values. */
	static void onResources(ResourceManager resources) {
		Optional<Resource> r = resources.getResource(TERRAIN);
		shaderActive = r.isPresent() && r.get().sourcePackId().contains(Hearthwild.ID);
		if (!shaderActive) {
			Hearthwild.LOG.info("The terrain shader comes from another pack; wind and wet surfaces are off");
		}
	}

	static void tick(Minecraft mc) {
		ClientLevel level = mc.level;
		if (level == null) {
			wetness = 0;
			return;
		}
		boolean sky = level.dimension() == Level.OVERWORLD || level.dimensionType().hasSkyLight() && level.canHaveWeather();
		float rain = level.getRainLevel(1), thunder = level.getThunderLevel(1);
		// Slow swells over a few minutes, from the game time so that all players see the same.
		double t = level.getGameTime() / 20.0;
		float swell = (float) (0.5 + 0.3 * Math.sin(t * 0.021) + 0.2 * Math.sin(t * 0.0537 + 1.3));
		float target = sky ? 0.18F + 0.26F * swell + 0.3F * rain + 0.26F * thunder : 0;
		wind += (target - wind) * 0.01F;
		boolean wets = sky && rain > 0.2F && level.getBiome(mc.gameRenderer.getMainCamera().blockPosition()).value()
			.getPrecipitationAt(mc.gameRenderer.getMainCamera().blockPosition(), level.getSeaLevel()) == Biome.Precipitation.RAIN;
		wetness = Mth.clamp(wets ? wetness + rain / SOAKING_TICKS : wetness - 1F / DRYING_TICKS, 0, 1);
	}

	/**
	 * The terrain shader has no uniform of its own, so wind and wetness travel in the unused upper bits of the
	 * {@code UseRgss} flag: bit 0 is vanilla's, bits 8-15 wind, 16-23 wetness, 24-30 how hard it is raining.
	 */
	public static int pack(int rgss) {
		if (!shaderActive || Minecraft.getInstance().level == null) {
			return rgss;
		}
		HearthwildConfig c = HearthwildConfig.get();
		int w = Mth.clamp((int) (wind * c.windStrength * 127.5), 0, 255);
		int wet = c.wetSurfaces ? Mth.clamp((int) (wetness * 255), 0, 255) : 0;
		int rain = wet > 0 ? (int) (Minecraft.getInstance().level.getRainLevel(1) * 127) : 0;
		return rgss | w << 8 | wet << 16 | rain << 24;
	}
}
