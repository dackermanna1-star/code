package dev.criticality.client.render;

import com.mojang.blaze3d.opengl.GlStateManager;
import com.mojang.blaze3d.opengl.GlTexture;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.GpuTexture;
import com.mojang.blaze3d.textures.GpuTextureView;
import com.mojang.blaze3d.textures.TextureFormat;
import dev.criticality.Criticality;
import java.nio.ByteBuffer;
import org.lwjgl.opengl.GL11;
import org.lwjgl.opengl.GL30;

/**
 * Colour target with floating point storage.
 *
 * <p>Blaze3D only knows 8 bit colour formats. A fireball needs radiance above 1 for bloom, so the storage of a regular
 * texture is respecified as RGBA16F right after it is created. This is the only raw OpenGL in the mod. Where it is not
 * possible (another graphics backend, or a driver which cannot render to half floats) the texture stays RGBA8 and the
 * shaders are compiled with {@code LDR_TARGETS}, which packs radiance into 8 bits.
 */
final class HdrTexture implements AutoCloseable {
	private static final int USAGE = GpuTexture.USAGE_TEXTURE_BINDING | GpuTexture.USAGE_RENDER_ATTACHMENT | GpuTexture.USAGE_COPY_DST | GpuTexture.USAGE_COPY_SRC;
	private static Boolean floatSupport;

	final GpuTexture texture;
	final GpuTextureView view;
	final int width;
	final int height;

	HdrTexture(String label, int width, int height) {
		this.width = width;
		this.height = height;
		texture = RenderSystem.getDevice().createTexture(() -> "criticality/" + label, USAGE, TextureFormat.RGBA8, width, height, 1, 1);
		if (floatSupported()) {
			respecify(texture, width, height);
		}
		view = RenderSystem.getDevice().createTextureView(texture);
	}

	/** Whether targets hold half floats. Tested once with a tiny texture. */
	static boolean floatSupported() {
		if (floatSupport == null) {
			floatSupport = probe();
			if (!floatSupport) {
				Criticality.LOGGER.info("Half float render targets are unavailable, using 8 bit targets for the volumetrics");
			}
		}
		return floatSupport;
	}

	private static boolean probe() {
		if (Boolean.getBoolean("criticality.ldr")) {
			return false;
		}
		GpuTexture test = RenderSystem.getDevice().createTexture(() -> "criticality/probe", USAGE, TextureFormat.RGBA8, 4, 4, 1, 1);
		try {
			if (!(test instanceof GlTexture gl)) {
				return false;
			}
			if (!respecify(test, 4, 4)) {
				return false;
			}
			int previous = GL11.glGetInteger(GL30.GL_DRAW_FRAMEBUFFER_BINDING);
			int fbo = GL30.glGenFramebuffers();
			GL30.glBindFramebuffer(GL30.GL_DRAW_FRAMEBUFFER, fbo);
			GL30.glFramebufferTexture2D(GL30.GL_DRAW_FRAMEBUFFER, GL30.GL_COLOR_ATTACHMENT0, GL11.GL_TEXTURE_2D, gl.glId(), 0);
			boolean complete = GL30.glCheckFramebufferStatus(GL30.GL_DRAW_FRAMEBUFFER) == GL30.GL_FRAMEBUFFER_COMPLETE;
			GL30.glBindFramebuffer(GL30.GL_DRAW_FRAMEBUFFER, previous);
			GL30.glDeleteFramebuffers(fbo);
			return complete;
		} catch (RuntimeException e) {
			Criticality.LOGGER.warn("Could not probe half float targets", e);
			return false;
		} finally {
			test.close();
		}
	}

	private static boolean respecify(GpuTexture texture, int width, int height) {
		GlStateManager.clearGlErrors();
		GlStateManager._bindTexture(((GlTexture) texture).glId());
		GL11.glTexImage2D(GL11.GL_TEXTURE_2D, 0, GL30.GL_RGBA16F, width, height, 0, GL11.GL_RGBA, GL30.GL_HALF_FLOAT, (ByteBuffer) null);
		return GlStateManager._getError() == GL11.GL_NO_ERROR;
	}

	@Override
	public void close() {
		view.close();
		texture.close();
	}
}
