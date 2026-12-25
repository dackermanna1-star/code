package dev.arcadecraft.sim;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/**
 * The pile of prizes inside a claw machine, simulated as soft spheres with position-based dynamics.
 * Coordinates are model pixels in machine space. The front-left corner is an open chute.
 */
public final class PrizePit {
	public static final float RADIUS = 1.95F;
	public static final int CAPACITY = 14;
	public static final float MIN = 1.5F;
	public static final float MAX = 14.5F;
	public static final float FLOOR = 14;
	/** Chute occupies x below and z above these planes. */
	public static final float CHUTE_X = 6.7F;
	public static final float CHUTE_Z = 9.3F;
	public static final float CHUTE_WALL_TOP = 18.5F;
	private static final float CHUTE_EXIT = 6;

	private static final float GRAVITY = 0.030F;
	private static final int ITERATIONS = 4;
	private static final float SLEEP_SPEED = 0.012F;
	private static final int SLEEP_FRAMES = 25;
	private static final int MAX_SETTLE_FRAMES = 900;

	private final List<Prize> prizes = new ArrayList<>();
	private int quietFrames;
	private boolean asleep = true;

	public List<Prize> prizes() {
		return prizes;
	}

	public boolean isAsleep() {
		return asleep;
	}

	public void wake() {
		asleep = false;
		quietFrames = 0;
	}

	/** Deep copy; both pits evolve identically from here. */
	public PrizePit copy() {
		PrizePit copy = new PrizePit();
		for (Prize prize : prizes) {
			copy.prizes.add(prize.copy());
		}
		copy.asleep = asleep;
		return copy;
	}

	/** Replaces the contents with copies of another pit's prizes. */
	public void setFrom(PrizePit other) {
		prizes.clear();
		for (Prize prize : other.prizes) {
			prizes.add(prize.copy());
		}
		asleep = other.asleep;
		quietFrames = 0;
	}

	/** Drops a prize in from above the pit. */
	public Prize drop(int slot, ArcadeRandom random) {
		float x;
		float z;
		do {
			x = random.range(MIN + RADIUS, MAX - RADIUS);
			z = random.range(MIN + RADIUS, MAX - RADIUS);
		} while (x < CHUTE_X + RADIUS && z > CHUTE_Z - RADIUS);
		float y = 22;
		for (Prize prize : prizes) {
			float dx = prize.x - x;
			float dz = prize.z - z;
			if (dx * dx + dz * dz < 4 * RADIUS * RADIUS) {
				y = Math.max(y, prize.y + 2 * RADIUS);
			}
		}
		Prize prize = new Prize(slot, x, y, z, random.range(-0.5F, 0.5F), random.range(0, 6.28F), random.range(-0.5F, 0.5F));
		prizes.add(prize);
		wake();
		return prize;
	}

	public void add(Prize prize) {
		prizes.add(prize);
	}

	public boolean removeSlot(int slot) {
		boolean removed = prizes.removeIf(prize -> prize.slot == slot);
		if (removed) {
			wake();
		}
		return removed;
	}

	/** Runs physics until the pile rests. Returns slots that rolled into the chute. */
	public List<Integer> settle() {
		List<Integer> won = new ArrayList<>();
		for (int i = 0; i < MAX_SETTLE_FRAMES && !asleep; i++) {
			won.addAll(step(null));
		}
		asleep = true;
		return won;
	}

	/**
	 * Advances one frame.
	 *
	 * @param held prize carried by the claw; it pushes others but is not moved itself
	 * @return slots of prizes that dropped out through the chute this frame
	 */
	public List<Integer> step(Prize held) {
		if (asleep) {
			return List.of();
		}
		for (Prize prize : prizes) {
			prize.px = prize.x;
			prize.py = prize.y;
			prize.pz = prize.z;
			if (prize != held) {
				prize.vy -= GRAVITY;
				prize.x += prize.vx;
				prize.y += prize.vy;
				prize.z += prize.vz;
			}
			prize.grounded = false;
		}
		for (int i = 0; i < ITERATIONS; i++) {
			for (int a = 0; a < prizes.size(); a++) {
				for (int b = a + 1; b < prizes.size(); b++) {
					separate(prizes.get(a), prizes.get(b), held);
				}
			}
			for (Prize prize : prizes) {
				if (prize != held) {
					confine(prize);
				}
			}
		}
		boolean quiet = true;
		List<Integer> won = null;
		for (Iterator<Prize> it = prizes.iterator(); it.hasNext(); ) {
			Prize prize = it.next();
			float damping = prize.grounded ? 0.86F : 0.995F;
			prize.vx = (prize.x - prize.px) * damping;
			prize.vy = (prize.y - prize.py) * (prize.grounded ? 0.90F : 0.995F);
			prize.vz = (prize.z - prize.pz) * damping;
			if (prize == held) {
				continue;
			}
			if (prize.grounded) {
				prize.pitch += prize.vz / RADIUS;
				prize.roll -= prize.vx / RADIUS;
			}
			if (Math.abs(prize.vx) + Math.abs(prize.vy) + Math.abs(prize.vz) > SLEEP_SPEED) {
				quiet = false;
			}
			if (prize.y < CHUTE_EXIT) {
				if (won == null) {
					won = new ArrayList<>(1);
				}
				won.add(prize.slot);
				it.remove();
			}
		}
		quietFrames = quiet ? quietFrames + 1 : 0;
		if (quietFrames >= SLEEP_FRAMES && held == null) {
			asleep = true;
			for (Prize prize : prizes) {
				prize.vx = prize.vy = prize.vz = 0;
			}
		}
		return won == null ? List.of() : won;
	}

	private static void separate(Prize a, Prize b, Prize held) {
		float dx = b.x - a.x;
		float dy = b.y - a.y;
		float dz = b.z - a.z;
		float distance = dx * dx + dy * dy + dz * dz;
		float reach = RADIUS * 2;
		if (distance >= reach * reach) {
			return;
		}
		if (distance < 1.0E-4F) {
			dy = 0.01F;
			distance = 1.0E-4F;
		}
		distance = (float) Math.sqrt(distance);
		float push = (reach - distance) / distance * 0.9F;
		float shareA = a == held ? 0 : b == held ? 1 : 0.5F;
		a.x -= dx * push * shareA;
		a.y -= dy * push * shareA;
		a.z -= dz * push * shareA;
		b.x += dx * push * (1 - shareA);
		b.y += dy * push * (1 - shareA);
		b.z += dz * push * (1 - shareA);
		if (dy > 0) {
			b.grounded = true;
		} else {
			a.grounded = true;
		}
	}

	private static void confine(Prize prize) {
		prize.x = Math.clamp(prize.x, MIN + RADIUS, MAX - RADIUS);
		prize.z = Math.clamp(prize.z, MIN + RADIUS, MAX - RADIUS);
		// The two glass plates around the chute.
		plate(prize, CHUTE_X, CHUTE_X, CHUTE_Z, MAX);
		plate(prize, MIN, CHUTE_X, CHUTE_Z, CHUTE_Z);
		boolean overChute = prize.x < CHUTE_X && prize.z > CHUTE_Z;
		if (!overChute && prize.y < FLOOR + RADIUS) {
			if (prize.y > FLOOR - 1) {
				prize.y = FLOOR + RADIUS;
				prize.grounded = true;
			}
		}
	}

	private static void plate(Prize prize, float minX, float maxX, float minZ, float maxZ) {
		float cx = Math.clamp(prize.x, minX, maxX);
		float cy = Math.clamp(prize.y, 0, CHUTE_WALL_TOP);
		float cz = Math.clamp(prize.z, minZ, maxZ);
		float dx = prize.x - cx;
		float dy = prize.y - cy;
		float dz = prize.z - cz;
		float distance = dx * dx + dy * dy + dz * dz;
		if (distance < RADIUS * RADIUS && distance > 1.0E-6F) {
			distance = (float) Math.sqrt(distance);
			float push = (RADIUS - distance) / distance;
			prize.x += dx * push;
			prize.y += dy * push;
			prize.z += dz * push;
		}
	}

	/** One prize; {@code slot} links it to the machine's stock inventory. */
	public static final class Prize {
		private final int slot;
		float x;
		float y;
		float z;
		float vx;
		float vy;
		float vz;
		private float px;
		private float py;
		private float pz;
		private float pitch;
		private float yaw;
		private float roll;
		private boolean grounded;

		public Prize(int slot, float x, float y, float z, float pitch, float yaw, float roll) {
			this.slot = slot;
			this.x = x;
			this.y = y;
			this.z = z;
			this.pitch = pitch;
			this.yaw = yaw;
			this.roll = roll;
		}

		public Prize copy() {
			return new Prize(slot, x, y, z, pitch, yaw, roll);
		}

		public int slot() {
			return slot;
		}

		public float x() {
			return x;
		}

		public float y() {
			return y;
		}

		public float z() {
			return z;
		}

		public float pitch() {
			return pitch;
		}

		public float yaw() {
			return yaw;
		}

		public float roll() {
			return roll;
		}
	}
}
