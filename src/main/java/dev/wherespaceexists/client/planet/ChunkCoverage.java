package dev.wherespaceexists.client.planet;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.TextureFormat;
import dev.wherespaceexists.client.GpuImages;
import dev.wherespaceexists.client.compat.SodiumReach;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.chunk.CompiledSectionMesh;
import net.minecraft.client.renderer.chunk.SectionRenderDispatcher;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.FrustumIntersection;
import org.joml.Matrix4fc;
import org.lwjgl.system.MemoryUtil;

import java.nio.ByteBuffer;
import java.nio.IntBuffer;
import java.util.Arrays;

/** Tracks which real chunks are on screen, so the planet can leave a hole of exactly that shape. */
final class ChunkCoverage implements AutoCloseable {
	static final int SIZE = 128;
	private static final int FINISHED = -1;

	final GpuImages.Image image = GpuImages.create("chunk coverage", TextureFormat.RGBA8, SIZE, SIZE, 1);
	private final ByteBuffer pixels = MemoryUtil.memCalloc(SIZE * SIZE * 4);
	private final IntBuffer sections = this.pixels.asIntBuffer();
	private final boolean[] pending = new boolean[SIZE * SIZE];
	private final long[] listed = new long[SIZE * SIZE];
	private final BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
	private final FrustumIntersection frustum = new FrustumIntersection();
	private Vec3 camera = Vec3.ZERO;
	private boolean cameraChunkLoaded;
	private int centerX;
	private int centerZ;
	private int radius;
	private boolean changed = true;

	void update(LevelRenderer renderer, ExploredChunks explored, Vec3 camera, Matrix4fc viewProjection, boolean cameraChunkLoaded,
			int renderDistance) {
		int chunkX = Mth.floor(camera.x) >> 4;
		int chunkZ = Mth.floor(camera.z) >> 4;
		int limit = Math.min(renderDistance + 1, SIZE / 2 - 1);
		int previous = Math.max(this.radius, limit);
		if (chunkX != this.centerX || chunkZ != this.centerZ) {
			// Anything that wrapped round now stands for somewhere else entirely.
			for (int z = this.centerZ - previous; z <= this.centerZ + previous; z++) {
				for (int x = this.centerX - previous; x <= this.centerX + previous; x++) {
					if (Math.abs(x - chunkX) > limit || Math.abs(z - chunkZ) > limit) {
						this.set(x, z, 0);
					}
				}
			}
		}
		this.centerX = chunkX;
		this.centerZ = chunkZ;
		this.radius = limit;
		this.camera = camera;
		this.cameraChunkLoaded = cameraChunkLoaded;
		this.frustum.set(viewProjection);
		this.readVisible(renderer, explored);
		for (int z = chunkZ - limit; z <= chunkZ + limit; z++) {
			for (int x = chunkX - limit; x <= chunkX + limit; x++) {
				this.set(x, z, this.drawnSections(renderer, explored, x, z, renderDistance));
			}
		}
		if (this.changed) {
			this.changed = false;
			RenderSystem.getDevice().createCommandEncoder()
					.writeToTexture(this.image.texture(), this.pixels, NativeImage.Format.RGBA, 0, 0, 0, 0, SIZE, SIZE);
		}
	}

	/**
	 * Which sections of this chunk's surface the game is putting on screen in this very frame, as bits for the planet
	 * shader. Being built is not enough: after a fast climb or fall the game needs a moment to notice sections it already
	 * has, and it may draw the top of a cliff without its foot. The planet stays wherever nothing else would be.
	 */
	private int drawnSections(LevelRenderer renderer, ExploredChunks explored, int x, int z, int renderDistance) {
		ExploredChunks.Snapshot snapshot = explored.get(x, z);
		int at = index(x, z);
		if (snapshot == null || this.pending[at] || !SodiumReach.covers(this.camera.y - snapshot.lowest(), renderDistance)) {
			return 0;
		}
		int lowest = snapshot.lowest() >> 4;
		int highest = snapshot.highest() >> 4;
		if (SodiumReach.knows() && this.cameraChunkLoaded) {
			for (int section = snapshot.deepest() >> 4; section < lowest; section++) {
				if (SodiumReach.draws(x, section, z) && !this.isBuilt(renderer, x, section, z)) {
					return 0;
				}
			}
		}
		long drawn = 0L;
		boolean visible = false;
		boolean finished = true;
		for (int section = lowest; section <= highest; section++) {
			if (this.isListed(x, section, z, section - lowest, at) && this.isBuilt(renderer, x, section, z)) {
				visible = true;
				drawn |= 1L << Math.min(section - lowest, 63);
			} else if (this.isInView(x, section, z)) {
				visible = true;
				finished = false;
			} else {
				drawn |= 1L << Math.min(section - lowest, 63);
			}
		}
		if (!visible) {
			// Nothing of it is in view, so the answer cannot be seen. Leaving it alone saves an upload.
			return this.sections.get(at);
		}
		if (finished) {
			return FINISHED;
		}
		// Heights outside the surveyed range follow the nearest section inside it.
		int bits = 0;
		int middle = lowest + highest >> 1;
		for (int section = middle - 15; section <= middle + 15; section++) {
			if ((drawn >>> Math.min(Mth.clamp(section, lowest, highest) - lowest, 63) & 1L) != 0L) {
				bits |= 1 << Math.floorMod(section, 31);
			}
		}
		return bits;
	}

	private boolean isBuilt(LevelRenderer renderer, int x, int y, int z) {
		return renderer.isSectionCompiledAndVisible(this.pos.set((x << 4) + 8, (y << 4) + 8, (z << 4) + 8));
	}

	private boolean isListed(int x, int y, int z, int bit, int at) {
		if (SodiumReach.isLoaded()) {
			return !this.cameraChunkLoaded || SodiumReach.draws(x, y, z);
		}
		return bit > 63 || (this.listed[at] >>> bit & 1L) != 0L;
	}

	private boolean isInView(int x, int y, int z) {
		float minX = (float) ((x << 4) - this.camera.x);
		float minY = (float) ((y << 4) - this.camera.y);
		float minZ = (float) ((z << 4) - this.camera.z);
		return this.frustum.testAab(minX, minY, minZ, minX + 16.0F, minY + 16.0F, minZ + 16.0F);
	}

	/** Reads the game's list of sections for this frame, and finds chunks whose sea floor is not finished. */
	private void readVisible(LevelRenderer renderer, ExploredChunks explored) {
		Arrays.fill(this.pending, false);
		Arrays.fill(this.listed, 0L);
		for (SectionRenderDispatcher.RenderSection section : renderer.visibleSections) {
			int x = section.getRenderOrigin().getX() >> 4;
			int y = section.getRenderOrigin().getY() >> 4;
			int z = section.getRenderOrigin().getZ() >> 4;
			ExploredChunks.Snapshot snapshot = explored.get(x, z);
			if (snapshot == null || y > snapshot.highest() >> 4) {
				continue;
			}
			int bit = y - (snapshot.lowest() >> 4);
			if (bit >= 0 && bit < 64) {
				this.listed[index(x, z)] |= 1L << bit;
			}
			if (y >= snapshot.deepest() >> 4 && bit < 0 && section.getSectionMesh() == CompiledSectionMesh.UNCOMPILED) {
				this.pending[index(x, z)] = true;
			}
		}
	}

	private static int index(int x, int z) {
		return (x & SIZE - 1) + (z & SIZE - 1) * SIZE;
	}

	void clear() {
		MemoryUtil.memSet(this.pixels, 0);
		this.changed = true;
	}

	private void set(int x, int z, int drawn) {
		int at = index(x, z);
		if (this.sections.get(at) != drawn) {
			this.sections.put(at, drawn);
			this.changed = true;
		}
	}

	private int get(int x, int z) {
		return Math.abs(x - this.centerX) <= this.radius && Math.abs(z - this.centerZ) <= this.radius ? this.sections.get(index(x, z)) : 0;
	}

	enum Overlap {
		NONE, PARTIAL, FULL
	}

	/**
	 * How much of a square of ground is taken up by real chunks. This looks one block further than asked, because a patch
	 * of planet also draws the walls between itself and the next one.
	 */
	Overlap overlap(int blockX, int blockZ, int size) {
		int x0 = blockX >> 4;
		int z0 = blockZ >> 4;
		int x1 = blockX + size >> 4;
		int z1 = blockZ + size >> 4;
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
				int drawn = this.get(x, z);
				any |= drawn != 0;
				all &= drawn == FINISHED;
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
