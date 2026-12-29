package dev.umbralight.client.gl;

import java.nio.ByteBuffer;

import org.lwjgl.opengl.GL11C;
import org.lwjgl.opengl.GL12C;
import org.lwjgl.opengl.GL13C;

/** A wrapping 3D texture that is updated in 16x16x16 sections. */
public final class VolumeTexture implements AutoCloseable {
	private final int unit;
	private final int format;
	private final int type;
	private int id;

	public VolumeTexture(int unit, int internalFormat, int format, int type, int sizeX, int sizeY, int sizeZ, boolean linear) {
		this.unit = unit;
		this.format = format;
		this.type = type;
		this.id = GL11C.glGenTextures();
		ReservedBindings.prepareUpload();
		GL13C.glActiveTexture(GL13C.GL_TEXTURE0 + unit);
		GL11C.glBindTexture(GL12C.GL_TEXTURE_3D, this.id);
		int filter = linear ? GL11C.GL_LINEAR : GL11C.GL_NEAREST;
		GL11C.glTexParameteri(GL12C.GL_TEXTURE_3D, GL11C.GL_TEXTURE_MIN_FILTER, filter);
		GL11C.glTexParameteri(GL12C.GL_TEXTURE_3D, GL11C.GL_TEXTURE_MAG_FILTER, filter);
		GL11C.glTexParameteri(GL12C.GL_TEXTURE_3D, GL11C.GL_TEXTURE_WRAP_S, GL11C.GL_REPEAT);
		GL11C.glTexParameteri(GL12C.GL_TEXTURE_3D, GL11C.GL_TEXTURE_WRAP_T, GL11C.GL_REPEAT);
		GL11C.glTexParameteri(GL12C.GL_TEXTURE_3D, GL12C.GL_TEXTURE_WRAP_R, GL11C.GL_REPEAT);
		GL11C.glTexParameteri(GL12C.GL_TEXTURE_3D, GL12C.GL_TEXTURE_BASE_LEVEL, 0);
		GL11C.glTexParameteri(GL12C.GL_TEXTURE_3D, GL12C.GL_TEXTURE_MAX_LEVEL, 0);
		GL12C.glTexImage3D(GL12C.GL_TEXTURE_3D, 0, internalFormat, sizeX, sizeY, sizeZ, 0, format, type, (ByteBuffer) null);
		ReservedBindings.restoreActiveUnit();
	}

	/** Must be followed by {@link ReservedBindings#restoreActiveUnit()} once the batch of uploads is done. */
	public void beginUploads() {
		ReservedBindings.prepareUpload();
		GL13C.glActiveTexture(GL13C.GL_TEXTURE0 + this.unit);
		GL11C.glBindTexture(GL12C.GL_TEXTURE_3D, this.id);
	}

	public void uploadSection(int slotX, int slotY, int slotZ, ByteBuffer data) {
		GL12C.glTexSubImage3D(GL12C.GL_TEXTURE_3D, 0, slotX << 4, slotY << 4, slotZ << 4, 16, 16, 16, this.format, this.type, data);
	}

	public void bind() {
		ReservedBindings.bindTexture(this.unit, GL12C.GL_TEXTURE_3D, this.id);
	}

	@Override
	public void close() {
		if (this.id != 0) {
			GL11C.glDeleteTextures(this.id);
			this.id = 0;
		}
	}
}
