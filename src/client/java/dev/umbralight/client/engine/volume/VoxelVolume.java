package dev.umbralight.client.engine.volume;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;

import it.unimi.dsi.fastutil.longs.LongArrayFIFOQueue;
import it.unimi.dsi.fastutil.longs.LongArrayList;
import it.unimi.dsi.fastutil.longs.LongLinkedOpenHashSet;
import net.minecraft.core.SectionPos;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.lwjgl.opengl.GL11C;
import org.lwjgl.opengl.GL30C;

import dev.umbralight.client.gl.FrameUniforms;
import dev.umbralight.client.gl.ReservedBindings;
import dev.umbralight.client.gl.VolumeTexture;

/**
 * A window of chunk sections around the camera, mirrored on the GPU as three small 3D textures: block shapes, light
 * colour and light direction.
 *
 * <p>Sections live at their position modulo the window size. When the camera moves, only sections that enter the window
 * are read and uploaded; nothing is shifted or rebuilt. Work per frame is bounded, and there is none while nothing changes.
 */
public final class VoxelVolume implements AutoCloseable {
	private static final int SNAPSHOTS_PER_FRAME = 24;
	private static final long UPLOAD_BUDGET_NANOS = 1_200_000L;
	private static final int MIN_UPLOADS_PER_FRAME = 4;
	private static final long NO_SECTION = Long.MAX_VALUE;

	private final int nx;
	private final int ny;
	private final int nz;
	private final long[] slots;
	private final LightBaker baker;
	private final VolumeTexture voxelTexture;
	private final VolumeTexture colorTexture;
	private final VolumeTexture directionTexture;
	private final ByteBuffer blank = ByteBuffer.allocateDirect(SectionVoxels.VOLUME * 8).order(ByteOrder.nativeOrder());
	/** Sections changed by block updates, handled before anything else. */
	private final LongLinkedOpenHashSet changed = new LongLinkedOpenHashSet();
	/** Sections that entered the window, nearest first. */
	private final LongArrayFIFOQueue entering = new LongArrayFIFOQueue();

	private boolean placed;
	private int originX;
	private int originY;
	private int originZ;
	private int shapesUploaded;
	private boolean ready;
	private int revision;

	/** @param sizeXZ horizontal size in blocks, a power of two @param sizeY vertical size in blocks, a power of two */
	public VoxelVolume(int sizeXZ, int sizeY, boolean bounceLight) {
		this.nx = sizeXZ >> 4;
		this.ny = sizeY >> 4;
		this.nz = sizeXZ >> 4;
		this.slots = new long[this.nx * this.ny * this.nz];
		Arrays.fill(this.slots, NO_SECTION);
		this.voxelTexture = new VolumeTexture(
			ReservedBindings.UNIT_VOXELS, GL30C.GL_RG8UI, GL30C.GL_RG_INTEGER, GL11C.GL_UNSIGNED_BYTE, sizeXZ, sizeY, sizeXZ, false
		);
		this.colorTexture = new VolumeTexture(
			ReservedBindings.UNIT_LIGHT_COLOR, GL30C.GL_RGBA16F, GL11C.GL_RGBA, GL30C.GL_HALF_FLOAT, sizeXZ, sizeY, sizeXZ, true
		);
		this.directionTexture = new VolumeTexture(
			ReservedBindings.UNIT_LIGHT_DIR, GL11C.GL_RGBA8, GL11C.GL_RGBA, GL11C.GL_UNSIGNED_BYTE, sizeXZ, sizeY, sizeXZ, true
		);
		this.clearAll();
		this.baker = new LightBaker(this.nx, this.ny, this.nz, bounceLight);
	}

	private void clearAll() {
		for (VolumeTexture texture : new VolumeTexture[] {this.voxelTexture, this.colorTexture}) {
			texture.beginUploads();
			for (int i = 0; i < this.slots.length; i++) {
				texture.uploadSection(i % this.nx, i / this.nx % this.ny, i / this.nx / this.ny, this.blank);
			}
		}
		ReservedBindings.restoreActiveUnit();
	}

	/** Marks the section containing a changed block. */
	public void markChanged(int blockX, int blockY, int blockZ) {
		int x = blockX >> 4;
		int y = blockY >> 4;
		int z = blockZ >> 4;
		if (this.placed && this.contains(x, y, z)) {
			this.changed.add(SectionPos.asLong(x, y, z));
		}
	}

	public void markChunkLoaded(int chunkX, int chunkZ) {
		if (!this.placed) {
			return;
		}
		for (int y = this.originY; y < this.originY + this.ny; y++) {
			if (this.contains(chunkX, y, chunkZ)) {
				this.changed.add(SectionPos.asLong(chunkX, y, chunkZ));
			}
		}
	}

	private boolean contains(int x, int y, int z) {
		return x >= this.originX && x < this.originX + this.nx && y >= this.originY && y < this.originY + this.ny
			&& z >= this.originZ && z < this.originZ + this.nz;
	}

	private int slot(int x, int y, int z) {
		return Math.floorMod(x, this.nx) + this.nx * (Math.floorMod(y, this.ny) + this.ny * Math.floorMod(z, this.nz));
	}

	/** Follows the camera, hands changed sections to the baker and uploads finished ones. */
	public void update(SectionSource source, Vec3 camera) {
		this.follow(camera);
		int budget = SNAPSHOTS_PER_FRAME;
		while (budget > 0 && !this.changed.isEmpty()) {
			budget -= this.snapshot(source, this.changed.removeFirstLong());
		}
		while (budget > 0 && !this.entering.isEmpty()) {
			budget -= this.snapshot(source, this.entering.dequeueLong());
		}
		this.uploadFinished();
		if (!this.ready && this.placed && this.changed.isEmpty() && this.entering.isEmpty() && this.baker.isIdle()) {
			this.ready = true;
			this.revision++;
		}
	}

	private void follow(Vec3 camera) {
		int centerX = this.originX + this.nx / 2;
		int centerY = this.originY + this.ny / 2;
		int centerZ = this.originZ + this.nz / 2;
		// Some slack avoids refreshing back and forth while standing on a section border.
		if (this.placed && Math.abs(camera.x - centerX * 16.0) < 12.0 && Math.abs(camera.y - centerY * 16.0) < 12.0
			&& Math.abs(camera.z - centerZ * 16.0) < 12.0) {
			return;
		}
		int newX = Mth.floor(camera.x / 16.0 + 0.5) - this.nx / 2;
		int newY = Mth.floor(camera.y / 16.0 + 0.5) - this.ny / 2;
		int newZ = Mth.floor(camera.z / 16.0 + 0.5) - this.nz / 2;
		this.originX = newX;
		this.originY = newY;
		this.originZ = newZ;
		this.placed = true;
		this.baker.focus(Mth.floor(camera.x) >> 4, Mth.floor(camera.y) >> 4, Mth.floor(camera.z) >> 4);

		LongArrayList fresh = new LongArrayList();
		for (int z = newZ; z < newZ + this.nz; z++) {
			for (int y = newY; y < newY + this.ny; y++) {
				for (int x = newX; x < newX + this.nx; x++) {
					long key = SectionPos.asLong(x, y, z);
					int slot = this.slot(x, y, z);
					if (this.slots[slot] != key) {
						this.slots[slot] = key;
						fresh.add(key);
					}
				}
			}
		}
		if (fresh.isEmpty()) {
			return;
		}
		if (fresh.size() == this.slots.length) {
			this.ready = false; // first use or a teleport: nothing of the old content is left
		}
		// Until the new content arrives these slots must not show what was there before.
		for (VolumeTexture texture : new VolumeTexture[] {this.voxelTexture, this.colorTexture}) {
			texture.beginUploads();
			for (int i = 0; i < fresh.size(); i++) {
				this.uploadTo(texture, fresh.getLong(i), this.blank);
			}
		}
		ReservedBindings.restoreActiveUnit();

		while (!this.entering.isEmpty()) {
			long key = this.entering.dequeueLong();
			if (this.slots[this.slot(SectionPos.x(key), SectionPos.y(key), SectionPos.z(key))] == key) {
				fresh.add(key);
			}
		}
		fresh.sort((a, b) -> Double.compare(distance(a, camera), distance(b, camera)));
		fresh.forEach(this.entering::enqueue);
	}

	private static double distance(long key, Vec3 camera) {
		return camera.distanceToSqr(SectionPos.x(key) * 16.0 + 8.0, SectionPos.y(key) * 16.0 + 8.0, SectionPos.z(key) * 16.0 + 8.0);
	}

	private int snapshot(SectionSource source, long key) {
		int x = SectionPos.x(key);
		int y = SectionPos.y(key);
		int z = SectionPos.z(key);
		if (!this.contains(x, y, z) || !source.isLoaded(x, z)) {
			return 0; // markChunkLoaded brings missing chunks back
		}
		this.baker.submit(key, source.copy(x, y, z));
		return 1;
	}

	private void uploadFinished() {
		LightBaker.Result result = this.baker.poll();
		if (result == null) {
			return;
		}
		long start = System.nanoTime();
		int count = 0;
		while (result != null) {
			long key = result.key();
			if (this.slots[this.slot(SectionPos.x(key), SectionPos.y(key), SectionPos.z(key))] == key) {
				if (result.voxels() != null) {
					this.voxelTexture.beginUploads();
					this.uploadTo(this.voxelTexture, key, result.voxels());
					this.revision++;
				}
				if (result.color() != null) {
					this.colorTexture.beginUploads();
					this.uploadTo(this.colorTexture, key, result.color());
					this.directionTexture.beginUploads();
					this.uploadTo(this.directionTexture, key, result.direction());
				}
			}
			this.baker.recycle(result);
			count++;
			if (count >= MIN_UPLOADS_PER_FRAME && System.nanoTime() - start > UPLOAD_BUDGET_NANOS) {
				break;
			}
			result = this.baker.poll();
		}
		ReservedBindings.restoreActiveUnit();
	}

	private void uploadTo(VolumeTexture texture, long key, ByteBuffer data) {
		texture.uploadSection(
			Math.floorMod(SectionPos.x(key), this.nx), Math.floorMod(SectionPos.y(key), this.ny), Math.floorMod(SectionPos.z(key), this.nz), data
		);
	}

	public void bind() {
		this.voxelTexture.bind();
		this.colorTexture.bind();
		this.directionTexture.bind();
	}

	public void writeUniforms(FrameUniforms uniforms, Vec3 camera, float darkHaze) {
		VoxelMaterials.ShapeTable shapes = this.baker.shapes();
		if (shapes.count() != this.shapesUploaded) {
			uniforms.shapes(shapes.boxes(), shapes.count());
			this.shapesUploaded = shapes.count();
		}
		uniforms.volume(
			this.placed,
			Math.floorMod(this.originX, this.nx) << 4, Math.floorMod(this.originY, this.ny) << 4, Math.floorMod(this.originZ, this.nz) << 4,
			this.nx << 4, this.ny << 4, this.nz << 4,
			(float) (camera.x - this.originX * 16.0), (float) (camera.y - this.originY * 16.0), (float) (camera.z - this.originZ * 16.0),
			darkHaze
		);
	}

	/** True once the whole window has been processed for the first time. */
	public boolean isReady() {
		return this.ready;
	}

	/** True while sections are waiting to be read, baked or uploaded. */
	public boolean isBusy() {
		return !this.changed.isEmpty() || !this.entering.isEmpty() || !this.baker.isIdle();
	}

	/** Work done by the background thread so far, for the debug screen. */
	public String statistics() {
		return this.baker.statistics();
	}

	/** Changes whenever block shapes on the GPU change. */
	public int revision() {
		return this.revision;
	}

	public int minBlockX() {
		return this.originX << 4;
	}

	public int minBlockY() {
		return this.originY << 4;
	}

	public int minBlockZ() {
		return this.originZ << 4;
	}

	public int sizeXZ() {
		return this.nx << 4;
	}

	public int sizeY() {
		return this.ny << 4;
	}

	@Override
	public void close() {
		this.baker.close();
		this.voxelTexture.close();
		this.colorTexture.close();
		this.directionTexture.close();
	}
}
