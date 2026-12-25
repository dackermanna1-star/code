package net.alicemod.client.rig;

import java.util.ArrayList;
import java.util.List;
import org.joml.Matrix4f;
import org.joml.Matrix4fc;
import org.joml.Quaternionf;
import org.joml.Vector3fc;
import org.jspecify.annotations.Nullable;

/**
 * A tube of chamfered rectangles stacked along Y. This is the building block for Alice's body: it
 * keeps the blocky Minecraft silhouette, but edges catch the light like a bevelled render, shapes
 * can taper, and limbs bend smoothly because each ring can be weighted between two bones.
 */
public final class Loft {
	private static final int SIDES = 8;
	private static final float[] NX = {-1, -1, 0, 0, 1, 1, 0, 0};
	private static final float[] NZ = {0, 0, 1, 1, 0, 0, -1, -1};

	private final Ring[] rings;
	private final Atlas.Net net;
	private final float vTop;
	private final float vScale;
	private final float lift;

	private Loft(List<Ring> rings, Atlas.Net net, float vScale, float lift) {
		this.rings = rings.toArray(new Ring[0]);
		this.net = net;
		this.vTop = this.rings[0].y;
		this.vScale = vScale;
		this.lift = lift;
	}

	public static Builder builder(Atlas.Net net) {
		return new Builder(net);
	}

	/** Draws the mesh rigidly attached to one bone. */
	public void emit(MeshWriter out, Matrix4fc bone) {
		this.emit(out, bone, null, null);
	}

	/**
	 * Draws the mesh skinned across a joint. Vertices are authored in the parent's rest space;
	 * rings follow {@code rotation} about {@code pivot} in proportion to their weight.
	 */
	public void emit(MeshWriter out, Matrix4fc parent, @Nullable Vector3fc pivot, @Nullable Quaternionf rotation) {
		int count = this.rings.length;
		Matrix4f[] matrices = new Matrix4f[count];
		for (int i = 0; i < count; i++) {
			float w = this.rings[i].weight;
			if (rotation == null || pivot == null || w <= 0.0f) {
				matrices[i] = new Matrix4f(parent);
			} else {
				Quaternionf partial = new Quaternionf().slerp(rotation, w);
				matrices[i] = new Matrix4f(parent).translate(pivot).rotate(partial).translate(-pivot.x(), -pivot.y(), -pivot.z());
			}
		}

		this.cap(out, matrices[0], this.rings[0], true);
		for (int k = 0; k < count - 1; k++) {
			Ring upper = this.rings[k];
			Ring lower = this.rings[k + 1];
			for (int i = 0; i < SIDES; i++) {
				int j = (i + 1) % SIDES;
				// Counter-clockwise seen from outside.
				out.bone(matrices[k]);
				this.corner(out, upper, i, false);
				out.bone(matrices[k + 1]);
				this.corner(out, lower, i, false);
				this.corner(out, lower, j, i == SIDES - 1);
				out.bone(matrices[k]);
				this.corner(out, upper, j, i == SIDES - 1);
			}
		}
		this.cap(out, matrices[count - 1], this.rings[count - 1], false);
	}

	private void corner(MeshWriter out, Ring ring, int i, boolean seam) {
		float up = ring.tilt + this.lift * (1.0f - Math.abs(ring.tilt));
		float flat = 1.0f - Math.abs(ring.tilt);
		out.vertex(ring.px(i), ring.y, ring.pz(i), this.u(i, seam, ring), this.v(ring.y), NX[i] * flat, up, NZ[i] * flat, ring.shade);
	}

	private void cap(MeshWriter out, Matrix4f matrix, Ring ring, boolean top) {
		if (ring.open) {
			return;
		}
		out.bone(matrix);
		float ny = top ? 1.0f : -1.0f;
		int[] order = top ? new int[] {0, 1, 2, 3, 0, 3, 4, 7, 4, 5, 6, 7} : new int[] {3, 2, 1, 0, 7, 4, 3, 0, 7, 6, 5, 4};
		// Caps reuse the edge row of the front face so colours always match the walls.
		float edge = this.v(ring.y) + (top ? 2.0f : -2.0f) / Atlas.SIZE;
		for (int i : order) {
			float t = (ring.px(i) - ring.cx) / (2.0f * ring.hw) + 0.5f;
			float u = (this.net.x() + (this.net.depth() + this.net.width() * (0.15f + 0.7f * t)) * Atlas.DENSITY) / Atlas.SIZE;
			out.vertex(ring.px(i), ring.y, ring.pz(i), u, edge, 0.0f, ny, 0.0f, ring.shade * (top ? 1.0f : 0.8f));
		}
	}

	private float v(float y) {
		return (this.net.y() + 0.25f + (this.vTop - y) * this.vScale * Atlas.DENSITY) / Atlas.SIZE;
	}

	private float u(int i, boolean seam, Ring ring) {
		float w = this.net.width();
		float d = this.net.depth();
		// Chamfer size measured on the texture; keeps the front face mapping linear in x.
		float cw = w * ring.chamfer / (2.0f * ring.hw);
		float cd = d * ring.chamfer / (2.0f * ring.hd);
		float units = switch (i) {
			case 0 -> seam ? 2 * d + 2 * w - 0.05f : cd;
			case 1 -> d - cd;
			case 2 -> d + cw;
			case 3 -> d + w - cw;
			case 4 -> d + w + cd;
			case 5 -> 2 * d + w - cd;
			case 6 -> 2 * d + w + cw;
			default -> 2 * d + 2 * w - cw;
		};
		return (this.net.x() + units * Atlas.DENSITY) / Atlas.SIZE;
	}

	private record Ring(
		float y, float cx, float cz, float hw, float hd, float chamfer, float tilt, float weight, float shade, boolean open
	) {
		float px(int i) {
			return this.cx + switch (i) {
				case 0, 1 -> -this.hw;
				case 2, 7 -> -this.hw + this.chamfer;
				case 3, 6 -> this.hw - this.chamfer;
				default -> this.hw;
			};
		}

		float pz(int i) {
			return this.cz + switch (i) {
				case 0, 5 -> -this.hd + this.chamfer;
				case 1, 4 -> this.hd - this.chamfer;
				case 2, 3 -> this.hd;
				default -> -this.hd;
			};
		}
	}

	public static final class Builder {
		private final Atlas.Net net;
		private final List<Ring> rings = new ArrayList<>();
		private float cx;
		private float cz;
		private float chamfer = 0.35f;
		private float weight;
		private float shade = 1.0f;
		private float vScale = 1.0f;
		private float lift;

		private Builder(Atlas.Net net) {
			this.net = net;
		}

		public Builder center(float x, float z) {
			this.cx = x;
			this.cz = z;
			return this;
		}

		public Builder chamfer(float chamfer) {
			this.chamfer = chamfer;
			return this;
		}

		/** Bone weight for the following rings: 0 follows the parent, 1 the child. */
		public Builder weight(float weight) {
			this.weight = weight;
			return this;
		}

		public Builder shade(float shade) {
			this.shade = shade;
			return this;
		}

		/** Squeezes the texture vertically, for meshes longer than their painted region. */
		public Builder textureScale(float scale) {
			this.vScale = scale;
			return this;
		}

		/** Tips wall normals upwards so faces catch more of Minecraft's overhead light. */
		public Builder lift(float lift) {
			this.lift = lift;
			return this;
		}

		public Builder ring(float y, float halfWidth, float halfDepth) {
			return this.ring(y, halfWidth, halfDepth, 0.0f, false);
		}

		private Builder ring(float y, float halfWidth, float halfDepth, float tilt, boolean open) {
			float c = Math.min(this.chamfer, Math.min(halfWidth, halfDepth) * 0.8f);
			this.rings.add(new Ring(y, this.cx, this.cz, halfWidth, halfDepth, c, tilt, this.weight, this.shade, open));
			return this;
		}

		/** Starts with a rounded, closed top edge. */
		public Builder roundTop(float y, float halfWidth, float halfDepth) {
			float c = this.chamfer * 0.8f;
			this.ring(y, halfWidth - c, halfDepth - c, 0.75f, false);
			return this.ring(y - c, halfWidth, halfDepth, 0.2f, false);
		}

		/** Ends with a rounded, closed bottom edge. */
		public Builder roundBottom(float y, float halfWidth, float halfDepth) {
			float c = this.chamfer * 0.8f;
			this.ring(y + c, halfWidth, halfDepth, -0.2f, false);
			return this.ring(y, halfWidth - c, halfDepth - c, -0.75f, false);
		}

		public Loft build() {
			return new Loft(this.rings, this.net, this.vScale, this.lift);
		}
	}
}
