package dev.crumplezone.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import dev.crumplezone.client.CarCamera;
import net.minecraft.client.player.AbstractClientPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

@Mixin(AbstractClientPlayer.class)
abstract class AbstractClientPlayerMixin {
	@ModifyReturnValue(method = "getFieldOfViewModifier", at = @At("RETURN"))
	private float crumplezone$senseOfSpeed(float modifier) {
		return modifier * CarCamera.widen((AbstractClientPlayer) (Object) this);
	}
}
