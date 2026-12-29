package dev.ashlar.screen;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.WidgetStyles;
import net.fabricmc.fabric.api.client.screen.v1.Screens;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.PlainTextButton;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.network.chat.Component;

/** Layout of the title screen: logo and navigation on the left, the panorama free on the right. */
public final class TitleMenu {
	private static final int LOGO_WIDTH = 256;
	private static final int LOGO_HEIGHT = 58;
	private static final int LOGO_Y = 30;
	private static final int SPLASH_HEIGHT = 22;
	private static final int CORNER = 8;

	private TitleMenu() {
	}

	static void arrange(TitleScreen screen) {
		LayoutHolder holder = (LayoutHolder) screen;

		if (!AshlarConfig.STYLE_TITLE.on() || !AshlarConfig.STYLE_WIDGETS.on()) {
			holder.ashlar$setColumn(null);
			return;
		}

		float logoScale = logoScale(screen.width);
		int heading = Math.round(LOGO_HEIGHT * logoScale) + SPLASH_HEIGHT;
		holder.ashlar$setColumn(MenuColumn.arrange(Screens.getButtons(screen), screen.width, screen.height, heading));

		for (AbstractWidget widget : Screens.getButtons(screen)) {
			if (widget instanceof PlainTextButton) {
				widget.setPosition(screen.width - widget.getWidth() - CORNER, screen.height - CORNER - 9);
			}
		}
	}

	private static float logoScale(int screenWidth) {
		return screenWidth < 420 ? 0.55F : 0.68F;
	}

	/** Runs vanilla's logo drawing at the top of the column. */
	public static void drawLogo(GuiGraphics graphics, MenuColumn column, int screenWidth, Runnable original) {
		float scale = logoScale(screenWidth);
		graphics.pose().pushMatrix();
		graphics.pose().translate(column.x, column.headingY);
		graphics.pose().scale(scale, scale);
		graphics.pose().translate(-(screenWidth / 2 - LOGO_WIDTH / 2), -LOGO_Y);
		original.run();
		graphics.pose().popMatrix();
	}

	/** The splash text, set as a quiet caption under the logo. */
	public static void drawSplash(GuiGraphics graphics, MenuColumn column, Component splash, float alpha) {
		int y = column.headingY + column.headingHeight - SPLASH_HEIGHT + 3;

		try (Canvas canvas = Canvas.on(graphics).alpha(alpha)) {
			int color = Colors.readable(Palette.get().accent, 0x101114, 4.5F);
			// Splashes bring their own bright yellow; only parts with a colour of their own keep it.
			canvas.text(canvas.fit(splash.copy().withColor(color), column.width + 60), column.x + 2, y, color, false);
		}
	}

	public static void drawVersion(GuiGraphics graphics, Font font, String version, int screenWidth, int screenHeight, int color) {
		int x = screenWidth - CORNER - font.width(version);
		graphics.drawString(font, version, x, screenHeight - CORNER - 20, color);
	}

	/** Vanilla places the Realms icons next to where its Realms button used to be. */
	public static void alignRealmsIcons(GuiGraphics graphics, TitleScreen screen) {
		for (AbstractWidget widget : Screens.getButtons(screen)) {
			if ("menu.online".equals(WidgetStyles.key(widget.getMessage()))) {
				int vanillaRight = screen.width / 2 + 100;
				int vanillaTop = screen.height / 4 + 48 + 48;
				graphics.pose().translate(widget.getRight() - vanillaRight, widget.getY() + (widget.getHeight() - 20) / 2.0F - vanillaTop);
				return;
			}
		}
	}
}
