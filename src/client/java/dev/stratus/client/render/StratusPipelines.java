package dev.stratus.client.render;

import com.mojang.blaze3d.pipeline.BlendFunction;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.platform.DepthTestFunction;
import com.mojang.blaze3d.shaders.UniformType;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.stratus.Stratus;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.resources.Identifier;

/** All render pipelines added by the mod. */
public final class StratusPipelines {
	public static final String ENV_UNIFORM = StratusTerrainInputs.ENV_UNIFORM;
	public static final String NOISE_SAMPLER = StratusTerrainInputs.NOISE_SAMPLER;
	public static final String TOP_SAMPLER = StratusTerrainInputs.TOP_SAMPLER;
	public static final String GROUND_SAMPLER = StratusTerrainInputs.GROUND_SAMPLER;
	public static final String DEPTH_SAMPLER = "DepthSampler";

	private static final RenderPipeline.Snippet ENV = RenderPipeline.builder()
			.withUniform(ENV_UNIFORM, UniformType.UNIFORM_BUFFER)
			.buildSnippet();
	private static final RenderPipeline.Snippet FULLSCREEN = RenderPipeline.builder(ENV)
			.withVertexShader("core/screenquad")
			.withDepthTestFunction(DepthTestFunction.NO_DEPTH_TEST)
			.withDepthWrite(false)
			.withCull(false)
			.withVertexFormat(DefaultVertexFormat.EMPTY, VertexFormat.Mode.TRIANGLES)
			.buildSnippet();
	/** Depth-tested but never written: transparent weather must not hide what is behind it. */
	private static final RenderPipeline.Snippet WORLD_OVERLAY = RenderPipeline.builder(ENV)
			.withDepthTestFunction(DepthTestFunction.LEQUAL_DEPTH_TEST)
			.withDepthWrite(false)
			.withCull(false)
			.withBlend(BlendFunction.TRANSLUCENT)
			.buildSnippet();

	public static final RenderPipeline ATMOSPHERE = register(RenderPipeline.builder(FULLSCREEN)
			.withLocation(id("atmosphere"))
			.withFragmentShader(shader("atmosphere"))
			.withSampler(DEPTH_SAMPLER)
			.withSampler(NOISE_SAMPLER)
			.withSampler(TOP_SAMPLER)
			.withSampler(GROUND_SAMPLER)
			.build());
	public static final RenderPipeline ATMOSPHERE_RESOLVE = register(RenderPipeline.builder(FULLSCREEN)
			.withLocation(id("atmosphere_resolve"))
			.withFragmentShader(shader("atmosphere_resolve"))
			.withSampler(DEPTH_SAMPLER)
			.withSampler("CurrentSampler")
			.withSampler("HistorySampler")
			.build());
	public static final RenderPipeline ATMOSPHERE_COMPOSITE = register(RenderPipeline.builder(FULLSCREEN)
			.withLocation(id("atmosphere_composite"))
			.withFragmentShader(shader("atmosphere_composite"))
			.withSampler(DEPTH_SAMPLER)
			.withSampler("AtmosphereSampler")
			.withBlend(BlendFunction.TRANSLUCENT_PREMULTIPLIED_ALPHA)
			.build());
	public static final RenderPipeline SCENE_COPY = register(RenderPipeline.builder(FULLSCREEN)
			.withLocation(id("scene_copy"))
			.withFragmentShader(shader("scene_copy"))
			.withSampler("SceneSampler")
			.build());
	public static final RenderPipeline PUDDLE_REFLECTION = register(RenderPipeline.builder(FULLSCREEN)
			.withLocation(id("puddle_reflection"))
			.withFragmentShader(shader("puddle_reflection"))
			.withSampler(DEPTH_SAMPLER)
			.withSampler("SceneSampler")
			.withSampler(NOISE_SAMPLER)
			.withSampler(TOP_SAMPLER)
			.withBlend(BlendFunction.TRANSLUCENT)
			.build());

	public static final RenderPipeline RAIN = register(precipitation("rain").build());
	public static final RenderPipeline SNOW = register(precipitation("snow").withShaderDefine("SNOW").build());
	public static final RenderPipeline SPLASH = register(RenderPipeline.builder(WORLD_OVERLAY)
			.withLocation(id("splash"))
			.withVertexShader(shader("splash"))
			.withFragmentShader(shader("splash"))
			.withSampler(TOP_SAMPLER)
			.withSampler(GROUND_SAMPLER)
			.withVertexFormat(DefaultVertexFormat.EMPTY, VertexFormat.Mode.TRIANGLES)
			.build());

	public static final RenderPipeline BOLT = register(RenderPipeline.builder(WORLD_OVERLAY)
			.withLocation(id("bolt"))
			.withVertexShader(shader("world_color"))
			.withFragmentShader(shader("bolt"))
			.withBlend(BlendFunction.ADDITIVE)
			.withVertexFormat(DefaultVertexFormat.POSITION_TEX_COLOR, VertexFormat.Mode.QUADS)
			.build());
	public static final RenderPipeline FOOTPRINT = register(RenderPipeline.builder(WORLD_OVERLAY)
			.withLocation(id("footprint"))
			.withVertexShader(shader("world_color"))
			.withFragmentShader(shader("footprint"))
			.withDepthBias(-1.0F, -2.0F)
			.withVertexFormat(DefaultVertexFormat.POSITION_TEX_COLOR, VertexFormat.Mode.QUADS)
			.build());

	private StratusPipelines() {
	}

	/** Forces class initialisation so the pipelines are compiled together with the vanilla ones. */
	public static void bootstrap() {
	}

	private static RenderPipeline.Builder precipitation(String name) {
		return RenderPipeline.builder(WORLD_OVERLAY)
				.withLocation(id(name))
				.withVertexShader(shader("precipitation"))
				.withFragmentShader(shader("precipitation"))
				.withSampler(TOP_SAMPLER)
				.withSampler(GROUND_SAMPLER)
				.withVertexFormat(DefaultVertexFormat.EMPTY, VertexFormat.Mode.TRIANGLES);
	}

	private static RenderPipeline register(RenderPipeline pipeline) {
		return RenderPipelines.register(pipeline);
	}

	private static Identifier id(String name) {
		return Stratus.id("pipeline/" + name);
	}

	private static Identifier shader(String name) {
		return Stratus.id("core/" + name);
	}
}
