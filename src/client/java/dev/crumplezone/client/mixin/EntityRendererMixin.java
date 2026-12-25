package dev.crumplezone.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.crumplezone.client.Headlights;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

@Mixin(EntityRenderer.class)
abstract class EntityRendererMixin {
	/** Lights up creatures caught in headlights. */
	@ModifyReturnValue(method = "getBlockLightLevel", at = @At("RETURN"))
	private int crumplezone$headlights(int light, Entity entity, BlockPos pos) {
		return light >= 15 ? light : Math.max(light, Headlights.at(entity));
	}
}
