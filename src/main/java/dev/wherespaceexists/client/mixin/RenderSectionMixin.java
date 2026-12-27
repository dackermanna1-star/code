package dev.wherespaceexists.client.mixin;

import dev.wherespaceexists.client.planet.PlanetRenderer;
import net.minecraft.client.renderer.chunk.SectionRenderDispatcher;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Vanilla fades new chunks in from the sky colour. They now replace identical land, so a fade would be a flash. */
@Mixin(SectionRenderDispatcher.RenderSection.class)
abstract class RenderSectionMixin {
	@Inject(method = "getVisibility", at = @At("HEAD"), cancellable = true)
	private void wherespaceexists$appearAtOnce(long now, CallbackInfoReturnable<Float> cir) {
		if (PlanetRenderer.get().isDrawing()) {
			cir.setReturnValue(1.0F);
		}
	}
}
