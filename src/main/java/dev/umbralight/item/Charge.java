package dev.umbralight.item;

import net.minecraft.util.Mth;
import net.minecraft.world.item.ItemStack;

/** Reads and changes the charge stored in flashlights and batteries. */
public final class Charge {
	public static final int CAPACITY = 2400;
	private static final int BAR_WIDTH = 13;

	private Charge() {
	}

	public static boolean isRechargeable(ItemStack stack) {
		return stack.is(UmbraItems.FLASHLIGHT) || stack.is(UmbraItems.BATTERY);
	}

	public static int get(ItemStack stack) {
		return Mth.clamp(stack.getOrDefault(UmbraItems.CHARGE, 0), 0, CAPACITY);
	}

	public static void set(ItemStack stack, int charge) {
		stack.set(UmbraItems.CHARGE, Mth.clamp(charge, 0, CAPACITY));
	}

	public static float fraction(ItemStack stack) {
		return get(stack) / (float) CAPACITY;
	}

	public static int percent(ItemStack stack) {
		int charge = get(stack);
		return charge == 0 ? 0 : Math.max(1, Math.round(charge * 100.0F / CAPACITY));
	}

	static int barWidth(ItemStack stack) {
		return Math.round(fraction(stack) * BAR_WIDTH);
	}

	static int barColor(ItemStack stack) {
		float fraction = fraction(stack);
		return Mth.hsvToRgb(fraction * 0.32F, 0.75F, 0.95F);
	}
}
