package dev.stratus.client.render;

import com.mojang.blaze3d.systems.GpuDevice;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.GpuTexture;
import com.mojang.blaze3d.textures.GpuTextureView;
import com.mojang.blaze3d.textures.TextureFormat;
import org.jspecify.annotations.Nullable;

/** An RGBA8 texture that can be rendered to and sampled, recreated when its size changes. */
final class ColorTarget implements AutoCloseable {
	private final String label;
	private @Nullable GpuTexture texture;
	private @Nullable GpuTextureView view;
	private int width;
	private int height;

	ColorTarget(String label) {
		this.label = label;
	}

	/** Returns true if the contents were lost because the texture had to be created again. */
	boolean ensureSize(int newWidth, int newHeight) {
		if (this.texture != null && this.width == newWidth && this.height == newHeight) {
			return false;
		}

		this.close();
		GpuDevice device = RenderSystem.getDevice();
		this.texture = device.createTexture(this.label, GpuTexture.USAGE_RENDER_ATTACHMENT | GpuTexture.USAGE_TEXTURE_BINDING | GpuTexture.USAGE_COPY_DST,
				TextureFormat.RGBA8, newWidth, newHeight, 1, 1);
		this.view = device.createTextureView(this.texture);
		this.width = newWidth;
		this.height = newHeight;
		return true;
	}

	GpuTextureView view() {
		if (this.view == null) {
			throw new IllegalStateException(this.label + " used before it was allocated");
		}

		return this.view;
	}

	@Override
	public void close() {
		if (this.view != null) {
			this.view.close();
			this.view = null;
		}

		if (this.texture != null) {
			this.texture.close();
			this.texture = null;
		}
	}
}
