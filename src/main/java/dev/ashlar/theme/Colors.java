package dev.ashlar.theme;

/** Integer ARGB helpers. All methods are allocation-free. */
public final class Colors {
	public static final int WHITE = 0xFFFFFFFF;
	public static final int BLACK = 0xFF000000;

	private Colors() {
	}

	public static int alpha(int argb) {
		return argb >>> 24;
	}

	public static int withAlpha(int argb, float alpha) {
		return clamp(Math.round(alpha * 255.0F)) << 24 | argb & 0xFFFFFF;
	}

	/** Multiplies the existing alpha, leaving the colour alone. */
	public static int fade(int argb, float factor) {
		return factor >= 1.0F ? argb : clamp(Math.round((argb >>> 24) * factor)) << 24 | argb & 0xFFFFFF;
	}

	public static int mix(int from, int to, float amount) {
		if (amount <= 0.0F) {
			return from;
		} else if (amount >= 1.0F) {
			return to;
		}

		int a = lerp(from >>> 24, to >>> 24, amount);
		int r = lerp(from >> 16 & 0xFF, to >> 16 & 0xFF, amount);
		int g = lerp(from >> 8 & 0xFF, to >> 8 & 0xFF, amount);
		int b = lerp(from & 0xFF, to & 0xFF, amount);
		return a << 24 | r << 16 | g << 8 | b;
	}

	/** Lightens for positive amounts and darkens for negative ones; alpha is preserved. */
	public static int shade(int argb, float amount) {
		int target = amount > 0.0F ? 0xFFFFFF : 0x000000;
		return argb & 0xFF000000 | mix(argb & 0xFFFFFF, target, Math.abs(amount)) & 0xFFFFFF;
	}

	/** Relative luminance as defined by WCAG, 0..1. */
	public static float luminance(int rgb) {
		return 0.2126F * linear(rgb >> 16 & 0xFF) + 0.7152F * linear(rgb >> 8 & 0xFF) + 0.0722F * linear(rgb & 0xFF);
	}

	/** WCAG contrast ratio, 1..21. */
	public static float contrast(int a, int b) {
		float la = luminance(a);
		float lb = luminance(b);
		return (Math.max(la, lb) + 0.05F) / (Math.min(la, lb) + 0.05F);
	}

	/** Moves {@code argb} towards white or black until it reaches {@code ratio} against {@code background}. */
	public static int readable(int argb, int background, float ratio) {
		float direction = luminance(background) > 0.35F ? -1.0F : 1.0F;

		for (float amount = 0.0F; amount < 1.0F; amount += 0.08F) {
			int candidate = shade(argb, amount * direction);

			if (contrast(candidate, background) >= ratio) {
				return candidate;
			}
		}

		return argb & 0xFF000000 | (direction > 0.0F ? 0xFFFFFF : 0x000000);
	}

	/** True for greys, i.e. colours a theme may replace without losing meaning. */
	public static boolean isNeutral(int rgb) {
		int r = rgb >> 16 & 0xFF;
		int g = rgb >> 8 & 0xFF;
		int b = rgb & 0xFF;
		return Math.max(r, Math.max(g, b)) - Math.min(r, Math.min(g, b)) <= 12;
	}

	private static float linear(int channel) {
		float value = channel / 255.0F;
		return value <= 0.03928F ? value / 12.92F : (float) Math.pow((value + 0.055F) / 1.055F, 2.4);
	}

	private static int lerp(int from, int to, float amount) {
		return Math.round(from + (to - from) * amount);
	}

	private static int clamp(int channel) {
		return channel < 0 ? 0 : Math.min(channel, 255);
	}
}
