package com.casinocraft.game.pusher;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.random.RandomGenerator;

/**
 * Physics of a two-level coin pusher.
 *
 * <p>Bodies are flat discs stacked in layers. That restriction is what makes the machine cheap enough to simulate for
 * every player on a server, while still behaving like the real thing: the shelf carries coins by friction, the back wall
 * scrapes them off when the shelf retracts, its front face shoves the lower deck, and overlapping coins tip over edges
 * once their centre of mass is no longer supported. Whatever falls off the front lip is won; the side gutters are the
 * house edge. Nothing here is scripted, the odds are a result of the geometry.
 *
 * <p>All distances are in blocks and all speeds in blocks per tick.
 */
public final class PusherPhysics {
	/** Half of the width between the side walls. */
	public static final double HALF_WIDTH = 0.75;
	/** Distance from the back wall to the front lip. */
	public static final double LIP_Z = 1.25;
	/** The side walls end here, leaving the gutters open. */
	public static final double GUTTER_START_Z = 0.90;
	public static final double SHELF_HEIGHT = 0.10;
	public static final double SHELF_MIN_Z = 0.36;
	public static final double SHELF_TRAVEL = 0.30;
	/** Duration of one forward and backward stroke. */
	public static final int SHELF_PERIOD = 90;
	public static final double CHUTE_HEIGHT = 0.70;
	/** Furthest the coin chute can slide from the centre. */
	public static final double AIM_LIMIT = 0.60;
	/** Depth at which bodies are removed and scored. */
	public static final double TRAY_DEPTH = -0.32;

	static final int MAX_SUPPORTS = 8;
	private static final int MAX_ID = 0xFFFF;
	private static final double GRAVITY = 0.0245;
	private static final double TERMINAL_SPEED = 0.16;
	private static final int SOLVER_ITERATIONS = 8;
	/** Vertical slack within which two bodies still count as resting on each other. */
	private static final double CONTACT_SLOP = 0.012;
	/** Fraction of the combined radii below which one disc is considered to lie on top of another. */
	private static final double OVERLAP_FRACTION = 0.95;
	private static final double SLIDE_SPEED = 0.011;
	private static final double[] PEG_HEIGHTS = {0.58, 0.48, 0.38, 0.28};

	private final RandomGenerator random;
	private final List<PusherBody> bodies = new ArrayList<>();
	private final List<PusherBody> view = Collections.unmodifiableList(this.bodies);
	private PusherBody[] pairs = new PusherBody[1024];
	private int pairCount;
	private int nextId;
	private int phase;

	/** Receives everything the outside world needs to know about a tick. */
	public interface Listener {
		/** A body dropped over the front lip and reached the tray. */
		void onCollected(PusherBody body);

		/** A body was lost in a side gutter. */
		void onLost(PusherBody body);

		/** A body landed at the given speed. */
		void onImpact(PusherBody body, double speed);

		Listener NONE = new Listener() {
			@Override
			public void onCollected(PusherBody body) {
			}

			@Override
			public void onLost(PusherBody body) {
			}

			@Override
			public void onImpact(PusherBody body, double speed) {
			}
		};
	}

	public PusherPhysics(RandomGenerator random) {
		this.random = random;
	}

	public List<PusherBody> bodies() {
		return this.view;
	}

	public int phase() {
		return this.phase;
	}

	/** Position of the shelf's front edge for a (possibly fractional) phase. */
	public static double shelfFront(double phase) {
		return SHELF_MIN_Z + SHELF_TRAVEL * 0.5 * (1 - Math.cos(phase * 2 * Math.PI / SHELF_PERIOD));
	}

	public double shelfFront() {
		return shelfFront(this.phase);
	}

	/** Restores a saved playfield. */
	public void load(int phase, List<PusherBody> saved) {
		this.phase = Math.floorMod(phase, SHELF_PERIOD);
		this.bodies.clear();
		this.bodies.addAll(saved);
		this.nextId = 0;
		for (PusherBody body : saved) {
			this.nextId = Math.max(this.nextId, body.id + 1);
		}
		this.nextId &= MAX_ID;
	}

	/** Drops a body through the chute. */
	public PusherBody drop(BodyKind kind, double aim) {
		double limit = HALF_WIDTH - kind.radius;
		double x = Math.clamp(aim + (this.random.nextDouble() - 0.5) * 0.02, -limit, limit);
		PusherBody body = this.add(kind, x, CHUTE_HEIGHT, 0.15 + this.random.nextDouble() * 0.05);
		body.velocityX = (this.random.nextDouble() - 0.5) * 0.004;
		return body;
	}

	private PusherBody add(BodyKind kind, double x, double y, double z) {
		// Ids travel as unsigned shorts. After wrapping around, some may still belong to coins that never moved.
		while (this.isIdTaken(this.nextId)) {
			this.nextId = this.nextId + 1 & MAX_ID;
		}
		PusherBody body = new PusherBody(this.nextId, kind, x, y, z);
		this.nextId = this.nextId + 1 & MAX_ID;
		this.bodies.add(body);
		return body;
	}

	private boolean isIdTaken(int id) {
		for (PusherBody body : this.bodies) {
			if (body.id == id) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Lays out the coins of a brand-new machine: a loosely packed shelf and lower deck. Coins close to the edge fall
	 * before the first player arrives, so placing a fresh machine never hands out free money.
	 */
	public void fillInitial() {
		this.bodies.clear();
		this.phase = 0;
		double radius = BodyKind.COIN.radius;
		double shelf = this.shelfFront();
		this.fillArea(radius, shelf - 0.03, SHELF_HEIGHT, 0.95);
		this.fillArea(shelf + radius, 1.17, 0, 0.93);
		this.fillArea(shelf + radius * 1.6, 1.0, BodyKind.COIN.thickness, 0.42);
		this.settle();
	}

	/** Pushes until nothing falls any more. */
	private void settle() {
		int before;
		do {
			before = this.bodies.size();
			for (int i = 0; i < SHELF_PERIOD; i++) {
				this.tick(Listener.NONE);
			}
		} while (this.bodies.size() < before);
	}

	private void fillArea(double fromZ, double toZ, double y, double density) {
		double spacing = BodyKind.COIN.radius * 2.03;
		double rowSpacing = spacing * 0.875;
		double limit = HALF_WIDTH - BodyKind.COIN.radius;
		int row = 0;
		for (double z = fromZ; z <= toZ; z += rowSpacing, row++) {
			for (double x = -limit + (row % 2) * spacing / 2; x <= limit; x += spacing) {
				if (this.random.nextDouble() < density) {
					double jitter = (this.random.nextDouble() - 0.5) * 0.008;
					this.add(BodyKind.COIN, Math.clamp(x + jitter, -limit, limit), y, z + jitter);
				}
			}
		}
	}

	/** Advances the machine by one tick. */
	public void tick(Listener listener) {
		double previousShelf = this.shelfFront();
		this.phase = (this.phase + 1) % SHELF_PERIOD;
		double shelf = this.shelfFront();

		// Bottom-up order lets stacks inherit the motion of whatever carries them within the same tick. The list is almost
		// sorted from the previous tick, which is the best case for the merge sort behind List.sort.
		this.bodies.sort((a, b) -> Double.compare(a.y, b.y));
		this.carry(shelf - previousShelf);
		this.collectPairs();
		for (int iteration = 0; iteration < SOLVER_ITERATIONS; iteration++) {
			this.solvePairs();
			this.solveBounds(shelf);
		}

		for (int i = this.bodies.size() - 1; i >= 0; i--) {
			PusherBody body = this.bodies.get(i);
			body.pushX = body.x - body.startX;
			body.pushZ = body.z - body.startZ;
		}

		this.settle(shelf, listener);
		this.bodies.removeIf(body -> {
			if (body.y > TRAY_DEPTH) {
				return false;
			}
			if (body.z > LIP_Z) {
				listener.onCollected(body);
			} else {
				listener.onLost(body);
			}
			return true;
		});
	}

	/** Moves bodies with their support and advances everything that is airborne. */
	private void carry(double shelfMove) {
		for (PusherBody body : this.bodies) {
			body.carryX = 0;
			body.carryZ = 0;
			if (!body.resting) {
				body.x += body.velocityX;
				body.z += body.velocityZ;
			} else if (body.onShelf) {
				body.carryZ = shelfMove;
			} else if (body.supportCount > 0) {
				for (int i = 0; i < body.supportCount; i++) {
					PusherBody support = body.supports[i];
					body.carryX += support.carryX + support.pushX;
					body.carryZ += support.carryZ + support.pushZ;
				}
				body.carryX /= body.supportCount;
				body.carryZ /= body.supportCount;
			}
			body.x += body.carryX;
			body.z += body.carryZ;
			body.startX = body.x;
			body.startZ = body.z;
		}
	}

	/** Finds every pair close enough to interact this tick, using a sweep along z. */
	private void collectPairs() {
		this.pairCount = 0;
		PusherBody[] sorted = this.bodies.toArray(PusherBody[]::new);
		java.util.Arrays.sort(sorted, (a, b) -> Double.compare(a.z, b.z));
		for (int i = 0; i < sorted.length; i++) {
			PusherBody a = sorted[i];
			for (int j = i + 1; j < sorted.length; j++) {
				PusherBody b = sorted[j];
				if (b.z - a.z > BodyKind.MAX_RADIUS * 2.3) {
					break;
				}
				double reach = (a.kind.radius + b.kind.radius) * 1.15;
				if (Math.abs(a.x - b.x) < reach && b.z - a.z < reach) {
					if (this.pairCount + 2 > this.pairs.length) {
						this.pairs = java.util.Arrays.copyOf(this.pairs, this.pairs.length * 2);
					}
					this.pairs[this.pairCount++] = a;
					this.pairs[this.pairCount++] = b;
				}
			}
		}
	}

	private static boolean sameLayer(PusherBody a, PusherBody b) {
		return a.y < b.y + b.kind.thickness - CONTACT_SLOP && b.y < a.y + a.kind.thickness - CONTACT_SLOP;
	}

	/** Pushes overlapping discs of the same layer apart. */
	private void solvePairs() {
		for (int i = 0; i < this.pairCount; i += 2) {
			PusherBody a = this.pairs[i];
			PusherBody b = this.pairs[i + 1];
			if (a.isLeaving() || b.isLeaving() || !sameLayer(a, b)) {
				continue;
			}

			double dx = b.x - a.x;
			double dz = b.z - a.z;
			double reach = a.kind.radius + b.kind.radius;
			double distanceSquared = dx * dx + dz * dz;
			if (distanceSquared >= reach * reach) {
				continue;
			}

			double distance = Math.sqrt(distanceSquared);
			if (distance < 1.0E-6) {
				dx = 1;
				dz = 0;
				distance = 1;
			}
			double push = Math.min((reach - Math.sqrt(distanceSquared)) * 0.5, 0.02);
			dx = dx / distance * push;
			dz = dz / distance * push;
			a.x -= dx;
			a.z -= dz;
			b.x += dx;
			b.z += dz;
		}
	}

	/** Keeps bodies inside the walls and in front of the shelf. */
	private void solveBounds(double shelf) {
		for (PusherBody body : this.bodies) {
			double radius = body.kind.radius;
			if (body.isLeaving()) {
				if (body.z > LIP_Z) {
					body.z = Math.max(body.z, Math.min(body.z + 0.004, LIP_Z + radius));
				}
				continue;
			}

			if (body.z < radius) {
				body.z = radius;
			}
			if (body.z < GUTTER_START_Z) {
				double limit = HALF_WIDTH - radius;
				body.x = Math.clamp(body.x, -limit, limit);
			}
			if (body.y < SHELF_HEIGHT - CONTACT_SLOP && body.z < shelf + radius) {
				// Bodies tumbling off the edge are eased out instead of being teleported clear of the shelf.
				double push = shelf + radius - body.z;
				body.z += body.resting ? push : Math.min(push, 0.006);
			}
		}
	}

	/** Works out what every body rests on, then lets it fall, land, slide or tip accordingly. */
	private void settle(double shelf, Listener listener) {
		for (PusherBody body : this.bodies) {
			body.supportCount = 0;
		}

		for (int i = 0; i < this.pairCount; i += 2) {
			PusherBody a = this.pairs[i];
			PusherBody b = this.pairs[i + 1];
			if (a.isLeaving() || b.isLeaving()) {
				continue;
			}
			PusherBody lower = a.y <= b.y ? a : b;
			PusherBody upper = lower == a ? b : a;
			double top = lower.y + lower.kind.thickness;
			double dx = a.x - b.x;
			double dz = a.z - b.z;
			double reach = (a.kind.radius + b.kind.radius) * OVERLAP_FRACTION;
			// Fast bodies may pass a thin disc within one tick, so the slop grows with the fall speed.
			if (top <= upper.y + CONTACT_SLOP && top >= upper.y - upper.fallSpeed - GRAVITY - CONTACT_SLOP
				&& dx * dx + dz * dz < reach * reach && upper.supportCount < MAX_SUPPORTS) {
				upper.supports[upper.supportCount++] = lower;
			}
		}

		for (PusherBody body : this.bodies) {
			this.settleBody(body, shelf, listener);
		}
	}

	private void settleBody(PusherBody body, double shelf, Listener listener) {
		boolean overShelf = body.z <= shelf && body.y >= SHELF_HEIGHT - CONTACT_SLOP;
		boolean overDeck = body.z <= LIP_Z && Math.abs(body.x) <= HALF_WIDTH && !body.isLeaving();
		double floor = overShelf ? SHELF_HEIGHT : overDeck ? 0 : Double.NEGATIVE_INFINITY;

		double rest = floor;
		for (int i = 0; i < body.supportCount; i++) {
			PusherBody support = body.supports[i];
			rest = Math.max(rest, support.y + support.kind.thickness);
		}

		// Keep only the supports that actually carry the body.
		int count = 0;
		for (int i = 0; i < body.supportCount; i++) {
			PusherBody support = body.supports[i];
			if (support.y + support.kind.thickness >= rest - CONTACT_SLOP * 0.5) {
				body.supports[count++] = support;
			}
		}
		body.supportCount = rest > floor ? count : 0;
		body.onShelf = overShelf && body.supportCount == 0;

		double targetTiltX = 0;
		double targetTiltZ = 0;
		double height = body.y - rest;
		if (height > 1.0E-4) {
			this.fall(body, rest, listener);
			// Tumble over whichever edge the body just left.
			if (!body.resting && body.y < SHELF_HEIGHT + 0.03) {
				double lean = body.isLeaving() ? 1.3 : 0.5;
				if (Math.abs(body.x) > HALF_WIDTH && body.z <= LIP_Z) {
					targetTiltX = Math.copySign(lean, body.x);
				} else {
					targetTiltZ = lean;
				}
			}
		} else {
			body.y = Math.min(rest, body.y + 0.01);
			body.fallSpeed = 0;
			body.velocityX = 0;
			body.velocityZ = 0;
			body.resting = true;
			if (body.supportCount > 0 && !isBalanced(body, body.y - Math.max(floor, 0))) {
				double awayX = 0;
				double awayZ = 0;
				for (int i = 0; i < body.supportCount; i++) {
					awayX += body.x - body.supports[i].x;
					awayZ += body.z - body.supports[i].z;
				}
				double length = Math.sqrt(awayX * awayX + awayZ * awayZ);
				if (length > 1.0E-6) {
					awayX /= length;
					awayZ /= length;
					body.x += awayX * SLIDE_SPEED;
					body.z += awayZ * SLIDE_SPEED;
					double lean = 1.6 * body.kind.thickness / body.kind.radius;
					targetTiltX = awayX * lean;
					targetTiltZ = awayZ * lean;
				}
			}
		}

		body.tiltX += (targetTiltX - body.tiltX) * 0.3;
		body.tiltZ += (targetTiltZ - body.tiltZ) * 0.3;
	}

	private void fall(PusherBody body, double rest, Listener listener) {
		double previousY = body.y;
		body.resting = false;
		body.fallSpeed = Math.min(body.fallSpeed + GRAVITY, TERMINAL_SPEED);
		body.y -= body.fallSpeed;

		// Pegs on the back board scatter falling coins sideways.
		for (double peg : PEG_HEIGHTS) {
			if (previousY > peg && body.y <= peg) {
				body.velocityX = body.velocityX * 0.3 + (this.random.nextDouble() - 0.5) * 0.028;
				body.fallSpeed *= 0.55;
			}
		}

		if (body.y <= rest) {
			body.y = rest;
			if (body.fallSpeed > 0.03) {
				listener.onImpact(body, body.fallSpeed);
			}
			body.fallSpeed = 0;
			body.velocityX = 0;
			body.velocityZ = 0;
			body.resting = true;
		}
	}

	/**
	 * Whether the centre of mass lies above a supporting disc or between several of them. Tall free-standing stacks wobble
	 * apart: the higher the pile, the more precisely the next coin has to be centred.
	 */
	private static boolean isBalanced(PusherBody body, double stackHeight) {
		double precision = Math.max(0.92 - Math.max(stackHeight - 0.03, 0) * 9, 0);
		for (int i = 0; i < body.supportCount; i++) {
			PusherBody support = body.supports[i];
			double dx = support.x - body.x;
			double dz = support.z - body.z;
			double radius = support.kind.radius * precision;
			if (dx * dx + dz * dz < radius * radius) {
				return true;
			}
		}

		// The supports surround the centre when no line through it leaves all of them on one side.
		for (int i = 0; i < body.supportCount; i++) {
			double ix = body.supports[i].x - body.x;
			double iz = body.supports[i].z - body.z;
			boolean left = false;
			boolean right = false;
			for (int j = 0; j < body.supportCount; j++) {
				double cross = ix * (body.supports[j].z - body.z) - iz * (body.supports[j].x - body.x);
				left |= cross > 1.0E-5;
				right |= cross < -1.0E-5;
			}
			if (!left || !right) {
				// Two supports on exactly opposite sides also balance the body.
				if (body.supportCount == 2) {
					double dot = ix * (body.supports[1 - i].x - body.x) + iz * (body.supports[1 - i].z - body.z);
					double lengths = Math.hypot(ix, iz)
						* Math.hypot(body.supports[1 - i].x - body.x, body.supports[1 - i].z - body.z);
					return dot < -0.9 * lengths;
				}
				return false;
			}
		}
		return true;
	}
}
