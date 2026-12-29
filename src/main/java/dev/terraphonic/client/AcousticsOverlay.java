package dev.terraphonic.client;

import dev.terraphonic.Terraphonic;
import dev.terraphonic.acoustics.ListenerEnvironment;
import dev.terraphonic.ambience.Surroundings;
import dev.terraphonic.openal.AcousticEngine;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElement;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;

import java.util.List;
import java.util.Locale;

/** What the engine currently believes about the listener's surroundings; for tuning and bug reports. */
public final class AcousticsOverlay implements HudElement {
	@Override
	public void render(GuiGraphics graphics, DeltaTracker delta) {
		Minecraft client = Minecraft.getInstance();
		if (!Terraphonic.config().debugOverlay || client.level == null || client.options.hideGui) {
			return;
		}
		Font font = client.font;
		int y = 4;
		for (String line : lines()) {
			int width = font.width(line);
			graphics.fill(graphics.guiWidth() - width - 6, y - 1, graphics.guiWidth() - 2, y + font.lineHeight, 0x90000000);
			graphics.drawString(font, line, graphics.guiWidth() - width - 4, y, 0xFFE0E0E0, false);
			y += font.lineHeight + 1;
		}
	}

	public static List<String> lines() {
		AcousticEngine engine = Terraphonic.engine();
		Surroundings w = Terraphonic.soundscape().surroundings();
		ListenerEnvironment room = engine.environment();
		return List.of(
				text("Terraphonic | %d filtered voices, %d one-shots, %d reverb buses", engine.trackedVoices(), Terraphonic.mixer().activeShots(), engine.reverbBuses()),
				text("room: enclosure %.2f, sky %.2f, tunnel %.2f, volume %.0f m3", room.enclosure(), room.skyOpenness(), room.tunnel(), room.volume()),
				text("reverb: RT60 %.2f s, treble x%.2f, first reflection %.0f ms", room.decay(), room.decayHfRatio(), room.firstDelay() * 1000),
				text("place: %s (%s), outdoors %.2f, underground %.2f, depth %.0f", w.habitat, w.localHabitat, w.outdoors, w.underground, w.depth),
				text("weather: wind %.2f, rain %.2f%s, wetness %.2f, hour %.1f", w.wind.mean(), w.rain, w.snowing ? " (snow)" : "", w.wetness, w.hour),
				text("animals: %d, way out: %.0f blocks", Terraphonic.soundscape().wildlife().population(), Math.min(999, engine.field().outdoorDistance)),
				text("cost: %.2f ms per tick; background: paths %.1f ms, voices %.2f ms; %d sections pending", Terraphonic.tickMillis(), engine.fieldMillis(), engine.solveMillis(), engine.pendingSections()));
	}

	private static String text(String format, Object... args) {
		return String.format(Locale.ROOT, format, args);
	}
}
