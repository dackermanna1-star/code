package dev.criticality.client.render;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.GpuTexture;
import com.mojang.blaze3d.textures.GpuTextureView;
import com.mojang.blaze3d.textures.TextureFormat;
import java.nio.ByteBuffer;
import org.lwjgl.system.MemoryUtil;

/** Small square single channel texture whose texels are heights around a reference, in fixed point. */
public final class HeightTexture implements AutoCloseable {
	private final int size;
	private final ByteBuffer data;
	private GpuTexture texture;
	private GpuTextureView view;
	private boolean dirty = true;

	public HeightTexture(int size) {
		this.size = size;
		data = MemoryUtil.memAlloc(size * size);
		MemoryUtil.memSet(data, 128);
	}

	/** Stores a height in units of {@code 1 / 128} of the representable range, clamped. */
	public void set(int x, int y, int value) {
		data.put(x + y * size, (byte) Math.clamp(value + 128, 0, 255));
	}

	public void markDirty() {
		dirty = true;
	}

	/** Render thread only, outside of a render pass. */
	GpuTextureView upload() {
		if (texture == null) {
			texture = RenderSystem.getDevice().createTexture(() -> "criticality/heights", GpuTexture.USAGE_TEXTURE_BINDING | GpuTexture.USAGE_COPY_DST,
					TextureFormat.RED8, size, size, 1, 1);
			view = RenderSystem.getDevice().createTextureView(texture);
		}
		if (dirty) {
			dirty = false;
			RenderSystem.getDevice().createCommandEncoder().writeToTexture(texture, data, NativeImage.Format.LUMINANCE, 0, 0, 0, 0, size, size);
		}
		return view;
	}

	@Override
	public void close() {
		MemoryUtil.memFree(data);
		if (texture != null) {
			view.close();
			texture.close();
		}
	}
}
