package net.alicemod.memory;

import java.util.Locale;
import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import org.jspecify.annotations.Nullable;

/**
 * One thing that happened. {@code subject} is what it was about ("snowy slopes", "diamond"),
 * {@code where} the kind of place it happened in.
 */
public final class Memory {
	public final MemoryKind kind;
	public final String subject;
	public final String where;
	public final long day;
	public final long time;
	public final String dimension;
	public final BlockPos pos;
	private float importance;
	private int count = 1;
	private int recalls;
	private long lastRecalled = Long.MIN_VALUE;

	public Memory(MemoryKind kind, String subject, String where, long day, long time, String dimension, BlockPos pos, float importance) {
		this.kind = kind;
		this.subject = subject;
		this.where = where;
		this.day = day;
		this.time = time;
		this.dimension = dimension;
		this.pos = pos;
		this.importance = importance;
	}

	/** The same thing happened again: it matters a little more instead of filling her head with copies. */
	void reinforce() {
		this.count++;
		this.importance = Math.min(1.0f, this.importance + 0.05f);
	}

	public void markRecalled(long now) {
		this.recalls++;
		this.lastRecalled = now;
	}

	public float importance() {
		return this.importance;
	}

	public int count() {
		return this.count;
	}

	public int recalls() {
		return this.recalls;
	}

	public long lastRecalled() {
		return this.lastRecalled;
	}

	/** Whether any word of {@code text} (already normalised) is what this memory is about. */
	public int overlap(String text) {
		int hits = 0;
		String about = (this.subject + " " + this.where + " " + this.kind.id().replace('_', ' ')).toLowerCase(Locale.ROOT);
		for (String word : text.split(" ")) {
			if (word.length() >= 4 && about.contains(word.endsWith("s") ? word.substring(0, word.length() - 1) : word)) {
				hits++;
			}
		}
		return hits;
	}

	CompoundTag save() {
		CompoundTag tag = new CompoundTag();
		tag.putString("kind", this.kind.name());
		tag.putString("subject", this.subject);
		tag.putString("where", this.where);
		tag.putLong("day", this.day);
		tag.putLong("time", this.time);
		tag.putString("dimension", this.dimension);
		tag.putLong("pos", this.pos.asLong());
		tag.putFloat("importance", this.importance);
		tag.putInt("count", this.count);
		tag.putInt("recalls", this.recalls);
		tag.putLong("last_recalled", this.lastRecalled);
		return tag;
	}

	static @Nullable Memory load(CompoundTag tag) {
		MemoryKind kind = MemoryKind.byName(tag.getStringOr("kind", ""));
		if (kind == null) {
			return null;
		}
		Memory memory = new Memory(
			kind, tag.getStringOr("subject", ""), tag.getStringOr("where", ""), tag.getLongOr("day", 0), tag.getLongOr("time", 0),
			tag.getStringOr("dimension", "minecraft:overworld"), BlockPos.of(tag.getLongOr("pos", 0)), tag.getFloatOr("importance", kind.importance)
		);
		memory.count = tag.getIntOr("count", 1);
		memory.recalls = tag.getIntOr("recalls", 0);
		memory.lastRecalled = tag.getLongOr("last_recalled", Long.MIN_VALUE);
		return memory;
	}
}
