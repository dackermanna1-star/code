package dev.ashlar.screen;

import org.jspecify.annotations.Nullable;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.TextTone;
import dev.ashlar.draw.UiFont;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.WinScreen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.inventory.AbstractSignEditScreen;
import net.minecraft.client.gui.screens.inventory.BookEditScreen;
import net.minecraft.client.gui.screens.inventory.BookViewScreen;

/** Decides which screens use the interface font and theme colours, and brackets their code with them. */
public final class ScreenScope {
	private static final float OPENING_RISE = 5.0F;

	private ScreenScope() {
	}

	/** The title screen has its own fade, and unstyled backgrounds would show a gap while moving. */
	private static boolean themedMotion(Screen screen) {
		return AshlarConfig.STYLE_WIDGETS.on() && !(screen instanceof TitleScreen);
	}

	/** Screens that show player-written text have to keep the metrics that text was written with. */
	public static boolean appliesTo(@Nullable Screen screen) {
		return screen != null && !(screen instanceof ChatScreen || screen instanceof BookViewScreen || screen instanceof BookEditScreen
				|| screen instanceof AbstractSignEditScreen || screen instanceof WinScreen);
	}

	/** Runs layout or input code with interface metrics, so that measuring and drawing agree. */
	public static void measured(@Nullable Screen screen, Runnable action) {
		if (!appliesTo(screen)) {
			action.run();
			return;
		}

		UiFont.push();

		try {
			action.run();
		} finally {
			UiFont.pop();
		}
	}

	/** @param opening 0..1 while the screen rises into place after opening */
	public static void rendered(Screen screen, GuiGraphics graphics, float opening, Runnable action) {
		if (!appliesTo(screen)) {
			action.run();
			return;
		}

		// Container screens switch to theme colours once their background turns out to be themed.
		boolean themed = AshlarConfig.STYLE_WIDGETS.on() && !(screen instanceof AbstractContainerScreen);
		TextTone.Mode tone = TextTone.use(themed ? TextTone.Mode.PANEL : TextTone.Mode.OFF);
		boolean moving = opening < 1.0F && themedMotion(screen);
		UiFont.push();

		if (moving) {
			graphics.pose().pushMatrix();
			graphics.pose().translate(0.0F, (1.0F - opening) * OPENING_RISE);
		}

		try {
			action.run();
		} finally {
			if (moving) {
				graphics.pose().popMatrix();
			}

			UiFont.pop();
			TextTone.restore(tone);
		}
	}
}
