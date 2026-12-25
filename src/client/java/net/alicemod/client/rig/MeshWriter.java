package net.alicemod.client.rig;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.util.ARGB;
import org.joml.Matrix4f;
import org.joml.Matrix4fc;
import org.joml.Vector3f;

/**
 * Thin wrapper over a {@link VertexConsumer}: keeps the entity-wide light, overlay and base
 * transform, and applies the current bone matrix to each vertex.
 */
public final class MeshWriter {
	private final Matrix4f base = new Matrix4f();
	private final Matrix4f current = new Matrix4f();
	private final Vector3f position = new Vector3f();
	private final Vector3f normal = new Vector3f();
	private VertexConsumer out;
	private int light;
	private int overlay;
	private int tint;

	public MeshWriter begin(PoseStack.Pose pose, VertexConsumer out, int light, int overlay, int tint) {
		this.base.set(pose.pose());
		this.current.set(this.base);
		this.out = out;
		this.light = light;
		this.overlay = overlay;
		this.tint = tint;
		return this;
	}

	public MeshWriter bone(Matrix4fc bone) {
		this.base.mul(bone, this.current);
		return this;
	}

	/** Emits a vertex given in the current bone's space. {@code shade} darkens for baked occlusion. */
	public void vertex(float x, float y, float z, float u, float v, float nx, float ny, float nz, float shade) {
		this.vertex(x, y, z, u, v, nx, ny, nz, grey(shade), this.light);
	}

	public void vertex(float x, float y, float z, float u, float v, float nx, float ny, float nz, int color, int light) {
		this.current.transformPosition(x, y, z, this.position);
		this.current.transformDirection(nx, ny, nz, this.normal).normalize();
		int argb = this.tint == -1 ? color : ARGB.multiply(color, this.tint);
		this.out.addVertex(
			this.position.x, this.position.y, this.position.z, argb, u, v, this.overlay, light, this.normal.x, this.normal.y, this.normal.z
		);
	}

	public int light() {
		return this.light;
	}

	public static int grey(float shade) {
		int c = Math.clamp((int) (shade * 255.0f + 0.5f), 0, 255);
		return 0xFF000000 | c << 16 | c << 8 | c;
	}
}
