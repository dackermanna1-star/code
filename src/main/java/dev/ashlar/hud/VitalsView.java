package dev.ashlar.hud;

import dev.ashlar.anim.Motion;
import dev.ashlar.config.AshlarConfig;
import dev.ashlar.config.Choices.HudLayout;
import dev.ashlar.draw.Canvas;
import dev.ashlar.draw.Icon;
import dev.ashlar.draw.UiFont;
import dev.ashlar.theme.Colors;
import dev.ashlar.theme.Palette;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.player.Player;

/**
 * Health, armour, hunger, air and mount health as segmented bars.
 *
 * <p>Coordinates are local to the part: 81 wide, with the main bar in the lower row and a slimmer
 * secondary bar above it. The hunger side mirrors the health side, as in vanilla.
 */
final class VitalsView {
	private static final int WIDTH = HudPlacements.VITALS_WIDTH;
	private static final int MAIN_ROW = 10;
	private static final int BAR_START = 11;
	private static final int SEGMENTS = 10;

	private static final int HEALTH = 0xFFDB4B40;
	private static final int HEALTH_POISONED = 0xFF7DB53C;
	private static final int HEALTH_WITHERED = 0xFF6E5A5C;
	private static final int HEALTH_FROZEN = 0xFF86C8EA;
	private static final int ABSORPTION = 0xFFEBB93C;
	private static final int ARMOR = 0xFFC2CBD4;
	private static final int FOOD = 0xFFCB8B45;
	private static final int FOOD_SPOILED = 0xFF9C8436;
	private static final int SATURATION = 0xFFF2C64B;
	private static final int AIR = 0xFF62B7E6;
	private static final int MOUNT = 0xFFD9764A;

	private static final float LOW_HEALTH = 0.3F;
	private static final int LOW_FOOD = 6;

	private final Gauge health = new Gauge();
	private final Gauge food = new Gauge();
	private final Gauge armor = new Gauge();
	private final Gauge air = new Gauge();
	private final Gauge mount = new Gauge();

	private final Attention healthAttention = new Attention();
	private final Attention armorAttention = new Attention();
	private final Attention foodAttention = new Attention();
	private final Attention mountAttention = new Attention();

	private int lastBubble;

	void reset() {
		this.health.reset();
		this.food.reset();
		this.armor.reset();
		this.air.reset();
		this.mount.reset();
	}

	// ------------------------------------------------------------------ left side

	void drawHealth(Canvas canvas, HudState state, long now) {
		this.health.update(state.health);
		float max = Math.max(state.maxHealth, state.health);
		boolean low = state.health / max <= LOW_HEALTH;
		boolean relevant = state.health < state.maxHealth || state.absorption > 0.0F || state.healthTone != HudState.HealthTone.NORMAL;
		canvas.alpha(this.healthAttention.opacity(relevant, this.health.quietFor(now)));

		int color = switch (state.healthTone) {
			case NORMAL -> HEALTH;
			case POISONED -> HEALTH_POISONED;
			case WITHERED -> HEALTH_WITHERED;
			case FROZEN -> HEALTH_FROZEN;
		};
		int fill = low ? Colors.shade(color, 0.32F * Motion.pulse(900.0F)) : color;
		boolean numbers = showNumbers() || state.maxHealth != 20.0F;
		Bar bar = this.mainBar(false, numbers);

		bar.track(canvas);
		bar.fill(canvas, state.health / max, this.health.trail() / max, 0xC8FFE3DA, false);
		bar.fill(canvas, this.health.settled() / max, state.health / max, Colors.shade(color, 0.5F), true);
		bar.fill(canvas, 0.0F, this.health.settled() / max, fill, true);

		if (state.regenerating && !Motion.reduced()) {
			float sweep = (now / 1_000_000L) % 1600L / 1600.0F * 1.2F - 0.1F;
			bar.fill(canvas, Math.max(0.0F, sweep - 0.08F), Math.min(state.health / max, sweep + 0.08F), 0x70FFFFFF, false);
		}

		if (state.absorption > 0.0F) {
			Bar strip = new Bar(bar.x, MAIN_ROW - 1, bar.segment, 2, false);
			strip.track(canvas);
			strip.fill(canvas, 0.0F, Math.min(1.0F, state.absorption / max), ABSORPTION, true);
		}

		float flash = this.health.lossFlash(now);
		int iconColor = Colors.mix(low ? Colors.mix(Colors.WHITE, 0xFFFFB4A8, Motion.pulse(900.0F)) : Colors.WHITE, 0xFFFFD0C8, flash);
		icon(canvas, state.hardcore ? Icon.HEALTH_HARDCORE : Icon.HEALTH, 0, MAIN_ROW, iconColor, state.healthTone == HudState.HealthTone.NORMAL ? 0 : color);

		if (numbers) {
			int shown = Mth.ceil(state.health + state.absorption);
			number(canvas, Integer.toString(shown), bar.end() + 3, false, low ? Colors.mix(HEALTH, Colors.WHITE, 0.35F) : Palette.get().hudText);
		}
	}

	void drawArmor(Canvas canvas, HudState state, long now) {
		this.armor.update(state.armor);

		if (state.armor <= 0) {
			return;
		}

		canvas.alpha(this.armorAttention.opacity(false, this.armor.quietFor(now)));
		Bar bar = this.secondaryBar(false);
		bar.track(canvas);
		bar.fill(canvas, this.armor.settled() / 20.0F, state.armor / 20.0F, Colors.WHITE, true);
		bar.fill(canvas, 0.0F, Math.min(1.0F, this.armor.settled() / 20.0F), ARMOR, true);
		icon(canvas, Icon.ARMOR, 0, 0, Colors.WHITE, 0);
	}

	// ----------------------------------------------------------------- right side

	void drawFood(Canvas canvas, HudState state, long now) {
		this.food.update(state.food);
		boolean low = state.food <= LOW_FOOD;
		boolean relevant = state.food < 20 || state.hungerEffect;
		canvas.alpha(this.foodAttention.opacity(relevant, this.food.quietFor(now)));

		int color = state.hungerEffect ? FOOD_SPOILED : FOOD;
		int fill = low ? Colors.shade(color, 0.32F * Motion.pulse(1100.0F)) : color;
		boolean numbers = showNumbers();
		Bar bar = this.mainBar(true, numbers);

		bar.track(canvas);
		bar.fill(canvas, state.food / 20.0F, this.food.trail() / 20.0F, 0xB0FFEBD2, false);

		if (state.foodPreview > 0 && state.food < 20) {
			float target = Math.min(20, state.food + state.foodPreview) / 20.0F;
			bar.fill(canvas, state.food / 20.0F, target, Colors.withAlpha(Colors.shade(color, 0.25F), 0.30F + 0.35F * Motion.pulse(1400.0F)), false);
		}

		bar.fill(canvas, this.food.settled() / 20.0F, state.food / 20.0F, Colors.shade(color, 0.5F), true);
		bar.fill(canvas, 0.0F, this.food.settled() / 20.0F, fill, true);

		if (AshlarConfig.SATURATION.on() && state.saturation > 0.0F) {
			new Bar(bar.x, bar.y + bar.height, bar.segment, 1, true).fill(canvas, 0.0F, Math.min(1.0F, state.saturation / 20.0F), SATURATION, false);
		}

		icon(canvas, Icon.FOOD, WIDTH - 9, MAIN_ROW, low ? Colors.mix(Colors.WHITE, 0xFFFFC9A0, Motion.pulse(1100.0F)) : Colors.WHITE, state.hungerEffect ? color : 0);

		if (numbers) {
			number(canvas, Integer.toString(state.food), bar.x - 3, true, low ? 0xFFFFC08A : Palette.get().hudText);
		}
	}

	void drawMount(Canvas canvas, HudState state, long now) {
		if (state.maxMountHealth <= 0.0F) {
			this.mount.reset();
			return;
		}

		this.mount.update(state.mountHealth);
		canvas.alpha(this.mountAttention.opacity(state.mountHealth < state.maxMountHealth, this.mount.quietFor(now)));
		float max = state.maxMountHealth;
		// Mounts differ in health, so their bar is only meaningful together with the number.
		Bar bar = this.mainBar(true, true);
		bar.track(canvas);
		bar.fill(canvas, state.mountHealth / max, this.mount.trail() / max, 0xC8FFE3DA, false);
		bar.fill(canvas, 0.0F, state.mountHealth / max, MOUNT, true);
		icon(canvas, Icon.MOUNT, WIDTH - 9, MAIN_ROW, Colors.WHITE, 0);
		number(canvas, Integer.toString(Mth.ceil(state.mountHealth)), bar.x - 3, true, Palette.get().hudText);
	}

	void drawAir(Canvas canvas, HudState state, long now) {
		if (!state.submerged && state.air >= state.maxAir) {
			this.air.reset();
			this.lastBubble = 0;
			return;
		}

		float fraction = Mth.clamp(state.air / (float) state.maxAir, 0.0F, 1.0F);
		this.air.update(fraction * 20.0F);
		boolean low = fraction <= 0.3F;
		canvas.alpha(1.0F);
		Bar bar = this.secondaryBar(true);
		bar.track(canvas);
		bar.fill(canvas, 0.0F, fraction, low ? Colors.mix(AIR, 0xFFF08A7A, Motion.pulse(600.0F)) : AIR, true);
		icon(canvas, Icon.AIR, WIDTH - 9, 0, low ? Colors.mix(Colors.WHITE, 0xFFFFB4A8, Motion.pulse(600.0F)) : Colors.WHITE, 0);
	}

	/** Vanilla plays the bubble sound from its rendering code, so whoever replaces the bar has to play it. */
	void playBubbleSound(Player player, HudState state) {
		if (!state.submerged) {
			this.lastBubble = 0;
			return;
		}

		int full = bubble(state, -2);
		int popping = bubble(state, 0);

		if (full != popping && popping != this.lastBubble) {
			int popped = 10 - bubble(state, state.air != 0 ? 1 : 0);
			player.playSound(SoundEvents.BUBBLE_POP, 0.5F + 0.1F * Math.max(0, popped - 2), 1.0F + 0.1F * Math.max(0, popped - 4));
			this.lastBubble = popping;
		}
	}

	private static int bubble(HudState state, int offset) {
		return Mth.ceil((state.air + offset) * 10.0F / state.maxAir);
	}

	// ------------------------------------------------------------------- drawing

	private static boolean expanded() {
		return AshlarConfig.HUD_LAYOUT.is(HudLayout.EXPANDED);
	}

	private static boolean showNumbers() {
		return AshlarConfig.HUD_NUMBERS.on() || expanded();
	}

	private Bar mainBar(boolean mirrored, boolean numbers) {
		int segment = numbers ? 5 : 6;
		int height = expanded() ? 7 : 5;
		int width = SEGMENTS * (segment + 1) - 1;
		return new Bar(mirrored ? WIDTH - BAR_START - width : BAR_START, MAIN_ROW + (9 - height) / 2, segment, height, mirrored);
	}

	private Bar secondaryBar(boolean mirrored) {
		int width = SEGMENTS * 7 - 1;
		return new Bar(mirrored ? WIDTH - BAR_START - width : BAR_START, 3, 6, 3, mirrored);
	}

	private static void icon(Canvas canvas, Icon icon, int x, int y, int color, int overlay) {
		canvas.icon(icon, x, y, overlay == 0 ? color : Colors.mix(color, overlay, 0.55F));
	}

	private static void number(Canvas canvas, String text, int x, boolean alignRight, int color) {
		int left = alignRight ? x - canvas.width(text, UiFont.Role.SMALL) : x;
		canvas.text(text, UiFont.Role.SMALL, left, MAIN_ROW + 1, color, true);
	}

	/** Ten blocks separated by one-pixel joints. */
	private record Bar(int x, int y, int segment, int height, boolean mirrored) {
		int end() {
			return this.x + SEGMENTS * (this.segment + 1) - 1;
		}

		void track(Canvas canvas) {
			Palette palette = Palette.get();
			int width = SEGMENTS * (this.segment + 1) - 1;
			canvas.rect(this.x - 1, this.y - 1, width + 2, this.height + 2, palette.hudTrack);

			for (int i = 0; i < SEGMENTS; i++) {
				canvas.rect(this.x + i * (this.segment + 1), this.y, this.segment, this.height, palette.hudEdge);
			}
		}

		/** Fills from one fraction of the bar to another; {@code relief} adds the lit and shaded edges. */
		void fill(Canvas canvas, float from, float to, int color, boolean relief) {
			if (to <= from) {
				return;
			}

			int lit = Colors.shade(color, 0.22F);
			int shaded = Colors.shade(color, -0.24F);

			for (int i = 0; i < SEGMENTS; i++) {
				float start = Mth.clamp(from * SEGMENTS - i, 0.0F, 1.0F) * this.segment;
				float end = Mth.clamp(to * SEGMENTS - i, 0.0F, 1.0F) * this.segment;

				if (end - start < 0.05F) {
					continue;
				}

				int block = (this.mirrored ? SEGMENTS - 1 - i : i) * (this.segment + 1);
				float left = this.x + block + (this.mirrored ? this.segment - end : start);
				canvas.rect(left, this.y, end - start, this.height, color);

				if (relief && this.height > 2) {
					canvas.rect(left, this.y, end - start, 1.0F, lit);
					canvas.rect(left, this.y + this.height - 1, end - start, 1.0F, shaded);
				}
			}
		}
	}
}
