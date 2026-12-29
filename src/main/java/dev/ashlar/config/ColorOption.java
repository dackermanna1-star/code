package dev.ashlar.config;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;

import net.minecraft.network.chat.Component;

/** An opaque RGB colour, stored as {@code #rrggbb}. */
public final class ColorOption extends Option<Integer> {
	ColorOption(String id, int defaultRgb) {
		super(id, defaultRgb);
	}

	/** Parses {@code #rrggbb} or {@code rrggbb}; returns {@code null} when the text is not a colour. */
	public static Integer parse(String text) {
		String hex = text.startsWith("#") ? text.substring(1) : text;

		if (hex.length() != 6) {
			return null;
		}

		try {
			return Integer.parseUnsignedInt(hex, 16);
		} catch (NumberFormatException e) {
			return null;
		}
	}

	public String hex() {
		return String.format("#%06x", this.get());
	}

	@Override
	public Component valueText() {
		return Component.literal(this.hex());
	}

	@Override
	protected Integer sanitise(Integer value) {
		return value & 0xFFFFFF;
	}

	@Override
	JsonElement toJson() {
		return new JsonPrimitive(this.hex());
	}

	@Override
	void fromJson(JsonElement json) {
		if (json.isJsonPrimitive()) {
			Integer rgb = parse(json.getAsString());

			if (rgb != null) {
				this.set(rgb);
			}
		}
	}
}
