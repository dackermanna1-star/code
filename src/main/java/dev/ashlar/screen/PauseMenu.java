package dev.ashlar.screen;

import org.jspecify.annotations.Nullable;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.UiFont;
import dev.ashlar.theme.Palette;
import net.fabricmc.fabric.api.client.screen.v1.Screens;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.StringWidget;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;

/** Layout of the pause menu: a column over the world, headed by where you are. */
final class PauseMenu {
	private static final int HEADING = 40;

	private PauseMenu() {
	}

	static void arrange(PauseScreen screen) {
		LayoutHolder holder = (LayoutHolder) screen;

		if (!screen.showsPauseMenu() || !AshlarConfig.STYLE_PAUSE.on() || !AshlarConfig.STYLE_WIDGETS.on()) {
			holder.ashlar$setColumn(null);
			return;
		}

		for (AbstractWidget widget : Screens.getButtons(screen)) {
			// Drawn larger by drawHeading; the narrator reads the screen title either way.
			if (widget instanceof StringWidget && widget.getMessage().equals(screen.getTitle())) {
				widget.visible = false;
			}
		}

		holder.ashlar$setColumn(MenuColumn.arrange(Screens.getButtons(screen), screen.width, screen.height, HEADING));
	}

	static void drawHeading(GuiGraphics graphics, PauseScreen screen, MenuColumn column) {
		Palette palette = Palette.get();

		try (Canvas canvas = Canvas.on(graphics)) {
			Component title = Component.empty().append(screen.getTitle()).withStyle(UiFont.style(UiFont.Role.DISPLAY));
			canvas.text(title, column.x + 8, column.headingY + 5, palette.text);
			Component place = place(Minecraft.getInstance());

			if (place != null) {
				canvas.text(canvas.fit(place, column.width), column.x + 8, column.headingY + 21, palette.textMuted, false);
			}
		}
	}

	/** World name and day, or the name of the server. */
	private static @Nullable Component place(Minecraft minecraft) {
		MinecraftServer local = minecraft.getSingleplayerServer();

		if (local != null && minecraft.level != null) {
			long day = minecraft.level.getDayTime() / 24000L;
			return Component.empty().append(local.getWorldData().getLevelName()).append(" \u00B7 ").append(Component.translatable("ashlar.pause.day", day));
		}

		ServerData server = minecraft.getCurrentServer();
		return server == null ? null : Component.literal(server.name);
	}
}
