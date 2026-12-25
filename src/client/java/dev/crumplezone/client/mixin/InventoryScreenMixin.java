package dev.crumplezone.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.crumplezone.client.Occupants;
import net.minecraft.client.gui.screens.inventory.InventoryScreen;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/** The figure in the inventory sits upright whatever the car is doing. */
@Mixin(InventoryScreen.class)
abstract class InventoryScreenMixin {
	@ModifyReturnValue(method = "extractRenderState", at = @At("RETURN"))
	private static EntityRenderState crumplezone$upright(EntityRenderState state) {
		return Occupants.upright(state);
	}
}
