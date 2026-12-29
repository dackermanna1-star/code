package dev.ashlar.mixin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.ashlar.screen.ContainerSearch;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.world.inventory.Slot;

/** Dims the slots that do not match the container search. */
@Mixin(AbstractContainerScreen.class)
abstract class ContainerSlotMixin {
	@Inject(method = "renderSlot", at = @At("RETURN"))
	private void ashlar$shadeUnmatched(GuiGraphics graphics, Slot slot, int mouseX, int mouseY, CallbackInfo ci) {
		ContainerSearch.shade((AbstractContainerScreen<?>) (Object) this, graphics, slot);
	}
}
