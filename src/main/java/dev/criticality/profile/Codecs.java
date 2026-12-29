package dev.criticality.profile;

import com.mojang.serialization.Codec;
import com.mojang.serialization.DataResult;

/** Small codec helpers for profile files. */
final class Codecs {
	/** {@code "#rrggbb"} colours, which are far easier to edit by hand than packed integers. */
	static final Codec<Integer> RGB = Codec.STRING.comapFlatMap(Codecs::parse, rgb -> String.format("#%06x", rgb & 0xFFFFFF));
	static final Codec<Float> UNIT = Codec.floatRange(0.0F, 1.0F);
	static final Codec<Float> GAIN = Codec.floatRange(0.0F, 8.0F);

	private Codecs() {
	}

	private static DataResult<Integer> parse(String text) {
		if (text.length() == 7 && text.charAt(0) == '#') {
			try {
				return DataResult.success(Integer.parseInt(text.substring(1), 16));
			} catch (NumberFormatException ignored) {
				// Falls through to the shared error below.
			}
		}
		return DataResult.error(() -> "Expected a colour like \"#a08060\" but got \"" + text + "\"");
	}
}
