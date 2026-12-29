package dev.stratus.test;

import dev.stratus.network.WeatherForecastPayload;
import io.netty.buffer.Unpooled;
import net.fabricmc.api.EnvType;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.core.RegistryAccess;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.network.RegistryFriendlyByteBuf;

/** Runs on a dedicated server, where none of the client classes exist. */
public final class StratusServerTest {
	@GameTest(maxTicks = 100)
	public void loadsWithoutClient(GameTestHelper helper) {
		helper.assertTrue(FabricLoader.getInstance().getEnvironmentType() == EnvType.SERVER, "This has to run on a dedicated server");
		helper.assertTrue(FabricLoader.getInstance().isModLoaded("stratus"), "Stratus is not loaded");
		// Long enough for the forecaster, which works every 40 ticks.
		helper.runAfterDelay(90, helper::succeed);
	}

	@GameTest
	public void forecastSurvivesTheNetwork(GameTestHelper helper) {
		WeatherForecastPayload sent = new WeatherForecastPayload(12_345, WeatherForecastPayload.UNKNOWN);
		RegistryFriendlyByteBuf buffer = new RegistryFriendlyByteBuf(Unpooled.buffer(), RegistryAccess.EMPTY);
		WeatherForecastPayload.CODEC.encode(buffer, sent);
		helper.assertTrue(sent.equals(WeatherForecastPayload.CODEC.decode(buffer)), "The forecast changed on its way");
		helper.succeed();
	}
}
