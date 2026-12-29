package dev.ashlar.widget;

import org.jspecify.annotations.Nullable;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractWidget;

/** The widget being rendered right now, so that sprite painters can react to its state. */
public final class WidgetContext {
	private static @Nullable AbstractWidget widget;
	private static @Nullable GuiGraphics graphics;

	private WidgetContext() {
	}

	public static @Nullable AbstractWidget enter(AbstractWidget next, GuiGraphics nextGraphics) {
		AbstractWidget previous = widget;
		widget = next;
		graphics = nextGraphics;
		return previous;
	}

	public static void leave(@Nullable AbstractWidget previous) {
		widget = previous;
	}

	public static @Nullable AbstractWidget widget() {
		return widget;
	}

	public static @Nullable GuiGraphics graphics() {
		return graphics;
	}

	public static float emphasis() {
		return widget instanceof StyledWidget styled ? styled.ashlar$emphasis() : 0.0F;
	}

	public static WidgetStyle style() {
		return widget instanceof StyledWidget styled ? styled.ashlar$style() : WidgetStyle.DEFAULT;
	}

	public static boolean active() {
		return widget == null || widget.active;
	}

	/** True when the widget owns keyboard focus, which needs a stronger marker than hovering. */
	public static boolean keyboardFocused() {
		return widget != null && widget.isFocused() && Minecraft.getInstance().getLastInputType().isKeyboard();
	}

	public static boolean pressed() {
		return widget != null && widget.isHovered() && widget.active && Minecraft.getInstance().mouseHandler.isLeftPressed();
	}
}
