package dev.fullstop.client.mixin;

import dev.fullstop.client.anim.Rig;
import dev.fullstop.client.render.HeroLook;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(PlayerModel.class)
abstract class PlayerModelMixin {
	@Inject(method = "setupAnim(Lnet/minecraft/client/renderer/entity/state/AvatarRenderState;)V", at = @At("TAIL"))
	private void fullstop$pose(AvatarRenderState state, CallbackInfo ci) {
		HeroLook look = state.getData(HeroLook.KEY);
		if (look != null && look.pose != null) Rig.apply((PlayerModel) (Object) this, look.pose, state.xRot);
	}
}
