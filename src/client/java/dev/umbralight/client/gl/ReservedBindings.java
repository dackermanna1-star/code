package dev.umbralight.client.gl;

import com.mojang.blaze3d.opengl.GlStateManager;
import org.lwjgl.opengl.GL11C;
import org.lwjgl.opengl.GL12C;
import org.lwjgl.opengl.GL13C;
import org.lwjgl.opengl.GL20C;
import org.lwjgl.opengl.GL30C;
import org.lwjgl.opengl.GL31C;
import org.lwjgl.opengl.GL33C;

/**
 * Fixed OpenGL binding points for Umbralight's data.
 *
 * <p>Vanilla assigns texture units and uniform buffer slots per program from zero upwards and only tracks the first
 * twelve texture units; Sodium uses the lowest ones as well. Binding our resources to the last units and a high buffer
 * slot once per frame therefore makes them available to every world shader without touching how vanilla or Sodium bind
 * theirs, and costs nothing per draw call. Unit 15 is the last one that macOS guarantees.
 */
public final class ReservedBindings {
	public static final String BLOCK = "UmbraFrame";
	public static final int BLOCK_SLOT = 30;
	public static final int UNIT_VOXELS = 12;
	public static final int UNIT_LIGHT_COLOR = 13;
	public static final int UNIT_LIGHT_DIR = 14;
	public static final int UNIT_SKY_SHADOW = 15;

	private ReservedBindings() {
	}

	/** Points the Umbralight inputs of a linked program at the reserved slots. Returns false for unrelated programs. */
	public static boolean attach(int program) {
		int block = GL31C.glGetUniformBlockIndex(program, BLOCK);
		if (block == GL31C.GL_INVALID_INDEX) {
			return false;
		}
		GL31C.glUniformBlockBinding(program, block, BLOCK_SLOT);
		int previous = GL11C.glGetInteger(GL20C.GL_CURRENT_PROGRAM);
		GL20C.glUseProgram(program);
		setSampler(program, "umbra_Voxels", UNIT_VOXELS);
		setSampler(program, "umbra_LightColor", UNIT_LIGHT_COLOR);
		setSampler(program, "umbra_LightDir", UNIT_LIGHT_DIR);
		setSampler(program, "umbra_SkyShadow", UNIT_SKY_SHADOW);
		restoreProgram(previous);
		return true;
	}

	/** Goes back to the program that was in use, unless it was deleted meanwhile, as happens when shaders are reloaded. */
	public static void restoreProgram(int program) {
		GL20C.glUseProgram(GL20C.glIsProgram(program) ? program : 0);
	}

	private static void setSampler(int program, String name, int unit) {
		int location = GL20C.glGetUniformLocation(program, name);
		if (location >= 0) {
			GL20C.glUniform1i(location, unit);
		}
	}

	public static void bindTexture(int unit, int target, int texture) {
		GL13C.glActiveTexture(GL13C.GL_TEXTURE0 + unit);
		GL11C.glBindTexture(target, texture);
		GL33C.glBindSampler(unit, 0);
		restoreActiveUnit();
	}

	/** The state manager caches the active unit, so change it through both paths to end in a known state. */
	public static void restoreActiveUnit() {
		GL13C.glActiveTexture(GL13C.GL_TEXTURE0);
		GlStateManager._activeTexture(GL13C.GL_TEXTURE0 + 1);
		GlStateManager._activeTexture(GL13C.GL_TEXTURE0);
	}

	public static void bindBlock(int buffer, long offset, long length) {
		GL30C.glBindBufferRange(GL31C.GL_UNIFORM_BUFFER, BLOCK_SLOT, buffer, offset, length);
	}

	/** Resets pixel transfer state that other code may have left behind before uploading from memory. */
	public static void prepareUpload() {
		GL20C.glBindBuffer(0x88EC, 0); // GL_PIXEL_UNPACK_BUFFER
		GL11C.glPixelStorei(GL11C.GL_UNPACK_ROW_LENGTH, 0);
		GL11C.glPixelStorei(GL11C.GL_UNPACK_SKIP_ROWS, 0);
		GL11C.glPixelStorei(GL11C.GL_UNPACK_SKIP_PIXELS, 0);
		GL11C.glPixelStorei(GL12C.GL_UNPACK_SKIP_IMAGES, 0);
		GL11C.glPixelStorei(GL12C.GL_UNPACK_IMAGE_HEIGHT, 0);
		GL11C.glPixelStorei(GL11C.GL_UNPACK_ALIGNMENT, 1);
	}
}
