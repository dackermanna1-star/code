package dev.ashlar.screen;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.StyledWidget;
import dev.ashlar.widget.WidgetStyle;
import dev.ashlar.widget.WidgetStyle.Kind;
import dev.ashlar.widget.WidgetStyles;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.PlainTextButton;
import net.minecraft.util.Mth;

/**
 * Arranges the existing buttons of a menu into a navigation column on the left.
 *
 * <p>The buttons themselves stay the game's (or another mod's) own objects with their own actions,
 * tooltips and enabled state; only position, size and presentation change. Buttons this class has
 * never heard of are added to the column as well, so no mod's entry can get lost.
 */
public final class MenuColumn {
	private static final int MAX_ROW = 22;
	private static final int MIN_ROW = 17;
	private static final int GROUP_GAP = 6;
	private static final int ICON_BUTTON = 20;
	private static final int EDGE = 10;

	/** Order of known entries; unknown ones go before the group that leaves the screen. */
	private static final Map<String, Integer> ORDER = Map.ofEntries(
			Map.entry("menu.returnToGame", 0),
			Map.entry("menu.playdemo", 0), Map.entry("menu.resetdemo", 1),
			Map.entry("menu.singleplayer", 0), Map.entry("menu.multiplayer", 1), Map.entry("menu.online", 2),
			Map.entry("gui.advancements", 1), Map.entry("gui.stats", 2),
			Map.entry("menu.shareToLan", 3), Map.entry("menu.playerReporting", 3),
			Map.entry("modmenu.title", 20), Map.entry("menu.options", 30),
			Map.entry("menu.quit", 100), Map.entry("menu.returnToMenu", 100), Map.entry("menu.disconnect", 100));
	private static final int UNKNOWN = 10;
	private static final int LEAVE = 100;
	private static final Set<String> SECONDARY = Set.of("menu.sendFeedback", "menu.reportBugs", "menu.feedback");

	public final int x;
	public final int width;
	/** Top of the heading above the entries. */
	public final int headingY;
	public final int headingHeight;
	private final int screenWidth;
	private final int screenHeight;

	private MenuColumn(int x, int width, int headingY, int headingHeight, int screenWidth, int screenHeight) {
		this.x = x;
		this.width = width;
		this.headingY = headingY;
		this.headingHeight = headingHeight;
		this.screenWidth = screenWidth;
		this.screenHeight = screenHeight;
	}

	private record Entry(AbstractWidget widget, int order) {
	}

	static MenuColumn arrange(List<AbstractWidget> widgets, int screenWidth, int screenHeight, int headingHeight) {
		List<Entry> entries = new ArrayList<>();
		List<AbstractWidget> icons = new ArrayList<>();
		List<AbstractWidget> secondary = new ArrayList<>();

		for (AbstractWidget widget : widgets) {
			if (!(widget instanceof AbstractButton) || widget instanceof PlainTextButton || !widget.visible) {
				continue;
			}

			String key = WidgetStyles.key(widget.getMessage());

			if (widget.getWidth() <= ICON_BUTTON + 4) {
				icons.add(widget);
			} else if (key != null && SECONDARY.contains(key)) {
				secondary.add(widget);
			} else {
				entries.add(new Entry(widget, key == null ? UNKNOWN : ORDER.getOrDefault(key, UNKNOWN)));
			}
		}

		// The sort is stable, so entries of equal rank keep the order in which the screen added them.
		entries.sort((a, b) -> Integer.compare(a.order, b.order));

		int x = Mth.clamp(screenWidth / 14, 12, 44);
		int width = Mth.clamp(screenWidth * 3 / 10, 128, 172);
		int footer = icons.isEmpty() && secondary.isEmpty() ? EDGE : EDGE + ICON_BUTTON + 6;
		int room = screenHeight - EDGE - footer - headingHeight - GROUP_GAP;
		int row = Mth.clamp(room / Math.max(1, entries.size()), MIN_ROW, MAX_ROW);
		int total = headingHeight + entries.size() * row + GROUP_GAP;
		int headingY = Math.max(EDGE, (screenHeight - footer - total) * 2 / 5 + EDGE / 2);
		MenuColumn column = new MenuColumn(x, width, headingY, headingHeight, screenWidth, screenHeight);

		int y = headingY + headingHeight;
		int tab = 0;

		for (Entry entry : entries) {
			if (entry.order == LEAVE) {
				y += GROUP_GAP;
			}

			AbstractWidget widget = entry.widget;
			place(widget, x, y, width, row - 1, tab++);
			Icon icon = WidgetStyles.icon(widget.getMessage());
			((StyledWidget) widget).ashlar$setStyle(new WidgetStyle(entry.order == LEAVE ? Kind.NAVIGATION_DANGER : Kind.NAVIGATION, icon == null ? Icon.MENU : icon));
			y += row;
		}

		int left = x;
		int bottom = screenHeight - EDGE - ICON_BUTTON;

		for (AbstractWidget icon : icons) {
			place(icon, left, bottom, ICON_BUTTON, ICON_BUTTON, tab++);
			left += ICON_BUTTON + 4;
		}

		for (AbstractWidget link : secondary) {
			int linkWidth = Minecraft.getInstance().font.width(link.getMessage()) + 12;
			place(link, left, bottom, linkWidth, ICON_BUTTON, tab++);
			((StyledWidget) link).ashlar$setStyle(new WidgetStyle(Kind.QUIET, null));
			left += linkWidth + 4;
		}

		return column;
	}

	/** Keyboard navigation follows the new visual order. */
	private static void place(AbstractWidget widget, int x, int y, int width, int height, int tab) {
		widget.setRectangle(width, height, x, y);
		widget.setTabOrderGroup(tab);
	}

	/** Darkens the left side so that the column is legible on any background. */
	public void drawVeil(GuiGraphics graphics, float strength) {
		int color = Palette.get().backdrop;
		float edge = this.x + this.width + 12.0F;
		float fade = Math.min(150.0F, this.screenWidth - edge);

		try (Canvas canvas = Canvas.on(graphics)) {
			canvas.alpha(strength);
			canvas.rect(0.0F, 0.0F, edge, this.screenHeight, Colors.withAlpha(color, 0.74F));
			canvas.horizontalGradient(edge, 0.0F, fade, this.screenHeight, Colors.withAlpha(color, 0.74F), Colors.withAlpha(color, 0.0F));
		}
	}
}
