package dev.stratus.client.mixin;

import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.shaders.UniformType;
import dev.stratus.client.render.StratusTerrainInputs;
import net.minecraft.resources.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import java.util.Optional;

/**
 * Declares the extra shader inputs on every pipeline that uses the terrain vertex shader. Doing it by shader rather
 * than by pipeline also covers the wireframe pipeline and terrain pipelines registered by other mods.
 */
@Mixin(RenderPipeline.Builder.class)
abstract class RenderPipelineBuilderMixin {
	@Shadow
	private Optional<Identifier> vertexShader;

	@Shadow
	public abstract RenderPipeline.Builder withUniform(String name, UniformType type);

	@Shadow
	public abstract RenderPipeline.Builder withSampler(String name);

	@Inject(method = "build", at = @At("HEAD"))
	private void stratus$declareTerrainInputs(CallbackInfoReturnable<RenderPipeline> cir) {
		if (this.vertexShader.isPresent() && this.vertexShader.get().equals(StratusTerrainInputs.TERRAIN_SHADER)) {
			this.withUniform(StratusTerrainInputs.ENV_UNIFORM, UniformType.UNIFORM_BUFFER);
			this.withSampler(StratusTerrainInputs.NOISE_SAMPLER);
			this.withSampler(StratusTerrainInputs.TOP_SAMPLER);
			this.withSampler(StratusTerrainInputs.GROUND_SAMPLER);
		}
	}
}
