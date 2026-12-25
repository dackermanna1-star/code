package net.alicemod.dialogue;

import java.util.List;
import java.util.function.Predicate;
import net.alicemod.memory.PlayerMemory;
import net.minecraft.util.RandomSource;
import org.jspecify.annotations.Nullable;

/**
 * Chooses among the lines of a topic: only those that fit the situation, preferring the ones
 * written for exactly this situation, and holding back what this player heard recently. The
 * history is part of her saved memory, so she does not start repeating herself after a restart.
 */
public final class LinePicker {
	/** Ticks until a line that was said is as likely as before: three hours of play. */
	private static final double FULL_RECOVERY = 216000.0;
	/** Below this, a spontaneous remark is better left unsaid. */
	private static final double STALE = 0.12;

	private LinePicker() {
	}

	/** Always returns something if any line fits, repeating the oldest one if need be. */
	public static @Nullable Line pick(@Nullable Topic topic, Facts facts, PlayerMemory memory, long now, RandomSource random) {
		return pick(topic, facts, memory, now, random, false, line -> true);
	}

	/** Returns null rather than something she said not long ago. */
	public static @Nullable Line pickFresh(@Nullable Topic topic, Facts facts, PlayerMemory memory, long now, RandomSource random) {
		return pick(topic, facts, memory, now, random, true, line -> true);
	}

	public static @Nullable Line pick(
		@Nullable Topic topic, Facts facts, PlayerMemory memory, long now, RandomSource random, boolean freshOnly, Predicate<Line> filter
	) {
		if (topic == null) {
			return null;
		}
		List<Line> fitting = topic.lines().stream().filter(l -> l.isAvailable(facts) && filter.test(l)).toList();
		double total = 0.0;
		double[] weights = new double[fitting.size()];
		for (int i = 0; i < weights.length; i++) {
			Line line = fitting.get(i);
			double freshness = freshness(memory.lastSaid(line.id()), now, line.once());
			if (freshOnly && freshness < STALE) {
				freshness = 0.0;
			}
			weights[i] = line.weight() * Math.pow(1.8, Math.min(line.specificity(), 5)) * freshness;
			total += weights[i];
		}
		if (total <= 0.0) {
			if (freshOnly) {
				return null;
			}
			// Everything was said recently. The least recent one is the least bad choice.
			Line oldest = null;
			long oldestTime = Long.MAX_VALUE;
			for (Line line : fitting) {
				Long said = memory.lastSaid(line.id());
				if (!line.once() && said != null && said < oldestTime) {
					oldestTime = said;
					oldest = line;
				}
			}
			return oldest;
		}
		double roll = random.nextDouble() * total;
		for (int i = 0; i < weights.length; i++) {
			roll -= weights[i];
			if (roll <= 0.0 && weights[i] > 0.0) {
				return fitting.get(i);
			}
		}
		return fitting.getLast();
	}

	private static double freshness(@Nullable Long lastSaid, long now, boolean once) {
		if (lastSaid == null) {
			return 1.0;
		}
		if (once) {
			return 0.0;
		}
		double age = Math.max(0.0, now - lastSaid) / FULL_RECOVERY;
		// Practically never within the same sitting, then steadily more acceptable.
		return age < 0.05 ? 1.0e-6 : Math.min(1.0, age * age * 1.4 + 0.02);
	}
}
