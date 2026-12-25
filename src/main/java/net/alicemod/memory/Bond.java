package net.alicemod.memory;

import java.util.EnumMap;
import java.util.Map;
import net.minecraft.nbt.CompoundTag;

/**
 * What Alice feels about one player, as three slow numbers from 0 to 100. Every way of earning
 * points has its own daily allowance, so repeating one friendly click gets nowhere: a bond grows
 * from time, variety and what the two of them go through together.
 */
public final class Bond {
	public enum Axis {
		TRUST, AFFECTION, FAMILIARITY
	}

	/** A kind of interaction and the most it can add per axis and in-game day. */
	public enum Source {
		COMPANY(4.0f), TALK(3.0f), SHARING(4.0f), GIFT(6.0f), DISCOVERY(5.0f), COMBAT(4.0f), PROTECTION(6.0f), CARE(3.0f), NEW_DAY(1.5f), PROMISE(2.0f);

		private final float dailyCap;

		Source(float dailyCap) {
			this.dailyCap = dailyCap;
		}
	}

	private float trust;
	private float affection;
	private float familiarity;
	private long day = Long.MIN_VALUE;
	private final Map<Source, float[]> today = new EnumMap<>(Source.class);

	/** Returns what was actually added after the daily allowance and diminishing returns. */
	public float gain(Source source, Axis axis, float amount, long currentDay) {
		if (amount <= 0.0f) {
			return 0.0f;
		}
		if (currentDay != this.day) {
			this.day = currentDay;
			this.today.clear();
		}
		float[] used = this.today.computeIfAbsent(source, s -> new float[Axis.values().length]);
		float room = source.dailyCap - used[axis.ordinal()];
		// Close to the top every step is harder to earn.
		float eased = amount * (1.0f - 0.6f * this.get(axis) / 100.0f);
		float added = Math.min(Math.max(room, 0.0f), eased);
		used[axis.ordinal()] += added;
		this.set(axis, this.get(axis) + added);
		return added;
	}

	/** Losses are not capped: trust is slow to build and quick to damage. */
	public void lose(Axis axis, float amount) {
		this.set(axis, this.get(axis) - Math.abs(amount));
	}

	public float get(Axis axis) {
		return switch (axis) {
			case TRUST -> this.trust;
			case AFFECTION -> this.affection;
			case FAMILIARITY -> this.familiarity;
		};
	}

	private void set(Axis axis, float value) {
		float clamped = Math.clamp(value, 0.0f, 100.0f);
		switch (axis) {
			case TRUST -> this.trust = clamped;
			case AFFECTION -> this.affection = clamped;
			case FAMILIARITY -> this.familiarity = clamped;
		}
	}

	public float score() {
		return this.trust * 0.36f + this.affection * 0.34f + this.familiarity * 0.3f;
	}

	/** Level for the current score. An existing level is only lost once the score falls well below it. */
	public RelationshipLevel level(RelationshipLevel current, int days, int sharedExperiences) {
		RelationshipLevel best = RelationshipLevel.STRANGER;
		for (RelationshipLevel level : RelationshipLevel.values()) {
			float needed = level.ordinal() <= current.ordinal() ? level.score * 0.75f : level.score;
			if (this.score() >= needed && days >= level.days && sharedExperiences >= level.sharedExperiences) {
				best = level;
			}
		}
		return best;
	}

	CompoundTag save() {
		CompoundTag tag = new CompoundTag();
		tag.putFloat("trust", this.trust);
		tag.putFloat("affection", this.affection);
		tag.putFloat("familiarity", this.familiarity);
		tag.putLong("day", this.day);
		CompoundTag used = new CompoundTag();
		this.today.forEach((source, values) -> {
			for (Axis axis : Axis.values()) {
				used.putFloat(source.name() + "." + axis.name(), values[axis.ordinal()]);
			}
		});
		tag.put("today", used);
		return tag;
	}

	static Bond load(CompoundTag tag) {
		Bond bond = new Bond();
		bond.trust = tag.getFloatOr("trust", 0.0f);
		bond.affection = tag.getFloatOr("affection", 0.0f);
		bond.familiarity = tag.getFloatOr("familiarity", 0.0f);
		bond.day = tag.getLongOr("day", Long.MIN_VALUE);
		CompoundTag used = tag.getCompoundOrEmpty("today");
		for (Source source : Source.values()) {
			float[] values = new float[Axis.values().length];
			boolean any = false;
			for (Axis axis : Axis.values()) {
				values[axis.ordinal()] = used.getFloatOr(source.name() + "." + axis.name(), 0.0f);
				any |= values[axis.ordinal()] > 0.0f;
			}
			if (any) {
				bond.today.put(source, values);
			}
		}
		return bond;
	}
}
