package net.alicemod.test.mixin;

import net.alicemod.test.TestSpeed;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Lets the client tick faster than 20 times a second, so that long tests take less time. */
@Mixin(Minecraft.class)
abstract class MinecraftMixin {
	@Inject(method = "getTickTargetMillis", at = @At("HEAD"), cancellable = true)
	private void alice$faster(float standard, CallbackInfoReturnable<Float> info) {
		if (TestSpeed.factor != 1.0f) {
			info.setReturnValue(standard / TestSpeed.factor);
		}
	}
}
