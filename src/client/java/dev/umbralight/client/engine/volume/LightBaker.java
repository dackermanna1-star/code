package dev.umbralight.client.engine.volume;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.LinkedBlockingQueue;

import net.minecraft.core.SectionPos;
import net.minecraft.util.ARGB;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.PalettedContainer;
import net.minecraft.world.level.material.MapColor;
import org.jspecify.annotations.Nullable;

import dev.umbralight.Umbralight;
import dev.umbralight.client.engine.LightSources;

/**
 * Computes the contents of the voxel volume on one low-priority background thread.
 *
 * <p>For every section it produces the block shapes with a distance field for ray marching, and the light that reaches
 * each voxel from surrounding blocks: ray-traced direct light with an inverse-square falloff plus one coarse radiosity
 * solve for light reflected by surfaces. Results are cached; only sections within reach of a change are redone, so a
 * scene that does not change costs nothing.
 */
final class LightBaker implements AutoCloseable {
	/** Finished data for one section, ready for upload. Buffers must be handed back through {@link #recycle}. */
	record Result(long key, @Nullable ByteBuffer voxels, @Nullable ByteBuffer color, @Nullable ByteBuffer direction) {
	}

	private sealed interface Message {
		record Section(long key, @Nullable PalettedContainer<BlockState> states) implements Message {
		}

		record Focus(int x, int y, int z) implements Message {
		}
	}

	/** Width of the 3x3x3 section neighbourhood, in voxels. */
	private static final int REGION = 48;
	private static final int HALF_REGION = 24;
	private static final int BOUNCE_ITERATIONS = 12;
	/** Normalises the coarse solve: a cell collects light from up to four faces per side and passes it on twelve times. */
	private static final float BOUNCE_GAIN = 0.13F;
	/** Direct light below this is invisible and not traced. */
	private static final float CUTOFF = 0.0006F;
	private static final int DISTANCE_LIMIT = 8;
	private static final int BUFFERS = 48;

	private final int sizeX;
	private final int sizeY;
	private final int sizeZ;
	private final boolean bounceLight;
	private final VoxelMaterials materials = new VoxelMaterials();
	private final SectionLight[] slots;
	private final BlockingQueue<Message> inbox = new LinkedBlockingQueue<>();
	private final ConcurrentLinkedQueue<Result> finished = new ConcurrentLinkedQueue<>();
	private final BlockingQueue<ByteBuffer> voxelBuffers = new ArrayBlockingQueue<>(BUFFERS);
	private final BlockingQueue<ByteBuffer> colorBuffers = new ArrayBlockingQueue<>(BUFFERS);
	private final BlockingQueue<ByteBuffer> directionBuffers = new ArrayBlockingQueue<>(BUFFERS);
	private final Thread thread;
	private volatile boolean closed;
	private volatile boolean idle = true;
	/** Written by the baker thread only. */
	private volatile long workNanos;
	private volatile int sectionsReceived;

	private int focusX;
	private int focusY;
	private int focusZ;

	// Scratch memory, reused for every section.
	private final SectionLight[] near = new SectionLight[27];
	private final float[] occlusion = new float[REGION * REGION * REGION];
	private final int[] rows = new int[32 * 32];
	private final int[] spread = new int[32 * 32];
	private float[] cells = new float[HALF_REGION * HALF_REGION * HALF_REGION * 4];
	private float[] nextCells = new float[HALF_REGION * HALF_REGION * HALF_REGION * 4];
	private final float[] sources = new float[HALF_REGION * HALF_REGION * HALF_REGION * 4];
	private final float[] open = new float[HALF_REGION * HALF_REGION * HALF_REGION];
	private final List<Emitter> emitters = new ArrayList<>();

	/** A light source or a merged group of them. Coordinates are relative to the section being lit. */
	private static final class Emitter {
		float x;
		float y;
		float z;
		float red;
		float green;
		float blue;
		float flicker;
		float range;
		/** Extent of a merged group. Rays may end anywhere inside it. */
		float radius;
		float weight;
	}

	/** Sizes are in sections. */
	LightBaker(int sizeX, int sizeY, int sizeZ, boolean bounceLight) {
		this.sizeX = sizeX;
		this.sizeY = sizeY;
		this.sizeZ = sizeZ;
		this.bounceLight = bounceLight;
		this.slots = new SectionLight[sizeX * sizeY * sizeZ];
		for (int i = 0; i < this.slots.length; i++) {
			this.slots[i] = new SectionLight();
		}
		for (int i = 0; i < BUFFERS; i++) {
			this.voxelBuffers.add(ByteBuffer.allocateDirect(SectionVoxels.VOLUME * 2).order(ByteOrder.nativeOrder()));
			this.colorBuffers.add(ByteBuffer.allocateDirect(SectionVoxels.VOLUME * 8).order(ByteOrder.nativeOrder()));
			this.directionBuffers.add(ByteBuffer.allocateDirect(SectionVoxels.VOLUME * 4).order(ByteOrder.nativeOrder()));
		}
		this.thread = new Thread(this::run, "Umbralight light baker");
		this.thread.setDaemon(true);
		this.thread.setPriority(Thread.MIN_PRIORITY + 1);
		this.thread.start();
	}

	/** @param states a private copy of the section's blocks, or null if it is all air */
	void submit(long key, @Nullable PalettedContainer<BlockState> states) {
		this.idle = false;
		this.inbox.add(new Message.Section(key, states));
	}

	/** Tells the baker which section the camera is in, so that nearby work is done first. */
	void focus(int x, int y, int z) {
		this.inbox.add(new Message.Focus(x, y, z));
	}

	@Nullable Result poll() {
		return this.finished.poll();
	}

	void recycle(Result result) {
		if (result.voxels != null) {
			this.voxelBuffers.add(result.voxels);
		}
		if (result.color != null) {
			this.colorBuffers.add(result.color);
		}
		if (result.direction != null) {
			this.directionBuffers.add(result.direction);
		}
	}

	/** True once everything submitted has been computed. Results may still be waiting for upload. */
	boolean isIdle() {
		return this.idle && this.inbox.isEmpty();
	}

	/** Sections read so far and the time spent on them, for the debug screen. */
	String statistics() {
		return this.sectionsReceived + " sections in " + this.workNanos / 1_000_000L + " ms";
	}

	VoxelMaterials.ShapeTable shapes() {
		return this.materials.shapes();
	}

	@Override
	public void close() {
		this.closed = true;
		this.thread.interrupt();
	}

	private void run() {
		while (!this.closed) {
			try {
				Message message = this.inbox.poll();
				while (message != null) {
					this.accept(message);
					message = this.inbox.poll();
				}
				long start = System.nanoTime();
				boolean worked = this.work();
				this.workNanos += System.nanoTime() - start;
				if (!worked) {
					this.idle = true;
					this.accept(this.inbox.take());
				}
			} catch (InterruptedException e) {
				return;
			} catch (RuntimeException e) {
				Umbralight.LOGGER.error("Light baking failed for one section", e);
			}
		}
	}

	private void accept(Message message) {
		switch (message) {
			case Message.Focus focus -> {
				this.focusX = focus.x;
				this.focusY = focus.y;
				this.focusZ = focus.z;
			}
			case Message.Section section -> {
				this.idle = false;
				this.sectionsReceived++;
				SectionLight slot = this.slotOf(SectionPos.x(section.key), SectionPos.y(section.key), SectionPos.z(section.key));
				SectionVoxels before = slot.voxels != null && slot.voxels.key == section.key ? slot.voxels : null;
				SectionVoxels after = SectionVoxels.decode(section.key, section.states, this.materials);
				if (before != null && after.looksLike(before)) {
					slot.voxels = after;
					return;
				}
				slot.replace(after, this.materials.opacityTable());
				this.markDirty(section.key, before, after);
			}
		}
	}

	/** Schedules only the work that the difference between two versions of a section can influence. */
	private void markDirty(long key, @Nullable SectionVoxels before, SectionVoxels after) {
		int[] min = {0, 0, 0};
		int[] max = {15, 15, 15};
		if (before != null) {
			Arrays.fill(min, 16);
			Arrays.fill(max, -1);
			for (int at = 0; at < SectionVoxels.VOLUME; at++) {
				if ((before.codes == null ? 0 : before.codes[at]) != (after.codes == null ? 0 : after.codes[at])
						|| (before.glow == null ? 0 : before.glow[at]) != (after.glow == null ? 0 : after.glow[at])) {
					for (int axis = 0; axis < 3; axis++) {
						int coordinate = at >> axis * 4 & 15;
						min[axis] = Math.min(min[axis], coordinate);
						max[axis] = Math.max(max[axis], coordinate);
					}
				}
			}
		}
		boolean lampsChanged = before == null || !Arrays.equals(before.emitters, after.emitters);
		this.gather(key);
		for (int i = 0; i < 27; i++) {
			SectionLight neighbor = this.near[i];
			if (neighbor == null) {
				continue;
			}
			int[] offset = {i % 3 - 1, i / 3 % 3 - 1, i / 9 - 1};
			for (int axis = 0; axis < 3; axis++) {
				neighbor.changedMin[axis] = Math.min(neighbor.changedMin[axis], min[axis] - offset[axis] * 16);
				neighbor.changedMax[axis] = Math.max(neighbor.changedMax[axis], max[axis] - offset[axis] * 16);
			}
			neighbor.lampsChanged |= lampsChanged;
			neighbor.directDirty = true;
			neighbor.voxelsDirty |= reaches(min, max, i, DISTANCE_LIMIT);
			neighbor.finalDirty |= reaches(min, max, i, 4);
		}
	}

	/** Whether a box in the middle section, grown by a margin, touches one of the 27 sections around it. */
	private static boolean reaches(int[] min, int[] max, int neighbor, int margin) {
		int[] offset = {neighbor % 3 - 1, neighbor / 3 % 3 - 1, neighbor / 9 - 1};
		for (int axis = 0; axis < 3; axis++) {
			if (max[axis] < min[axis] || max[axis] + margin < offset[axis] * 16 || min[axis] - margin > offset[axis] * 16 + 15) {
				return false;
			}
		}
		return true;
	}

	/** Whether two versions of baked light differ enough to be seen. */
	private static boolean differs(float @Nullable [] before, float @Nullable [] after) {
		if (before == null && after == null) {
			return false;
		}
		int length = before != null ? before.length : after.length;
		for (int i = 0; i < length; i++) {
			float a = before == null ? 0.0F : before[i];
			float b = after == null ? 0.0F : after[i];
			if (Math.abs(a - b) > 0.001F + 0.025F * Math.max(a, b)) {
				return true;
			}
		}
		return false;
	}

	private SectionLight slotOf(int x, int y, int z) {
		return this.slots[Math.floorMod(x, this.sizeX) + this.sizeX * (Math.floorMod(y, this.sizeY) + this.sizeY * Math.floorMod(z, this.sizeZ))];
	}

	/** Collects the 27 sections around the given one. Entries that are not loaded are null. */
	private void gather(long key) {
		int x = SectionPos.x(key);
		int y = SectionPos.y(key);
		int z = SectionPos.z(key);
		for (int i = 0; i < 27; i++) {
			int nx = x + i % 3 - 1;
			int ny = y + i / 3 % 3 - 1;
			int nz = z + i / 9 - 1;
			SectionLight slot = this.slotOf(nx, ny, nz);
			this.near[i] = slot.voxels != null && slot.voxels.key == SectionPos.asLong(nx, ny, nz) ? slot : null;
		}
	}

	/** Performs the most urgent step. Returns false if there is nothing to do. */
	private boolean work() throws InterruptedException {
		SectionLight best = null;
		int bestStage = 0;
		int bestScore = Integer.MAX_VALUE;
		for (SectionLight slot : this.slots) {
			if (slot.voxels == null || !(slot.voxelsDirty || slot.directDirty || slot.finalDirty)) {
				continue;
			}
			int dx = SectionPos.x(slot.voxels.key) - this.focusX;
			int dy = SectionPos.y(slot.voxels.key) - this.focusY;
			int dz = SectionPos.z(slot.voxels.key) - this.focusZ;
			// Later stages read the results of earlier ones in neighbouring sections, so they trail by one section.
			int stage = slot.voxelsDirty ? 0 : slot.directDirty ? 1 : 2;
			int reach = Math.max(Math.abs(dx), Math.max(Math.abs(dy), Math.abs(dz))) + stage * 3 / 2;
			int score = reach * 256 + dx * dx + dy * dy + dz * dz;
			if (score < bestScore) {
				best = slot;
				bestScore = score;
				bestStage = stage;
			}
		}
		if (best == null) {
			return false;
		}
		this.gather(best.voxels.key);
		switch (bestStage) {
			case 0 -> {
				best.voxelsDirty = false;
				this.publishVoxels(best.voxels);
			}
			case 1 -> {
				best.directDirty = false;
				float[] directBefore = best.direct;
				float[] bounceBefore = best.bounce;
				this.collectEmitters();
				if (best.lampsChanged || this.isAnyPathChanged(best)) {
					this.bakeDirect(best);
				}
				best.clearChanges();
				best.finalDirty |= differs(directBefore, best.direct);
				if (differs(bounceBefore, best.bounce)) {
					for (SectionLight neighbor : this.near) {
						if (neighbor != null) {
							neighbor.finalDirty = true;
						}
					}
				}
			}
			default -> {
				best.finalDirty = false;
				this.publishLight(best);
			}
		}
		return true;
	}

	// ---------------------------------------------------------------------------------------------------------------
	// Block shapes and distance field

	private void publishVoxels(SectionVoxels voxels) throws InterruptedException {
		// One bit per voxel of the section plus an eight voxel margin; bit 0 is x = -8.
		for (int z = 0; z < 32; z++) {
			for (int y = 0; y < 32; y++) {
				this.rows[y + z * 32] = this.occupancyRow(y - 8, z - 8);
			}
		}
		ByteBuffer out = this.voxelBuffers.take();
		byte[] codes = voxels.codes;
		for (int at = 0; at < SectionVoxels.VOLUME; at++) {
			int code = codes == null ? 0 : codes[at];
			out.put(at * 2, (byte) (code != 0 ? code : DISTANCE_LIMIT + 1));
			out.put(at * 2 + 1, voxels.glow == null ? 0 : voxels.glow[at]);
		}
		// Growing the occupied set by one voxel in every direction per step yields the Chebyshev distance.
		for (int distance = 1; distance <= DISTANCE_LIMIT; distance++) {
			this.dilate();
			for (int z = 0; z < 16; z++) {
				for (int y = 0; y < 16; y++) {
					int before = this.rows[y + 8 + (z + 8) * 32];
					int fresh = (this.spread[y + 8 + (z + 8) * 32] & ~before) >>> 8 & 0xFFFF;
					while (fresh != 0) {
						int x = Integer.numberOfTrailingZeros(fresh);
						fresh &= fresh - 1;
						out.put(SectionVoxels.index(x, y, z) * 2, (byte) distance);
					}
				}
			}
			System.arraycopy(this.spread, 0, this.rows, 0, this.rows.length);
		}
		this.finished.add(new Result(voxels.key, out.rewind(), null, null));
	}

	private int occupancyRow(int y, int z) {
		int bits = 0;
		int row = 3 * (Math.floorDiv(y, 16) + 1) + 9 * (Math.floorDiv(z, 16) + 1);
		int base = (y & 15) << 4 | (z & 15) << 8;
		byte[] west = this.codesOf(row);
		byte[] middle = this.codesOf(row + 1);
		byte[] east = this.codesOf(row + 2);
		if (west != null) {
			for (int x = 8; x < 16; x++) {
				bits |= west[base | x] != 0 ? 1 << x - 8 : 0;
			}
		}
		if (middle != null) {
			for (int x = 0; x < 16; x++) {
				bits |= middle[base | x] != 0 ? 1 << x + 8 : 0;
			}
		}
		if (east != null) {
			for (int x = 0; x < 8; x++) {
				bits |= east[base | x] != 0 ? 1 << x + 24 : 0;
			}
		}
		return bits;
	}

	private byte @Nullable [] codesOf(int neighbor) {
		SectionLight slot = this.near[neighbor];
		return slot == null ? null : slot.voxels.codes;
	}

	private void dilate() {
		int[] in = this.rows;
		int[] out = this.spread;
		for (int z = 0; z < 32; z++) {
			for (int y = 0; y < 32; y++) {
				int bits = 0;
				for (int dz = Math.max(z - 1, 0); dz <= Math.min(z + 1, 31); dz++) {
					for (int dy = Math.max(y - 1, 0); dy <= Math.min(y + 1, 31); dy++) {
						bits |= in[dy + dz * 32];
					}
				}
				out[y + z * 32] = bits | bits << 1 | bits >>> 1;
			}
		}
	}

	// ---------------------------------------------------------------------------------------------------------------
	// Direct light

	/** Whether changed blocks lie between any light source and the section. */
	private boolean isAnyPathChanged(SectionLight slot) {
		for (Emitter emitter : this.emitters) {
			float margin = emitter.radius + 1.0F;
			if (isBetween(emitter.x, margin, slot, 0) && isBetween(emitter.y, margin, slot, 1) && isBetween(emitter.z, margin, slot, 2)) {
				return true;
			}
		}
		return false;
	}

	private static boolean isBetween(float lamp, float margin, SectionLight slot, int axis) {
		// One voxel around the section counts too, because surfaces there reflect light into it.
		return slot.changedMax[axis] >= Math.min(lamp - margin, -1.0F) && slot.changedMin[axis] <= Math.max(lamp + margin, 16.0F);
	}

	private void bakeDirect(SectionLight slot) {
		slot.direct = null;
		slot.directions = null;
		slot.bounce = null;
		if (this.emitters.isEmpty()) {
			return;
		}
		this.fillOcclusion();
		float[] light = new float[SectionVoxels.VOLUME * 4];
		float[] directions = new float[SectionVoxels.VOLUME * 3];
		boolean any = false;
		for (Emitter emitter : this.emitters) {
			any |= this.castFrom(emitter, light, directions);
		}
		if (any) {
			slot.direct = light;
			slot.directions = directions;
			if (this.bounceLight) {
				slot.bounce = this.reflect(light, directions);
			}
		}
	}

	private void collectEmitters() {
		this.emitters.clear();
		int count = 0;
		for (SectionLight neighbor : this.near) {
			count += neighbor == null ? 0 : neighbor.voxels.emitters.length;
		}
		if (count == 0) {
			return;
		}
		for (int i = 0; i < 27; i++) {
			SectionLight neighbor = this.near[i];
			if (neighbor == null) {
				continue;
			}
			int offsetX = (i % 3 - 1) * 16;
			int offsetY = (i / 3 % 3 - 1) * 16;
			int offsetZ = (i / 9 - 1) * 16;
			for (int packed : neighbor.voxels.emitters) {
				LightSources.Emission emission = this.materials.emission(packed >> 12 & 127);
				int x = (packed & 15) + offsetX;
				int y = (packed >> 4 & 15) + offsetY;
				int z = (packed >> 8 & 15) + offsetZ;
				float range = emission.range();
				if (gapToSection(x) + gapToSection(y) + gapToSection(z) >= range * range) {
					continue;
				}
				if ((packed & 1 << 20) != 0 && !this.touchesOpenVoxel(x, y, z)) {
					continue;
				}
				Emitter emitter = new Emitter();
				emitter.x = x + 0.5F;
				emitter.y = y + 0.5F;
				emitter.z = z + 0.5F;
				emitter.red = emission.red() * emission.strength();
				emitter.green = emission.green() * emission.strength();
				emitter.blue = emission.blue() * emission.strength();
				emitter.flicker = emission.flicker();
				emitter.range = range;
				emitter.weight = 1.0F;
				this.emitters.add(emitter);
			}
		}
		// Lava lakes consist of hundreds of sources. Merge neighbours until the count is reasonable.
		for (int cell = 2; this.emitters.size() > 40 && cell <= 8; cell *= 2) {
			this.mergeEmitters(cell);
		}
	}

	private static float gapToSection(int coordinate) {
		int gap = coordinate < 0 ? -coordinate : Math.max(coordinate - 15, 0);
		return gap * gap;
	}

	private boolean touchesOpenVoxel(int x, int y, int z) {
		return this.isOpenAt(x - 1, y, z) || this.isOpenAt(x + 1, y, z) || this.isOpenAt(x, y - 1, z)
			|| this.isOpenAt(x, y + 1, z) || this.isOpenAt(x, y, z - 1) || this.isOpenAt(x, y, z + 1);
	}

	private boolean isOpenAt(int x, int y, int z) {
		if (x < -16 || y < -16 || z < -16 || x > 31 || y > 31 || z > 31) {
			return false;
		}
		SectionLight slot = this.near[(x + 16 >> 4) + 3 * (y + 16 >> 4) + 9 * (z + 16 >> 4)];
		if (slot == null) {
			return false;
		}
		int at = SectionVoxels.index(x & 15, y & 15, z & 15);
		boolean blocked = slot.voxels.codes != null && (slot.voxels.codes[at] & 255) == VoxelMaterials.CODE_FULL;
		boolean molten = slot.voxels.glow != null && slot.voxels.glow[at] == (byte) 255;
		return !blocked && !molten;
	}

	private void mergeEmitters(int cell) {
		Map<Long, Emitter> merged = new HashMap<>();
		for (Emitter emitter : this.emitters) {
			long key = (long) Math.floor(emitter.x / cell) + 64 << 16 | (long) Math.floor(emitter.y / cell) + 64 << 8 | (long) Math.floor(emitter.z / cell) + 64;
			Emitter group = merged.get(key);
			if (group == null) {
				merged.put(key, emitter);
				continue;
			}
			float weight = group.weight + emitter.weight;
			float a = group.weight / weight;
			float b = emitter.weight / weight;
			group.x = group.x * a + emitter.x * b;
			group.y = group.y * a + emitter.y * b;
			group.z = group.z * a + emitter.z * b;
			group.red += emitter.red;
			group.green += emitter.green;
			group.blue += emitter.blue;
			group.flicker = group.flicker * a + emitter.flicker * b;
			group.range = Math.max(group.range, emitter.range);
			group.weight = weight;
			group.radius = cell * 0.5F;
		}
		this.emitters.clear();
		this.emitters.addAll(merged.values());
	}

	private void fillOcclusion() {
		float[] opacity = this.materials.opacityTable();
		for (int i = 0; i < 27; i++) {
			byte[] codes = this.codesOf(i);
			int base = i % 3 * 16 + REGION * (i / 3 % 3 * 16 + REGION * (i / 9 * 16));
			for (int z = 0; z < 16; z++) {
				for (int y = 0; y < 16; y++) {
					int to = base + REGION * (y + REGION * z);
					if (codes == null) {
						Arrays.fill(this.occlusion, to, to + 16, 0.0F);
						continue;
					}
					int from = y << 4 | z << 8;
					for (int x = 0; x < 16; x++) {
						this.occlusion[to + x] = opacity[codes[from + x] & 255];
					}
				}
			}
		}
	}

	private static int region(int x, int y, int z) {
		return x + 16 + REGION * (y + 16 + REGION * (z + 16));
	}

	private boolean castFrom(Emitter emitter, float[] light, float[] directions) {
		float range = emitter.range;
		int minX = Math.max(0, (int) Math.floor(emitter.x - range));
		int minY = Math.max(0, (int) Math.floor(emitter.y - range));
		int minZ = Math.max(0, (int) Math.floor(emitter.z - range));
		int maxX = Math.min(15, (int) Math.floor(emitter.x + range));
		int maxY = Math.min(15, (int) Math.floor(emitter.y + range));
		int maxZ = Math.min(15, (int) Math.floor(emitter.z + range));
		float peak = Math.max(emitter.red, Math.max(emitter.green, emitter.blue));
		float soft = 0.55F + emitter.radius * emitter.radius * 0.6F;
		float inverseRange = 1.0F / (range * range);
		int lamp = region((int) Math.floor(emitter.x), (int) Math.floor(emitter.y), (int) Math.floor(emitter.z));
		boolean any = false;
		for (int z = minZ; z <= maxZ; z++) {
			for (int y = minY; y <= maxY; y++) {
				for (int x = minX; x <= maxX; x++) {
					if (this.occlusion[region(x, y, z)] > 0.95F) {
						continue;
					}
					float dx = emitter.x - (x + 0.5F);
					float dy = emitter.y - (y + 0.5F);
					float dz = emitter.z - (z + 0.5F);
					float d2 = dx * dx + dy * dy + dz * dz;
					float window = 1.0F - d2 * inverseRange;
					if (window <= 0.0F) {
						continue;
					}
					float energy = window * window / (d2 + soft);
					if (energy * peak < CUTOFF) {
						continue;
					}
					float d = (float) Math.sqrt(d2);
					energy *= this.transmittance(x, y, z, dx, dy, dz, d, emitter.radius, lamp);
					if (energy * peak < CUTOFF) {
						continue;
					}
					any = true;
					int at = SectionVoxels.index(x, y, z);
					float red = emitter.red * energy;
					float green = emitter.green * energy;
					float blue = emitter.blue * energy;
					float luminance = luminance(red, green, blue);
					light[at * 4] += red;
					light[at * 4 + 1] += green;
					light[at * 4 + 2] += blue;
					light[at * 4 + 3] += luminance * emitter.flicker;
					// Close to a large source, light arrives from all sides and has no clear direction.
					float aim = luminance / (d + 0.35F + emitter.radius * 0.7F);
					directions[at * 3] += dx * aim;
					directions[at * 3 + 1] += dy * aim;
					directions[at * 3 + 2] += dz * aim;
				}
			}
		}
		return any;
	}

	/** Walks the voxels between a voxel centre and the light and multiplies what each lets through. */
	private float transmittance(int x, int y, int z, float dx, float dy, float dz, float length, float radius, int lamp) {
		int stepX = dx > 0.0F ? 1 : -1;
		int stepY = dy > 0.0F ? 1 : -1;
		int stepZ = dz > 0.0F ? 1 : -1;
		// Ray parameter runs from 0 at the voxel centre to 1 at the light.
		float deltaX = dx == 0.0F ? Float.MAX_VALUE : Math.abs(1.0F / dx);
		float deltaY = dy == 0.0F ? Float.MAX_VALUE : Math.abs(1.0F / dy);
		float deltaZ = dz == 0.0F ? Float.MAX_VALUE : Math.abs(1.0F / dz);
		float nextX = deltaX * 0.5F;
		float nextY = deltaY * 0.5F;
		float nextZ = deltaZ * 0.5F;
		// A merged group fills its radius, so rays may stop at its edge.
		float end = 1.0F - Math.min(1.0F, radius / Math.max(length, 0.001F));
		float through = 1.0F;
		while (true) {
			if (nextX <= nextY && nextX <= nextZ) {
				if (nextX >= end) {
					return through;
				}
				x += stepX;
				nextX += deltaX;
			} else if (nextY <= nextZ) {
				if (nextY >= end) {
					return through;
				}
				y += stepY;
				nextY += deltaY;
			} else {
				if (nextZ >= end) {
					return through;
				}
				z += stepZ;
				nextZ += deltaZ;
			}
			int at = region(x, y, z);
			if (at == lamp) {
				return through;
			}
			through *= 1.0F - this.occlusion[at];
			if (through < 0.02F) {
				return 0.0F;
			}
		}
	}

	private static float luminance(float red, float green, float blue) {
		return red * 0.2126F + green * 0.7152F + blue * 0.0722F;
	}

	// ---------------------------------------------------------------------------------------------------------------
	// Reflected light

	private static final int[] FACES = {1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1};

	/** Light that the surfaces inside this section throw back, tinted by the colour of the blocks. */
	private float @Nullable [] reflect(float[] light, float[] directions) {
		float[] bounce = new float[SectionLight.HALF_VOLUME * 4];
		boolean any = false;
		for (int at = 0; at < SectionVoxels.VOLUME; at++) {
			float red = light[at * 4];
			float green = light[at * 4 + 1];
			float blue = light[at * 4 + 2];
			float luminance = luminance(red, green, blue);
			if (luminance < 0.002F) {
				continue;
			}
			int x = at & 15;
			int y = at >> 4 & 15;
			int z = at >> 8;
			for (int face = 0; face < 18; face += 3) {
				int nx = x + FACES[face];
				int ny = y + FACES[face + 1];
				int nz = z + FACES[face + 2];
				if (this.occlusion[region(nx, ny, nz)] < 0.4F) {
					continue;
				}
				// The surface normal points from the solid neighbour back into this voxel.
				float facing = -(directions[at * 3] * FACES[face] + directions[at * 3 + 1] * FACES[face + 1] + directions[at * 3 + 2] * FACES[face + 2]) / luminance;
				facing = 0.12F + Math.max(facing, 0.0F);
				int color = this.colorAt(nx, ny, nz) * 3;
				int cell = ((x >> 1) + 8 * ((y >> 1) + 8 * (z >> 1))) * 4;
				bounce[cell] += red * facing * ALBEDO[color];
				bounce[cell + 1] += green * facing * ALBEDO[color + 1];
				bounce[cell + 2] += blue * facing * ALBEDO[color + 2];
				bounce[cell + 3] += light[at * 4 + 3] * facing * ALBEDO[color + 1];
				any = true;
			}
		}
		return any ? bounce : null;
	}

	/** Linear reflectance per map colour, moved towards grey because textures are less saturated than map colours. */
	private static final float[] ALBEDO = new float[64 * 3];

	static {
		for (int id = 0; id < 64; id++) {
			int color = MapColor.byId(id).col;
			if (color == 0) {
				color = 0x707070;
			}
			float red = ARGB.red(color) / 255.0F;
			float green = ARGB.green(color) / 255.0F;
			float blue = ARGB.blue(color) / 255.0F;
			float grey = luminance(red, green, blue);
			ALBEDO[id * 3] = (float) Math.pow((red + grey) * 0.5F, 2.2);
			ALBEDO[id * 3 + 1] = (float) Math.pow((green + grey) * 0.5F, 2.2);
			ALBEDO[id * 3 + 2] = (float) Math.pow((blue + grey) * 0.5F, 2.2);
		}
	}

	/** Map colour id of a neighbouring block. */
	private int colorAt(int x, int y, int z) {
		SectionLight slot = this.near[(x + 16 >> 4) + 3 * (y + 16 >> 4) + 9 * (z + 16 >> 4)];
		if (slot == null || slot.voxels.colors == null) {
			return 0;
		}
		return slot.voxels.colors[SectionVoxels.index(x & 15, y & 15, z & 15)] & 63;
	}

	/** Spreads reflected light through open cells. Returns false if there is none in the neighbourhood. */
	private boolean solveBounce() {
		boolean any = false;
		for (SectionLight neighbor : this.near) {
			any |= neighbor != null && neighbor.bounce != null;
		}
		if (!any) {
			return false;
		}
		int half = SectionLight.HALF;
		for (int i = 0; i < 27; i++) {
			SectionLight neighbor = this.near[i];
			int base = i % 3 * half + HALF_REGION * (i / 3 % 3 * half + HALF_REGION * (i / 9 * half));
			for (int z = 0; z < half; z++) {
				for (int y = 0; y < half; y++) {
					int to = base + HALF_REGION * (y + HALF_REGION * z);
					int from = half * (y + half * z);
					if (neighbor == null || neighbor.bounce == null) {
						Arrays.fill(this.sources, to * 4, (to + half) * 4, 0.0F);
					} else {
						System.arraycopy(neighbor.bounce, from * 4, this.sources, to * 4, half * 4);
					}
					if (neighbor == null || neighbor.openness == null) {
						Arrays.fill(this.open, to, to + half, 1.0F);
					} else {
						System.arraycopy(neighbor.openness, from, this.open, to, half);
					}
				}
			}
		}
		// Cells outside of the solved box keep their sources in both buffers.
		System.arraycopy(this.sources, 0, this.cells, 0, this.cells.length);
		System.arraycopy(this.sources, 0, this.nextCells, 0, this.nextCells.length);
		int n = HALF_REGION;
		int row = n;
		int layer = n * n;
		for (int iteration = 0; iteration < BOUNCE_ITERATIONS; iteration++) {
			float[] in = this.cells;
			float[] out = this.nextCells;
			// Only the middle section and a margin of one cell are read in the end, so the solved box can shrink every step.
			int reach = BOUNCE_ITERATIONS - 1 - iteration;
			int low = Math.max(1, half - 1 - reach);
			int high = Math.min(n - 2, half * 2 + reach);
			for (int z = low; z <= high; z++) {
				for (int y = low; y <= high; y++) {
					int at = low + n * (y + n * z);
					for (int x = low; x <= high; x++, at++) {
						int to = at * 4;
						float share = this.open[at] * 0.158F; // just under 1/6: some light is absorbed at every step
						if (share == 0.0F) {
							System.arraycopy(this.sources, to, out, to, 4);
							continue;
						}
						float west = this.open[at - 1] * share;
						float east = this.open[at + 1] * share;
						float down = this.open[at - row] * share;
						float up = this.open[at + row] * share;
						float north = this.open[at - layer] * share;
						float south = this.open[at + layer] * share;
						for (int channel = 0; channel < 4; channel++) {
							int i = to + channel;
							out[i] = this.sources[i] + in[i - 4] * west + in[i + 4] * east + in[i - row * 4] * down + in[i + row * 4] * up
								+ in[i - layer * 4] * north + in[i + layer * 4] * south;
						}
					}
				}
			}
			this.cells = out;
			this.nextCells = in;
		}
		return true;
	}

	private void publishLight(SectionLight slot) throws InterruptedException {
		boolean bounced = this.solveBounce();
		ByteBuffer color = this.colorBuffers.take();
		ByteBuffer direction = this.directionBuffers.take();
		byte[] codes = slot.voxels.codes;
		float[] opacity = this.materials.opacityTable();
		short one = Float.floatToFloat16(1.0F);
		float[] bounce = new float[4];
		for (int at = 0; at < SectionVoxels.VOLUME; at++) {
			boolean solid = codes != null && opacity[codes[at] & 255] > 0.95F;
			if (solid || slot.direct == null && !bounced) {
				color.putLong(at * 8, solid ? 0L : (long) one << 48);
				direction.putInt(at * 4, 0x00808080);
				continue;
			}
			float red = 0.0F;
			float green = 0.0F;
			float blue = 0.0F;
			float flicker = 0.0F;
			float dx = 0.0F;
			float dy = 0.0F;
			float dz = 0.0F;
			if (slot.direct != null) {
				red = slot.direct[at * 4];
				green = slot.direct[at * 4 + 1];
				blue = slot.direct[at * 4 + 2];
				flicker = slot.direct[at * 4 + 3];
				dx = slot.directions[at * 3];
				dy = slot.directions[at * 3 + 1];
				dz = slot.directions[at * 3 + 2];
			}
			if (bounced) {
				this.sampleBounce(at, bounce);
				red += bounce[0];
				green += bounce[1];
				blue += bounce[2];
				flicker += bounce[3];
			}
			float luminance = luminance(red, green, blue);
			float scale = luminance > 1.0E-6F ? 1.0F / luminance : 0.0F;
			color.putShort(at * 8, Float.floatToFloat16(red));
			color.putShort(at * 8 + 2, Float.floatToFloat16(green));
			color.putShort(at * 8 + 4, Float.floatToFloat16(blue));
			color.putShort(at * 8 + 6, one);
			direction.put(at * 4, signedByte(dx * scale));
			direction.put(at * 4 + 1, signedByte(dy * scale));
			direction.put(at * 4 + 2, signedByte(dz * scale));
			direction.put(at * 4 + 3, (byte) Math.clamp(Math.round(flicker * scale * 255.0F), 0, 255));
		}
		this.finished.add(new Result(slot.voxels.key, null, color.rewind(), direction.rewind()));
	}

	private static byte signedByte(float value) {
		return (byte) Math.clamp(Math.round(value * 127.0F + 128.0F), 0, 255);
	}

	/** Interpolates the coarse solution at a voxel centre, using open cells only so that light does not leak. */
	private void sampleBounce(int at, float[] out) {
		int x = (at & 15) + 16;
		int y = (at >> 4 & 15) + 16;
		int z = (at >> 8) + 16;
		int cx = x - 1 >> 1;
		int cy = y - 1 >> 1;
		int cz = z - 1 >> 1;
		float fx = (x & 1) == 0 ? 0.75F : 0.25F;
		float fy = (y & 1) == 0 ? 0.75F : 0.25F;
		float fz = (z & 1) == 0 ? 0.75F : 0.25F;
		float total = 0.0F;
		Arrays.fill(out, 0.0F);
		for (int corner = 0; corner < 8; corner++) {
			int cell = cx + (corner & 1) + HALF_REGION * (cy + (corner >> 1 & 1) + HALF_REGION * (cz + (corner >> 2)));
			float weight = ((corner & 1) == 0 ? 1.0F - fx : fx) * ((corner & 2) == 0 ? 1.0F - fy : fy) * ((corner & 4) == 0 ? 1.0F - fz : fz)
				* this.open[cell];
			total += weight;
			out[0] += this.cells[cell * 4] * weight;
			out[1] += this.cells[cell * 4 + 1] * weight;
			out[2] += this.cells[cell * 4 + 2] * weight;
			out[3] += this.cells[cell * 4 + 3] * weight;
		}
		float scale = total > 0.0F ? BOUNCE_GAIN / total : 0.0F;
		out[0] *= scale;
		out[1] *= scale;
		out[2] *= scale;
		out[3] *= scale;
	}
}
