package dev.ashlar.widget;

import org.jspecify.annotations.Nullable;

import dev.ashlar.draw.Icon;

/** How a button presents itself. The button's behaviour is never affected. */
public record WidgetStyle(Kind kind, @Nullable Icon icon) {
	public enum Kind {
		/** A raised block. */
		DEFAULT,
		/** The one action the screen is about. */
		PRIMARY,
		/** Something that destroys or leaves. */
		DANGER,
		/** A row in a navigation column: no resting face, left-aligned with an icon. */
		NAVIGATION,
		/** A navigation row that leaves or disconnects. */
		NAVIGATION_DANGER,
		/** Small plain text. */
		QUIET
	}

	public static final WidgetStyle DEFAULT = new WidgetStyle(Kind.DEFAULT, null);

	public boolean isNavigation() {
		return this.kind == Kind.NAVIGATION || this.kind == Kind.NAVIGATION_DANGER;
	}
}
