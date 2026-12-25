package dev.crumplezone.client;

import com.mojang.blaze3d.pipeline.BlendFunction;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.platform.DepthTestFunction;
import com.mojang.blaze3d.platform.DestFactor;
import com.mojang.blaze3d.platform.SourceFactor;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.crumplezone.CrumpleZone;
import dev.crumplezone.config.Config;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.client.renderer.rendertype.RenderSetup;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.resources.Identifier;

/** GPU state for everything the mod draws in the world. */
final class CarPipelines {
	static final Identifier ATLAS = CrumpleZone.id("textures/entity/car.png");
	static final Identifier EFFECTS = CrumpleZone.id("textures/effect/effects.png");

	private static final RenderPipeline.Snippet CAR = RenderPipeline.builder(RenderPipelines.MATRICES_FOG_LIGHT_DIR_SNIPPET)
			.withVertexShader(CrumpleZone.id("core/car")).withFragmentShader(CrumpleZone.id("core/car")).withSampler("Sampler0").withSampler("Sampler2")
			.withVertexFormat(DefaultVertexFormat.NEW_ENTITY, VertexFormat.Mode.QUADS).withCull(false).buildSnippet();
	private static final RenderPipeline BODY_PIPELINE = RenderPipelines.register(RenderPipeline.builder(CAR).withLocation(CrumpleZone.id("pipeline/car")).build());
	private static final RenderPipeline GLASS_PIPELINE = RenderPipelines.register(RenderPipeline.builder(CAR).withLocation(CrumpleZone.id("pipeline/car_glass"))
			.withShaderDefine("GLASS").withBlend(BlendFunction.TRANSLUCENT_PREMULTIPLIED_ALPHA).withDepthWrite(false).build());

	private static final RenderPipeline.Snippet EFFECT = RenderPipeline.builder(RenderPipelines.MATRICES_FOG_SNIPPET)
			.withVertexShader(CrumpleZone.id("core/effect")).withFragmentShader(CrumpleZone.id("core/effect")).withSampler("Sampler0").withSampler("Sampler2")
			.withVertexFormat(DefaultVertexFormat.PARTICLE, VertexFormat.Mode.QUADS).withCull(false).withDepthWrite(false).buildSnippet();
	private static final RenderPipeline SMOKE_PIPELINE = RenderPipelines.register(RenderPipeline.builder(EFFECT).withLocation(CrumpleZone.id("pipeline/smoke"))
			.withBlend(BlendFunction.TRANSLUCENT).build());
	private static final RenderPipeline GLOW_PIPELINE = RenderPipelines.register(RenderPipeline.builder(EFFECT).withLocation(CrumpleZone.id("pipeline/glow"))
			.withShaderDefine("GLOWING").withBlend(BlendFunction.LIGHTNING).build());
	private static final RenderPipeline DECAL_PIPELINE = RenderPipelines.register(RenderPipeline.builder(EFFECT).withLocation(CrumpleZone.id("pipeline/decal"))
			.withBlend(BlendFunction.TRANSLUCENT).withDepthBias(-1, -8).build());

	/** Headlights brighten what is already there rather than painting over it. */
	private static final RenderPipeline BEAM_PIPELINE = RenderPipelines.register(RenderPipeline.builder(RenderPipelines.MATRICES_FOG_SNIPPET)
			.withLocation(CrumpleZone.id("pipeline/beam")).withVertexShader(CrumpleZone.id("core/beam")).withFragmentShader(CrumpleZone.id("core/beam"))
			.withVertexFormat(DefaultVertexFormat.NEW_ENTITY, VertexFormat.Mode.QUADS).withDepthTestFunction(DepthTestFunction.LEQUAL_DEPTH_TEST).withCull(false)
			.withDepthWrite(false).withDepthBias(-1, -6).withBlend(new BlendFunction(SourceFactor.DST_COLOR, DestFactor.ONE, SourceFactor.ZERO, DestFactor.ONE)).build());

	private static final RenderType BODY = RenderType.create("crumplezone_car", RenderSetup.builder(BODY_PIPELINE)
			.withTexture("Sampler0", ATLAS, () -> RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR)).useLightmap().bufferSize(1 << 22).createRenderSetup());
	private static final RenderType GLASS = RenderType.create("crumplezone_car_glass", RenderSetup.builder(GLASS_PIPELINE)
			.withTexture("Sampler0", ATLAS, () -> RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR)).useLightmap().sortOnUpload().bufferSize(1 << 18)
			.createRenderSetup());
	static final RenderType SMOKE = effect("crumplezone_smoke", SMOKE_PIPELINE);
	static final RenderType GLOW = effect("crumplezone_glow", GLOW_PIPELINE);
	static final RenderType DECAL = effect("crumplezone_decal", DECAL_PIPELINE);
	static final RenderType BEAM = RenderType.create("crumplezone_beam", RenderSetup.builder(BEAM_PIPELINE).bufferSize(1 << 18).createRenderSetup());

	private static final boolean IRIS = FabricLoader.getInstance().isModLoaded("iris");

	private CarPipelines() {
	}

	private static RenderType effect(String name, RenderPipeline pipeline) {
		return RenderType.create(name, RenderSetup.builder(pipeline).withTexture("Sampler0", EFFECTS, () -> RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR))
				.useLightmap().bufferSize(1 << 18).createRenderSetup());
	}

	/** Loads the class, and with it registers the pipelines before the game compiles them. */
	static void register() {
	}

	/** Whether to draw with the mod's own shader. Shader packs replace entity shaders and know nothing of ours. */
	static boolean custom() {
		return Config.client().carShader && !(IRIS && Iris.active());
	}

	static RenderType body(boolean custom) {
		return custom ? BODY : RenderTypes.entityCutoutNoCull(ATLAS);
	}

	static RenderType glass(boolean custom) {
		return custom ? GLASS : RenderTypes.entityTranslucent(ATLAS);
	}

	/** Asks Iris, without depending on it, whether a shader pack is in use. */
	private static final class Iris {
		private static Object api;
		private static java.lang.reflect.Method inUse;

		static {
			try {
				Class<?> type = Class.forName("net.irisshaders.iris.api.v0.IrisApi");
				api = type.getMethod("getInstance").invoke(null);
				inUse = type.getMethod("isShaderPackInUse");
			} catch (ReflectiveOperationException | LinkageError e) {
				CrumpleZone.LOG.warn("Could not reach Iris; drawing cars with the vanilla shader", e);
			}
		}

		static boolean active() {
			try {
				return inUse == null || (boolean) inUse.invoke(api);
			} catch (ReflectiveOperationException e) {
				return true;
			}
		}
	}
}
