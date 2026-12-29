package dev.umbralight.client.mixin;

import java.util.Map;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.mojang.blaze3d.opengl.GlDevice;
import com.mojang.blaze3d.opengl.GlProgram;
import com.mojang.blaze3d.opengl.GlShaderModule;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.shaders.ShaderSource;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.umbralight.client.shader.ShaderHooks;

/** Compiles world shaders with Umbralight's lighting, and falls back to the originals if the driver rejects them. */
@Mixin(GlDevice.class)
abstract class GlDeviceMixin {
	@Shadow
	@Final
	private Map<GlDevice.ShaderCompilationKey, GlShaderModule> shaderCache;

	@WrapMethod(method = "compileShader")
	private GlShaderModule umbralight$compilePatched(GlDevice.ShaderCompilationKey key, ShaderSource source, Operation<GlShaderModule> original) {
		if (ShaderHooks.isTarget(key.id())) {
			String patched = ShaderHooks.patchCore(key.id(), key.type(), source.get(key.id(), key.type()));
			if (patched != null) {
				ShaderSource patchedSource = (id, type) -> patched;
				GlShaderModule module = original.call(key, patchedSource);
				if (module != GlShaderModule.INVALID_SHADER) {
					return module;
				}
				ShaderHooks.reportDriverFailure("the graphics driver could not compile " + key.id() + " (" + key.type().getName() + ")");
			}
		}
		return original.call(key, source);
	}

	@WrapMethod(method = "compileProgram")
	private GlProgram umbralight$linkPatched(RenderPipeline pipeline, ShaderSource source, Operation<GlProgram> original) {
		GlProgram program = original.call(pipeline, source);
		if (program == GlProgram.INVALID_PROGRAM && ShaderHooks.isTarget(pipeline.getVertexShader()) && ShaderHooks.isTarget(pipeline.getFragmentShader())) {
			ShaderHooks.reportDriverFailure("the graphics driver could not link " + pipeline.getLocation());
			// Modules stay referenced by programs that use them; only forget them so that this pipeline gets the originals.
			this.shaderCache.keySet().removeIf(key -> key.id().equals(pipeline.getVertexShader()) || key.id().equals(pipeline.getFragmentShader()));
			program = original.call(pipeline, source);
		}
		return program;
	}

	@ModifyExpressionValue(method = "compileShader", at = @At(value = "INVOKE", target = "Lorg/apache/commons/lang3/StringUtils;trim(Ljava/lang/String;)Ljava/lang/String;"))
	private String umbralight$rememberMessage(String message) {
		ShaderHooks.driverMessage(message);
		return message;
	}

	@Inject(method = "clearPipelineCache", at = @At("HEAD"))
	private void umbralight$retry(CallbackInfo ci) {
		ShaderHooks.reset();
	}
}
