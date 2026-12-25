package dev.crumplezone.client.render;

import com.mojang.blaze3d.pipeline.BlendFunction;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.platform.DestFactor;
import com.mojang.blaze3d.platform.SourceFactor;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import dev.crumplezone.CrumpleZone;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.client.renderer.rendertype.LayeringTransform;
import net.minecraft.client.renderer.rendertype.RenderSetup;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.rendertype.TextureTransform;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Mth;
import net.minecraft.world.attribute.EnvironmentAttributes;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector3f;

import java.lang.reflect.Method;

/** Car paint, glass and light, with plain vanilla materials to fall back on when a shader pack takes over. */
public final class CarRenderTypes {
	public static final Identifier ATLAS = CrumpleZone.id("textures/entity/atlas.png");
	public static final Identifier GLOW = CrumpleZone.id("textures/effect/glow.png");
	public static final Identifier BEAM = CrumpleZone.id("textures/effect/beam.png");
	public static final Identifier SHADOW = CrumpleZone.id("textures/effect/shadow.png");
	public static final Identifier SKID = CrumpleZone.id("textures/effect/skid.png");

	/** Sun, sky and wetness, smuggled to the shader in the texture matrix. */
	private static final Matrix4f WEATHER = new Matrix4f();
	private static final TextureTransform WEATHER_TRANSFORM = new TextureTransform("crumplezone_weather", () -> WEATHER);

	private static final RenderPipeline BODY_PIPELINE = car("car").withCull(false).build();
	private static final RenderPipeline GLASS_PIPELINE = car("car_glass").withShaderDefine("GLASS").withBlend(BlendFunction.TRANSLUCENT_PREMULTIPLIED_ALPHA)
			.withCull(false).withDepthWrite(false).build();
	private static final RenderPipeline GLOW_PIPELINE = light("glow").withBlend(BlendFunction.ADDITIVE).build();
	/** Adds light in proportion to what is already there, like a lamp would. */
	private static final RenderPipeline BEAM_PIPELINE = light("beam").withBlend(new BlendFunction(SourceFactor.DST_COLOR, DestFactor.ONE, SourceFactor.ZERO, DestFactor.ONE)).build();

	public static final RenderType BODY = RenderType.create("crumplezone_body",
			RenderSetup.builder(BODY_PIPELINE).withTexture("Sampler0", ATLAS).useLightmap().setTextureTransform(WEATHER_TRANSFORM).bufferSize(1 << 20).createRenderSetup());
	public static final RenderType GLASS = RenderType.create("crumplezone_glass",
			RenderSetup.builder(GLASS_PIPELINE).withTexture("Sampler0", ATLAS).useLightmap().setTextureTransform(WEATHER_TRANSFORM).sortOnUpload().bufferSize(1 << 16).createRenderSetup());
	public static final RenderType GLOWS = RenderType.create("crumplezone_glow",
			RenderSetup.builder(GLOW_PIPELINE).withTexture("Sampler0", GLOW).createRenderSetup());
	public static final RenderType BEAMS = RenderType.create("crumplezone_beam",
			RenderSetup.builder(BEAM_PIPELINE).withTexture("Sampler0", BEAM).setLayeringTransform(LayeringTransform.VIEW_OFFSET_Z_LAYERING).createRenderSetup());

	private static Method irisInstance;
	private static Method irisActive;
	private static boolean plain;

	static {
		if (FabricLoader.getInstance().isModLoaded("iris")) {
			try {
				Class<?> api = Class.forName("net.irisshaders.iris.api.v0.IrisApi");
				irisInstance = api.getMethod("getInstance");
				irisActive = api.getMethod("isShaderPackInUse");
			} catch (ReflectiveOperationException e) {
				CrumpleZone.LOGGER.warn("Could not talk to Iris; cars keep their own paint shader", e);
			}
		}
	}

	private CarRenderTypes() {
	}

	private static RenderPipeline.Builder car(String name) {
		return RenderPipeline.builder(RenderPipelines.MATRICES_FOG_LIGHT_DIR_SNIPPET).withLocation(CrumpleZone.id("pipeline/" + name))
				.withVertexShader(CrumpleZone.id("core/car")).withFragmentShader(CrumpleZone.id("core/car")).withSampler("Sampler0").withSampler("Sampler2")
				.withVertexFormat(DefaultVertexFormat.NEW_ENTITY, VertexFormat.Mode.QUADS);
	}

	private static RenderPipeline.Builder light(String name) {
		return RenderPipeline.builder(RenderPipelines.MATRICES_FOG_LIGHT_DIR_SNIPPET).withLocation(CrumpleZone.id("pipeline/" + name))
				.withVertexShader(CrumpleZone.id("core/light")).withFragmentShader(CrumpleZone.id("core/light")).withSampler("Sampler0")
				.withVertexFormat(DefaultVertexFormat.NEW_ENTITY, VertexFormat.Mode.QUADS).withCull(false).withDepthWrite(false);
	}

	/** True while a shader pack is in charge and our own shaders would be ignored. */
	public static boolean plain() {
		return plain;
	}

	public static RenderType body() {
		return plain ? RenderTypes.entityCutoutNoCull(ATLAS) : BODY;
	}

	public static RenderType glass() {
		return plain ? RenderTypes.entityTranslucent(ATLAS) : GLASS;
	}

	public static RenderType glow() {
		return plain ? RenderTypes.eyes(GLOW) : GLOWS;
	}

	/** Once per frame, before anything is drawn. */
	public static void frame(ClientLevel level, Camera camera, float partial) {
		plain = false;
		if (irisActive != null) {
			try {
				plain = (boolean) irisActive.invoke(irisInstance.invoke(null));
			} catch (ReflectiveOperationException e) {
				irisActive = null;
			}
		}
		float a = camera.attributeProbe().getValue(EnvironmentAttributes.SUN_ANGLE, partial) * Mth.DEG_TO_RAD;
		int sky = camera.attributeProbe().getValue(EnvironmentAttributes.SKY_COLOR, partial);
		float rain = level.getRainLevel(partial);
		boolean open = level.dimensionType().hasSkyLight();
		// Leaning the sun a little to the south keeps the sides of a car from going flat at noon.
		Vector3f sun = new Vector3f(-Mth.sin(a), Mth.cos(a), 0.38f).normalize();
		float day = open ? Mth.clamp(sun.y * 3.2f + 0.25f, 0.02f, 1) : 0.25f;
		float glare = open ? Mth.clamp(sun.y * 6 + 0.4f, 0, 1) * (1 - rain) : 0;
		if (open && sun.y < -0.05f) {
			// The moon takes over.
			sun.set(-sun.x, -sun.y, sun.z);
			glare = 0.10f * (1 - rain);
		}
		Vec3 p = camera.position();
		WEATHER.set(sun.x, sun.y, sun.z, day * (1 - 0.45f * rain),
				(sky >> 16 & 255) / 255f, (sky >> 8 & 255) / 255f, (sky & 255) / 255f, glare,
				(float) Mth.positiveModulo(p.x, 4096), (float) Mth.positiveModulo(p.y, 4096), (float) Mth.positiveModulo(p.z, 4096), rain,
				0, 0, 0, 1);
	}
}
