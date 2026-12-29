package dev.ashlar.widget;

import java.util.Set;

import org.jspecify.annotations.Nullable;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.draw.UiFont;
import dev.ashlar.draw.Radius;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import dev.ashlar.widget.WidgetStyle.Kind;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractSliderButton;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.util.Mth;
import net.minecraft.util.Util;

/**
 * Draws button and slider labels.
 *
 * <p>Vanilla squeezes an option's name and value into one centred string such as "VSync: ON". The
 * two parts are still separate arguments of the translation, so they can be set apart: name on the
 * left, value on the right, on/off values as a switch. This works for every option in the game and
 * for mods that use the vanilla option widgets.
 */
public final class WidgetLabels {
	private static final Set<String> NAME_VALUE_KEYS = Set.of("options.generic_value", "options.percent_value", "options.pixel_value", "options.percent_add_value");
	private static final int PADDING = 6;
	/** Navigation rows narrower than this show their icon alone. */
	private static final int ICON_ONLY_WIDTH = 40;
	public static final int SWITCH_WIDTH = 18;
	public static final int SWITCH_HEIGHT = 10;

	private WidgetLabels() {
	}

	/** @return false to let the game draw the label itself */
	public static boolean draw(AbstractWidget widget, Component label, int margin) {
		GuiGraphics graphics = WidgetContext.graphics();

		if (graphics == null || WidgetContext.widget() != widget || !AshlarConfig.STYLE_WIDGETS.on()) {
			return false;
		}

		WidgetStyle style = WidgetContext.style();
		float emphasis = WidgetContext.emphasis();
		int y = widget.getY() + (widget.getHeight() - 9) / 2 + (widget instanceof AbstractSliderButton ? -1 : 1);

		// Also on screens that otherwise keep the game's font, such as the sign editor.
		UiFont.push();

		try (Canvas canvas = Canvas.on(graphics).alpha(widget.getAlpha())) {
			int color = color(style.kind(), emphasis, widget.active);

			if (style.isNavigation()) {
				navigation(canvas, widget, label, style, color, y, emphasis);
			} else if (style.icon() != null) {
				withIcon(canvas, widget, label, style.icon(), color, y);
			} else if (!nameAndValue(canvas, widget, label, color, y)) {
				centred(canvas, widget, label, color, y, margin);
			}
		} finally {
			UiFont.pop();
		}

		return true;
	}

	private static int color(Kind kind, float emphasis, boolean active) {
		Palette palette = Palette.get();

		if (!active) {
			return palette.textFaint;
		}

		return switch (kind) {
			case PRIMARY -> palette.onAccent;
			case DANGER, NAVIGATION_DANGER -> Colors.mix(palette.text, palette.danger, emphasis);
			case QUIET -> Colors.mix(palette.textMuted, palette.text, emphasis);
			default -> palette.text;
		};
	}

	private static void navigation(Canvas canvas, AbstractWidget widget, Component label, WidgetStyle style, int color, int y, float emphasis) {
		var pose = canvas.graphics().pose();
		pose.pushMatrix();
		pose.translate(2.0F * emphasis, 0.0F);
		int x = widget.getX() + 9;
		Icon icon = style.icon();

		if (icon != null) {
			boolean iconOnly = widget.getWidth() < ICON_ONLY_WIDTH;
			int tint = widget.active ? Colors.mix(Palette.get().textMuted, style.kind() == Kind.NAVIGATION ? Palette.get().accentText : Palette.get().danger, emphasis) : color;
			canvas.icon(icon, iconOnly ? widget.getX() + (widget.getWidth() - icon.width()) / 2 : x, widget.getY() + (widget.getHeight() - icon.height()) / 2, tint);

			if (iconOnly) {
				pose.popMatrix();
				return;
			}
		}

		int textX = x + 18;
		canvas.text(canvas.fit(label, widget.getRight() - textX - 6), textX, y, color, false);
		pose.popMatrix();
	}

	/** Icon and text centred as one group; square buttons show the icon alone. */
	private static void withIcon(Canvas canvas, AbstractWidget widget, Component label, Icon icon, int color, int y) {
		int iconY = widget.getY() + (widget.getHeight() - icon.height()) / 2;
		int gap = 5;
		int textRoom = widget.getWidth() - PADDING * 2 - icon.width() - gap;

		if (textRoom < 24) {
			canvas.icon(icon, widget.getX() + (widget.getWidth() - icon.width()) / 2, iconY, color);
			return;
		}

		int textWidth = Math.min(textRoom, canvas.width(label));
		int x = widget.getX() + (widget.getWidth() - icon.width() - gap - textWidth) / 2;
		canvas.icon(icon, x, iconY, color);
		canvas.text(canvas.fit(label, textRoom), x + icon.width() + gap, y, color, false);
	}

	private static boolean nameAndValue(Canvas canvas, AbstractWidget widget, Component label, int color, int y) {
		if (!(label.getContents() instanceof TranslatableContents contents) || !NAME_VALUE_KEYS.contains(contents.getKey())
				|| contents.getArgs().length != 2 || !(contents.getArgs()[0] instanceof Component name)) {
			return false;
		}

		Component value = value(contents);
		Boolean toggle = toggleState(value);
		int room = widget.getWidth() - PADDING * 2 - 4;
		int valueWidth = toggle != null ? SWITCH_WIDTH : canvas.width(value);

		if (canvas.width(name) + valueWidth > room) {
			if (toggle == null || room - valueWidth < 20) {
				return false;
			}
		}

		canvas.text(canvas.fit(name, room - valueWidth), widget.getX() + PADDING, y, color, false);

		if (toggle != null) {
			drawSwitch(canvas, widget.getRight() - PADDING - SWITCH_WIDTH + 1, widget.getY() + (widget.getHeight() - SWITCH_HEIGHT) / 2,
					((StyledWidget) widget).ashlar$toggle(toggle), widget.active);
		} else {
			int valueColor = widget.active ? Colors.mix(Palette.get().textMuted, Palette.get().accentText, WidgetContext.emphasis()) : color;
			canvas.text(value, widget.getRight() - PADDING - valueWidth, y, valueColor);
		}

		return true;
	}

	private static Component value(TranslatableContents contents) {
		Object value = contents.getArgs()[1];
		Component text = value instanceof Component component ? component : Component.literal(String.valueOf(value));

		return switch (contents.getKey()) {
			case "options.percent_value" -> Component.empty().append(text).append("%");
			case "options.percent_add_value" -> Component.literal("+").append(text).append("%");
			case "options.pixel_value" -> Component.empty().append(text).append(" px");
			default -> text;
		};
	}

	private static @Nullable Boolean toggleState(Component value) {
		String key = WidgetStyles.key(value);
		return "options.on".equals(key) ? Boolean.TRUE : "options.off".equals(key) ? Boolean.FALSE : null;
	}

	/** A block that slides in a groove. */
	public static void drawSwitch(Canvas canvas, int x, int y, float position, boolean active) {
		Palette palette = Palette.get();
		int groove = Colors.mix(palette.sunken, palette.accent, position);
		int knob = Colors.mix(palette.textMuted, palette.onAccent == Colors.WHITE ? Colors.WHITE : 0xFFFDFCF8, position);

		if (!active) {
			groove = Colors.fade(groove, 0.4F);
			knob = Colors.fade(knob, 0.5F);
		}

		canvas.well(x, y, SWITCH_WIDTH, SWITCH_HEIGHT, Radius.CONTROL, groove);
		float knobX = x + 1.0F + position * (SWITCH_WIDTH - SWITCH_HEIGHT);
		canvas.face(knobX, y + 1.0F, 8.0F, 8.0F, Radius.SMALL, knob, 0x40FFFFFF, 0x38000000);
	}

	private static void centred(Canvas canvas, AbstractWidget widget, Component label, int color, int y, int margin) {
		int room = widget.getWidth() - margin * 2;
		int width = canvas.width(label);

		if (width <= room) {
			canvas.text(label, widget.getX() + (widget.getWidth() - width) / 2, y, color);
			return;
		}

		// Same pace as vanilla: sweep back and forth, pausing at both ends.
		int overflow = width - room;
		double period = Math.max(overflow * 0.5, 3.0);
		double sweep = Math.sin(Math.PI / 2 * Math.cos(Math.PI * 2 * (Util.getMillis() / 1000.0) / period)) / 2.0 + 0.5;
		int left = widget.getX() + margin;
		canvas.flush();
		canvas.graphics().enableScissor(left, widget.getY(), left + room, widget.getBottom());
		canvas.text(label, left - (int) Mth.lerp(sweep, 0.0, overflow), y, color);
		canvas.graphics().disableScissor();
	}
}
