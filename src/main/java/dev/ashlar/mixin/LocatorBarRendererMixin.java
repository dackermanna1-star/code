package dev.ashlar.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import org.spongepowered.asm.mixin.Mixin;

import dev.ashlar.hud.Hud;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.contextualbar.LocatorBarRenderer;

/** The markers of the locator bar are not a HUD element of their own, so they are moved here. */
@Mixin(LocatorBarRenderer.class)
abstract class LocatorBarRendererMixin {
	@WrapMethod(method = "render")
	private void ashlar$followHotbar(GuiGraphics graphics, DeltaTracker delta, Operation<Void> original) {
		boolean moved = Hud.alignLocator(graphics);

		try {
			original.call(graphics, delta);
		} finally {
			if (moved) {
				graphics.pose().popMatrix();
			}
		}
	}
}
