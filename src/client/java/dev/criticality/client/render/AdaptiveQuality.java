package dev.criticality.client.render;

import dev.criticality.client.config.ClientConfig;
import dev.criticality.client.config.QualityPreset;

/**
 * Trades volume resolution and step count for frame rate while a detonation is on screen.
 *
 * <p>Frame time is the only signal used. GPU timer queries would be more precise, but only one may be active at a time
 * and Minecraft's own profiler already uses it. With vertical sync, spare headroom is invisible, so the controller
 * probes upwards after a calm period and remembers for a while which level turned out to be too expensive.
 */
public final class AdaptiveQuality {
	/** Share of the preset's cost at each level. Coarse on purpose: a change reallocates the volume targets. */
	private static final float[] LEVELS = {1.0F, 0.72F, 0.52F, 0.36F, 0.25F};
	private static final double SETTLE_SECONDS = 0.7;
	private static final double PROBE_SECONDS = 6.0;
	private static final double RETRY_SECONDS = 45.0;

	private static final double STALL_SECONDS = 0.5;

	private int level;
	private int stalls;
	private double average;
	private double sinceChange;
	private double sinceFailure = RETRY_SECONDS;
	private int failedLevel = -1;
	private long lastFrame;

	/** Call once per frame in which the volumetrics are drawn. */
	public void frame(ClientConfig config, long nanos) {
		double dt = lastFrame == 0L ? 0.0 : (nanos - lastFrame) * 1.0e-9;
		lastFrame = nanos;
		if (!config.adaptiveQuality) {
			level = 0;
			return;
		}
		if (dt <= 0.0) {
			return;
		}
		// Loading screens, alt-tabbing and garbage collection say nothing about the cost of a cloud. Several very long
		// frames in a row do: that is what an overloaded machine looks like.
		stalls = dt > STALL_SECONDS ? stalls + 1 : 0;
		if (stalls == 1) {
			return;
		}
		dt = Math.min(dt, STALL_SECONDS);
		average = average == 0.0 ? dt : average + (dt - average) * Math.min(dt * 5.0, 1.0);
		sinceChange += dt;
		sinceFailure += dt;
		double budget = 1.0 / config.targetFps;
		if (average > budget * 1.12 && sinceChange > SETTLE_SECONDS && level < LEVELS.length - 1) {
			failedLevel = level;
			sinceFailure = 0.0;
			// Far over budget: do not crawl down one level at a time.
			change(average > budget * 1.9 ? 2 : 1);
		} else if (average < budget * 1.02 && sinceChange > PROBE_SECONDS && level > 0
				&& (level - 1 != failedLevel || sinceFailure > RETRY_SECONDS)) {
			change(-1);
		}
	}

	private void change(int by) {
		level = Math.clamp(level + by, 0, LEVELS.length - 1);
		sinceChange = 0.0;
		average = 0.0;
	}

	/** Forget the clock while nothing is drawn, so that the pause is not mistaken for a slow frame. */
	public void idle() {
		lastFrame = 0L;
	}

	public float cost() {
		return LEVELS[level];
	}

	/** The preset after user multipliers and the current load are applied. */
	public QualityPreset effective(ClientConfig config) {
		QualityPreset p = config.quality.preset;
		float cost = config.adaptiveQuality ? cost() : 1.0F;
		float side = (float) Math.sqrt(cost);
		float scale = config.resolutionScale;
		return new QualityPreset(
				Math.min(p.resolution() * scale * side, 1.0F),
				Math.max((int) (p.maxPixels() * scale * scale * cost), 20_000),
				Math.max((int) (p.steps() * (0.55F + 0.45F * cost)), 24),
				cost < 0.4F ? Math.max(p.lightTaps() - 1, 1) : p.lightTaps(),
				Math.clamp(Math.round(p.detail() * config.cloudDetail), 0, 2),
				cost < 0.6F ? p.shadowTaps() / 2 : p.shadowTaps(),
				p.particles() * config.particleDensity * (0.4F + 0.6F * cost),
				p.fires());
	}
}
