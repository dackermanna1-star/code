package dev.stratus.client.render;

import dev.stratus.client.config.StratusConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;

/**
 * Scales the cost of the effects to hold the target frame rate.
 *
 * <p>Reduction is quick, recovery is slow and becomes slower every time a recovery turns out to be premature. That
 * keeps the level from oscillating on machines that throttle when they get warm, such as fanless laptops.
 */
public final class AdaptiveQuality {
	private static final float MIN_LEVEL = 0.35F;
	private static final float UNFOCUSED_LEVEL = 0.35F;
	private static final long MIN_RECOVERY_NANOS = 6_000_000_000L;
	private static final long MAX_RECOVERY_NANOS = 96_000_000_000L;

	private float level = 1.0F;
	private double averageMillis = 16.0;
	private long lastFrame;
	private long lastChange;
	private long lastRaise;
	private long recoveryDelay = MIN_RECOVERY_NANOS;
	private boolean focused = true;

	public void onFrame() {
		long now = System.nanoTime();
		long elapsed = now - this.lastFrame;
		this.lastFrame = now;
		this.focused = Minecraft.getInstance().isWindowActive();
		StratusConfig config = StratusConfig.get();
		if (!config.adaptiveQuality) {
			this.level = 1.0F;
			return;
		}

		// Ignore pauses and loading hitches; they say nothing about rendering cost.
		if (elapsed <= 0L || elapsed > 250_000_000L || !this.focused) {
			return;
		}

		this.averageMillis += (elapsed / 1.0E6 - this.averageMillis) * 0.04;
		int limit = Minecraft.getInstance().getFramerateLimitTracker().getFramerateLimit();
		double targetMillis = 1000.0 / Math.max(Math.min(config.targetFps, limit), 1);
		if (this.averageMillis > targetMillis * 1.12 && now - this.lastChange > 700_000_000L) {
			if (this.level > MIN_LEVEL) {
				double overload = Math.min(this.averageMillis / targetMillis, 2.0);
				this.level = Mth.clamp((float) (this.level * (1.0 - 0.12 * overload)), MIN_LEVEL, 1.0F);
				if (now - this.lastRaise < 10_000_000_000L) {
					this.recoveryDelay = Math.min(this.recoveryDelay * 2L, MAX_RECOVERY_NANOS);
				}
			}

			this.lastChange = now;
		} else if (this.averageMillis < targetMillis * 1.04 && this.level < 1.0F && now - this.lastChange > this.recoveryDelay) {
			this.level = Math.min(this.level + 0.08F, 1.0F);
			this.lastChange = now;
			this.lastRaise = now;
		}
	}

	/** Current detail level between 0.35 and 1. */
	public float level() {
		return this.focused ? this.level : Math.min(this.level, UNFOCUSED_LEVEL);
	}

	public double averageMillis() {
		return this.averageMillis;
	}

	int scaleSteps(int steps) {
		return Math.max(4, Math.round(steps * (0.4F + 0.6F * this.level())));
	}
}
