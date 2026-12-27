package dev.wherespaceexists.client.planet;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.TextureFormat;
import dev.wherespaceexists.client.GpuImages;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.core.BlockPos;
import org.lwjgl.system.MemoryUtil;

import java.nio.ByteBuffer;

/** Tracks which real chunks are on screen, so the planet can leave a hole of exactly that shape. */
final class ChunkCoverage implements AutoCloseable {
	static final int SIZE = 128;

	final GpuImages.Image image = GpuImages.create("chunk coverage", TextureFormat.RED8, SIZE, SIZE, 1);
	private final ByteBuffer pixels = MemoryUtil.memCalloc(SIZE * SIZE);
	private final BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
	private int centerX;
	private int centerZ;
	private int radius;
	private boolean changed = true;

	void update(LevelRenderer renderer, ExploredChunks explored, int chunkX, int chunkZ, int renderDistance) {
		int limit = Math.min(renderDistance + 1, SIZE / 2 - 1);
		int previous = Math.max(this.radius, limit);
		if (chunkX != this.centerX || chunkZ != this.centerZ) {
			// Anything that wrapped round now stands for somewhere else entirely.
			for (int z = this.centerZ - previous; z <= this.centerZ + previous; z++) {
				for (int x = this.centerX - previous; x <= this.centerX + previous; x++) {
					if (Math.abs(x - chunkX) > limit || Math.abs(z - chunkZ) > limit) {
						this.set(x, z, false);
					}
				}
			}
		}
		this.centerX = chunkX;
		this.centerZ = chunkZ;
		this.radius = limit;
		for (int z = chunkZ - limit; z <= chunkZ + limit; z++) {
			for (int x = chunkX - limit; x <= chunkX + limit; x++) {
				this.set(x, z, this.isDrawn(renderer, explored, x, z));
			}
		}
		if (this.changed) {
			this.changed = false;
			RenderSystem.getDevice().createCommandEncoder()
					.writeToTexture(this.image.texture(), this.pixels, NativeImage.Format.LUMINANCE, 0, 0, 0, 0, SIZE, SIZE);
		}
	}

	private boolean isDrawn(LevelRenderer renderer, ExploredChunks explored, int x, int z) {
		ExploredChunks.Snapshot snapshot = explored.get(x, z);
		return snapshot != null
				&& renderer.isSectionCompiledAndVisible(this.pos.set((x << 4) + 8, snapshot.highest() - 1, (z << 4) + 8))
				&& renderer.isSectionCompiledAndVisible(this.pos.set((x << 4) + 8, snapshot.lowest(), (z << 4) + 8));
	}

	void clear() {
		MemoryUtil.memSet(this.pixels, 0);
		this.changed = true;
	}

	private void set(int x, int z, boolean drawn) {
		int at = (x & SIZE - 1) + (z & SIZE - 1) * SIZE;
		byte value = (byte) (drawn ? 255 : 0);
		if (this.pixels.get(at) != value) {
			this.pixels.put(at, value);
			this.changed = true;
		}
	}

	private boolean get(int x, int z) {
		return Math.abs(x - this.centerX) <= this.radius && Math.abs(z - this.centerZ) <= this.radius
				&& this.pixels.get((x & SIZE - 1) + (z & SIZE - 1) * SIZE) != 0;
	}

	enum Overlap {
		NONE, PARTIAL, FULL
	}

	/** How much of a square of ground is taken up by real chunks. */
	Overlap overlap(int blockX, int blockZ, int size) {
		int x0 = blockX >> 4;
		int z0 = blockZ >> 4;
		int x1 = blockX + size - 1 >> 4;
		int z1 = blockZ + size - 1 >> 4;
		if (x1 < this.centerX - this.radius || x0 > this.centerX + this.radius || z1 < this.centerZ - this.radius || z0 > this.centerZ + this.radius) {
			return Overlap.NONE;
		}
		if (x1 - x0 > this.radius * 2) {
			return Overlap.PARTIAL;
		}
		boolean any = false;
		boolean all = true;
		for (int z = z0; z <= z1; z++) {
			for (int x = x0; x <= x1; x++) {
				if (this.get(x, z)) {
					any = true;
				} else {
					all = false;
				}
				if (any && !all) {
					return Overlap.PARTIAL;
				}
			}
		}
		return all ? Overlap.FULL : Overlap.NONE;
	}

	@Override
	public void close() {
		this.image.close();
		MemoryUtil.memFree(this.pixels);
	}
}
