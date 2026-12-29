package dev.umbralight.client.flashlight;

import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.entity.state.HumanoidRenderState;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.HumanoidArm;

import dev.umbralight.item.FlashlightItem;

/** Third-person arm pose for a switched-on flashlight. */
public final class FlashlightPose {
	private FlashlightPose() {
	}

	public static void apply(HumanoidRenderState state, ModelPart rightArm, ModelPart leftArm, ModelPart head) {
		if (state.isUsingItem || state.swimAmount > 0.0F || state.isFallFlying) {
			return;
		}
		if (FlashlightItem.isLit(state.rightHandItemStack)) {
			aim(state, HumanoidArm.RIGHT, rightArm, head);
		}
		if (FlashlightItem.isLit(state.leftHandItemStack)) {
			aim(state, HumanoidArm.LEFT, leftArm, head);
		}
	}

	private static void aim(HumanoidRenderState state, HumanoidArm arm, ModelPart part, ModelPart head) {
		if (state.attackTime > 0.0F && state.attackArm == arm) {
			return; // keep the punch animation
		}
		part.xRot = Mth.clamp(head.xRot, -1.35F, 1.2F) - Mth.HALF_PI;
		part.yRot = head.yRot + (arm == HumanoidArm.RIGHT ? -0.06F : 0.06F);
		part.zRot = 0.0F;
	}
}
