package dev.ashlar.hud;

import dev.ashlar.anim.Spring;
import dev.ashlar.config.AshlarConfig;

/**
 * Decides how visible a bar is. A bar with something to say is always fully opaque, whatever the
 * idle setting; one that has been full and unchanged for a while may step back.
 */
final class Attention {
	private static final float QUIET_AFTER = 3500.0F;
	private static final float DIMMED = 0.55F;

	private final Spring opacity = new Spring(120.0F, 1.0F);

	/** @param quietFor milliseconds since anything changed; negative if the bar must stay visible */
	float opacity(boolean relevant, float quietFor) {
		float target = relevant || quietFor < QUIET_AFTER ? 1.0F : switch (AshlarConfig.HUD_IDLE.get()) {
			case STAY -> 1.0F;
			case DIM -> DIMMED;
			case HIDE -> 0.0F;
		};

		// Appearing must be immediate enough to be useful in a fight; only the retreat is slow.
		if (target > this.opacity.get()) {
			this.opacity.snap(Math.max(this.opacity.get(), 0.7F));
		}

		return this.opacity.towards(target);
	}
}
