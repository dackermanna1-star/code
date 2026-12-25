package net.alicemod.dialogue;

import java.util.List;
import java.util.Map;

/** A named pool of lines. {@code label} is how it is called on a button, empty if it never is. */
public record Topic(String id, String label, Map<String, String> attributes, List<Line> lines) {
	public float number(String attribute, float fallback) {
		String value = this.attributes.get(attribute);
		return value == null ? fallback : Float.parseFloat(value);
	}

	public String text(String attribute, String fallback) {
		return this.attributes.getOrDefault(attribute, fallback);
	}
}
