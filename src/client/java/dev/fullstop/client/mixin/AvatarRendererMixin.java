package dev.fullstop.client.mixin;

import dev.fullstop.Hero;
import dev.fullstop.client.render.HeroLook;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.renderer.entity.player.AvatarRenderer;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.Avatar;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(AvatarRenderer.class)
abstract class AvatarRendererMixin {
	@Inject(method = "extractRenderState(Lnet/minecraft/world/entity/Avatar;Lnet/minecraft/client/renderer/entity/state/AvatarRenderState;F)V", at = @At("TAIL"))
	private void fullstop$extract(Avatar avatar, AvatarRenderState state, float partial, CallbackInfo ci) {
		if (avatar instanceof AbstractClientPlayer p) HeroLook.extract(p, state, partial);
	}

	@Inject(method = "getTextureLocation(Lnet/minecraft/client/renderer/entity/state/AvatarRenderState;)Lnet/minecraft/resources/Identifier;", at = @At("HEAD"), cancellable = true)
	private void fullstop$suit(AvatarRenderState state, CallbackInfoReturnable<Identifier> cir) {
		HeroLook look = state.getData(HeroLook.KEY);
		if (look != null) cir.setReturnValue(look.suit);
	}

	/** The single vanilla arm seen while holding an item. */
	@ModifyVariable(method = "renderHand", at = @At("HEAD"), argsOnly = true)
	private Identifier fullstop$sleeve(Identifier skin) {
		AbstractClientPlayer p = Minecraft.getInstance().player;
		return p != null && Hero.is(p) ? HeroLook.suit(p) : skin;
	}
}
