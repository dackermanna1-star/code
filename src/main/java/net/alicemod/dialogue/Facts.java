package net.alicemod.dialogue;

import java.util.HashMap;
import java.util.Map;
import java.util.function.Function;
import org.jspecify.annotations.Nullable;

/**
 * The situation, as plain names and values. Lines test against it and take their {variables}
 * from it, so a new piece of context only has to be added in one place to be usable in writing.
 */
public final class Facts {
	private final Map<String, String> values = new HashMap<>();
	private @Nullable Function<String, @Nullable String> fallback;

	public Facts flag(String name, boolean value) {
		if (value) {
			this.values.put(name, "true");
		} else {
			this.values.remove(name);
		}
		return this;
	}

	public Facts put(String name, @Nullable String value) {
		if (value != null && !value.isEmpty()) {
			this.values.put(name, value);
		}
		return this;
	}

	public Facts put(String name, long value) {
		this.values.put(name, Long.toString(value));
		return this;
	}

	public Facts putAll(Map<String, String> more) {
		more.forEach(this::put);
		return this;
	}

	/** Looks up names that are too many to list up front, such as how often a topic came up. */
	public Facts fallback(Function<String, @Nullable String> fallback) {
		this.fallback = fallback;
		return this;
	}

	public @Nullable String get(String name) {
		String value = this.values.get(name);
		return value == null && this.fallback != null ? this.fallback.apply(name) : value;
	}

	public boolean has(String name) {
		return this.get(name) != null;
	}

	/** Numeric value; flags count as 1 and missing names as 0. */
	public double number(String name) {
		String value = this.get(name);
		if (value == null) {
			return 0.0;
		}
		try {
			return Double.parseDouble(value);
		} catch (NumberFormatException e) {
			return 1.0;
		}
	}

	public Map<String, String> asMap() {
		return Map.copyOf(this.values);
	}

	public Facts copy() {
		Facts copy = new Facts();
		copy.values.putAll(this.values);
		copy.fallback = this.fallback;
		return copy;
	}
}
