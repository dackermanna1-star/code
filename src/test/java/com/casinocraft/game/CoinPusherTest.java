package com.casinocraft.game;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.casinocraft.game.pusher.BodyKind;
import com.casinocraft.game.pusher.PusherBody;
import com.casinocraft.game.pusher.PusherPhysics;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.SplittableRandom;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;

class CoinPusherTest {
	private static final class Counter implements PusherPhysics.Listener {
		private int collected;
		private int lost;

		@Override
		public void onCollected(PusherBody body) {
			this.collected++;
		}

		@Override
		public void onLost(PusherBody body) {
			this.lost++;
		}

		@Override
		public void onImpact(PusherBody body, double speed) {
		}
	}

	private static final class Game {
		private final SplittableRandom random;
		private final PusherPhysics physics;
		private final Counter counter = new Counter();
		private final int initial;
		private int dropped;

		Game(long seed) {
			this.random = new SplittableRandom(seed);
			this.physics = new PusherPhysics(this.random.split());
			this.physics.fillInitial();
			this.initial = this.physics.bodies().size();
		}

		void run(int ticks) {
			for (int i = 0; i < ticks; i++) {
				this.physics.tick(this.counter);
			}
		}

		void play(int coins, int interval) {
			for (int i = 0; i < coins; i++) {
				this.physics.drop(BodyKind.COIN, (this.random.nextDouble() * 2 - 1) * PusherPhysics.AIM_LIMIT);
				this.dropped++;
				this.run(interval);
			}
		}
	}

	@Test
	void coinsNeverAppearOrVanish() {
		Game game = new Game(1);
		game.play(600, 8);
		assertEquals(game.initial + game.dropped, game.physics.bodies().size() + game.counter.collected + game.counter.lost);
	}

	/** Placing a machine and waiting, or breaking and replacing it, must not pay anything. */
	@Test
	void freshMachineGivesNothingAway() {
		for (long seed = 0; seed < 8; seed++) {
			Game game = new Game(seed);
			game.run(PusherPhysics.SHELF_PERIOD * 12);
			assertEquals(0, game.counter.collected, "seed " + seed);
		}
	}

	/** Moving on to a fresh machine after a few coins must not beat the house either. */
	@Test
	void shortVisitsToFreshMachinesDoNotPayOff() {
		for (int coins : new int[] {1, 5, 20, 60}) {
			double returned = LongStream.range(0, 24).parallel().mapToDouble(seed -> {
				Game game = new Game(seed);
				game.play(coins, 12);
				game.run(PusherPhysics.SHELF_PERIOD * 2);
				return (double) game.counter.collected / coins;
			}).average().orElseThrow();
			assertTrue(returned < 0.95, coins + " coins returned " + returned);
		}
	}

	/** The house has to win in the long run, but players should get most of their coins back. */
	@Test
	void returnsMostButNotAllCoins() {
		double returned = LongStream.range(0, 6).parallel().mapToDouble(seed -> {
			Game game = new Game(seed);
			game.play(1500, 8);
			return (double) game.counter.collected / game.dropped;
		}).average().orElseThrow();
		assertTrue(returned > 0.65 && returned < 0.93, "returned " + returned);
	}

	@Test
	void bodiesStayInsideTheMachineAndRestInSaneStacks() {
		Game game = new Game(3);
		for (BodyKind kind : BodyKind.values()) {
			game.physics.drop(kind, 0.2);
			game.run(20);
		}
		game.play(500, 6);
		game.run(200);
		Set<Integer> ids = new HashSet<>();
		for (PusherBody body : game.physics.bodies()) {
			assertTrue(ids.add(body.id), "duplicate id");
			assertTrue(body.z > 0 && body.z < PusherPhysics.LIP_Z + 0.25, "z " + body.z);
			assertTrue(Math.abs(body.x) < PusherPhysics.HALF_WIDTH + 0.15, "x " + body.x);
			assertTrue(body.y > PusherPhysics.TRAY_DEPTH && body.y < 0.4, "y " + body.y);
		}
	}

	@Test
	void loadedPlayfieldContinuesWithFreshIds() {
		PusherPhysics physics = new PusherPhysics(new SplittableRandom(5));
		physics.load(PusherPhysics.SHELF_PERIOD + 3, List.of(new PusherBody(0, BodyKind.COIN, 0, 0, 1), new PusherBody(0xFFFF, BodyKind.DIAMOND, 0.3, 0, 1)));
		assertEquals(3, physics.phase());
		// The counter wraps around and has to skip the coin that already uses id 0.
		assertEquals(1, physics.drop(BodyKind.COIN, 0).id);
		assertEquals(2, physics.drop(BodyKind.COIN, 0).id);
	}
}
