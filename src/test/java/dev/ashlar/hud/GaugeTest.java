package dev.ashlar.hud;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.ashlar.config.AshlarConfig;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class GaugeTest {
	private static final long MILLISECOND = 1_000_000L;
	private final Gauge gauge = new Gauge();
	private long now = 1_000_000_000_000L;

	@AfterEach
	void restoreDefaults() {
		AshlarConfig.REDUCED_MOTION.reset();
	}

	private void run(float value, int milliseconds) {
		for (int i = 0; i < milliseconds; i += 10) {
			this.now += 10 * MILLISECOND;
			this.gauge.update(value, this.now);
		}
	}

	@Test
	void firstValueIsNotAnimated() {
		this.gauge.update(14.0F, this.now);
		assertEquals(14.0F, this.gauge.settled());
		assertEquals(14.0F, this.gauge.trail());
		assertEquals(0.0F, this.gauge.lossFlash(this.now));
	}

	@Test
	void lossShowsTheNewValueAtOnceAndLeavesATrail() {
		this.gauge.update(20.0F, this.now);
		this.run(12.0F, 10);
		assertEquals(12.0F, this.gauge.value());
		assertEquals(12.0F, this.gauge.settled(), "a bar must never show more health than there is");
		assertEquals(20.0F, this.gauge.trail());
		assertTrue(this.gauge.lossFlash(this.now) > 0.9F);
		this.run(12.0F, 3000);
		assertEquals(12.0F, this.gauge.trail());
		assertEquals(0.0F, this.gauge.lossFlash(this.now));
	}

	@Test
	void gainFillsUp() {
		this.gauge.update(4.0F, this.now);
		this.run(10.0F, 20);
		assertTrue(this.gauge.settled() < 10.0F);
		this.run(10.0F, 3000);
		assertEquals(10.0F, this.gauge.settled());
	}

	@Test
	void reducedMotionJumps() {
		AshlarConfig.REDUCED_MOTION.set(true);
		this.gauge.update(20.0F, this.now);
		this.run(3.0F, 10);
		assertEquals(3.0F, this.gauge.settled());
		assertEquals(3.0F, this.gauge.trail());
		assertEquals(0.0F, this.gauge.lossFlash(this.now));
	}
}
