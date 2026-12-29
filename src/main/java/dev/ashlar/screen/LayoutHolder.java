package dev.ashlar.screen;

import org.jspecify.annotations.Nullable;

import dev.ashlar.anim.Transition;
import net.minecraft.client.gui.layouts.HeaderAndFooterLayout;

/** What this mod remembers about a screen. Implemented on every screen by {@code ScreenMixin}. */
public interface LayoutHolder {
	void ashlar$setLayout(HeaderAndFooterLayout layout);

	/** The header/footer layout the screen was built with, if it uses one. */
	@Nullable HeaderAndFooterLayout ashlar$layout();

	void ashlar$setColumn(@Nullable MenuColumn column);

	/** The navigation column, if the screen's buttons were arranged into one. */
	@Nullable MenuColumn ashlar$column();

	Transition ashlar$opening();
}
