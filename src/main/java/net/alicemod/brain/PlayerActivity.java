package net.alicemod.brain;

import java.util.EnumMap;
import java.util.Map;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Notices what a player has been doing from the actions that reach the server. Every activity is a
 * value that rises with each action and halves about once a minute.
 */
public final class PlayerActivity {
	private static final double DECAY_PER_SECOND = Math.pow(0.5, 1.0 / 60.0);

	private final Map<Activity, Double> strength = new EnumMap<>(Activity.class);
	private final Map<Activity, Integer> total = new EnumMap<>(Activity.class);
	private String lastItemCrafted = "";
	private String lastKilled = "";
	private @Nullable Vec3 lastPosition;
	private int stillFor;
	private double speed;

	public void record(Activity activity, double amount) {
		this.strength.merge(activity, amount, Double::sum);
		this.total.merge(activity, 1, Integer::sum);
	}

	/** Called once per second. */
	public void second(Vec3 position) {
		this.strength.replaceAll((activity, value) -> value * DECAY_PER_SECOND);
		double moved = this.lastPosition == null ? 0.0 : position.distanceTo(this.lastPosition);
		this.lastPosition = position;
		if (moved < 0.4) {
			this.stillFor++;
		} else {
			this.stillFor = 0;
		}
		this.speed = moved > 60.0 ? 0.0 : moved;
		if (this.speed > 2.5) {
			this.record(Activity.EXPLORING, 0.22);
		}
	}

	public double strength(Activity activity) {
		return this.strength.getOrDefault(activity, 0.0);
	}

	public int total(Activity activity) {
		return this.total.getOrDefault(activity, 0);
	}

	/** The main activity at the moment, or null if the player is not doing much. */
	public @Nullable Activity current() {
		Activity best = null;
		double bestValue = 5.0;
		for (Map.Entry<Activity, Double> entry : this.strength.entrySet()) {
			if (entry.getValue() > bestValue) {
				bestValue = entry.getValue();
				best = entry.getKey();
			}
		}
		return best;
	}

	/** Seconds the player has stood still. */
	public int stillFor() {
		return this.stillFor;
	}

	/** Blocks per second. */
	public double speed() {
		return this.speed;
	}

	public void setLastCrafted(String item) {
		this.lastItemCrafted = item;
	}

	public String lastCrafted() {
		return this.lastItemCrafted;
	}

	public void setLastKilled(String mob) {
		this.lastKilled = mob;
	}

	public String lastKilled() {
		return this.lastKilled;
	}
}
