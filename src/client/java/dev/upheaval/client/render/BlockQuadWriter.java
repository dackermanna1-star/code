package dev.upheaval.client.render;

import com.mojang.blaze3d.vertex.ByteBufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.VertexFormat;
import org.jspecify.annotations.Nullable;
import org.lwjgl.system.MemoryUtil;

/**
 * Writes {@link DefaultVertexFormat#BLOCK} vertices straight into native memory. The regular vertex consumer checks and
 * offsets every element separately; with tens of thousands of debris vertices per frame that overhead is most of the
 * cost, and this avoids it.
 */
final class BlockQuadWriter implements AutoCloseable {
    static final int STRIDE = 32;
    private static final int BATCH = 256;

    private final ByteBufferBuilder buffer = new ByteBufferBuilder(1 << 20);
    private long pointer;
    private int left;
    private int vertices;

    static {
        if (DefaultVertexFormat.BLOCK.getVertexSize() != STRIDE) {
            throw new IllegalStateException("Block vertex layout changed: " + DefaultVertexFormat.BLOCK.getVertexSize());
        }
    }

    void begin() {
        this.vertices = 0;
        this.left = 0;
    }

    /** @param colour ABGR, i.e. bytes R, G, B, A in memory */
    void vertex(float x, float y, float z, int colour, float u, float v, int light, int normal) {
        if (this.left == 0) {
            this.pointer = this.buffer.reserve(BATCH * STRIDE);
            this.left = BATCH;
        }
        long p = this.pointer;
        MemoryUtil.memPutFloat(p, x);
        MemoryUtil.memPutFloat(p + 4, y);
        MemoryUtil.memPutFloat(p + 8, z);
        MemoryUtil.memPutInt(p + 12, colour);
        MemoryUtil.memPutFloat(p + 16, u);
        MemoryUtil.memPutFloat(p + 20, v);
        MemoryUtil.memPutInt(p + 24, light);
        MemoryUtil.memPutInt(p + 28, normal);
        this.pointer = p + STRIDE;
        this.left--;
        this.vertices++;
    }

    @Nullable MeshData finish() {
        // Only the batch being filled may contain garbage; collapse the remainder into invisible points.
        int padding = this.left;
        for (int i = 0; i < padding; i++) {
            this.vertex(0f, 0f, 0f, 0, 0f, 0f, 0, 0);
        }
        ByteBufferBuilder.Result result = this.buffer.build();
        if (result == null) {
            return null;
        }
        int n = this.vertices;
        VertexFormat.Mode mode = VertexFormat.Mode.QUADS;
        return new MeshData(result, new MeshData.DrawState(DefaultVertexFormat.BLOCK, n, mode.indexCount(n), mode, VertexFormat.IndexType.least(n)));
    }

    static int normal(float x, float y, float z) {
        return (int) (x * 127f) & 255 | ((int) (y * 127f) & 255) << 8 | ((int) (z * 127f) & 255) << 16;
    }

    @Override
    public void close() {
        this.buffer.close();
    }
}
