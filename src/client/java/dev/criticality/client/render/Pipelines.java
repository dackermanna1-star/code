package dev.criticality.client.render;

import com.mojang.blaze3d.pipeline.BlendFunction;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.platform.DepthTestFunction;
import com.mojang.blaze3d.shaders.UniformType;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.criticality.Criticality;
import java.util.List;

/**
 * All shader pipelines. They are deliberately not registered with {@code RenderPipelines}: Minecraft treats a failure in
 * a registered pipeline as fatal, whereas a driver that rejects one of these should only cost the effect.
 */
final class Pipelines {
	final RenderPipeline volume;
	final RenderPipeline bloomDown;
	final RenderPipeline bloomUp;
	final RenderPipeline composite;
	final RenderPipeline plume;
	final RenderPipeline mote;
	private final boolean valid;

	Pipelines(boolean floatTargets) {
		volume = fullscreen("volume", floatTargets)
				.withSampler("SceneDepth").withSampler("GroundMap").withSampler("NoiseVolume")
				.withUniform("CriticalityFrame", UniformType.UNIFORM_BUFFER).withUniform("CriticalityDetonation", UniformType.UNIFORM_BUFFER)
				.withBlend(BlendFunction.TRANSLUCENT_PREMULTIPLIED_ALPHA).build();
		bloomDown = fullscreen("bloom_down", floatTargets).withSampler("Source").withUniform("CriticalityBloom", UniformType.UNIFORM_BUFFER).build();
		bloomUp = fullscreen("bloom_up", floatTargets).withSampler("Source").withSampler("Coarser").withUniform("CriticalityBloom", UniformType.UNIFORM_BUFFER).build();
		composite = fullscreen("composite", floatTargets)
				.withSampler("SceneColor").withSampler("SceneDepth").withSampler("Volume").withSampler("BloomTex").withSampler("NoiseVolume")
				.withUniform("CriticalityFrame", UniformType.UNIFORM_BUFFER).withUniform("CriticalityScene", UniformType.UNIFORM_BUFFER)
				.withColorWrite(true, false).build();
		plume = sprites("plume", floatTargets)
				.withSampler("SceneDepth").withSampler("GroundMap").withSampler("SmokePuffs").withSampler("Flames")
				.withDepthTestFunction(DepthTestFunction.NO_DEPTH_TEST).build();
		mote = sprites("mote", floatTargets)
				.withSampler("GroundMap").withSampler("CanopyMap").withSampler("Volume")
				.withDepthTestFunction(DepthTestFunction.LEQUAL_DEPTH_TEST).withColorWrite(true, false).build();
		boolean ok = true;
		for (RenderPipeline pipeline : List.of(volume, bloomDown, bloomUp, composite, plume, mote)) {
			// Compiling here, while the world loads, avoids a hitch in the frame of the first detonation.
			if (!RenderSystem.getDevice().precompilePipeline(pipeline).isValid()) {
				Criticality.LOGGER.error("Pipeline {} did not compile on this driver ({}), detonation visuals are disabled",
						pipeline.getLocation(), RenderSystem.getDevice().getRenderer());
				ok = false;
			}
		}
		valid = ok;
	}

	boolean isValid() {
		return valid;
	}

	private static RenderPipeline.Builder fullscreen(String name, boolean floatTargets) {
		return base(name, "fullscreen", floatTargets).withVertexFormat(DefaultVertexFormat.EMPTY, VertexFormat.Mode.TRIANGLES)
				.withDepthTestFunction(DepthTestFunction.NO_DEPTH_TEST);
	}

	private static RenderPipeline.Builder sprites(String name, boolean floatTargets) {
		return base(name, name, floatTargets).withVertexFormat(DefaultVertexFormat.EMPTY, VertexFormat.Mode.QUADS)
				.withBlend(BlendFunction.TRANSLUCENT_PREMULTIPLIED_ALPHA)
				.withUniform("CriticalityFrame", UniformType.UNIFORM_BUFFER).withUniform("CriticalityParticles", UniformType.UNIFORM_BUFFER);
	}

	private static RenderPipeline.Builder base(String name, String vertex, boolean floatTargets) {
		RenderPipeline.Builder builder = RenderPipeline.builder()
				.withLocation(Criticality.id("pipeline/" + name + (floatTargets ? "" : "_ldr")))
				.withVertexShader(Criticality.id("core/" + vertex)).withFragmentShader(Criticality.id("core/" + name))
				.withDepthWrite(false).withCull(false);
		return floatTargets ? builder : builder.withShaderDefine("LDR_TARGETS");
	}
}
