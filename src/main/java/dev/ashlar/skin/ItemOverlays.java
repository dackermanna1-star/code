package dev.ashlar.skin;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.Canvas;
import dev.ashlar.theme.Colors;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.item.ItemStack;

/** Marks drawn on top of item icons. */
public final class ItemOverlays {
	private static final int GOOD = 0xFF7CC35B;
	private static final int WORN = 0xFFF0B84B;
	private static final int CRITICAL = 0xFFE5614F;

	private ItemOverlays() {
	}

	/** Durability colour: green, then amber, then red for the last fifth. */
	public static int durabilityColor(float remaining) {
		if (remaining <= 0.2F) {
			return CRITICAL;
		} else if (remaining < 0.6F) {
			return Colors.mix(CRITICAL, WORN, (remaining - 0.2F) / 0.25F);
		}

		return Colors.mix(WORN, GOOD, (remaining - 0.6F) / 0.25F);
	}

	public static float durability(ItemStack stack) {
		return stack.isDamageableItem() ? 1.0F - stack.getDamageValue() / (float) stack.getMaxDamage() : 1.0F;
	}

	/** @return true if the bar was drawn here */
	public static boolean drawDurability(GuiGraphics graphics, ItemStack stack, int x, int y) {
		if (!AshlarConfig.STYLE_WIDGETS.on() || !stack.isBarVisible()) {
			return false;
		}

		// Bundles and modded items define their own bar; only its shape is ours then.
		boolean ownColor = stack.has(DataComponents.BUNDLE_CONTENTS) || !stack.isDamageableItem();
		float fill = ownColor ? stack.getBarWidth() / 13.0F : durability(stack);
		int color = ownColor ? 0xFF000000 | stack.getBarColor() : durabilityColor(fill);

		try (Canvas canvas = Canvas.on(graphics)) {
			bar(canvas, fill, color, x, y);
		}

		return true;
	}

	/** The same bar for places that show an item's condition without its other decorations. */
	public static void drawDurabilityBar(Canvas canvas, float durability, int x, int y) {
		bar(canvas, durability, durabilityColor(durability), x, y);
	}

	private static void bar(Canvas canvas, float fill, int color, int x, int y) {
		canvas.rect(x + 1, y + 13, 14.0F, 2.0F, 0xD0101113);
		canvas.rect(x + 1, y + 13, Math.max(1.0F, 14.0F * fill), 1.0F, color);
		canvas.rect(x + 1, y + 14, Math.max(1.0F, 14.0F * fill), 1.0F, Colors.shade(color, -0.42F));
	}
}
