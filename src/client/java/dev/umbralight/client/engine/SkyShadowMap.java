package dev.umbralight.client.engine;

import java.nio.ByteBuffer;

import com.mojang.blaze3d.opengl.GlStateManager;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;
import org.joml.Vector3fc;
import org.lwjgl.opengl.GL11C;
import org.lwjgl.opengl.GL12C;
import org.lwjgl.opengl.GL13C;
import org.lwjgl.opengl.GL14C;
import org.lwjgl.opengl.GL20C;
import org.lwjgl.opengl.GL30C;

import dev.umbralight.client.engine.volume.VoxelVolume;
import dev.umbralight.client.gl.FrameUniforms;
import dev.umbralight.client.gl.ReservedBindings;
import dev.umbralight.client.gl.ShaderProgram;

/**
 * Shadows of the sun and moon, traced through the voxel volume into a depth map as seen from the light.
 *
 * <p>The map is reused until the light has moved noticeably, the player has walked a few blocks or a block changed. A new
 * version is then traced in strips over several frames next to the current one and swapped in when complete, so the cost
 * per frame is small and constant, independent of screen resolution and render distance.
 */
final class SkyShadowMap implements AutoCloseable {
	private static final int STRIPS = 8;
	/** Cosine of the angle the light may move before the map is retraced, about 0.2 degrees. */
	private static final float MAX_TURN = 0.999994F;
	private static final double MAX_DRIFT = 5.0;

	/** Placement of a map in the world. */
	private static final class View {
		final Vector3f u = new Vector3f();
		final Vector3f v = new Vector3f();
		final Vector3f toLight = new Vector3f();
		Vec3 center = Vec3.ZERO;
		int revision = -1;
	}

	private final int size;
	private final float halfExtent;
	private final float halfDepth;
	private final int[] textures = new int[2];
	private final int[] framebuffers = new int[2];
	private final View[] views = {new View(), new View()};
	private final ShaderProgram program;
	private final int originUniform;
	private final int axisUUniform;
	private final int axisVUniform;
	private final int travelUniform;
	private final int depthUniform;
	private final int vertexArray;
	private int front;
	private boolean valid;
	private int nextStrip = -1;
	private final float[] rows = new float[12];

	/** @param size edge length in texels @param volume window the map has to cover */
	SkyShadowMap(int size, VoxelVolume volume) {
		this.size = size;
		this.halfExtent = Math.min(volume.sizeXZ() * 0.5F, 64.0F);
		this.halfDepth = this.halfExtent * 1.9F;
		this.program = new ShaderProgram("fullscreen.vsh", "sky_shadow.fsh");
		this.originUniform = this.program.uniform("Origin");
		this.axisUUniform = this.program.uniform("AxisU");
		this.axisVUniform = this.program.uniform("AxisV");
		this.travelUniform = this.program.uniform("Travel");
		this.depthUniform = this.program.uniform("Depth");
		this.vertexArray = GL30C.glGenVertexArrays();
		ReservedBindings.prepareUpload();
		for (int i = 0; i < 2; i++) {
			this.textures[i] = GL11C.glGenTextures();
			ReservedBindings.bindTexture(ReservedBindings.UNIT_SKY_SHADOW, GL11C.GL_TEXTURE_2D, this.textures[i]);
			GL13C.glActiveTexture(GL13C.GL_TEXTURE0 + ReservedBindings.UNIT_SKY_SHADOW);
			GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL11C.GL_TEXTURE_MIN_FILTER, GL11C.GL_LINEAR);
			GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL11C.GL_TEXTURE_MAG_FILTER, GL11C.GL_LINEAR);
			GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL11C.GL_TEXTURE_WRAP_S, GL12C.GL_CLAMP_TO_EDGE);
			GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL11C.GL_TEXTURE_WRAP_T, GL12C.GL_CLAMP_TO_EDGE);
			GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL12C.GL_TEXTURE_MAX_LEVEL, 0);
			GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL14C.GL_TEXTURE_COMPARE_MODE, GL30C.GL_COMPARE_REF_TO_TEXTURE);
			GL11C.glTexParameteri(GL11C.GL_TEXTURE_2D, GL14C.GL_TEXTURE_COMPARE_FUNC, GL11C.GL_LEQUAL);
			GL11C.glTexImage2D(
				GL11C.GL_TEXTURE_2D, 0, GL14C.GL_DEPTH_COMPONENT24, size, size, 0, GL11C.GL_DEPTH_COMPONENT, GL11C.GL_UNSIGNED_INT, (ByteBuffer) null
			);
			ReservedBindings.restoreActiveUnit();
			this.framebuffers[i] = GL30C.glGenFramebuffers();
			GlStateManager._glBindFramebuffer(GL30C.GL_FRAMEBUFFER, this.framebuffers[i]);
			GL30C.glFramebufferTexture2D(GL30C.GL_FRAMEBUFFER, GL30C.GL_DEPTH_ATTACHMENT, GL11C.GL_TEXTURE_2D, this.textures[i], 0);
			GL11C.glDrawBuffer(GL11C.GL_NONE);
			GL11C.glReadBuffer(GL11C.GL_NONE);
			int status = GL30C.glCheckFramebufferStatus(GL30C.GL_FRAMEBUFFER);
			GlStateManager._glBindFramebuffer(GL30C.GL_FRAMEBUFFER, 0);
			if (status != GL30C.GL_FRAMEBUFFER_COMPLETE) {
				throw new IllegalStateException("Depth-only framebuffers are not supported (status " + status + ")");
			}
		}
	}

	boolean isUsable() {
		return this.valid;
	}

	void invalidate() {
		this.valid = false;
		this.nextStrip = -1;
	}

	/** Traces the next strip if the map is out of date. The frame uniforms have to be bound already. */
	void advance(Vector3fc toLight, Vec3 camera, VoxelVolume volume) {
		if (this.nextStrip < 0) {
			View current = this.views[this.front];
			boolean stale = !this.valid || current.toLight.dot(toLight) < MAX_TURN || current.revision != volume.revision()
				|| current.center.distanceToSqr(camera) > MAX_DRIFT * MAX_DRIFT;
			if (!stale) {
				return;
			}
			this.place(this.views[1 - this.front], toLight, camera, volume.revision());
			this.nextStrip = 0;
		}
		// The first map after joining a world or changing dimension is traced in one go.
		int strips = this.valid ? 1 : STRIPS;
		for (int i = 0; i < strips; i++) {
			this.trace(this.nextStrip++, volume);
		}
		if (this.nextStrip >= STRIPS) {
			this.front = 1 - this.front;
			this.valid = true;
			this.nextStrip = -1;
		}
	}

	private void place(View view, Vector3fc toLight, Vec3 camera, int revision) {
		view.toLight.set(toLight);
		// The path of sun and moon never comes close to the z axis, so it is a safe reference.
		new Vector3f(0.0F, 0.0F, 1.0F).cross(toLight, view.u).normalize();
		new Vector3f(toLight).cross(view.u, view.v).normalize();
		// Moving in whole texels keeps shadow edges from shimmering while walking.
		double texel = 2.0 * this.halfExtent / this.size;
		double alongU = camera.x * view.u.x + camera.y * view.u.y + camera.z * view.u.z;
		double alongV = camera.x * view.v.x + camera.y * view.v.y + camera.z * view.v.z;
		double snapU = Math.round(alongU / texel) * texel - alongU;
		double snapV = Math.round(alongV / texel) * texel - alongV;
		view.center = camera.add(
			view.u.x * snapU + view.v.x * snapV, view.u.y * snapU + view.v.y * snapV, view.u.z * snapU + view.v.z * snapV
		);
		view.revision = revision;
	}

	private void trace(int strip, VoxelVolume volume) {
		View view = this.views[1 - this.front];
		int previousProgram = GL11C.glGetInteger(GL20C.GL_CURRENT_PROGRAM);
		GlStateManager._glBindFramebuffer(GL30C.GL_FRAMEBUFFER, this.framebuffers[1 - this.front]);
		GlStateManager._viewport(0, 0, this.size, this.size);
		int rowsPerStrip = this.size / STRIPS;
		GlStateManager._enableScissorTest();
		GlStateManager._scissorBox(0, strip * rowsPerStrip, this.size, rowsPerStrip);
		GlStateManager._enableDepthTest();
		GlStateManager._depthFunc(GL11C.GL_ALWAYS);
		GlStateManager._depthMask(true);
		GlStateManager._disableBlend();
		GlStateManager._disableCull();
		GlStateManager._disablePolygonOffset();
		GL20C.glUseProgram(this.program.id());

		float e = this.halfExtent;
		float h = this.halfDepth;
		GL20C.glUniform3f(
			this.originUniform,
			(float) (view.center.x - volume.minBlockX()) + view.toLight.x * h - (view.u.x + view.v.x) * e,
			(float) (view.center.y - volume.minBlockY()) + view.toLight.y * h - (view.u.y + view.v.y) * e,
			(float) (view.center.z - volume.minBlockZ()) + view.toLight.z * h - (view.u.z + view.v.z) * e
		);
		GL20C.glUniform3f(this.axisUUniform, view.u.x * 2.0F * e, view.u.y * 2.0F * e, view.u.z * 2.0F * e);
		GL20C.glUniform3f(this.axisVUniform, view.v.x * 2.0F * e, view.v.y * 2.0F * e, view.v.z * 2.0F * e);
		GL20C.glUniform3f(this.travelUniform, -view.toLight.x, -view.toLight.y, -view.toLight.z);
		GL20C.glUniform1f(this.depthUniform, 2.0F * h);
		GlStateManager._glBindVertexArray(this.vertexArray);
		GlStateManager._drawArrays(GL11C.GL_TRIANGLES, 0, 3);

		GlStateManager._glBindVertexArray(0);
		GlStateManager._disableScissorTest();
		GlStateManager._glBindFramebuffer(GL30C.GL_FRAMEBUFFER, 0);
		ReservedBindings.restoreProgram(previousProgram);
	}

	void bind() {
		ReservedBindings.bindTexture(ReservedBindings.UNIT_SKY_SHADOW, GL11C.GL_TEXTURE_2D, this.textures[this.front]);
	}

	/** Writes the transform from camera-relative positions to the current map. */
	void writeUniforms(FrameUniforms uniforms, Vec3 camera, float softness) {
		View view = this.views[this.front];
		float x = (float) (camera.x - view.center.x);
		float y = (float) (camera.y - view.center.y);
		float z = (float) (camera.z - view.center.z);
		float texelBlocks = 2.0F * this.halfExtent / this.size;
		this.row(0, view.u, 0.5F / this.halfExtent, 0.5F, x, y, z);
		this.row(4, view.v, 0.5F / this.halfExtent, 0.5F, x, y, z);
		float bias = 0.03F + texelBlocks * 0.5F;
		this.row(8, view.toLight, -0.5F / this.halfDepth, 0.5F - bias * 0.5F / this.halfDepth, x, y, z);
		float blur = softness / texelBlocks;
		uniforms.shadow(this.rows, 1.0F / this.size, blur, 0.02F + (blur + 1.0F) * texelBlocks);
	}

	private void row(int at, Vector3f axis, float scale, float offset, float x, float y, float z) {
		this.rows[at] = axis.x * scale;
		this.rows[at + 1] = axis.y * scale;
		this.rows[at + 2] = axis.z * scale;
		this.rows[at + 3] = (axis.x * x + axis.y * y + axis.z * z) * scale + offset;
	}

	@Override
	public void close() {
		this.program.close();
		GL11C.glDeleteTextures(this.textures);
		GL30C.glDeleteFramebuffers(this.framebuffers);
		GL30C.glDeleteVertexArrays(this.vertexArray);
	}
}
