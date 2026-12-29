package dev.ashlar.skin;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.draw.Radius;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.WidgetContext;
import net.minecraft.client.gui.components.TabButton;

/** Menu backdrops, list areas and list entries. */
public final class MenuSkin {
	private MenuSkin() {
	}

	private static void sprite(String path, SpritePainter painter) {
		Skins.sprite(path, AshlarConfig.STYLE_WIDGETS::on, painter);
	}

	private static void texture(String path, SpritePainter painter) {
		Skins.texture(path, AshlarConfig.STYLE_WIDGETS::on, TexturePainter.area(painter));
	}

	static void register() {
		SpritePainter veil = (canvas, x, y, w, h) -> {
			// Tabs repaint the backdrop behind their label; our tabs are translucent and need no patch.
			if (!(WidgetContext.widget() instanceof TabButton)) {
				canvas.rect(x, y - Skins.OVERSCAN, w, h + Skins.OVERSCAN * 2, Palette.get().backdrop);
			}
		};
		texture("menu_background", veil);
		texture("inworld_menu_background", veil);

		SpritePainter list = (canvas, x, y, w, h) -> canvas.rect(x, y, w, h, Palette.get().light ? 0x38FFFFFF : 0x4C000000);
		texture("menu_list_background", list);
		texture("inworld_menu_list_background", list);

		// The header and footer strips drawn by ScreenDecorator replace these separators.
		SpritePainter nothing = (canvas, x, y, w, h) -> {
		};
		texture("header_separator", nothing);
		texture("footer_separator", nothing);
		texture("inworld_header_separator", nothing);
		texture("inworld_footer_separator", nothing);
		texture("tab_header_background", nothing);

		overlayIcon("world_list/join", Icon.RESUME, false);
		overlayIcon("world_list/join_highlighted", Icon.RESUME, true);
		overlayIcon("server_list/join", Icon.RESUME, false);
		overlayIcon("server_list/join_highlighted", Icon.RESUME, true);

		sprite("statistics/header", (canvas, x, y, w, h) -> {
			Palette palette = Palette.get();
			canvas.face(x, y, w, h, Radius.SMALL, palette.raised, palette.edgeLit, palette.edgeShade);
		});
		sprite("container/slot", (canvas, x, y, w, h) -> canvas.well(x, y, w, h, Radius.SMALL, Palette.get().sunken));
		sprite("social_interactions/background", (canvas, x, y, w, h) -> canvas.panel(x, y, w, h));
		texture("demo_background", (canvas, x, y, w, h) -> canvas.panel(x, y, w, h));

		texture("container/gamemode_switcher", (canvas, x, y, w, h) -> canvas.panel(x, y, w, h));
		sprite("gamemode_switcher/slot", (canvas, x, y, w, h) -> canvas.well(x, y, w, h, Radius.CONTROL, Palette.get().sunken));
		sprite("gamemode_switcher/selection", (canvas, x, y, w, h) -> canvas.outline(x, y, w, h, Radius.CONTROL, Palette.get().accent));
	}

	/** Icons vanilla lays over a 32×32 thumbnail while its row is hovered. */
	private static void overlayIcon(String path, Icon icon, boolean highlighted) {
		sprite(path, (canvas, x, y, w, h) -> {
			Palette palette = Palette.get();
			canvas.rect(x, y, w, h, 0x90000000);
			canvas.icon(icon, x + (w - icon.width()) / 2, y + (h - icon.height()) / 2, highlighted ? palette.accent : Colors.WHITE);
		});
	}

	/** Selected or hovered row of any vanilla selection list. */
	public static void listRow(Canvas canvas, int x, int y, int width, int height, boolean selected, boolean focused) {
		Palette palette = Palette.get();

		if (selected) {
			canvas.face(x, y, width, height, Radius.CONTROL, palette.raised, palette.edgeLit, palette.edgeShade);
			canvas.rect(x, y + 1, 2.0F, height - 2, palette.accent);

			if (focused) {
				canvas.outline(x, y, width, height, Radius.CONTROL, Colors.fade(palette.accentText, 0.7F));
			}
		} else {
			canvas.block(x, y, width, height, Radius.CONTROL, Colors.fade(palette.raised, 0.55F));
		}
	}
}
