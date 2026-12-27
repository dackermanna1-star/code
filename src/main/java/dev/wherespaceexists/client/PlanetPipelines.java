package dev.wherespaceexists.client;

import com.mojang.blaze3d.pipeline.BlendFunction;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.platform.DepthTestFunction;
import com.mojang.blaze3d.shaders.UniformType;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.wherespaceexists.WhereSpaceExists;
import net.minecraft.client.renderer.RenderPipelines;

/** Every draw this mod makes. Registered with the game so they compile during loading rather than mid-flight. */
public final class PlanetPipelines {
	public static final RenderPipeline SKY_TABLE = fullscreen("sky_view").withSampler("Transmittance").withSampler("MultiScatter").register();
	public static final RenderPipeline LAND = land(false, false);
	public static final RenderPipeline LAND_AROUND_CHUNKS = land(false, true);
	public static final RenderPipeline BLOCKS = land(true, false);
	public static final RenderPipeline BLOCKS_AROUND_CHUNKS = land(true, true);
	public static final RenderPipeline SKY = register(base("sky", "fullscreen", "sky").withSampler("SkyView").withSampler("CloudMap")
			.withDepthTestFunction(DepthTestFunction.LEQUAL_DEPTH_TEST).withDepthWrite(false).withoutBlend());
	public static final RenderPipeline STARS = register(base("stars", "stars", "stars").withSampler("SkyView")
			.withDepthTestFunction(DepthTestFunction.LEQUAL_DEPTH_TEST).withDepthWrite(false).withBlend(BlendFunction.ADDITIVE));
	public static final RenderPipeline CLOUDS = fullscreen("clouds").withSampler("SkyView").withSampler("CloudMap").withSampler("Transmittance")
			.withSampler("PlanetDepth").withSampler("SceneDepth").register();
	public static final RenderPipeline CLOUD_COMPOSITE = fullscreen("cloud_composite").withSampler("Clouds").withSampler("PlanetDepth")
			.withSampler("SceneDepth").blended(BlendFunction.TRANSLUCENT_PREMULTIPLIED_ALPHA).register();
	public static final RenderPipeline PLANET_OVER_CHUNKS = fullscreen("planet_over_chunks").withSampler("PlanetColor").withSampler("PlanetDepth")
			.withSampler("SceneDepth").blended(BlendFunction.TRANSLUCENT).register();
	public static final RenderPipeline COPY = fullscreen("copy").withSampler("Source").register();

	public static final RenderPipeline SURFACE_DEPTH = register(base("surface_depth", "fullscreen", "surface_depth").withSampler("PlanetDepth").withSampler("ChunkMap")
			.withDepthTestFunction(DepthTestFunction.LEQUAL_DEPTH_TEST).withDepthWrite(true).withColorWrite(false).withoutBlend());

	private PlanetPipelines() {
	}

	/** Loading this class registers everything. */
	public static void init() {
	}

	private static RenderPipeline.Builder base(String name, String vertex, String fragment) {
		return RenderPipeline.builder()
				.withLocation(WhereSpaceExists.id("pipeline/" + name))
				.withVertexShader(WhereSpaceExists.id("core/" + vertex))
				.withFragmentShader(WhereSpaceExists.id("core/" + fragment))
				.withVertexFormat(DefaultVertexFormat.EMPTY, VertexFormat.Mode.TRIANGLES)
				.withCull(false)
				.withUniform("PlanetFrame", UniformType.UNIFORM_BUFFER);
	}

	private static RenderPipeline land(boolean blocky, boolean masked) {
		RenderPipeline.Builder builder = base("planet" + (blocky ? "_blocks" : "") + (masked ? "_masked" : ""), "planet", "planet")
				.withUniform("Patches", UniformType.UNIFORM_BUFFER)
				.withSampler("HeightMap").withSampler("ColorMap").withSampler("Transmittance").withSampler("SkyView").withSampler("CloudMap")
				.withDepthTestFunction(DepthTestFunction.LEQUAL_DEPTH_TEST).withDepthWrite(true).withoutBlend();
		if (blocky) {
			builder.withShaderDefine("BLOCKY");
		}
		if (masked) {
			builder.withShaderDefine("MASKED").withSampler("ChunkMap");
		}
		return register(builder);
	}

	private static RenderPipeline register(RenderPipeline.Builder builder) {
		return RenderPipelines.register(builder.build());
	}

	private static Fullscreen fullscreen(String name) {
		return new Fullscreen(base(name, "fullscreen", name).withDepthTestFunction(DepthTestFunction.NO_DEPTH_TEST).withDepthWrite(false).withoutBlend());
	}

	private record Fullscreen(RenderPipeline.Builder builder) {
		private Fullscreen withSampler(String name) {
			this.builder.withSampler(name);
			return this;
		}

		private Fullscreen blended(BlendFunction blend) {
			this.builder.withBlend(blend);
			return this;
		}

		private RenderPipeline register() {
			return PlanetPipelines.register(this.builder);
		}
	}
}
