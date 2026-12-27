package dev.wherespaceexists.client;

import com.mojang.blaze3d.opengl.GlStateManager;
import com.mojang.blaze3d.opengl.GlTexture;
import com.mojang.blaze3d.systems.GpuDevice;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.GpuTexture;
import com.mojang.blaze3d.textures.GpuTextureView;
import com.mojang.blaze3d.textures.TextureFormat;
import org.jspecify.annotations.Nullable;
import org.lwjgl.opengl.GL30C;

import java.nio.FloatBuffer;

/** Creates textures, including the half-float ones the game's own abstraction does not offer. */
public final class GpuImages {
	private static final int USAGE = GpuTexture.USAGE_COPY_DST | GpuTexture.USAGE_TEXTURE_BINDING | GpuTexture.USAGE_RENDER_ATTACHMENT;

	/** A texture together with a view of it. */
	public record Image(GpuTexture texture, GpuTextureView view) implements AutoCloseable {
		@Override
		public void close() {
			this.view.close();
			this.texture.close();
		}
	}

	private GpuImages() {
	}

	public static Image create(String name, TextureFormat format, int width, int height, int mipLevels) {
		GpuDevice device = RenderSystem.getDevice();
		GpuTexture texture = device.createTexture("Where Space Exists / " + name, USAGE, format, width, height, 1, mipLevels);
		return new Image(texture, device.createTextureView(texture));
	}

	/** Light needs far more range than eight bits. The game sees an ordinary texture; only its storage differs. */
	public static Image createHalfFloat(String name, int width, int height, @Nullable FloatBuffer rgba) {
		Image image = create(name, TextureFormat.RGBA8, width, height, 1);
		GlStateManager._bindTexture(((GlTexture) image.texture).glId());
		GlStateManager._pixelStore(GL30C.GL_UNPACK_ROW_LENGTH, 0);
		GlStateManager._pixelStore(GL30C.GL_UNPACK_SKIP_ROWS, 0);
		GlStateManager._pixelStore(GL30C.GL_UNPACK_SKIP_PIXELS, 0);
		GlStateManager._pixelStore(GL30C.GL_UNPACK_ALIGNMENT, 4);
		GL30C.glTexImage2D(GL30C.GL_TEXTURE_2D, 0, GL30C.GL_RGBA16F, width, height, 0, GL30C.GL_RGBA, GL30C.GL_FLOAT, rgba);
		return image;
	}
}
