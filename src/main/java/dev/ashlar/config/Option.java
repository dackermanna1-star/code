package dev.ashlar.config;

import com.google.gson.JsonElement;

import net.minecraft.network.chat.Component;

/**
 * A single user-facing setting.
 *
 * <p>An option owns its default, its validation and its JSON form, so the config file, the
 * settings screen and the code reading the value can never disagree about what is legal.
 */
public abstract class Option<T> {
	private final String id;
	private final T defaultValue;
	private T value;

	protected Option(String id, T defaultValue) {
		this.id = id;
		this.defaultValue = defaultValue;
		this.value = defaultValue;
	}

	public final String id() {
		return this.id;
	}

	public final T get() {
		return this.value;
	}

	public final T defaultValue() {
		return this.defaultValue;
	}

	public final boolean isDefault() {
		return this.value.equals(this.defaultValue);
	}

	/** Stores a sanitised copy of {@code value} and notifies the config if it changed. */
	public final void set(T value) {
		T clean = this.sanitise(value);

		if (!clean.equals(this.value)) {
			this.value = clean;
			AshlarConfig.onChanged();
		}
	}

	public final void reset() {
		this.set(this.defaultValue);
	}

	public final Component label() {
		return Component.translatable("ashlar.option." + this.id);
	}

	public final Component description() {
		return Component.translatable("ashlar.option." + this.id + ".description");
	}

	/** Text shown next to the label, e.g. {@code 85%}. */
	public abstract Component valueText();

	protected abstract T sanitise(T value);

	abstract JsonElement toJson();

	/** Reads the value back; anything malformed leaves the current value untouched. */
	abstract void fromJson(JsonElement json);
}
