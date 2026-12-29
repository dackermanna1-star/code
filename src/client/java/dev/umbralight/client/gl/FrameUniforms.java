package dev.umbralight.client.gl;

import java.nio.ByteBuffer;

import org.joml.Vector3fc;
import org.lwjgl.opengl.GL15C;
import org.lwjgl.opengl.GL31C;
import org.lwjgl.system.MemoryUtil;

/**
 * CPU side of the {@code UmbraFrame} uniform block. Field offsets mirror {@code umbra_common.glsl}; the block only uses
 * 16-byte members, so std140 adds no padding.
 *
 * <p>One extra buffer holds the "passthrough" state (all zero), which is bound whenever something other than the world is
 * drawn. Patched shaders then behave exactly like vanilla.
 */
public final class FrameUniforms implements AutoCloseable {
	public static final int MAX_SPOTS = 4;
	public static final int MAX_POINTS = 16;
	public static final int MAX_SHAPES = 240;

	private static final int MODE = 0;
	private static final int VOL_WRAP = 1;
	private static final int VOL_MASK = 2;
	private static final int VOL_OFFSET = 3;
	private static final int VOL_SCALE = 4;
	private static final int KEY_DIR = 5;
	private static final int KEY_COLOR = 6;
	private static final int SKY_AMBIENT = 7;
	private static final int BASE_AMBIENT = 8;
	private static final int TONE = 9;
	private static final int FLICKER = 10;
	private static final int SHADOW_ROW = 11;
	private static final int SHADOW_INFO = 14;
	private static final int SPOT_POS = 15;
	private static final int SPOT_DIR = SPOT_POS + MAX_SPOTS;
	private static final int SPOT_COLOR = SPOT_DIR + MAX_SPOTS;
	private static final int SPOT_INFO = SPOT_COLOR + MAX_SPOTS;
	private static final int POINT_POS = SPOT_INFO + MAX_SPOTS;
	private static final int POINT_COLOR = POINT_POS + MAX_POINTS;
	private static final int SHAPES = POINT_COLOR + MAX_POINTS;
	private static final int SIZE = (SHAPES + MAX_SHAPES / 2) * 16;
	private static final int RING = 3;

	private final ByteBuffer data = MemoryUtil.memCalloc(SIZE);
	private final int[] ring = new int[RING];
	private final int passthrough;
	private int next;

	public FrameUniforms() {
		this.passthrough = GL15C.glGenBuffers();
		GL15C.glBindBuffer(GL31C.GL_UNIFORM_BUFFER, this.passthrough);
		GL15C.glBufferData(GL31C.GL_UNIFORM_BUFFER, this.data, GL15C.GL_STATIC_DRAW);
		for (int i = 0; i < RING; i++) {
			this.ring[i] = GL15C.glGenBuffers();
			GL15C.glBindBuffer(GL31C.GL_UNIFORM_BUFFER, this.ring[i]);
			GL15C.glBufferData(GL31C.GL_UNIFORM_BUFFER, SIZE, GL15C.GL_DYNAMIC_DRAW);
		}
		GL15C.glBindBuffer(GL31C.GL_UNIFORM_BUFFER, 0);
		this.bindPassthrough();
	}

	private void vec4(int slot, float x, float y, float z, float w) {
		int at = slot * 16;
		this.data.putFloat(at, x).putFloat(at + 4, y).putFloat(at + 8, z).putFloat(at + 12, w);
	}

	private void ivec4(int slot, int x, int y, int z, int w) {
		int at = slot * 16;
		this.data.putInt(at, x).putInt(at + 4, y).putInt(at + 8, z).putInt(at + 12, w);
	}

	public void mode(boolean world, int spots, int points, int rayBudget) {
		this.ivec4(MODE, world ? 1 : 0, spots, points, rayBudget);
	}

	public void volume(boolean usable, int wrapX, int wrapY, int wrapZ, int sizeX, int sizeY, int sizeZ, float offX, float offY, float offZ, float darkHaze) {
		this.ivec4(VOL_WRAP, wrapX, wrapY, wrapZ, usable ? 1 : 0);
		this.ivec4(VOL_MASK, sizeX - 1, sizeY - 1, sizeZ - 1, 0);
		this.vec4(VOL_OFFSET, offX, offY, offZ, darkHaze);
		this.vec4(VOL_SCALE, 1.0F / sizeX, 1.0F / sizeY, 1.0F / sizeZ, 0.0F);
	}

	public void key(Vector3fc direction, Vector3fc color, boolean shadowMap) {
		this.vec4(KEY_DIR, direction.x(), direction.y(), direction.z(), shadowMap ? 1.0F : 0.0F);
		this.vec4(KEY_COLOR, color.x(), color.y(), color.z(), 0.0F);
	}

	public void ambient(Vector3fc sky, Vector3fc base, float exposure) {
		this.vec4(SKY_AMBIENT, sky.x(), sky.y(), sky.z(), 0.0F);
		this.vec4(BASE_AMBIENT, base.x(), base.y(), base.z(), exposure);
	}

	public void tone(float scotopic, float dither, float blockGain, float darkness) {
		this.vec4(TONE, scotopic, dither, blockGain, darkness);
	}

	public void flicker(float first, float second, float nightVision, float seconds) {
		this.vec4(FLICKER, first, second, nightVision, seconds);
	}

	/** @param rows three rows of four values mapping a camera-relative position to map u, v and depth */
	public void shadow(float[] rows, float texel, float blurTexels, float normalOffset) {
		for (int i = 0; i < 3; i++) {
			this.vec4(SHADOW_ROW + i, rows[i * 4], rows[i * 4 + 1], rows[i * 4 + 2], rows[i * 4 + 3]);
		}
		this.vec4(SHADOW_INFO, texel, blurTexels, normalOffset, 0.0F);
	}

	public void spot(int index, float x, float y, float z, float range, float dx, float dy, float dz, float cosOuter,
			float r, float g, float b, float tightness, float nearExclusion, float spill, float tracing, float haze) {
		this.vec4(SPOT_POS + index, x, y, z, range);
		this.vec4(SPOT_DIR + index, dx, dy, dz, cosOuter);
		this.vec4(SPOT_COLOR + index, r, g, b, tightness);
		this.vec4(SPOT_INFO + index, nearExclusion, spill, tracing, haze);
	}

	public void point(int index, float x, float y, float z, float range, float r, float g, float b, boolean traced) {
		this.vec4(POINT_POS + index, x, y, z, range);
		this.vec4(POINT_COLOR + index, r, g, b, traced ? 1.0F : 0.0F);
	}

	/** @param shapes two packed boxes per shape id */
	public void shapes(int[] shapes, int count) {
		for (int i = 0; i < Math.min(count, MAX_SHAPES) * 2; i++) {
			this.data.putInt(SHAPES * 16 + i * 4, shapes[i]);
		}
	}

	/** Uploads this frame's values and makes them visible to all patched shaders. */
	public void uploadAndBind() {
		this.next = (this.next + 1) % RING;
		int buffer = this.ring[this.next];
		GL15C.glBindBuffer(GL31C.GL_UNIFORM_BUFFER, buffer);
		GL15C.glBufferSubData(GL31C.GL_UNIFORM_BUFFER, 0, this.data);
		ReservedBindings.bindBlock(buffer, 0, SIZE);
	}

	public void bindPassthrough() {
		ReservedBindings.bindBlock(this.passthrough, 0, SIZE);
	}

	@Override
	public void close() {
		GL15C.glDeleteBuffers(this.ring);
		GL15C.glDeleteBuffers(this.passthrough);
		MemoryUtil.memFree(this.data);
	}
}
