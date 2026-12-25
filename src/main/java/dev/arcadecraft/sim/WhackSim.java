package dev.arcadecraft.sim;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/**
 * Whack-a-mole rules. Coordinates are model pixels in the machine's own space (x right, y up,
 * z towards the player); the playfield is 32 pixels wide.
 */
public final class WhackSim extends ArcadeSim {
	public static final float[] HOLE_X = {8, 16, 24, 4, 12, 20, 28};
	public static final float[] HOLE_Z = {7, 7, 7, 12.2F, 12.2F, 12.2F, 12.2F};
	public static final int HOLES = HOLE_X.length;

	public static final float FIELD_MIN_X = 1;
	public static final float FIELD_MAX_X = 31;
	public static final float FIELD_MIN_Z = 4.5F;
	public static final float FIELD_MAX_Z = 15.5F;

	public static final int COUNTDOWN_FRAMES = 3 * 60;
	public static final int PLAY_FRAMES = 60 * 60;
	private static final int OUTRO_FRAMES = 90;
	private static final int FRAMES_PER_LEVEL = 6 * 60;

	private static final int SWING_FRAMES = 15;
	private static final int IMPACT_FRAME = 5;
	private static final int STUN_FRAMES = 45;
	private static final float HIT_RADIUS = 3.3F;
	private static final float HITTABLE_HEIGHT = 0.3F;
	private static final int RISE_FRAMES = 8;
	private static final int BONK_FRAMES = 16;
	private static final int MAX_MULTIPLIER = 5;
	private static final int HITS_PER_MULTIPLIER = 4;

	public enum MoleType {
		NORMAL, GOLD, HELMET, CREEPER
	}

	private final ArcadeRandom random;
	private final Difficulty difficulty;
	private final List<Mole> moles = new ArrayList<>();
	private float cursorX = 16;
	private float cursorZ = 10;
	private int swing;
	private int stun;
	private int streak;
	private int bestStreak;
	private int spawnTimer = 20;
	private int hits;
	private int swings;

	public WhackSim(long seed, Difficulty difficulty) {
		this.random = new ArcadeRandom(seed);
		this.difficulty = difficulty;
	}

	@Override
	protected void update(int input, int pressed) {
		cursorX = FIELD_MIN_X + SimInput.axisX(input) * (FIELD_MAX_X - FIELD_MIN_X);
		cursorZ = FIELD_MIN_Z + SimInput.axisY(input) * (FIELD_MAX_Z - FIELD_MIN_Z);
		int frame = frame();
		if (frame < COUNTDOWN_FRAMES) {
			if (frame % 60 == 0) {
				emit(Cue.COUNTDOWN, 0, 0, 0, 3 - frame / 60);
			}
			swingMallet(pressed);
			return;
		}
		int elapsed = frame - COUNTDOWN_FRAMES;
		if (elapsed == 0) {
			emit(Cue.COUNTDOWN, 0, 0, 0, 0);
		}
		if (elapsed == PLAY_FRAMES) {
			emit(Cue.TIME_UP);
			for (Mole mole : moles) {
				mole.retreat();
			}
		}
		if (elapsed >= PLAY_FRAMES + OUTRO_FRAMES) {
			finish();
			return;
		}
		if (elapsed < PLAY_FRAMES) {
			spawnMoles();
		}
		swingMallet(elapsed < PLAY_FRAMES ? pressed : 0);
		for (Iterator<Mole> it = moles.iterator(); it.hasNext(); ) {
			Mole mole = it.next();
			if (mole.tick()) {
				it.remove();
			}
		}
	}

	private void spawnMoles() {
		int level = level();
		if (--spawnTimer > 0) {
			return;
		}
		int limit = Math.min(4, 1 + level / 2);
		if (moles.size() >= limit) {
			spawnTimer = 6;
			return;
		}
		spawnTimer = Math.max(14, Math.round((58 - 4 * level + random.nextInt(18)) / difficulty.speed()));
		int hole = random.nextInt(HOLES);
		for (int tries = 0; tries < HOLES && isOccupied(hole); tries++) {
			hole = (hole + 1) % HOLES;
		}
		float roll = random.nextFloat();
		float creeper = level < 2 ? 0 : Math.min(0.2F, 0.08F + 0.012F * level) * difficulty.speed();
		float helmet = level < 3 ? 0 : 0.14F;
		MoleType type = roll < 0.07F ? MoleType.GOLD
				: roll < 0.07F + creeper ? MoleType.CREEPER
				: roll < 0.07F + creeper + helmet ? MoleType.HELMET : MoleType.NORMAL;
		float hold = Math.max(20, 72 - 5.0F * level) / difficulty.speed();
		if (type == MoleType.GOLD) {
			hold *= 0.65F;
		} else if (type == MoleType.HELMET) {
			hold *= 1.4F;
		}
		moles.add(new Mole(hole, type, Math.round(hold)));
		emit(Cue.MOLE_POP, HOLE_X[hole], 0, HOLE_Z[hole], type.ordinal());
	}

	private boolean isOccupied(int hole) {
		for (Mole mole : moles) {
			if (mole.hole == hole) {
				return true;
			}
		}
		return false;
	}

	private void swingMallet(int pressed) {
		if (stun > 0) {
			stun--;
		}
		if (swing > 0) {
			if (++swing > SWING_FRAMES) {
				swing = 0;
			} else if (swing == IMPACT_FRAME) {
				impact();
			}
			return;
		}
		if ((pressed & SimInput.A) != 0 && stun == 0) {
			swing = 1;
			emit(Cue.MALLET_SWING, cursorX, 0, cursorZ, 0);
		}
	}

	private void impact() {
		swings++;
		Mole target = null;
		float best = HIT_RADIUS * HIT_RADIUS;
		for (Mole mole : moles) {
			if (mole.bonk == 0 && mole.height() >= HITTABLE_HEIGHT) {
				float dx = HOLE_X[mole.hole] - cursorX;
				float dz = HOLE_Z[mole.hole] - cursorZ;
				float distance = dx * dx + dz * dz;
				if (distance < best) {
					best = distance;
					target = mole;
				}
			}
		}
		if (target == null) {
			if (frame() >= COUNTDOWN_FRAMES) {
				streak = 0;
			}
			emit(Cue.MALLET_MISS, cursorX, 0, cursorZ, 0);
			return;
		}
		float x = HOLE_X[target.hole];
		float z = HOLE_Z[target.hole];
		switch (target.type) {
			case CREEPER -> {
				target.bonk = 1;
				streak = 0;
				stun = STUN_FRAMES;
				addScore(-30);
				emit(Cue.MOLE_BOMB, x, 4, z, -30);
			}
			case HELMET -> {
				if (target.armored) {
					target.armored = false;
					target.age = RISE_FRAMES;
					int points = 5 * multiplier();
					addScore(points);
					emit(Cue.MOLE_CLANG, x, 4, z, points);
				} else {
					bonk(target, 25, Cue.MOLE_HIT, x, z);
				}
			}
			case GOLD -> bonk(target, 50, Cue.MOLE_GOLD, x, z);
			case NORMAL -> bonk(target, 10, Cue.MOLE_HIT, x, z);
		}
	}

	private void bonk(Mole mole, int base, Cue cue, float x, float z) {
		mole.bonk = 1;
		int points = base * multiplier();
		hits++;
		streak++;
		bestStreak = Math.max(bestStreak, streak);
		addScore(points);
		emit(cue, x, 4, z, points);
	}

	/** Difficulty ramps from 1 to 10 over the round. */
	public int level() {
		return Math.clamp(1 + (frame() - COUNTDOWN_FRAMES) / FRAMES_PER_LEVEL, 1, 10);
	}

	public int multiplier() {
		return Math.min(MAX_MULTIPLIER, 1 + streak / HITS_PER_MULTIPLIER);
	}

	public int streak() {
		return streak;
	}

	public int bestStreak() {
		return bestStreak;
	}

	public int hits() {
		return hits;
	}

	public int swings() {
		return swings;
	}

	/** Seconds left on the clock, rounded up. */
	public int secondsLeft() {
		int left = COUNTDOWN_FRAMES + PLAY_FRAMES - Math.max(frame(), COUNTDOWN_FRAMES);
		return Math.max(0, (left + 59) / 60);
	}

	public boolean countingDown() {
		return frame() < COUNTDOWN_FRAMES;
	}

	public float cursorX() {
		return cursorX;
	}

	public float cursorZ() {
		return cursorZ;
	}

	public boolean stunned() {
		return stun > 0;
	}

	/** Mallet pitch in {@code [0, 1]}: 0 raised, 1 flat on the playfield. */
	public float swingAmount() {
		if (swing == 0) {
			return 0;
		}
		if (swing <= IMPACT_FRAME) {
			float t = swing / (float) IMPACT_FRAME;
			return t * t;
		}
		float t = (swing - IMPACT_FRAME) / (float) (SWING_FRAMES - IMPACT_FRAME);
		return 1 - t * t * (3 - 2 * t);
	}

	public List<Mole> moles() {
		return moles;
	}

	/** A mole currently out of (or on its way back into) its hole. */
	public static final class Mole {
		private final int hole;
		private final MoleType type;
		private final int hold;
		private boolean armored;
		private int age;
		private int bonk;

		private Mole(int hole, MoleType type, int hold) {
			this.hole = hole;
			this.type = type;
			this.hold = hold;
			this.armored = type == MoleType.HELMET;
		}

		private boolean tick() {
			if (bonk > 0) {
				return ++bonk > BONK_FRAMES;
			}
			return ++age > hold + RISE_FRAMES * 2;
		}

		private void retreat() {
			age = Math.max(age, hold + RISE_FRAMES);
		}

		public int hole() {
			return hole;
		}

		public MoleType type() {
			return type;
		}

		public boolean armored() {
			return armored;
		}

		public boolean bonked() {
			return bonk > 0;
		}

		/** How far the mole stands out of its hole, 0 to 1. */
		public float height() {
			if (bonk > 0) {
				return Math.max(0, 1 - bonk / (float) BONK_FRAMES);
			}
			if (age < RISE_FRAMES) {
				float t = age / (float) RISE_FRAMES;
				return t * (2 - t);
			}
			if (age > hold + RISE_FRAMES) {
				return Math.max(0, 1 - (age - hold - RISE_FRAMES) / (float) RISE_FRAMES);
			}
			return 1;
		}

		/** Vertical squash after being hit, 1 when untouched. */
		public float squash() {
			return bonk == 0 ? 1 : Math.max(0.35F, 1 - bonk * 0.16F);
		}
	}
}
