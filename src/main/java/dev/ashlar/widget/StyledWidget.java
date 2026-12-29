package dev.ashlar.widget;

import org.jspecify.annotations.Nullable;

/** Presentation state attached to every vanilla widget by {@code AbstractWidgetMixin}. */
public interface StyledWidget {
	/** Animated hover or focus amount, 0..1. */
	float ashlar$emphasis();

	/** Animated position of an on/off switch, 0..1; starts settled. */
	float ashlar$toggle(boolean on);

	/** The explicitly assigned style, or one derived from the widget's label. */
	WidgetStyle ashlar$style();

	void ashlar$setStyle(@Nullable WidgetStyle style);
}
