package dev.criticality.client.render;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.GpuTexture;
import com.mojang.blaze3d.textures.GpuTextureView;
import com.mojang.blaze3d.textures.TextureFormat;
import dev.criticality.client.config.QualityPreset;

/** Owns every intermediate target. Allocated on the first detonation and released when the last one is gone. */
final class RenderTargets implements AutoCloseable {
	static final int BLOOM_LEVELS = 5;

	HdrTexture volume;
	final HdrTexture[] bloomDown = new HdrTexture[BLOOM_LEVELS];
	/** Level {@code i} holds the sum of all levels from {@code i} upwards. The coarsest level needs no copy. */
	final HdrTexture[] bloomUp = new HdrTexture[BLOOM_LEVELS - 1];
	GpuTexture sceneCopy;
	GpuTextureView sceneCopyView;

	void resize(int width, int height, QualityPreset quality) {
		double pixels = (double) width * height;
		double side = Math.min(quality.resolution(), Math.sqrt(quality.maxPixels() / pixels));
		int w = Math.max((int) Math.round(width * side), 32);
		int h = Math.max((int) Math.round(height * side), 32);
		if (volume == null || volume.width != w || volume.height != h) {
			closeVolume();
			volume = new HdrTexture("volume", w, h);
			for (int i = 0; i < BLOOM_LEVELS; i++) {
				int bw = Math.max(w >> i + 1, 2);
				int bh = Math.max(h >> i + 1, 2);
				bloomDown[i] = new HdrTexture("bloom_down_" + i, bw, bh);
				if (i < bloomUp.length) {
					bloomUp[i] = new HdrTexture("bloom_up_" + i, bw, bh);
				}
			}
		}
		if (sceneCopy == null || sceneCopy.getWidth(0) != width || sceneCopy.getHeight(0) != height) {
			closeScene();
			sceneCopy = RenderSystem.getDevice().createTexture(() -> "criticality/scene", GpuTexture.USAGE_TEXTURE_BINDING | GpuTexture.USAGE_COPY_DST,
					TextureFormat.RGBA8, width, height, 1, 1);
			sceneCopyView = RenderSystem.getDevice().createTextureView(sceneCopy);
		}
	}

	private void closeVolume() {
		if (volume != null) {
			volume.close();
			volume = null;
			for (HdrTexture t : bloomDown) {
				t.close();
			}
			for (HdrTexture t : bloomUp) {
				t.close();
			}
		}
	}

	private void closeScene() {
		if (sceneCopy != null) {
			sceneCopyView.close();
			sceneCopy.close();
			sceneCopy = null;
			sceneCopyView = null;
		}
	}

	@Override
	public void close() {
		closeVolume();
		closeScene();
	}
}
