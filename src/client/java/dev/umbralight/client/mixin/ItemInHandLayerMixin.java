package dev.umbralight.client.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.layers.ItemInHandLayer;
import net.minecraft.client.renderer.entity.state.ArmedEntityRenderState;
import net.minecraft.client.renderer.item.ItemStackRenderState;
import net.minecraft.world.entity.HumanoidArm;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;

import dev.umbralight.client.engine.dynamic.HeldItemGlow;

@Mixin(ItemInHandLayer.class)
abstract class ItemInHandLayerMixin {
	@WrapMethod(method = "submitArmWithItem")
	private void umbralight$glow(ArmedEntityRenderState state, ItemStackRenderState item, ItemStack stack, HumanoidArm arm, PoseStack poseStack,
			SubmitNodeCollector collector, int light, Operation<Void> original) {
		original.call(state, item, stack, arm, poseStack, collector, HeldItemGlow.apply(stack, light));
	}
}
