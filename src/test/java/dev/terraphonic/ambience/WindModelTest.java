package dev.terraphonic.ambience;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class WindModelTest {
	@Test
	void gustsAreEquallySmoothFarFromSpawn() {
		for (double origin : new double[] {0, 5_000, 2_000_000}) {
			WindModel wind = new WindModel();
			float last = 0;
			float roughest = 0;
			for (int t = 0; t < 12_000; t++) {
				double x = origin + t * 0.2; // walking
				wind.tick(t / 2000 % 2 == 0 ? 0.3f : 0.9f, x, -origin);
				float now = wind.at(x + 12, -origin - 7);
				if (t > 0) {
					roughest = Math.max(roughest, Math.abs(now - last));
				}
				last = now;
				assertTrue(now >= 0 && now < 2);
			}
			assertTrue(roughest < 0.12, "gust jumps by " + roughest + " in one tick at " + origin);
		}
	}

	@Test
	void gustsTravelDownwind() {
		WindModel wind = new WindModel();
		for (int t = 0; t < 2000; t++) {
			wind.tick(0.6f, 0, 0);
		}
		// Correlate a place upwind with one 20 blocks downwind: the best match must lag behind.
		int n = 1200;
		float[] up = new float[n];
		float[] down = new float[n];
		for (int t = 0; t < n; t++) {
			wind.tick(0.6f, 0, 0);
			up[t] = wind.at(-10 * wind.directionX(), -10 * wind.directionZ());
			down[t] = wind.at(10 * wind.directionX(), 10 * wind.directionZ());
		}
		int bestLag = 0;
		double best = Double.MAX_VALUE;
		for (int lag = -80; lag <= 80; lag++) {
			double error = 0;
			for (int t = 100; t < n - 100; t++) {
				double d = up[t] - down[t + lag];
				error += d * d;
			}
			if (error < best) {
				best = error;
				bestLag = lag;
			}
		}
		assertTrue(bestLag > 15 && bestLag < 70, "lag " + bestLag + " ticks");
	}

	@Test
	void activityCurvesInterpolateAndWrap() {
		float[] owl = {19.5f, 0, 21, 1, 4, 1, 5.5f, 0};
		assertEquals(0, Surroundings.curve(12, owl), 1e-6);
		assertEquals(0.5, Surroundings.curve(20.25f, owl), 1e-5);
		assertEquals(1, Surroundings.curve(0.5f, owl), 1e-6);
		assertEquals(1, Surroundings.curve(23.9f, owl), 1e-6);
		assertEquals(0.5, Surroundings.curve(4.75f, owl), 1e-5);
	}
}
