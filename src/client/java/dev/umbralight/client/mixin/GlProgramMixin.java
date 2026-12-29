package dev.umbralight.client.mixin;

import java.util.List;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.sugar.Local;
import com.mojang.blaze3d.opengl.GlProgram;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.umbralight.client.engine.LightingEngine;
import dev.umbralight.client.gl.ReservedBindings;

/** Connects patched programs to the reserved texture units and uniform buffer slot. */
@Mixin(GlProgram.class)
abstract class GlProgramMixin {
	@Shadow
	@Final
	private int programId;

	@Inject(method = "setupUniforms", at = @At("TAIL"))
	private void umbralight$attach(List<RenderPipeline.UniformDescription> uniforms, List<String> samplers, CallbackInfo ci) {
		if (ReservedBindings.attach(this.programId)) {
			LightingEngine.get().prepareBindings();
		}
	}

	/** Our block is bound globally, not through the pipeline, so it should not be reported as unknown. */
	@ModifyExpressionValue(method = "setupUniforms", at = @At(value = "INVOKE", target = "Ljava/util/Map;containsKey(Ljava/lang/Object;)Z"))
	private boolean umbralight$knownBlock(boolean known, @Local String name) {
		return known || ReservedBindings.BLOCK.equals(name);
	}
}
