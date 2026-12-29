package dev.ashlar.skin;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.draw.Radius;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.WidgetContext;
import dev.ashlar.widget.WidgetStyle.Kind;
import net.minecraft.client.gui.components.AbstractWidget;

/** Buttons, sliders, checkboxes, text fields, tabs and scroll bars. */
public final class WidgetSkin {
	/** Half the width of the vanilla handle, i.e. where its centre starts and ends. */
	private static final int SLIDER_INSET = 4;

	private WidgetSkin() {
	}

	private static void sprite(String path, SpritePainter painter) {
		Skins.sprite(path, AshlarConfig.STYLE_WIDGETS::on, painter);
	}

	static void register() {
		SpritePainter button = (canvas, x, y, w, h) -> button(canvas, x, y, w, h, WidgetContext.style().kind(), WidgetContext.emphasis(), WidgetContext.active());
		sprite("widget/button", button);
		sprite("widget/button_highlighted", button);
		sprite("widget/button_disabled", (canvas, x, y, w, h) -> button(canvas, x, y, w, h, WidgetContext.style().kind(), 0.0F, false));

		sprite("widget/slider", WidgetSkin::sliderTrack);
		sprite("widget/slider_highlighted", WidgetSkin::sliderTrack);
		sprite("widget/slider_handle", WidgetSkin::sliderHandle);
		sprite("widget/slider_handle_highlighted", WidgetSkin::sliderHandle);

		sprite("widget/checkbox", (canvas, x, y, w, h) -> checkbox(canvas, x, y, w, h, false));
		sprite("widget/checkbox_highlighted", (canvas, x, y, w, h) -> checkbox(canvas, x, y, w, h, false));
		sprite("widget/checkbox_selected", (canvas, x, y, w, h) -> checkbox(canvas, x, y, w, h, true));
		sprite("widget/checkbox_selected_highlighted", (canvas, x, y, w, h) -> checkbox(canvas, x, y, w, h, true));

		sprite("widget/text_field", (canvas, x, y, w, h) -> field(canvas, x, y, w, h, false));
		sprite("widget/text_field_highlighted", (canvas, x, y, w, h) -> field(canvas, x, y, w, h, true));

		sprite("widget/tab", (canvas, x, y, w, h) -> tab(canvas, x, y, w, h, false));
		sprite("widget/tab_highlighted", (canvas, x, y, w, h) -> tab(canvas, x, y, w, h, false));
		sprite("widget/tab_selected", (canvas, x, y, w, h) -> tab(canvas, x, y, w, h, true));
		sprite("widget/tab_selected_highlighted", (canvas, x, y, w, h) -> tab(canvas, x, y, w, h, true));

		sprite("widget/scroller_background", (canvas, x, y, w, h) -> canvas.rect(x + 2, y, w - 4, h, Palette.get().joint));
		sprite("widget/scroller", (canvas, x, y, w, h) -> scroller(canvas, x, y, w, h, true));

		iconButton("widget/cross_button", Icon.CROSS_SMALL);
		iconButton("widget/locked_button", Icon.LOCK);
		iconButton("widget/unlocked_button", Icon.UNLOCK);
		sprite("widget/locked_button_disabled", (canvas, x, y, w, h) -> iconFace(canvas, x, y, w, h, Icon.LOCK, 0.0F, false));
		sprite("widget/unlocked_button_disabled", (canvas, x, y, w, h) -> iconFace(canvas, x, y, w, h, Icon.UNLOCK, 0.0F, false));

		icon("icon/language", Icon.LANGUAGE);
		icon("icon/accessibility", Icon.ACCESSIBILITY);
		icon("icon/search", Icon.SEARCH);
		icon("icon/checkmark", Icon.CHECK);

		sprite("dialog/warning_button", (canvas, x, y, w, h) -> iconFace(canvas, x, y, w, h, Icon.WARNING, 0.0F, true));
		sprite("dialog/warning_button_highlighted", (canvas, x, y, w, h) -> iconFace(canvas, x, y, w, h, Icon.WARNING, 1.0F, true));
		sprite("dialog/warning_button_disabled", (canvas, x, y, w, h) -> iconFace(canvas, x, y, w, h, Icon.WARNING, 0.0F, false));
	}

	private static void iconButton(String path, Icon icon) {
		sprite(path, (canvas, x, y, w, h) -> iconFace(canvas, x, y, w, h, icon, WidgetContext.emphasis(), WidgetContext.active()));
		sprite(path + "_highlighted", (canvas, x, y, w, h) -> iconFace(canvas, x, y, w, h, icon, 1.0F, WidgetContext.active()));
	}

	/** An icon-only sprite, centred in whatever box vanilla reserves for it. */
	private static void icon(String path, Icon icon) {
		sprite(path, (canvas, x, y, w, h) -> canvas.icon(icon, x + (w - icon.width()) / 2, y + (h - icon.height()) / 2,
				WidgetContext.active() ? Palette.get().text : Palette.get().textFaint));
	}

	/** The standard button face. */
	public static void button(Canvas canvas, int x, int y, int width, int height, Kind kind, float emphasis, boolean active) {
		Palette palette = Palette.get();

		if (kind == Kind.QUIET) {
			return;
		}

		if (kind == Kind.NAVIGATION || kind == Kind.NAVIGATION_DANGER) {
			if (active && emphasis > 0.0F) {
				canvas.block(x, y, width, height, Radius.CONTROL, Colors.fade(palette.raised, emphasis * 0.9F));
				canvas.rect(x + 1, y + height * (1.0F - emphasis) / 2.0F + 3 * emphasis, 2.0F, (height - 6) * emphasis,
						kind == Kind.NAVIGATION ? palette.accent : palette.danger);
			}

			focusRing(canvas, x, y, width, height);
			return;
		}

		if (!active) {
			canvas.block(x, y, width, height, Radius.CONTROL, Colors.fade(palette.sunken, 0.62F));
			return;
		}

		boolean pressed = WidgetContext.pressed();
		boolean primary = kind == Kind.PRIMARY;
		int face = primary ? Colors.shade(palette.accent, 0.12F * emphasis) : Colors.mix(palette.raised, palette.raisedHover, emphasis);

		if (pressed) {
			canvas.well(x, y, width, height, Radius.CONTROL, Colors.shade(face, -0.14F));
		} else {
			int lit = primary ? 0x50FFFFFF : palette.edgeLit;
			int shade = primary ? 0x50000000 : palette.edgeShade;
			canvas.face(x, y, width, height, Radius.CONTROL, face, lit, shade);
		}

		if (!primary && emphasis > 0.0F) {
			float reach = (width - 2 * Radius.CONTROL.size()) * emphasis;
			canvas.rect(x + (width - reach) / 2.0F, y + height - 1, reach, 1.0F, kind == Kind.DANGER ? palette.danger : palette.accent);
		}

		focusRing(canvas, x, y, width, height);
	}

	private static void focusRing(Canvas canvas, int x, int y, int width, int height) {
		if (WidgetContext.keyboardFocused()) {
			canvas.outline(x, y, width, height, Radius.CONTROL, Palette.get().accentText);
		}
	}

	static void iconFace(Canvas canvas, int x, int y, int width, int height, Icon icon, float emphasis, boolean active) {
		button(canvas, x, y, width, height, Kind.DEFAULT, emphasis, active);
		Palette palette = Palette.get();
		canvas.icon(icon, x + (width - icon.width()) / 2, y + (height - icon.height()) / 2, active ? palette.text : palette.textFaint);
	}

	/** The groove lies below the label, so neither the filled part nor the handle ever crosses text. */
	private static void sliderTrack(Canvas canvas, int x, int y, int width, int height) {
		Palette palette = Palette.get();
		boolean active = WidgetContext.active();
		canvas.well(x, y, width, height, Radius.CONTROL, active ? Colors.mix(palette.sunken, palette.sunkenHover, WidgetContext.emphasis()) : Colors.fade(palette.sunken, 0.62F));
		canvas.rect(x + SLIDER_INSET, y + height - 5, width - SLIDER_INSET * 2, 2.0F, Colors.withAlpha(palette.text, 0.14F));
		focusRing(canvas, x, y, width, height);
	}

	private static void sliderHandle(Canvas canvas, int x, int y, int width, int height) {
		Palette palette = Palette.get();
		AbstractWidget widget = WidgetContext.widget();
		boolean active = WidgetContext.active();
		int centre = x + width / 2;
		int color = active ? palette.accent : palette.textFaint;

		if (widget != null) {
			canvas.rect(widget.getX() + SLIDER_INSET, y + height - 5, centre - widget.getX() - SLIDER_INSET, 2.0F, color);
		}

		int handle = active ? Colors.mix(palette.accent, palette.light ? palette.text : Colors.WHITE, 0.35F * WidgetContext.emphasis()) : color;
		canvas.face(centre - 2, y + height - 7, 4.0F, 6.0F, Radius.NONE, handle, 0x60FFFFFF, 0x50000000);
	}

	private static void checkbox(Canvas canvas, int x, int y, int width, int height, boolean checked) {
		Palette palette = Palette.get();
		boolean active = WidgetContext.active();
		float emphasis = active ? WidgetContext.emphasis() : 0.0F;

		if (checked) {
			canvas.face(x, y, width, height, Radius.CONTROL, active ? Colors.shade(palette.accent, 0.12F * emphasis) : palette.textFaint, 0x50FFFFFF, 0x50000000);
			canvas.icon(Icon.CHECK_SMALL, x + (width - 7) / 2, y + (height - 7) / 2, palette.onAccent);
		} else {
			canvas.well(x, y, width, height, Radius.CONTROL, Colors.mix(palette.sunken, palette.sunkenHover, emphasis));
			canvas.outline(x, y, width, height, Radius.CONTROL, Colors.mix(palette.joint, palette.accentText, emphasis));
		}
	}

	static void field(Canvas canvas, int x, int y, int width, int height, boolean focused) {
		Palette palette = Palette.get();
		canvas.well(x, y, width, height, Radius.CONTROL, Colors.mix(palette.sunken, palette.sunkenHover, focused ? 0.0F : WidgetContext.emphasis()));
		canvas.outline(x, y, width, height, Radius.CONTROL, focused ? palette.accentText : palette.joint);
	}

	private static void tab(Canvas canvas, int x, int y, int width, int height, boolean selected) {
		Palette palette = Palette.get();
		float emphasis = WidgetContext.emphasis();

		if (selected) {
			canvas.rect(x + 3, y, width - 6, height - 1, palette.accentSoft);
			canvas.rect(x + 3, y + height - 2, width - 6, 2.0F, palette.accent);
		} else {
			canvas.rect(x + 3, y + 3, width - 6, height - 4, Colors.fade(palette.raised, emphasis * 0.8F));
		}

		if (WidgetContext.keyboardFocused()) {
			canvas.outline(x + 1, y + 1, width - 2, height - 3, Radius.CONTROL, palette.accentText);
		}
	}

	/** Scroll handles are drawn thinner than their hit box so that lists stay calm. */
	static void scroller(Canvas canvas, int x, int y, int width, int height, boolean active) {
		Palette palette = Palette.get();
		int color = active ? palette.textFaint : Colors.fade(palette.textFaint, 0.35F);
		canvas.block(x + 1, y, width - 2, height, Radius.SMALL, color);
	}
}
