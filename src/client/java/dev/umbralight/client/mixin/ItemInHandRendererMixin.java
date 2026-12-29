package dev.umbralight.client.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.ItemInHandRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemDisplayContext;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;

import dev.umbralight.client.engine.dynamic.HeldItemGlow;

@Mixin(ItemInHandRenderer.class)
abstract class ItemInHandRendererMixin {
	@WrapMethod(method = "renderItem")
	private void umbralight$glow(LivingEntity holder, ItemStack stack, ItemDisplayContext context, PoseStack poseStack, SubmitNodeCollector collector, int light,
			Operation<Void> original) {
		original.call(holder, stack, context, poseStack, collector, HeldItemGlow.apply(stack, light));
	}
}
