package dev.criticality.client.render;

import com.mojang.blaze3d.buffers.GpuBuffer;
import com.mojang.blaze3d.buffers.GpuBufferSlice;
import com.mojang.blaze3d.systems.RenderSystem;
import java.nio.ByteBuffer;
import java.nio.FloatBuffer;
import net.minecraft.client.renderer.MappableRingBuffer;
import org.lwjgl.system.MemoryUtil;

/** Collects all uniform blocks of a frame and uploads them with a single buffer mapping. */
final class UniformArena implements AutoCloseable {
	private static final int CAPACITY = 128 * 1024;

	private final MappableRingBuffer ring = new MappableRingBuffer(() -> "criticality/uniforms", GpuBuffer.USAGE_UNIFORM | GpuBuffer.USAGE_MAP_WRITE, CAPACITY);
	private final ByteBuffer staging = MemoryUtil.memAlloc(CAPACITY);
	private final FloatBuffer floats = staging.asFloatBuffer();
	private final int alignment = Math.max(RenderSystem.getDevice().getUniformOffsetAlignment(), 16);
	private int used;

	void begin() {
		used = 0;
	}

	/** Copies the first {@code count} floats as one std140 block of vec4 and mat4 members. */
	GpuBufferSlice add(float[] block, int count) {
		int bytes = count * Float.BYTES;
		if (used + bytes > CAPACITY) {
			throw new IllegalStateException("Uniform arena overflow");
		}
		floats.put(used / Float.BYTES, block, 0, count);
		GpuBufferSlice slice = ring.currentBuffer().slice(used, bytes);
		used = (used + bytes + alignment - 1) / alignment * alignment;
		return slice;
	}

	void upload() {
		GpuBufferSlice target = ring.currentBuffer().slice(0L, used);
		try (GpuBuffer.MappedView mapped = RenderSystem.getDevice().createCommandEncoder().mapBuffer(target, false, true)) {
			MemoryUtil.memCopy(MemoryUtil.memAddress(staging, 0), MemoryUtil.memAddress(mapped.data()), used);
		}
	}

	/** Call after the last draw that reads this frame's blocks. */
	void finish() {
		ring.rotate();
	}

	@Override
	public void close() {
		ring.close();
		MemoryUtil.memFree(staging);
	}
}
