package dev.crumplezone.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.crumplezone.client.ClientCar;
import dev.crumplezone.client.mesh.Poser;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.vehicle.Fragile;
import dev.crumplezone.vehicle.VehicleSpec;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.state.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.shapes.VoxelShape;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/** Halos around lit lamps, and the pool of light that headlights throw onto the blocks in front. */
public final class Lamps {
	private static final int WARM = 0xFFF0CC;
	private static final int RED = 0xFF2410;
	private static final int AMBER = 0xFF9A18;

	private static final float NEAR = 0.4f;
	private static final float FAR = 24;
	private static final float SIDE = 8;

	/** World-space quads that the beams of one car reach: x, y, z, face (0 top, then the four sides) and height. */
	public static final class Pool {
		private float[] faces = new float[256];
		private int n;
		private double ox;
		private double oy;
		private double oz;

		private void add(double x, double y, double z, int face, double height) {
			if (n + 5 > faces.length) {
				faces = java.util.Arrays.copyOf(faces, faces.length * 2);
			}
			faces[n++] = (float) (x - ox);
			faces[n++] = (float) (y - oy);
			faces[n++] = (float) (z - oz);
			faces[n++] = face;
			faces[n++] = (float) height;
		}

		public void clear() {
			n = 0;
		}

		/** Finds lit surfaces. Runs once per tick. */
		public void trace(ClientCar car) {
			n = 0;
			VehicleSpec s = car.model.spec();
			double[] p = car.pose();
			ox = Math.floor(p[0]);
			oy = Math.floor(p[1]);
			oz = Math.floor(p[2]);
			double len = Math.sqrt(p[9] * p[9] + p[11] * p[11]);
			if (len < 0.6 || p[7] < 0.5) {
				return;
			}
			double fx = p[9] / len;
			double fz = p[11] / len;
			double lampY = s.belt.at(s.zFront) * 0.75;
			double lx = p[0] + p[6] * lampY + p[9] * s.zFront;
			double ly = p[1] + p[7] * lampY + p[10] * s.zFront;
			double lz = p[2] + p[8] * lampY + p[11] * s.zFront;
			double cx = lx + fx * FAR / 2;
			double cz = lz + fz * FAR / 2;
			double hx = Math.abs(fx) * FAR / 2 + Math.abs(fz) * SIDE + 1;
			double hz = Math.abs(fz) * FAR / 2 + Math.abs(fx) * SIDE + 1;
			BlockGetter level = car.entity.level();
			BlockPos.MutableBlockPos at = new BlockPos.MutableBlockPos();
			for (int bx = Mth.floor(cx - hx); bx <= cx + hx; bx++) {
				for (int bz = Mth.floor(cz - hz); bz <= cz + hz; bz++) {
					double dx = bx + 0.5 - lx;
					double dz = bz + 0.5 - lz;
					double f = dx * fx + dz * fz;
					double r = dx * fz - dz * fx;
					if (f < -0.5 || f > FAR || Math.abs(r) > 1.6 + f * 0.42 || Math.abs(r) > SIDE) {
						continue;
					}
					if (blocked(level, at, lx, ly, lz, bx + 0.5, bz + 0.5)) {
						continue;
					}
					double slope = p[10] / len;
					int start = Mth.floor(ly + f * slope + 1 + f * 0.09);
					int rise = 0;
					for (int by = start; by > start - 7; by--) {
						at.set(bx, by, bz);
						BlockState b = level.getBlockState(at);
						if (b.isAir()) {
							rise = 0;
							continue;
						}
						VoxelShape shape = b.getShape(level, at);
						if (shape.isEmpty() || b.getCollisionShape(level, at).isEmpty()) {
							continue;
						}
						double h = shape.bounds().maxY;
						boolean covered = rise > 0;
						rise++;
						if (!covered) {
							add(bx, by + h, bz, 0, 0);
						}
						if (h > 0.4 && shape.bounds().getXsize() > 0.9 && shape.bounds().getZsize() > 0.9) {
							side(level, at, bx, by, bz, h, dx, dz);
						}
						if (by < ly - 1.5) {
							break;
						}
					}
				}
			}
		}

		private void side(BlockGetter level, BlockPos.MutableBlockPos at, int bx, int by, int bz, double h, double dx, double dz) {
			if (Math.abs(dx) > 0.5) {
				int s = dx > 0 ? -1 : 1;
				at.set(bx + s, by, bz);
				if (level.getBlockState(at).getCollisionShape(level, at).isEmpty()) {
					add(bx + (s < 0 ? 0 : 1), by, bz, 1, h);
				}
			}
			if (Math.abs(dz) > 0.5) {
				int s = dz > 0 ? -1 : 1;
				at.set(bx, by, bz + s);
				if (level.getBlockState(at).getCollisionShape(level, at).isEmpty()) {
					add(bx, by, bz + (s < 0 ? 0 : 1), 2, h);
				}
			}
		}

		private static boolean blocked(BlockGetter level, BlockPos.MutableBlockPos at, double lx, double ly, double lz, double x, double z) {
			double dx = x - lx;
			double dz = z - lz;
			double d = Math.sqrt(dx * dx + dz * dz);
			int by = Mth.floor(ly + 0.35);
			for (double t = 0.5; t < d - 1.2; t += 0.8) {
				at.set(Mth.floor(lx + dx * t / d), by, Mth.floor(lz + dz * t / d));
				if (level.getBlockState(at).isSolidRender()) {
					return true;
				}
			}
			return false;
		}
	}

	private Lamps() {
	}

	static void submit(ClientCar car, Poser mesh, CarRenderer.State s, PoseStack poses, SubmitNodeCollector out, CameraRenderState camera) {
		CarStatus status = car.status();
		if (car.debris() || status.burnt > 0.5f) {
			return;
		}
		boolean blink = status.hazards && car.blink / 8 % 2 == 0;
		boolean reverse = status.gear < 0 && status.running;
		if (status.lights || status.braking || blink || reverse) {
			CarMeshes meshes = CarMeshes.of(car.model);
			double[] p = car.pose();
			Quaternionf face = new Quaternionf(camera.orientation);
			float eyeX = (float) (camera.pos.x - p[0]);
			float eyeY = (float) (camera.pos.y - p[1]);
			float eyeZ = (float) (camera.pos.z - p[2]);
			float punch = 0.35f + 0.65f * s.dark;
			out.order(3).submitCustomGeometry(poses, CarRenderTypes.glow(), (pose, v) -> {
				for (int k = 0; k < 4; k++) {
					byte g = status.glass.length > Fragile.HEAD_LEFT + k ? status.glass[Fragile.HEAD_LEFT + k] : 0;
					int[] ids = meshes.lamps[s.level][k];
					if (g == Fragile.SHATTERED || ids.length == 0) {
						continue;
					}
					float x = 0;
					float y = 0;
					float z = 0;
					float nx = 0;
					float ny = 0;
					float nz = 0;
					for (int i : ids) {
						x += mesh.x[i];
						y += mesh.y[i];
						z += mesh.z[i];
						nx += mesh.nx[i];
						ny += mesh.ny[i];
						nz += mesh.nz[i];
					}
					Vector3f at = new Vector3f(x, y, z).div(ids.length).rotate(car.rotation);
					Vector3f n = new Vector3f(nx, ny, nz).rotate(car.rotation).normalize();
					Vector3f to = new Vector3f(eyeX, eyeY, eyeZ).sub(at);
					float dist = to.length();
					to.div(dist);
					float seen = Mth.clamp(n.dot(to) * 1.4f, 0, 1);
					if (seen <= 0) {
						continue;
					}
					at.fma(Math.min(0.25f, dist * 0.2f), to);
					float weak = g == Fragile.CRACKED ? 0.55f : 1;
					if (k < 2) {
						if (status.lights) {
							quad(v, pose, at, face, 0.30f + 0.55f * seen * seen * s.dark + dist * 0.006f, WARM, punch * weak * (0.35f + 0.65f * seen * seen));
						}
						if (blink) {
							quad(v, pose, at, face, 0.34f, AMBER, punch * weak * seen);
						}
					} else {
						if (status.braking || status.lights) {
							quad(v, pose, at, face, (status.braking ? 0.42f : 0.26f) + dist * 0.004f, RED, punch * weak * seen * (status.braking ? 1 : 0.5f));
						}
						if (blink) {
							quad(v, pose, at, face, 0.36f, AMBER, punch * weak * seen);
						}
						if (reverse) {
							quad(v, pose, at, face, 0.22f, WARM, punch * weak * seen * 0.7f);
						}
					}
				}
			});
		}
		if (status.lights && !CarRenderTypes.plain() && s.dark > 0.25f && car.pool.n > 0) {
			float left = status.glass.length > Fragile.HEAD_LEFT && status.glass[Fragile.HEAD_LEFT] == Fragile.SHATTERED ? 0 : 1;
			float right = status.glass.length > Fragile.HEAD_RIGHT && status.glass[Fragile.HEAD_RIGHT] == Fragile.SHATTERED ? 0 : 1;
			if (left + right > 0) {
				float power = Mth.clamp((s.dark - 0.25f) * 1.6f, 0, 1) * (0.55f + 0.45f * (left + right - 1));
				float shift = (left - right) * 0.6f;
				out.order(1).submitCustomGeometry(poses, CarRenderTypes.BEAMS, (pose, v) -> {
					// Each pass can at most double what is there; three of them reach a proper glare.
					for (int pass = 0; pass < 3; pass++) {
						pool(v, pose, car, power, shift);
					}
				});
			}
		}
	}

	private static void quad(VertexConsumer v, PoseStack.Pose pose, Vector3f at, Quaternionf face, float size, int rgb, float k) {
		int argb = (int) (Mth.clamp(k, 0, 1) * 255) << 24 | rgb;
		for (int i = 0; i < 4; i++) {
			float a = i == 1 || i == 2 ? 1 : -1;
			float b = i >= 2 ? 1 : -1;
			Vector3f c = new Vector3f(a * size, b * size, 0).rotate(face).add(at);
			v.addVertex(pose, c.x, c.y, c.z).setColor(argb).setUv(a * 0.5f + 0.5f, b * 0.5f + 0.5f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(0xF000F0).setNormal(pose, 0, 1, 0);
		}
	}

	private static void pool(VertexConsumer v, PoseStack.Pose pose, ClientCar car, float power, float shift) {
		Pool q = car.pool;
		double[] p = car.pose();
		VehicleSpec s = car.model.spec();
		double len = Math.sqrt(p[9] * p[9] + p[11] * p[11]) + 1e-6;
		float fx = (float) (p[9] / len);
		float fz = (float) (p[11] / len);
		float slope = (float) (p[10] / len);
		float lampY = (float) (s.belt.at(s.zFront) * 0.75);
		float lx = (float) (p[6] * lampY + p[9] * s.zFront);
		float ly = (float) (p[7] * lampY + p[10] * s.zFront);
		float lz = (float) (p[8] * lampY + p[11] * s.zFront);
		float ox = (float) (q.ox - p[0]);
		float oy = (float) (q.oy - p[1]);
		float oz = (float) (q.oz - p[2]);
		for (int i = 0; i < q.n; i += 5) {
			float x = q.faces[i] + ox;
			float y = q.faces[i + 1] + oy;
			float z = q.faces[i + 2] + oz;
			int face = (int) q.faces[i + 3];
			float h = q.faces[i + 4];
			for (int k = 0; k < 4; k++) {
				float a = k == 1 || k == 2 ? 1 : 0;
				float b = k >= 2 ? 1 : 0;
				float vx = x + (face == 0 ? b : face == 2 ? a : 0);
				float vy = y + (face == 0 ? 0 : b * h);
				float vz = z + (face == 1 ? a : face == 0 ? a : 0);
				float dx = vx - lx;
				float dy = vy - ly;
				float dz = vz - lz;
				float f = dx * fx + dz * fz;
				float r = dx * fz - dz * fx;
				// Cut-off just above lamp height, like a dipped beam.
				float above = dy - f * slope;
				float bright = Mth.clamp(1.15f - Math.max(0, above) / (0.35f + 0.10f * Math.max(0, f)), 0, 1) * Mth.clamp(1 - Math.max(0, -above - 1.6f) / 3, 0, 1);
				if (face != 0) {
					bright *= 1.0f;
				}
				int argb = (int) (Mth.clamp(power * bright, 0, 1) * 255) << 24 | 0xFFF4DC;
				v.addVertex(pose, vx, vy + (face == 0 ? 0.003f : 0), vz).setColor(argb).setUv((r - shift) / (SIDE * 2) + 0.5f, (f + NEAR) / FAR).setOverlay(OverlayTexture.NO_OVERLAY)
						.setLight(0xF000F0).setNormal(pose, 0, 1, 0);
			}
		}
	}
}
