package dev.umbralight.client.flashlight;

import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.util.ARGB;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;

import dev.umbralight.Umbralight;
import dev.umbralight.client.config.UmbraConfig;
import dev.umbralight.item.BeamMode;
import dev.umbralight.item.Charge;
import dev.umbralight.item.FlashlightItem;
import dev.umbralight.item.UmbraItems;

/** A small gauge in the lower right corner: four battery cells and three marks for the brightness mode. */
public final class FlashlightHud {
	private static final int CELLS = 4;
	private static final int WIDTH = 24;
	private static final int HEIGHT = 9;
	private static final int MARGIN = 8;

	private FlashlightHud() {
	}

	public static void register() {
		HudElementRegistry.attachElementAfter(VanillaHudElements.HOTBAR, Umbralight.id("flashlight"), FlashlightHud::render);
	}

	private static void render(GuiGraphics graphics, DeltaTracker deltaTracker) {
		Minecraft minecraft = Minecraft.getInstance();
		Player player = minecraft.player;
		if (player == null || player.isSpectator() || minecraft.options.hideGui || !UmbraConfig.get().flashlightHud) {
			return;
		}
		ItemStack stack = player.getMainHandItem().is(UmbraItems.FLASHLIGHT) ? player.getMainHandItem() : player.getOffhandItem();
		if (!stack.is(UmbraItems.FLASHLIGHT)) {
			return;
		}
		boolean lit = FlashlightItem.isLit(stack);
		float charge = Charge.fraction(stack);
		int alpha = lit ? 0xD0 : 0x70;
		int frame = ARGB.color(alpha, 0xD8, 0xDC, 0xE0);
		int fill = charge <= 0.10F ? ARGB.color(alpha, 0xE8, 0x50, 0x3C) : charge <= 0.30F ? ARGB.color(alpha, 0xF0, 0xB0, 0x48) : frame;
		int x = graphics.guiWidth() - MARGIN - WIDTH;
		int y = graphics.guiHeight() - MARGIN - HEIGHT;

		graphics.fill(x, y, x + WIDTH - 2, y + 1, frame);
		graphics.fill(x, y + HEIGHT - 1, x + WIDTH - 2, y + HEIGHT, frame);
		graphics.fill(x, y + 1, x + 1, y + HEIGHT - 1, frame);
		graphics.fill(x + WIDTH - 3, y + 1, x + WIDTH - 2, y + HEIGHT - 1, frame);
		graphics.fill(x + WIDTH - 2, y + 3, x + WIDTH, y + HEIGHT - 3, frame);
		// The last cell blinks while the charge is nearly gone.
		int cells = (int) Math.ceil(charge * CELLS);
		boolean blink = lit && charge > 0.0F && charge <= 0.10F && player.tickCount / 8 % 2 == 0;
		for (int cell = 0; cell < cells && !blink; cell++) {
			int left = x + 2 + cell * 5;
			graphics.fill(left, y + 2, left + 4, y + HEIGHT - 2, fill);
		}
		BeamMode mode = FlashlightItem.mode(stack);
		for (int i = 0; i < BeamMode.values().length; i++) {
			int left = x + i * 8;
			int color = i <= mode.ordinal() ? (lit ? ARGB.color(alpha, 0xFF, 0xE9, 0xB0) : frame) : ARGB.color(alpha / 3, 0xD8, 0xDC, 0xE0);
			graphics.fill(left, y - 4, left + 6, y - 2, color);
		}
	}
}
