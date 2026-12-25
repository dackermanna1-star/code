package dev.arcadecraft.client.mixin;

import dev.arcadecraft.client.camera.FocusCamera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.GuiGraphics;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Clears the hotbar and crosshair out of the way while playing; chat and messages stay visible. */
@Mixin(Gui.class)
abstract class GuiMixin {
	@Inject(method = {"renderCrosshair", "renderHotbarAndDecorations", "renderEffects"}, at = @At("HEAD"), cancellable = true)
	private void arcadecraft$hideWhilePlaying(GuiGraphics graphics, DeltaTracker deltaTracker, CallbackInfo info) {
		if (FocusCamera.active()) {
			info.cancel();
		}
	}
}
