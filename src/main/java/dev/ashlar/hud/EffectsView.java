package dev.ashlar.hud;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.google.common.collect.Ordering;

import dev.ashlar.anim.Motion;
import dev.ashlar.config.AshlarConfig;
import dev.ashlar.config.Choices.HudLayout;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Radius;
import dev.ashlar.draw.UiFont;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.core.Holder;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.util.ARGB;
import net.minecraft.world.effect.MobEffect;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.player.Player;

/**
 * Active status effects.
 *
 * <p>Compact: icon tiles with the remaining time, harmful effects in a second row. Expanded: a list
 * with names and levels. The contents are rebuilt once per game tick, not per frame.
 */
final class EffectsView {
	private static final int TILE = 22;
	private static final int TILE_WITH_TIME = 30;
	private static final int GAP = 2;
	private static final int ROW_WIDTH = 108;
	private static final int ROW_HEIGHT = 22;
	private static final int ENDING = 200;
	private static final int HARMFUL = 0xFFE5614F;
	private static final int BENEFICIAL = 0xFF79B8E8;

	private record Entry(Identifier sprite, Component name, String time, String level, boolean beneficial, boolean ambient, int ticksLeft, float fraction) {
	}

	private final List<Entry> entries = new ArrayList<>();
	private final Map<Holder<MobEffect>, Integer> longest = new HashMap<>();
	private int beneficial;
	private int harmful;

	void reset() {
		this.entries.clear();
		this.longest.clear();
		this.beneficial = 0;
		this.harmful = 0;
	}

	void tick(Player player, float ticksPerSecond) {
		this.entries.clear();
		this.beneficial = 0;
		this.harmful = 0;
		var active = player.getActiveEffects();

		if (active.isEmpty()) {
			this.longest.clear();
			return;
		}

		this.longest.keySet().removeIf(effect -> !player.hasEffect(effect));

		for (MobEffectInstance effect : Ordering.natural().reverse().sortedCopy(active)) {
			if (effect.showIcon()) {
				this.add(effect, ticksPerSecond);
			}
		}
	}

	private void add(MobEffectInstance effect, float ticksPerSecond) {
		boolean good = effect.getEffect().value().isBeneficial();
		int duration = effect.isInfiniteDuration() ? Integer.MAX_VALUE : effect.getDuration();
		int total = this.longest.merge(effect.getEffect(), duration, Math::max);
		int amplifier = effect.getAmplifier();
		Component name = amplifier <= 0 ? effect.getEffect().value().getDisplayName()
				: Component.empty().append(effect.getEffect().value().getDisplayName()).append(" " + (amplifier + 1));
		this.entries.add(new Entry(Gui.getMobEffectSprite(effect.getEffect()), name, effect.isInfiniteDuration() ? "\u221E" : time(duration, ticksPerSecond),
				amplifier <= 0 ? "" : Integer.toString(amplifier + 1), good, effect.isAmbient(), duration, duration / (float) total));

		if (good) {
			this.beneficial++;
		} else {
			this.harmful++;
		}
	}

	/** Effects shown in the HUD editor. */
	void fillSample() {
		this.reset();
		float rate = 20.0F;
		this.add(new MobEffectInstance(MobEffects.SPEED, 3600, 1), rate);
		this.add(new MobEffectInstance(MobEffects.REGENERATION, 900), rate);
		this.add(new MobEffectInstance(MobEffects.POISON, 260), rate);
	}

	static String time(int ticks, float ticksPerSecond) {
		int seconds = (int) Math.ceil(ticks / ticksPerSecond);

		if (seconds >= 3600) {
			return seconds / 3600 + "h";
		} else if (seconds >= 600) {
			return seconds / 60 + "m";
		} else if (seconds >= 60) {
			int rest = seconds % 60;
			return seconds / 60 + (rest < 10 ? ":0" : ":") + rest;
		}

		return seconds + "s";
	}

	boolean isEmpty() {
		return this.entries.isEmpty();
	}

	private static boolean list() {
		return AshlarConfig.HUD_LAYOUT.is(HudLayout.EXPANDED);
	}

	private static int tileHeight() {
		return AshlarConfig.EFFECT_TIMERS.on() ? TILE_WITH_TIME : TILE;
	}

	int width() {
		return list() ? ROW_WIDTH : Math.max(this.beneficial, this.harmful) * (TILE + GAP) - GAP;
	}

	int height() {
		if (list()) {
			return this.entries.size() * (ROW_HEIGHT + GAP) - GAP;
		}

		int rows = (this.beneficial > 0 ? 1 : 0) + (this.harmful > 0 ? 1 : 0);
		return rows * (tileHeight() + GAP) - GAP;
	}

	/** @param fromRight whether the part hugs the right screen edge and should fill from there */
	void draw(Canvas canvas, boolean fromRight) {
		if (list()) {
			for (int i = 0; i < this.entries.size(); i++) {
				drawRow(canvas, this.entries.get(i), i * (ROW_HEIGHT + GAP));
			}

			return;
		}

		int width = this.width();
		int goodIndex = 0;
		int badIndex = 0;
		int badY = this.beneficial > 0 ? tileHeight() + GAP : 0;

		for (Entry entry : this.entries) {
			int offset = (entry.beneficial ? goodIndex++ : badIndex++) * (TILE + GAP);
			drawTile(canvas, entry, fromRight ? width - TILE - offset : offset, entry.beneficial ? 0 : badY);
		}
	}

	private static void drawTile(Canvas canvas, Entry entry, int x, int y) {
		int height = tileHeight();
		face(canvas, entry, x, y, TILE, height);
		icon(canvas, entry, x + 2, y + 2);

		if (!entry.level.isEmpty()) {
			canvas.outlinedText(entry.level, UiFont.Role.SMALL, x + TILE - 2 - canvas.width(entry.level, UiFont.Role.SMALL), y + 1, Colors.WHITE);
		}

		if (AshlarConfig.EFFECT_TIMERS.on()) {
			int textX = x + (TILE - canvas.width(entry.time, UiFont.Role.SMALL) + 1) / 2;
			canvas.text(entry.time, UiFont.Role.SMALL, textX, y + 21, timeColor(entry), false);
		}
	}

	private static void drawRow(Canvas canvas, Entry entry, int y) {
		face(canvas, entry, 0, y, ROW_WIDTH, ROW_HEIGHT);
		icon(canvas, entry, 2, y + 2);
		int timeWidth = AshlarConfig.EFFECT_TIMERS.on() ? canvas.width(entry.time, UiFont.Role.SMALL) + 4 : 0;
		canvas.text(canvas.fit(entry.name, ROW_WIDTH - 24 - 5 - timeWidth), 24, y + 7, Palette.get().hudText, false);

		if (timeWidth > 0) {
			canvas.text(entry.time, UiFont.Role.SMALL, ROW_WIDTH - 1 - timeWidth, y + 8, timeColor(entry), false);
		}
	}

	private static void face(Canvas canvas, Entry entry, int x, int y, int width, int height) {
		Palette palette = Palette.get();
		canvas.face(x, y, width, height, Radius.CONTROL, palette.hudFace, palette.hudEdge, 0x30000000);

		// A line that runs down with the effect; its colour tells helpful from harmful.
		if (!entry.ambient) {
			int color = entry.beneficial ? BENEFICIAL : HARMFUL;
			canvas.rect(x + 1, y + height - 1, width - 2, 1.0F, Colors.withAlpha(color, 0.25F));
			canvas.rect(x + 1, y + height - 1, (width - 2) * entry.fraction, 1.0F, color);
		}
	}

	private static void icon(Canvas canvas, Entry entry, int x, int y) {
		canvas.flush();
		float alpha = entry.ticksLeft <= ENDING && !entry.ambient ? 0.45F + 0.55F * Motion.pulse(800.0F) : 1.0F;
		canvas.graphics().blitSprite(RenderPipelines.GUI_TEXTURED, entry.sprite, x, y, 18, 18, ARGB.white(alpha));
	}

	private static int timeColor(Entry entry) {
		return entry.ticksLeft <= ENDING ? 0xFFFFB199 : Palette.get().hudText;
	}

	/** Whether effects should be hidden because the open screen already lists them. */
	static boolean shownByScreen(Minecraft minecraft) {
		return minecraft.screen != null && minecraft.screen.showsActiveEffects();
	}
}
