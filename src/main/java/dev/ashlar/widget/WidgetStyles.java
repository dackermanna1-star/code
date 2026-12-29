package dev.ashlar.widget;

import java.util.Map;
import java.util.Set;

import org.jspecify.annotations.Nullable;

import dev.ashlar.draw.Icon;
import dev.ashlar.widget.WidgetStyle.Kind;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.worldselection.SelectWorldScreen;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;

/** Derives a button's role from the translation key of its label, which is stable across languages. */
public final class WidgetStyles {
	private static final Set<String> PRIMARY = Set.of("selectWorld.select", "selectWorld.create", "selectServer.select",
			"deathScreen.respawn", "gui.proceed", "gui.continue", "mco.selectServer.play");
	private static final Set<String> DANGER = Set.of("selectWorld.delete", "selectWorld.deleteButton", "selectServer.delete", "selectServer.deleteButton",
			"menu.quit", "menu.returnToMenu", "menu.disconnect", "deathScreen.titleScreen", "createWorld.customize.flat.removeLayer");
	private static final Map<String, Icon> ICONS = Map.ofEntries(
			Map.entry("menu.singleplayer", Icon.SINGLEPLAYER),
			Map.entry("menu.multiplayer", Icon.MULTIPLAYER),
			Map.entry("menu.online", Icon.REALMS),
			Map.entry("modmenu.title", Icon.MODS),
			Map.entry("menu.options", Icon.OPTIONS),
			Map.entry("menu.quit", Icon.QUIT),
			Map.entry("menu.returnToGame", Icon.RESUME),
			Map.entry("gui.advancements", Icon.ADVANCEMENTS),
			Map.entry("gui.stats", Icon.STATISTICS),
			Map.entry("menu.shareToLan", Icon.LAN),
			Map.entry("menu.playerReporting", Icon.SOCIAL),
			Map.entry("menu.sendFeedback", Icon.FEEDBACK),
			Map.entry("menu.feedback", Icon.FEEDBACK),
			Map.entry("menu.reportBugs", Icon.BUG),
			Map.entry("menu.returnToMenu", Icon.QUIT),
			Map.entry("menu.disconnect", Icon.QUIT),
			Map.entry("menu.playdemo", Icon.RESUME),
			Map.entry("menu.resetdemo", Icon.RESET),
			Map.entry("options.language", Icon.LANGUAGE),
			Map.entry("options.accessibility", Icon.ACCESSIBILITY),
			Map.entry("ashlar.settings.title", Icon.LOGO));

	private WidgetStyles() {
	}

	public static @Nullable String key(Component message) {
		return message.getContents() instanceof TranslatableContents translatable ? translatable.getKey() : null;
	}

	public static WidgetStyle derive(Component message) {
		String key = key(message);

		if (key == null || key.equals("selectWorld.create") && Minecraft.getInstance().screen instanceof SelectWorldScreen) {
			// In the world list, creating a world is secondary to playing one.
			return WidgetStyle.DEFAULT;
		} else if (PRIMARY.contains(key)) {
			return new WidgetStyle(Kind.PRIMARY, null);
		} else if (DANGER.contains(key)) {
			return new WidgetStyle(Kind.DANGER, null);
		}

		return WidgetStyle.DEFAULT;
	}

	public static @Nullable Icon icon(Component message) {
		String key = key(message);
		return key == null ? null : ICONS.get(key);
	}
}
