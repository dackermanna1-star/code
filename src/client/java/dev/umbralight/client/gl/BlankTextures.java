package dev.umbralight.client.gl;

import java.nio.ByteBuffer;

import org.lwjgl.BufferUtils;
import org.lwjgl.opengl.GL11C;
import org.lwjgl.opengl.GL12C;
import org.lwjgl.opengl.GL13C;
import org.lwjgl.opengl.GL14C;
import org.lwjgl.opengl.GL30C;

/**
 * Single-texel stand-ins for the reserved texture units while the engine is off. Patched shaders never read them then, but
 * OpenGL drivers, the one in macOS in particular, complain about samplers without a matching texture.
 */
public final class BlankTextures {
	private final int voxels = GL11C.glGenTextures();
	private final int light = GL11C.glGenTextures();
	private final int shadow = GL11C.glGenTextures();

	public BlankTextures() {
		ReservedBindings.prepareUpload();
		ByteBuffer zero = BufferUtils.createByteBuffer(16);
		GL13C.glActiveTexture(GL13C.GL_TEXTURE0 + ReservedBindings.UNIT_VOXELS);
		volume(this.voxels, GL30C.GL_RG8UI, GL30C.GL_RG_INTEGER, zero);
		volume(this.light, GL11C.GL_RGBA8, GL11C.GL_RGBA, zero);
		GL11C.glBindTexture(GL11C.GL_TEXTURE_2D, this.shadow);
		GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL11C.GL_TEXTURE_MIN_FILTER, GL11C.GL_NEAREST);
		GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL11C.GL_TEXTURE_MAG_FILTER, GL11C.GL_NEAREST);
		GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL12C.GL_TEXTURE_MAX_LEVEL, 0);
		GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL14C.GL_TEXTURE_COMPARE_MODE, GL30C.GL_COMPARE_REF_TO_TEXTURE);
		GL11C.glTexImage2D(
			GL11C.GL_TEXTURE_2D, 0, GL14C.GL_DEPTH_COMPONENT24, 1, 1, 0, GL11C.GL_DEPTH_COMPONENT, GL11C.GL_UNSIGNED_INT, zero
		);
		GL11C.glBindTexture(GL11C.GL_TEXTURE_2D, 0);
		ReservedBindings.restoreActiveUnit();
	}

	private static void volume(int texture, int internalFormat, int format, ByteBuffer data) {
		GL11C.glBindTexture(GL12C.GL_TEXTURE_3D, texture);
		GL11C.glTexParameteri(GL12C.GL_TEXTURE_3D, GL11C.GL_TEXTURE_MIN_FILTER, GL11C.GL_NEAREST);
		GL11C.glTexParameteri(GL12C.GL_TEXTURE_3D, GL11C.GL_TEXTURE_MAG_FILTER, GL11C.GL_NEAREST);
		GL11C.glTexParameteri(GL12C.GL_TEXTURE_3D, GL12C.GL_TEXTURE_MAX_LEVEL, 0);
		GL12C.glTexImage3D(GL12C.GL_TEXTURE_3D, 0, internalFormat, 1, 1, 1, 0, format, GL11C.GL_UNSIGNED_BYTE, data);
	}

	public void bind() {
		ReservedBindings.bindTexture(ReservedBindings.UNIT_VOXELS, GL12C.GL_TEXTURE_3D, this.voxels);
		ReservedBindings.bindTexture(ReservedBindings.UNIT_LIGHT_COLOR, GL12C.GL_TEXTURE_3D, this.light);
		ReservedBindings.bindTexture(ReservedBindings.UNIT_LIGHT_DIR, GL12C.GL_TEXTURE_3D, this.light);
		this.bindShadow();
	}

	public void bindShadow() {
		ReservedBindings.bindTexture(ReservedBindings.UNIT_SKY_SHADOW, GL11C.GL_TEXTURE_2D, this.shadow);
	}
}
