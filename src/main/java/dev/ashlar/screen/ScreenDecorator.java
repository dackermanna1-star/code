package dev.ashlar.screen;

import dev.ashlar.Ashlar;
import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.draw.UiFont;
import dev.ashlar.screen.settings.SettingsScreen;
import dev.ashlar.skin.Skins;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.StyledWidget;
import dev.ashlar.widget.WidgetStyle;
import dev.ashlar.widget.WidgetStyles;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.client.screen.v1.Screens;
import net.fabricmc.fabric.api.event.Event;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.StringWidget;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.layouts.HeaderAndFooterLayout;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;

/** Attaches layout changes and frame elements to screens as they open. */
public final class ScreenDecorator {
	/** Runs after other mods have added their buttons, so that those are arranged too. */
	private static final Identifier LATE = Ashlar.id("late");

	private static final String SETTINGS_LABEL = "ashlar.settings.open";

	private ScreenDecorator() {
	}

	public static void register() {
		ScreenEvents.AFTER_INIT.addPhaseOrdering(Event.DEFAULT_PHASE, LATE);
		ScreenEvents.AFTER_INIT.register(LATE, ScreenDecorator::decorate);
	}

	private static void decorate(Minecraft minecraft, Screen screen, int width, int height) {
		if (screen instanceof TitleScreen title) {
			// Measuring has to use the interface font here as well.
			ScreenScope.measured(screen, () -> TitleMenu.arrange(title));
		} else if (screen instanceof PauseScreen pause) {
			ScreenScope.measured(screen, () -> PauseMenu.arrange(pause));
			ScreenEvents.afterBackground(screen).register((current, graphics, mouseX, mouseY, delta) -> {
				MenuColumn column = ((LayoutHolder) current).ashlar$column();

				if (column != null) {
					column.drawVeil(graphics, 1.0F);
					PauseMenu.drawHeading(graphics, pause, column);
				}
			});
		} else if (screen instanceof AbstractContainerScreen<?> container) {
			ContainerSearch.attach(container);
		} else if (((LayoutHolder) screen).ashlar$layout() != null) {
			enlargeTitle(screen);

			if (screen instanceof OptionsScreen options) {
				addSettingsButton(minecraft, options);
			}

			ScreenEvents.afterBackground(screen).register((current, graphics, mouseX, mouseY, delta) -> drawStrips(current, graphics));
		}
	}

	/** Screens that build their own header get the same heading as those using the standard one. */
	private static void enlargeTitle(Screen screen) {
		HeaderAndFooterLayout layout = ((LayoutHolder) screen).ashlar$layout();

		if (layout == null || !AshlarConfig.STYLE_WIDGETS.on()) {
			return;
		}

		for (AbstractWidget widget : Screens.getButtons(screen)) {
			if (widget instanceof StringWidget && widget.getBottom() <= layout.getHeaderHeight() && widget.getMessage().getString().equals(screen.getTitle().getString())) {
				int centre = widget.getX() * 2 + widget.getWidth();
				boolean tight = Screens.getButtons(screen).stream().anyMatch(other -> other != widget && other.getY() >= widget.getBottom() && other.getY() < widget.getBottom() + 6);

				// Some screens keep their widgets when the window is resized and only move them.
				if (widget.getMessage().equals(screen.getTitle())) {
					ScreenScope.measured(screen, () -> widget.setMessage(Component.empty().append(widget.getMessage()).withStyle(UiFont.style(UiFont.Role.DISPLAY))));
					widget.setX((centre - widget.getWidth()) / 2);
				}

				if (tight) {
					// Room for descenders above a search field that follows closely.
					widget.setY(widget.getY() - 2);
				}
			}
		}
	}

	/** An entry to this mod's settings next to the "Done" button, as wide as the space there allows. */
	private static void addSettingsButton(Minecraft minecraft, OptionsScreen screen) {
		HeaderAndFooterLayout layout = ((LayoutHolder) screen).ashlar$layout();
		int doneWidth = 200;
		int space = (screen.width - doneWidth) / 2 - 16;
		int width = space >= 84 ? Math.min(space, 110) : 20;
		int y = screen.height - (layout.getFooterHeight() + 20) / 2;
		Component label = Component.translatable(SETTINGS_LABEL);
		// The options screen keeps its widgets when the window is resized.
		Screens.getButtons(screen).removeIf(widget -> SETTINGS_LABEL.equals(WidgetStyles.key(widget.getMessage())));
		Button button = Button.builder(label, pressed -> minecraft.setScreen(new SettingsScreen(screen))).bounds(screen.width - 8 - width, y, width, 20).build();
		((StyledWidget) button).ashlar$setStyle(new WidgetStyle(WidgetStyle.Kind.DEFAULT, Icon.PALETTE));

		if (width == 20) {
			button.setTooltip(Tooltip.create(label));
		}

		Screens.getButtons(screen).add(button);
	}

	/** Solid strips behind a screen's title and its bottom buttons, separating them from the content. */
	private static void drawStrips(Screen screen, GuiGraphics graphics) {
		HeaderAndFooterLayout layout = ((LayoutHolder) screen).ashlar$layout();

		if (layout == null || !AshlarConfig.STYLE_WIDGETS.on() || !ScreenScope.appliesTo(screen)) {
			return;
		}

		Palette palette = Palette.get();
		int header = layout.getHeaderHeight();
		int footer = layout.getFooterHeight();

		try (Canvas canvas = Canvas.on(graphics)) {
			if (header > 0) {
				canvas.rect(0.0F, -Skins.OVERSCAN, screen.width, header + Skins.OVERSCAN - 1, palette.surface);
				canvas.rect(0.0F, header - 1, screen.width, 1.0F, palette.edgeShade);
			}

			if (footer > 0) {
				canvas.rect(0.0F, screen.height - footer, screen.width, footer + Skins.OVERSCAN, palette.surface);
				canvas.rect(0.0F, screen.height - footer, screen.width, 1.0F, palette.edgeLit);
			}
		}
	}
}
