package dev.umbralight.client.engine;

import net.minecraft.client.Minecraft;

import dev.umbralight.client.config.Quality;
import dev.umbralight.client.config.UmbraConfig;

/**
 * Trades ray and sample counts for speed while the frame rate stays below the target.
 *
 * <p>Only settings that can change between two frames without a visible jump are touched. After a step back up that did
 * not hold, the next attempt waits longer, so the level does not oscillate.
 */
final class AdaptiveQuality {
	private static final int LOWEST = 3;
	private static final float[] RAY_SCALE = {1.0F, 0.8F, 0.62F, 0.5F};
	private static final float[] BEAM_SCALE = {1.0F, 0.75F, 0.55F, 0.4F};
	private static final float[] LIGHT_SCALE = {1.0F, 0.75F, 0.5F, 0.34F};
	private static final float SECONDS_BELOW = 3.0F;
	private static final float FIRST_RETRY = 15.0F;
	private static final float LONGEST_RETRY = 240.0F;

	private int reduction;
	private float averageSeconds = 1.0F / 60.0F;
	private float below;
	private float above;
	private float retry = FIRST_RETRY;

	void update(float frameSeconds, UmbraConfig config) {
		if (!config.adaptiveQuality) {
			this.reduction = 0;
			return;
		}
		if (frameSeconds > 0.2F) {
			return; // a pause or a loading hitch says nothing about the graphics card
		}
		this.averageSeconds += (frameSeconds - this.averageSeconds) * 0.04F;
		// Never chase a rate that the frame limiter or display rules out.
		int limit = Minecraft.getInstance().getFramerateLimitTracker().getFramerateLimit();
		float target = Math.min(config.targetFps, limit);
		float fps = 1.0F / this.averageSeconds;
		if (fps < target * 0.88F) {
			this.above = 0.0F;
			this.below += frameSeconds;
			if (this.below > SECONDS_BELOW && this.reduction < LOWEST) {
				this.reduction++;
				this.below = 0.0F;
				this.retry = Math.min(this.retry * 2.0F, LONGEST_RETRY);
			}
		} else if (fps > target * 0.96F) {
			this.below = 0.0F;
			this.above += frameSeconds;
			if (this.above > this.retry && this.reduction > 0) {
				this.reduction--;
				this.above = 0.0F;
			}
		}
	}

	int raySteps(Quality quality) {
		return Math.round(quality.raySteps * RAY_SCALE[this.reduction]);
	}

	int beamSteps(Quality quality) {
		return Math.max(4, Math.round(quality.beamSteps * BEAM_SCALE[this.reduction]));
	}

	int dynamicLights(Quality quality) {
		return Math.max(2, Math.round(quality.dynamicLights * LIGHT_SCALE[this.reduction]));
	}

	boolean beamShadows(Quality quality) {
		return quality.beamShadows && this.reduction == 0;
	}

	int reduction() {
		return this.reduction;
	}
}
