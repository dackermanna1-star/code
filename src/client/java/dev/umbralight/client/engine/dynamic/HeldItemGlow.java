package dev.umbralight.client.engine.dynamic;

import net.minecraft.client.renderer.LightTexture;
import net.minecraft.world.item.ItemStack;

import dev.umbralight.client.engine.LightSources;
import dev.umbralight.client.engine.LightingEngine;

/** Makes the bright parts of a held torch or lantern glow instead of looking unlit in the hand that holds it. */
public final class HeldItemGlow {
	private HeldItemGlow() {
	}

	/**
	 * Full block light marks a glowing surface for the entity shader, which then lights up bright texture areas only. Full
	 * sky light in addition would mean "glows all over", so that is avoided.
	 */
	public static int apply(ItemStack stack, int light) {
		if (!LightingEngine.get().isActive() || LightSources.get().ofItem(stack, false) == null) {
			return light;
		}
		return LightTexture.pack(15, Math.min(LightTexture.sky(light), 14));
	}
}
