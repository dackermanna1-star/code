package dev.fullstop.client.vfx;

import com.mojang.blaze3d.buffers.GpuBuffer;
import com.mojang.blaze3d.buffers.Std140Builder;
import com.mojang.blaze3d.buffers.Std140SizeCalculator;
import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.pipeline.TextureTarget;
import com.mojang.blaze3d.shaders.UniformType;
import com.mojang.blaze3d.systems.RenderPass;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import dev.fullstop.Config;
import dev.fullstop.Hero;
import dev.fullstop.FullStop;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalDouble;
import java.util.OptionalInt;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.renderer.MappableRingBuffer;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;

/** Full-screen passes: world-space refraction and stopped time, then screen-space impact effects. */
public final class PostFx {
	private static final int RIPPLES = 8, HEROES = 4;
	private static final RenderPipeline WORLD = RenderPipelines.register(RenderPipeline.builder(RenderPipelines.POST_PROCESSING_SNIPPET)
		.withLocation(FullStop.id("pipeline/world_fx"))
		.withVertexShader("core/screenquad").withFragmentShader(FullStop.id("post/world"))
		.withSampler("Scene").withSampler("SceneDepth").withUniform("WorldFx", UniformType.UNIFORM_BUFFER).build());
	private static final RenderPipeline SCREEN = RenderPipelines.register(RenderPipeline.builder(RenderPipelines.POST_PROCESSING_SNIPPET)
		.withLocation(FullStop.id("pipeline/screen_fx"))
		.withVertexShader("core/screenquad").withFragmentShader(FullStop.id("post/screen"))
		.withSampler("Scene").withUniform("ScreenFx", UniformType.UNIFORM_BUFFER).build());

	private static final class Ripple {
		Vec3 center;
		float strength, from, to, width, life, age;
		boolean air;
	}

	private static final List<Ripple> LIVE = new ArrayList<>();
	private static TextureTarget copy;
	private static MappableRingBuffer worldUbo, screenUbo;

	// screen state; each decays on its own
	private static float ink, inkSeed, lines, blur, chroma, vignette, vignetteTarget, bars, barsTarget, flash;
	private static float inkHold, lastImpact = -99;
	private static boolean inkInverted;
	private static int flashColor = Vfx.WHITE;
	private static Vec3 focus;
	private static float time;

	private PostFx() {
	}

	public static void init() {
		// loads the class so both pipelines are registered before shaders compile
	}

	/** An expanding spherical shell of bent light. */
	public static void ripple(Vec3 center, float strength, float from, float to, float width, float life, boolean air) {
		Ripple r = new Ripple();
		r.center = center;
		r.strength = strength;
		r.from = from;
		r.to = to;
		r.width = width;
		r.life = life;
		r.air = air;
		if (LIVE.size() >= RIPPLES) LIVE.removeFirst();
		LIVE.add(r);
	}

	/** A few frames printed in two colours of ink, converging on {@code at}. */
	public static void impact(Vec3 at, float ticks, float lineDensity) {
		if (!flashesAllowed()) return;
		// never a strobe: a flurry of kills shares one frame of ink, only the big finishes may cut in
		if (time - lastImpact < (ticks > 4 ? 6 : 16)) return;
		lastImpact = time;
		ink = 1;
		inkHold = Math.max(inkHold, ticks);
		lines = lineDensity;
		inkInverted = false;
		focus = at;
	}

	public static void flash(int color, float amount) {
		if (!flashesAllowed()) amount *= 0.25F;
		if (amount <= flash) return;
		flash = amount;
		flashColor = color;
	}

	public static void blur(Vec3 at, float amount, float aberration) {
		float k = Minecraft.getInstance().options.screenEffectScale().get().floatValue();
		blur = Math.max(blur, amount * k);
		chroma = Math.max(chroma, aberration * k);
		focus = at;
	}

	/** Held values: call every tick for as long as they should last. */
	public static void hold(float vignetteAmount, float letterbox) {
		vignetteTarget = Math.max(vignetteTarget, vignetteAmount);
		barsTarget = Math.max(barsTarget, letterbox);
	}

	public static float letterbox() {
		return bars;
	}

	private static boolean flashesAllowed() {
		return Config.get().impactFrames && !Minecraft.getInstance().options.hideLightningFlash().get();
	}

	/** Once per client tick, before effects call {@link #hold}. */
	public static void tick() {
		vignetteTarget = 0;
		barsTarget = 0;
	}

	public static void reset() {
		LIVE.clear();
		ink = inkHold = blur = chroma = vignette = bars = flash = 0;
		lastImpact = -99;
	}

	static void advance(float dt) {
		time += dt;
		LIVE.removeIf(r -> (r.age += dt) >= r.life);
		if (inkHold > 0) {
			float before = inkHold;
			inkHold -= dt;
			if ((int) (before * 0.9F) != (int) (Math.max(0, inkHold) * 0.9F)) inkInverted = !inkInverted;
			inkSeed = (int) time * 13.7F;
		} else {
			ink = Math.max(0, ink - dt * 0.55F);
		}
		blur *= (float) Math.pow(0.80, dt);
		chroma *= (float) Math.pow(0.82, dt);
		flash = Math.max(0, flash - dt * (0.08F + flash * 0.16F));
		vignette += (vignetteTarget - vignette) * (1 - (float) Math.pow(0.8, dt));
		bars += (barsTarget - bars) * (1 - (float) Math.pow(0.76, dt));
		if (bars < 0.0015F) bars = 0;
	}

	/** End of the world pass: effects, then refraction. */
	public static void world(Matrix4f view, Matrix4f projection, Camera camera) {
		boolean warp = Config.get().screenShaders && (!LIVE.isEmpty() || Pause.amount > 0.001F);
		if (!Vfx.active() && !warp) return;
		RenderTarget main = Minecraft.getInstance().getMainRenderTarget();
		ensureCopy(main);
		copy.copyDepthFrom(main);
		Vfx.render(view, camera, main, copy.getDepthTextureView());
		if (!warp) return;
		copyColor(main);
		if (worldUbo == null) {
			Std140SizeCalculator size = new Std140SizeCalculator().putMat4f().putVec4().putVec4();
			for (int i = 0; i < RIPPLES * 2 + HEROES; i++) size.putVec4();
			worldUbo = new MappableRingBuffer(() -> "Full Stop world fx", GpuBuffer.USAGE_UNIFORM | GpuBuffer.USAGE_MAP_WRITE, size.get());
		}
		Vec3 eye = camera.position();
		Matrix4f inverse = new Matrix4f(projection).mul(view).invert();
		try (GpuBuffer.MappedView m = RenderSystem.getDevice().createCommandEncoder().mapBuffer(worldUbo.currentBuffer(), false, true)) {
			Std140Builder b = Std140Builder.intoBuffer(m.data()).putMat4f(inverse);
			b.putVec4((float) (Pause.center.x - eye.x), (float) (Pause.center.y - eye.y), (float) (Pause.center.z - eye.z), Math.max(0.01F, Pause.radius));
			b.putVec4(Pause.amount, Pause.glow, time, (float) main.width / main.height);
			for (int i = 0; i < RIPPLES; i++) {
				if (i >= LIVE.size()) {
					b.putVec4(0, 0, 0, 1);
					continue;
				}
				Ripple r = LIVE.get(i);
				float t = r.age / r.life, e = 1 - (1 - t) * (1 - t);
				b.putVec4((float) (r.center.x - eye.x), (float) (r.center.y - eye.y), (float) (r.center.z - eye.z), Mth.lerp(e, r.from, r.to));
			}
			for (int i = 0; i < RIPPLES; i++) {
				if (i >= LIVE.size()) {
					b.putVec4(0, 1, 0, 0);
					continue;
				}
				Ripple r = LIVE.get(i);
				float t = r.age / r.life;
				b.putVec4(r.strength * (1 - t) * (1 - t * 0.5F), r.width, r.air ? 1 : 0, 0);
			}
			putHeroes(b, camera);
		}
		try (RenderPass pass = pass("Full Stop world fx", main)) {
			pass.setPipeline(WORLD);
			RenderSystem.bindDefaultUniforms(pass);
			pass.setUniform("WorldFx", worldUbo.currentBuffer());
			pass.bindTexture("Scene", copy.getColorTextureView(), RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR));
			pass.bindTexture("SceneDepth", copy.getDepthTextureView(), RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST));
			pass.draw(0, 3);
		}
		worldUbo.rotate();
	}

	/** Heroes keep their colour in stopped time. */
	private static void putHeroes(Std140Builder b, Camera camera) {
		int n = 0;
		Minecraft mc = Minecraft.getInstance();
		if (Pause.amount > 0.001F && mc.level != null) {
			float pt = mc.getDeltaTracker().getGameTimeDeltaPartialTick(false);
			for (AbstractClientPlayer p : mc.level.players()) {
				if (n == HEROES) break;
				if (!Hero.is(p) || p == mc.player && !camera.isDetached()) continue;
				Vec3 at = p.getPosition(pt).subtract(camera.position());
				b.putVec4((float) at.x, (float) at.y, (float) at.z, 1);
				n++;
			}
		}
		for (; n < HEROES; n++) b.putVec4(0, 0, 0, 0);
	}

	/** After the hand, before the HUD. */
	public static void screen() {
		if (ink + blur + chroma + vignette + bars + flash < 0.004F) return;
		if (!Config.get().screenShaders) return;
		Minecraft mc = Minecraft.getInstance();
		RenderTarget main = mc.getMainRenderTarget();
		ensureCopy(main);
		copyColor(main);
		if (screenUbo == null) {
			screenUbo = new MappableRingBuffer(() -> "Full Stop screen fx", GpuBuffer.USAGE_UNIFORM | GpuBuffer.USAGE_MAP_WRITE, 5 * 16);
		}
		float fx = 0.5F, fy = 0.5F;
		if (focus != null) {
			Camera cam = mc.gameRenderer.getMainCamera();
			Vec3 to = focus.subtract(cam.position());
			if (to.toVector3f().dot(cam.forwardVector()) > 0.2F) {
				Vec3 ndc = mc.gameRenderer.projectPointToScreen(focus);
				fx = Mth.clamp((float) ndc.x * 0.5F + 0.5F, 0.1F, 0.9F);
				fy = Mth.clamp((float) ndc.y * 0.5F + 0.5F, 0.1F, 0.9F);
			}
		}
		try (GpuBuffer.MappedView m = RenderSystem.getDevice().createCommandEncoder().mapBuffer(screenUbo.currentBuffer(), false, true)) {
			Std140Builder.intoBuffer(m.data())
				.putVec4(main.width, main.height, time, (float) main.width / main.height)
				.putVec4(fx, fy, blur, chroma)
				.putVec4(ink, inkInverted ? 1 : 0, inkSeed, lines)
				.putVec4(vignette, bars, flash, 0)
				.putVec4((flashColor >> 16 & 255) / 255F, (flashColor >> 8 & 255) / 255F, (flashColor & 255) / 255F, 1);
		}
		try (RenderPass pass = pass("Full Stop screen fx", main)) {
			pass.setPipeline(SCREEN);
			RenderSystem.bindDefaultUniforms(pass);
			pass.setUniform("ScreenFx", screenUbo.currentBuffer());
			pass.bindTexture("Scene", copy.getColorTextureView(), RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR));
			pass.draw(0, 3);
		}
		screenUbo.rotate();
	}

	private static RenderPass pass(String name, RenderTarget target) {
		return RenderSystem.getDevice().createCommandEncoder().createRenderPass(() -> name, target.getColorTextureView(), OptionalInt.empty(), null, OptionalDouble.empty());
	}

	private static void ensureCopy(RenderTarget main) {
		if (copy == null) copy = new TextureTarget("Full Stop scene copy", main.width, main.height, true);
		else if (copy.width != main.width || copy.height != main.height) copy.resize(main.width, main.height);
	}

	private static void copyColor(RenderTarget main) {
		RenderSystem.getDevice().createCommandEncoder().copyTextureToTexture(main.getColorTexture(), copy.getColorTexture(), 0, 0, 0, 0, 0, main.width, main.height);
	}
}
