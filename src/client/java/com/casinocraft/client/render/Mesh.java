package com.casinocraft.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.renderer.texture.OverlayTexture;
import org.joml.Matrix3f;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;

/**
 * Builds simple solids out of quads.
 *
 * <p>Coordinates are pixels in a machine's frame: x runs to the right, y up and z towards the player. Corners are given
 * counterclockwise as seen from the visible side.
 */
final class Mesh {
	private final PoseStack.Pose pose;
	private final VertexConsumer out;
	private final int light;
	private int color = -1;
	private float originX;
	private float originY;
	private float originZ;
	private @Nullable Matrix3f rotation;
	private final Matrix3f rotationBuffer = new Matrix3f();
	private final Vector3f point = new Vector3f();
	private final Vector3f normal = new Vector3f();

	Mesh(PoseStack.Pose pose, VertexConsumer out, int light) {
		this.pose = pose;
		this.out = out;
		this.light = light;
	}

	Mesh color(int argb) {
		this.color = argb;
		return this;
	}

	/** Following coordinates are relative to this point. */
	Mesh at(double x, double y, double z) {
		this.originX = (float) x;
		this.originY = (float) y;
		this.originZ = (float) z;
		this.rotation = null;
		return this;
	}

	/** Leans everything drawn around the current origin towards +x and +z, in radians. */
	Mesh lean(double towardsX, double towardsZ) {
		if (Math.abs(towardsX) > 0.01 || Math.abs(towardsZ) > 0.01) {
			this.rotation = this.rotationBuffer.rotationXYZ((float) towardsZ, 0, (float) -towardsX);
		}
		return this;
	}

	void vertex(double x, double y, double z, float s, float t, float normalX, float normalY, float normalZ) {
		this.point.set((float) x, (float) y, (float) z);
		this.normal.set(normalX, normalY, normalZ);
		if (this.rotation != null) {
			this.rotation.transform(this.point);
			this.rotation.transform(this.normal);
		}
		this.out.addVertex(this.pose, this.point.x + this.originX, this.point.y + this.originY, this.point.z + this.originZ)
			.setColor(this.color).setUv(s, t).setOverlay(OverlayTexture.NO_OVERLAY).setLight(this.light)
			.setNormal(this.pose, this.normal.x, this.normal.y, this.normal.z);
	}

	// --- flat faces -----------------------------------------------------------------------------------------------------

	/** Upright face looking towards the player. */
	void front(double x0, double y0, double x1, double y1, double z, Sprite sprite) {
		this.vertex(x0, y0, z, sprite.s0(), sprite.t1(), 0, 0, 1);
		this.vertex(x1, y0, z, sprite.s1(), sprite.t1(), 0, 0, 1);
		this.vertex(x1, y1, z, sprite.s1(), sprite.t0(), 0, 0, 1);
		this.vertex(x0, y1, z, sprite.s0(), sprite.t0(), 0, 0, 1);
	}

	/** Same as {@link #front} but lit from above, for surfaces that shine on their own. */
	void screen(double x0, double y0, double x1, double y1, double z, Sprite sprite) {
		this.vertex(x0, y0, z, sprite.s0(), sprite.t1(), 0, 1, 0);
		this.vertex(x1, y0, z, sprite.s1(), sprite.t1(), 0, 1, 0);
		this.vertex(x1, y1, z, sprite.s1(), sprite.t0(), 0, 1, 0);
		this.vertex(x0, y1, z, sprite.s0(), sprite.t0(), 0, 1, 0);
	}

	/** Horizontal face seen from above; the top of the sprite points away from the player. */
	void top(double x0, double z0, double x1, double z1, double y, Sprite sprite) {
		this.vertex(x0, y, z1, sprite.s0(), sprite.t1(), 0, 1, 0);
		this.vertex(x1, y, z1, sprite.s1(), sprite.t1(), 0, 1, 0);
		this.vertex(x1, y, z0, sprite.s1(), sprite.t0(), 0, 1, 0);
		this.vertex(x0, y, z0, sprite.s0(), sprite.t0(), 0, 1, 0);
	}

	private void bottom(double x0, double z0, double x1, double z1, double y, Sprite sprite) {
		this.vertex(x0, y, z0, sprite.s0(), sprite.t0(), 0, -1, 0);
		this.vertex(x1, y, z0, sprite.s1(), sprite.t0(), 0, -1, 0);
		this.vertex(x1, y, z1, sprite.s1(), sprite.t1(), 0, -1, 0);
		this.vertex(x0, y, z1, sprite.s0(), sprite.t1(), 0, -1, 0);
	}

	private void back(double x0, double y0, double x1, double y1, double z, Sprite sprite) {
		this.vertex(x1, y0, z, sprite.s0(), sprite.t1(), 0, 0, -1);
		this.vertex(x0, y0, z, sprite.s1(), sprite.t1(), 0, 0, -1);
		this.vertex(x0, y1, z, sprite.s1(), sprite.t0(), 0, 0, -1);
		this.vertex(x1, y1, z, sprite.s0(), sprite.t0(), 0, 0, -1);
	}

	void left(double y0, double z0, double y1, double z1, double x, Sprite sprite) {
		this.vertex(x, y0, z0, sprite.s0(), sprite.t1(), -1, 0, 0);
		this.vertex(x, y0, z1, sprite.s1(), sprite.t1(), -1, 0, 0);
		this.vertex(x, y1, z1, sprite.s1(), sprite.t0(), -1, 0, 0);
		this.vertex(x, y1, z0, sprite.s0(), sprite.t0(), -1, 0, 0);
	}

	void right(double y0, double z0, double y1, double z1, double x, Sprite sprite) {
		this.vertex(x, y0, z1, sprite.s0(), sprite.t1(), 1, 0, 0);
		this.vertex(x, y0, z0, sprite.s1(), sprite.t1(), 1, 0, 0);
		this.vertex(x, y1, z0, sprite.s1(), sprite.t0(), 1, 0, 0);
		this.vertex(x, y1, z1, sprite.s0(), sprite.t0(), 1, 0, 0);
	}

	void box(double x0, double y0, double z0, double x1, double y1, double z1, Sprite sprite) {
		this.front(x0, y0, x1, y1, z1, sprite);
		this.back(x0, y0, x1, y1, z0, sprite);
		this.left(y0, z0, y1, z1, x0, sprite);
		this.right(y0, z0, y1, z1, x1, sprite);
		this.top(x0, z0, x1, z1, y1, sprite);
		this.bottom(x0, z0, x1, z1, y0, sprite);
	}

	/** Straight stroke of the given thickness in a plane parallel to the front, lit from above. */
	void stroke(double x0, double y0, double z0, double x1, double y1, double z1, double thickness) {
		double length = Math.hypot(x1 - x0, y1 - y0);
		if (length < 1.0E-4) {
			return;
		}
		double offsetX = -(y1 - y0) / length * thickness / 2;
		double offsetY = (x1 - x0) / length * thickness / 2;
		Sprite plain = PartsAtlas.PLAIN;
		this.vertex(x0 - offsetX, y0 - offsetY, z0, plain.s0(), plain.t0(), 0, 1, 0);
		this.vertex(x1 - offsetX, y1 - offsetY, z1, plain.s0(), plain.t0(), 0, 1, 0);
		this.vertex(x1 + offsetX, y1 + offsetY, z1, plain.s0(), plain.t0(), 0, 1, 0);
		this.vertex(x0 + offsetX, y0 + offsetY, z0, plain.s0(), plain.t0(), 0, 1, 0);
	}

	void frame(double x0, double y0, double x1, double y1, double z, double thickness) {
		this.screen(x0, y0, x1, y0 + thickness, z, PartsAtlas.PLAIN);
		this.screen(x0, y1 - thickness, x1, y1, z, PartsAtlas.PLAIN);
		this.screen(x0, y0 + thickness, x0 + thickness, y1 - thickness, z, PartsAtlas.PLAIN);
		this.screen(x1 - thickness, y0 + thickness, x1, y1 - thickness, z, PartsAtlas.PLAIN);
	}

	// --- round shapes ---------------------------------------------------------------------------------------------------

	/** Upright disc around the current origin, from y = 0 to {@code height}. {@code sides} must be even. */
	void disc(double radius, double height, int sides, Sprite face, Sprite edge, boolean underside) {
		this.discFace(radius, height, sides, face, true);
		if (underside) {
			this.discFace(radius, 0, sides, face, false);
		}
		this.discEdge(radius, 0, height, sides, edge);
	}

	private void discFace(double radius, double y, int sides, Sprite face, boolean up) {
		// A regular polygon with an even number of corners splits into (sides - 2) / 2 quads that share corner 0's side.
		for (int i = 0; i < sides / 2 - 1; i++) {
			int a = i;
			int b = i + 1;
			int c = sides - 2 - i;
			int d = sides - 1 - i;
			if (up) {
				this.discCorner(radius, y, d, sides, face, 1);
				this.discCorner(radius, y, c, sides, face, 1);
				this.discCorner(radius, y, b, sides, face, 1);
				this.discCorner(radius, y, a, sides, face, 1);
			} else {
				this.discCorner(radius, y, a, sides, face, -1);
				this.discCorner(radius, y, b, sides, face, -1);
				this.discCorner(radius, y, c, sides, face, -1);
				this.discCorner(radius, y, d, sides, face, -1);
			}
		}
	}

	private void discCorner(double radius, double y, int corner, int sides, Sprite face, float normalY) {
		double angle = (corner + 0.5) * 2 * Math.PI / sides;
		double cos = Math.cos(angle);
		double sin = Math.sin(angle);
		this.vertex(cos * radius, y, sin * radius, face.s(0.5 + cos * 0.47), face.t(0.5 + sin * 0.47), 0, normalY, 0);
	}

	void discEdge(double radius, double y0, double y1, int sides, Sprite edge) {
		for (int i = 0; i < sides; i++) {
			double angle0 = (i + 0.5) * 2 * Math.PI / sides;
			double angle1 = (i + 1.5) * 2 * Math.PI / sides;
			float cos0 = (float) Math.cos(angle0);
			float sin0 = (float) Math.sin(angle0);
			float cos1 = (float) Math.cos(angle1);
			float sin1 = (float) Math.sin(angle1);
			float s0 = edge.s((double) i / sides);
			float s1 = edge.s((i + 1.0) / sides);
			this.vertex(cos1 * radius, y0, sin1 * radius, s1, edge.t1(), cos1, 0, sin1);
			this.vertex(cos0 * radius, y0, sin0 * radius, s0, edge.t1(), cos0, 0, sin0);
			this.vertex(cos0 * radius, y1, sin0 * radius, s0, edge.t0(), cos0, 0, sin0);
			this.vertex(cos1 * radius, y1, sin1 * radius, s1, edge.t0(), cos1, 0, sin1);
		}
	}

	/** Sphere, or dome if {@code fromLatitude} is 0. Latitudes are fractions of a quarter turn from -1 to 1. */
	void sphere(double radius, double fromLatitude, int rings, int sides, Sprite sprite) {
		for (int ring = 0; ring < rings; ring++) {
			double latitude0 = (fromLatitude + (1 - fromLatitude) * ring / rings) * Math.PI / 2;
			double latitude1 = (fromLatitude + (1 - fromLatitude) * (ring + 1) / rings) * Math.PI / 2;
			for (int i = 0; i < sides; i++) {
				double angle0 = i * 2 * Math.PI / sides;
				double angle1 = (i + 1) * 2 * Math.PI / sides;
				this.sphereCorner(radius, latitude0, angle1, sprite);
				this.sphereCorner(radius, latitude0, angle0, sprite);
				this.sphereCorner(radius, latitude1, angle0, sprite);
				this.sphereCorner(radius, latitude1, angle1, sprite);
			}
		}
	}

	private void sphereCorner(double radius, double latitude, double angle, Sprite sprite) {
		double y = Math.sin(latitude);
		double ring = Math.cos(latitude);
		double x = Math.cos(angle) * ring;
		double z = Math.sin(angle) * ring;
		this.vertex(x * radius, y * radius, z * radius, sprite.s(0.5 + x * 0.5), sprite.t(0.5 - y * 0.5), (float) x, (float) y, (float) z);
	}

	/** Cut stone: a pointed crown on a shorter pavilion. */
	void gem(double radius, double height, Sprite sprite) {
		int sides = 8;
		double girdle = height * 0.6;
		for (int i = 0; i < sides; i++) {
			double angle0 = i * 2 * Math.PI / sides;
			double angle1 = (i + 1) * 2 * Math.PI / sides;
			double middle = (angle0 + angle1) / 2;
			float nx = (float) Math.cos(middle);
			float nz = (float) Math.sin(middle);
			double x0 = Math.cos(angle0) * radius;
			double z0 = Math.sin(angle0) * radius;
			double x1 = Math.cos(angle1) * radius;
			double z1 = Math.sin(angle1) * radius;
			double table = 0.55;
			this.gemFacet(x1 * 0.45, 0, z1 * 0.45, x0 * 0.45, 0, z0 * 0.45, x0, girdle, z0, x1, girdle, z1, sprite, radius, nx * 0.8F, -0.4F, nz * 0.8F);
			this.gemFacet(x1, girdle, z1, x0, girdle, z0, x0 * table, height, z0 * table, x1 * table, height, z1 * table, sprite, radius, nx * 0.6F, 0.8F, nz * 0.6F);
			if (i < sides / 2 - 1) {
				double[] corners = {-i - 1, -i - 2, i + 1, i};
				for (int k = 0; k < 4; k++) {
					double angle = corners[k] * 2 * Math.PI / sides;
					double x = Math.cos(angle) * radius * table;
					double z = Math.sin(angle) * radius * table;
					this.vertex(x, height, z, sprite.s(0.5 + x / radius * 0.45), sprite.t(0.5 + z / radius * 0.45), 0, 1, 0);
				}
			}
		}
	}

	private void gemFacet(double x0, double y0, double z0, double x1, double y1, double z1, double x2, double y2, double z2, double x3, double y3, double z3,
		Sprite sprite, double radius, float nx, float ny, float nz) {
		double scale = 0.45 / radius;
		this.vertex(x0, y0, z0, sprite.s(0.5 + x0 * scale), sprite.t(0.5 + z0 * scale), nx, ny, nz);
		this.vertex(x1, y1, z1, sprite.s(0.5 + x1 * scale), sprite.t(0.5 + z1 * scale), nx, ny, nz);
		this.vertex(x2, y2, z2, sprite.s(0.5 + x2 * scale), sprite.t(0.5 + z2 * scale), nx, ny, nz);
		this.vertex(x3, y3, z3, sprite.s(0.5 + x3 * scale), sprite.t(0.5 + z3 * scale), nx, ny, nz);
	}
}
