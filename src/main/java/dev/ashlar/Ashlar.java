package dev.ashlar;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.TextTone;
import dev.ashlar.hud.Hud;
import dev.ashlar.screen.ScreenDecorator;
import dev.ashlar.skin.ItemTooltips;
import dev.ashlar.skin.Skins;
import dev.ashlar.theme.Palette;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;
import net.fabricmc.fabric.api.resource.v1.ResourceLoader;
import net.minecraft.resources.Identifier;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;

/** Entry point: wires the parts of the mod to the game. */
public final class Ashlar implements ClientModInitializer {
	public static final String ID = "ashlar";
	public static final Logger LOGGER = LoggerFactory.getLogger("Ashlar");

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(ID, path);
	}

	@Override
	public void onInitializeClient() {
		AshlarConfig.listen(Palette::refresh);
		AshlarConfig.listen(TextTone::forget);
		AshlarConfig.load();

		Skins.bootstrap();
		ResourceLoader.get(PackType.CLIENT_RESOURCES).registerReloader(id("skins"), (ResourceManagerReloadListener) Skins::inspectPacks);

		Hud.register();
		ItemTooltips.register();
		ScreenDecorator.register();
		KeyBindings.register();

		ClientLifecycleEvents.CLIENT_STOPPING.register(client -> AshlarConfig.save());
	}
}
