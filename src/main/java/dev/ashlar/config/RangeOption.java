package dev.ashlar.config;

import java.util.function.IntFunction;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;

import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;

/** An integer setting shown as a slider. Fractions are stored as percentages to stay readable on disk. */
public final class RangeOption extends Option<Integer> {
	private final int min;
	private final int max;
	private final int step;
	private final IntFunction<Component> format;

	RangeOption(String id, int defaultValue, int min, int max, int step, IntFunction<Component> format) {
		super(id, defaultValue);
		this.min = min;
		this.max = max;
		this.step = step;
		this.format = format;
	}

	static RangeOption percent(String id, int defaultValue, int min, int max, int step) {
		return new RangeOption(id, defaultValue, min, max, step, value -> Component.literal(value + "%"));
	}

	static RangeOption pixels(String id, int defaultValue, int min, int max) {
		return new RangeOption(id, defaultValue, min, max, 1, value -> Component.literal(value + " px"));
	}

	public int min() {
		return this.min;
	}

	public int max() {
		return this.max;
	}

	public int step() {
		return this.step;
	}

	/** The value as a 0..1 (or larger) factor, for options expressed in percent. */
	public float fraction() {
		return this.get() / 100.0F;
	}

	@Override
	public Component valueText() {
		return this.format.apply(this.get());
	}

	@Override
	protected Integer sanitise(Integer value) {
		int snapped = this.min + Math.round((value - this.min) / (float) this.step) * this.step;
		return Mth.clamp(snapped, this.min, this.max);
	}

	@Override
	JsonElement toJson() {
		return new JsonPrimitive(this.get());
	}

	@Override
	void fromJson(JsonElement json) {
		if (json.isJsonPrimitive() && json.getAsJsonPrimitive().isNumber()) {
			this.set(json.getAsInt());
		}
	}
}
