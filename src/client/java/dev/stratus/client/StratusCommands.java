package dev.stratus.client;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import dev.stratus.client.config.StratusConfig;
import dev.stratus.client.config.StratusOptionsScreen;
import dev.stratus.client.render.AdaptiveQuality;
import dev.stratus.client.sim.Signal;
import dev.stratus.client.sim.WeatherPreview;
import dev.stratus.client.sim.WeatherSnapshot;
import net.fabricmc.fabric.api.client.command.v2.ClientCommandRegistrationCallback;
import net.fabricmc.fabric.api.client.command.v2.FabricClientCommandSource;
import net.minecraft.client.Minecraft;
import net.minecraft.commands.CommandBuildContext;
import net.minecraft.network.chat.Component;

import java.util.Locale;

import static net.fabricmc.fabric.api.client.command.v2.ClientCommandManager.literal;

/** {@code /stratus}: open the settings, inspect the simulation or preview a kind of weather on this client only. */
final class StratusCommands implements ClientCommandRegistrationCallback {
	private final StratusClient mod;

	StratusCommands(StratusClient mod) {
		this.mod = mod;
	}

	@Override
	public void register(CommandDispatcher<FabricClientCommandSource> dispatcher, CommandBuildContext context) {
		LiteralArgumentBuilder<FabricClientCommandSource> preview = literal("preview");
		for (WeatherPreview mode : WeatherPreview.values()) {
			String name = mode.name().toLowerCase(Locale.ROOT);
			preview.then(literal(name).executes(command -> {
				this.mod.simulator().setPreview(mode);
				command.getSource().sendFeedback(Component.translatable(mode == WeatherPreview.AUTO ? "stratus.command.preview.auto" : "stratus.command.preview.set", name));
				return 1;
			}));
		}

		dispatcher.register(literal("stratus")
				.then(literal("options").executes(command -> {
					// The chat screen closes after the command ran, so open ours on the next tick.
					Minecraft client = command.getSource().getClient();
					client.schedule(() -> client.setScreen(new StratusOptionsScreen(null)));
					return 1;
				}))
				.then(literal("status").executes(command -> {
					command.getSource().sendFeedback(this.status());
					return 1;
				}))
				.then(literal("reload").executes(command -> {
					StratusConfig.reload();
					command.getSource().sendFeedback(Component.translatable("stratus.command.reload"));
					return 1;
				}))
				.then(preview));
	}

	private Component status() {
		WeatherSnapshot w = this.mod.simulator().current();
		AdaptiveQuality quality = this.mod.renderer().quality();
		return Component.literal(String.format(Locale.ROOT, """
						Stratus: clouds %.0f%%, front %.0f%%, storm %.0f%%, precipitation %.0f%%
						ground: wet %.0f%%, puddles %.0f%%, mud %.0f%%, snow %.0f%%
						wind %.1f m/s, gustiness %.0f%% | haze %.4f/m, ground fog %.4f/m
						detail level %.0f%%, frame time %.1f ms, terrain effects %s""",
				w.get(Signal.CLOUD_COVER) * 100, w.get(Signal.FRONT) * 100, w.get(Signal.STORM) * 100, w.get(Signal.PRECIPITATION) * 100,
				w.get(Signal.WETNESS) * 100, w.get(Signal.PUDDLES) * 100, w.get(Signal.MUD) * 100, w.get(Signal.SNOW_COVER) * 100,
				w.get(Signal.WIND_SPEED), w.get(Signal.GUSTINESS) * 100, w.get(Signal.HAZE), w.get(Signal.GROUND_FOG),
				quality.level() * 100, quality.averageMillis(), this.mod.ownsTerrainShader() ? "on" : "off (terrain is drawn by another mod or resource pack)"));
	}
}
