package dev.crumplezone.client.render;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.crumplezone.client.ClientCar;
import dev.crumplezone.client.PlaybackClock;
import dev.crumplezone.client.mesh.MeshData;
import dev.crumplezone.client.mesh.Poser;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.net.CarWire;
import dev.crumplezone.physics.Lattice;
import dev.crumplezone.vehicle.Fragile;
import dev.crumplezone.world.CarEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.culling.Frustum;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.jspecify.annotations.Nullable;

/** Draws the deformed skin, wheels, lamps and shadow of a vehicle. */
public final class CarRenderer extends EntityRenderer<CarEntity, CarRenderer.State> {
	/** 0 body, 1 body and beams, 2 beams only. */
	public static int skeleton;
	private static final int FULL_BRIGHT = 0xF000F0;

	public static final class State extends EntityRenderState {
		@Nullable
		public ClientCar car;
		public int level;
		public float dark;
	}

	public CarRenderer(EntityRendererProvider.Context context) {
		super(context);
	}

	@Override
	public State createRenderState() {
		return new State();
	}

	@Override
	protected AABB getBoundingBoxForCulling(CarEntity e) {
		return e.getBoundingBox().inflate(0.8);
	}

	@Override
	public boolean shouldRender(CarEntity e, Frustum f, double x, double y, double z) {
		return e.view instanceof ClientCar c && c.visible() && super.shouldRender(e, f, x, y, z);
	}

	@Override
	public void extractRenderState(CarEntity e, State s, float partial) {
		super.extractRenderState(e, s, partial);
		s.car = e.view instanceof ClientCar c ? c : null;
		if (s.car == null) {
			return;
		}
		s.car.sample(PlaybackClock.INSTANCE.now());
		double[] p = s.car.pose();
		s.x = p[0];
		s.y = p[1];
		s.z = p[2];
		Vec3 cam = entityRenderDispatcher.camera == null ? e.position() : entityRenderDispatcher.camera.position();
		s.level = CarMeshes.level(Math.max(0, cam.distanceToSqr(p[0], p[1], p[2]) - 9) * (Minecraft.getInstance().player != null && Minecraft.getInstance().player.isScoping() ? 0.05 : 1));
		s.car.lighting();
		s.dark = 1 - Mth.clamp(s.car.brightness(), 0, 1);
	}

	@Override
	public void submit(State s, PoseStack poses, SubmitNodeCollector out, CameraRenderState camera) {
		super.submit(s, poses, out, camera);
		ClientCar car = s.car;
		if (car == null) {
			return;
		}
		Poser mesh = car.mesh(s.level);
		if (Minecraft.getInstance().options.entityShadows().get() && s.distanceToCameraSq < 80 * 80) {
			CarShadow.submit(car, poses, out);
		}
		if (skeleton > 0) {
			out.submitCustomGeometry(poses, RenderTypes.lines(), (pose, v) -> beams(v, matrix(pose, car), pose, car));
		}
		if (skeleton < 2) {
			out.submitCustomGeometry(poses, CarRenderTypes.body(), (pose, v) -> {
				Matrix4f m = matrix(pose, car);
				skin(v, m, car, mesh, s.level, false);
				wheels(v, m, car, s.level);
			});
			out.order(2).submitCustomGeometry(poses, CarRenderTypes.glass(), (pose, v) -> skin(v, matrix(pose, car), car, mesh, s.level, true));
		}
		Lamps.submit(car, mesh, s, poses, out, camera);
	}

	/** From the vehicle's frame to camera-relative world axes. */
	private static Matrix4f matrix(PoseStack.Pose pose, ClientCar car) {
		return new Matrix4f(pose.pose()).rotate(car.rotation);
	}

	static int scale(int rgb, float k) {
		return 0xFF000000 | (int) Math.min(255, (rgb >> 16 & 255) * k) << 16 | (int) Math.min(255, (rgb >> 8 & 255) * k) << 8 | (int) Math.min(255, (rgb & 255) * k);
	}

	private static void skin(VertexConsumer out, Matrix4f m, ClientCar car, Poser p, int level, boolean glass) {
		CarMeshes meshes = CarMeshes.of(car.model);
		MeshData d = meshes.body[level];
		CarStatus status = car.status();
		boolean plain = CarRenderTypes.plain();
		int paint = car.entity.color;
		float[] light = car.light;
		float halfWidth = (float) car.model.spec().halfWidth;
		float rear = (float) car.model.spec().zRear;
		float length = (float) car.model.spec().zFront - rear;
		float sill = 0.25f;
		float roof = (float) car.model.spec().roofMid;
		int burnt = Math.round(status.burnt * 127);
		float head = status.lights ? 1 : 0;
		float tail = status.braking ? 1 : status.lights ? 0.4f : 0;
		float m00 = m.m00();
		float m01 = m.m01();
		float m02 = m.m02();
		float m10 = m.m10();
		float m11 = m.m11();
		float m12 = m.m12();
		float m20 = m.m20();
		float m21 = m.m21();
		float m22 = m.m22();
		float m30 = m.m30();
		float m31 = m.m31();
		float m32 = m.m32();
		for (int q : p.quads()) {
			if (p.hidden[q] || d.kind[q] == MeshData.WINDOW != glass) {
				continue;
			}
			float du = 0;
			float glow = 0;
			boolean dead = false;
			int f = d.fragile[q];
			if (f >= 0) {
				byte g = f < status.glass.length ? status.glass[f] : 0;
				if (glass) {
					if (g == Fragile.SHATTERED) {
						continue;
					}
					du = g == Fragile.CRACKED ? 0.125f : 0;
				} else if (g == Fragile.SHATTERED) {
					dead = true;
				} else {
					glow = (d.kind[q] == MeshData.HEADLAMP ? head : tail) * (g == Fragile.CRACKED ? 0.6f : 1);
				}
			}
			int lampGlow = Math.round(glow * 255);
			for (int k = 0; k < 4; k++) {
				int i = d.q[q * 4 + k];
				int t = d.tint[i];
				int rgb = t >> 24 == 1 ? paint : t;
				if (dead) {
					rgb = 0x3A3A3E;
				}
				float tz = Mth.clamp((d.z[i] - rear) / length, 0, 1) * 2;
				int zi = tz >= 1 ? 1 : 0;
				tz -= zi;
				float tx = Mth.clamp(d.x[i] / halfWidth * 0.5f + 0.5f, 0, 1);
				int o = zi * 4;
				float block = (light[o] * (1 - tx) + light[o + 1] * tx) * (1 - tz) + (light[o + 4] * (1 - tx) + light[o + 5] * tx) * tz;
				float sky = (light[o + 2] * (1 - tx) + light[o + 3] * tx) * (1 - tz) + (light[o + 6] * (1 - tx) + light[o + 7] * tx) * tz;
				float x = p.x[i];
				float y = p.y[i];
				float z = p.z[i];
				float nx = p.nx[i];
				float ny = p.ny[i];
				float nz = p.nz[i];
				int packed = (int) block | (int) sky << 16;
				int overlay;
				int color;
				if (plain) {
					overlay = OverlayTexture.NO_OVERLAY;
					color = scale(rgb, (1 - 0.45f * p.damage[i]) * (1 - 0.85f * status.burnt));
					if (lampGlow > 40) {
						packed = FULL_BRIGHT;
					}
				} else {
					float low = 1 - Mth.clamp((d.y[i] - sill) / (roof - sill), 0, 1);
					int dirt = (int) (127 * Mth.clamp(car.dirt * (0.15f + 1.1f * low * low), 0, 1));
					overlay = Math.round(p.damage[i] * 255) | dirt << 8 | lampGlow << 16 | burnt << 24;
					color = 0xFF000000 | rgb;
				}
				out.addVertex(m00 * x + m10 * y + m20 * z + m30, m01 * x + m11 * y + m21 * z + m31, m02 * x + m12 * y + m22 * z + m32, color, d.u[i] + du, d.v[i], overlay, packed,
						m00 * nx + m10 * ny + m20 * nz, m01 * nx + m11 * ny + m21 * nz, m02 * nx + m12 * ny + m22 * nz);
			}
		}
	}

	private static void wheels(VertexConsumer out, Matrix4f m, ClientCar car, int level) {
		CarMeshes meshes = CarMeshes.of(car.model);
		CarStatus status = car.status();
		Lattice l = car.lattice;
		double[] pose = car.pose();
		boolean plain = CarRenderTypes.plain();
		int burnt = Math.round(status.burnt * 127);
		for (int w = 0; w < l.wheels.length; w++) {
			Lattice.WheelMount mount = l.wheels[w];
			if (!status.wheel(w, CarStatus.PRESENT) || !car.nodeOn[mount.hub]) {
				continue;
			}
			MeshData d = mount.front ? meshes.front[level] : meshes.rear[level];
			float[] rest = mount.front ? meshes.frontNormals[level] : meshes.rearNormals[level];
			float r = (float) mount.radius;
			int o = w * CarWire.WHEEL_FLOATS;
			float ax = car.wheels[o];
			float ay = car.wheels[o + 1];
			float az = car.wheels[o + 2];
			float n = Mth.sqrt(ax * ax + ay * ay + az * az);
			if (n < 1e-4f) {
				ax = 1;
				ay = az = 0;
				n = 1;
			}
			ax /= n;
			ay /= n;
			az /= n;
			// Forward and up of the wheel, square to the axle.
			float fx = -az;
			float fy = 0;
			float fz = ax;
			n = Mth.sqrt(fx * fx + fz * fz);
			if (n < 0.02f) {
				fx = 0;
				fy = 1;
				fz = 0;
			} else {
				fx /= n;
				fz /= n;
			}
			float ux = fy * az - fz * ay;
			float uy = fz * ax - fx * az;
			float uz = fx * ay - fy * ax;
			float side = mount.left ? 1 : -1;
			float c = Mth.cos(car.wheels[o + 3]);
			float s = Mth.sin(car.wheels[o + 3]);
			float squash = car.wheels[o + 5];
			boolean flat = status.wheel(w, CarStatus.FLAT);
			float hx = car.x[mount.hub];
			float hy = car.y[mount.hub];
			float hz = car.z[mount.hub];
			// World down in the vehicle's frame, where the road pushes the tyre flat.
			float dx = (float) -pose[4];
			float dy = (float) -pose[7];
			float dz = (float) -pose[10];
			float limit = r - squash;
			int o2 = mount.front ? 8 : 0;
			int packed = (int) car.light[o2 + (mount.left ? 1 : 0)] | (int) car.light[o2 + 2 + (mount.left ? 1 : 0)] << 16;
			int wear = plain ? OverlayTexture.NO_OVERLAY : (int) (127 * Mth.clamp(car.dirt * 1.1f, 0, 1)) << 8 | burnt << 24;
			for (int q = 0; q < d.quads; q++) {
				for (int k = 0; k < 4; k++) {
					// The right-hand wheels are mirrored, so walk their quads backwards.
					int i = d.q[q * 4 + (mount.left ? k : 3 - k)];
					float ly = d.y[i] * c - d.z[i] * s;
					float lz = d.y[i] * s + d.z[i] * c;
					float lx = d.x[i] * side;
					float vx = ax * lx + ux * ly + fx * lz;
					float vy = ay * lx + uy * ly + fy * lz;
					float vz = az * lx + uz * ly + fz * lz;
					float down = vx * dx + vy * dy + vz * dz;
					if (down > limit) {
						float push = down - limit;
						float bulge = lx * push * (flat ? 3.0f : 1.6f);
						vx += -dx * push + ax * bulge;
						vy += -dy * push + ay * bulge;
						vz += -dz * push + az * bulge;
					}
					float ny = rest[i * 3 + 1] * c - rest[i * 3 + 2] * s;
					float nz = rest[i * 3 + 1] * s + rest[i * 3 + 2] * c;
					float nx = rest[i * 3] * side;
					float wx = ax * nx + ux * ny + fx * nz;
					float wy = ay * nx + uy * ny + fy * nz;
					float wz = az * nx + uz * ny + fz * nz;
					vx += hx;
					vy += hy;
					vz += hz;
					int rgb = d.tint[i];
					int color = plain ? scale(rgb, 1 - 0.85f * status.burnt) : 0xFF000000 | rgb;
					out.addVertex(m.m00() * vx + m.m10() * vy + m.m20() * vz + m.m30(), m.m01() * vx + m.m11() * vy + m.m21() * vz + m.m31(), m.m02() * vx + m.m12() * vy + m.m22() * vz + m.m32(),
							color, d.u[i], d.v[i], wear, packed,
							m.m00() * wx + m.m10() * wy + m.m20() * wz, m.m01() * wx + m.m11() * wy + m.m21() * wz, m.m02() * wx + m.m12() * wy + m.m22() * wz);
				}
			}
		}
	}

	/** The structure underneath: green at rest, red where it was stretched, blue where it was crushed. */
	private static void beams(VertexConsumer out, Matrix4f m, PoseStack.Pose pose, ClientCar car) {
		Lattice l = car.lattice;
		for (int b = 0; b < l.beams; b++) {
			int i = l.beamA[b];
			int j = l.beamB[b];
			if (car.broken[b] || !car.nodeOn[i] || !car.nodeOn[j]) {
				continue;
			}
			float dx = car.x[j] - car.x[i];
			float dy = car.y[j] - car.y[i];
			float dz = car.z[j] - car.z[i];
			float len = Mth.sqrt(dx * dx + dy * dy + dz * dz);
			if (len < 1e-4f) {
				continue;
			}
			float strain = (float) (len / l.rest[b]) - 1;
			float k = Math.min(1, Math.abs(strain) * 7);
			int color = strain > 0 ? 0xC0000000 | (int) (60 + 195 * k) << 16 | (int) (220 * (1 - k)) << 8 | 40 : 0xC0000000 | (int) (50 * (1 - k)) << 16 | (int) (220 - 140 * k) << 8 | (int) (60 + 195 * k);
			float nx = (m.m00() * dx + m.m10() * dy + m.m20() * dz) / len;
			float ny = (m.m01() * dx + m.m11() * dy + m.m21() * dz) / len;
			float nz = (m.m02() * dx + m.m12() * dy + m.m22() * dz) / len;
			out.addVertex(m, car.x[i], car.y[i], car.z[i]).setColor(color).setNormal(nx, ny, nz).setLineWidth(1.5f);
			out.addVertex(m, car.x[j], car.y[j], car.z[j]).setColor(color).setNormal(nx, ny, nz).setLineWidth(1.5f);
		}
	}

	/** Light at a point, or -1 inside something solid. */
	static int sample(CarEntity e, double x, double y, double z) {
		BlockPos p = BlockPos.containing(x, y, z);
		if (e.level().getBlockState(p).isSolidRender()) {
			return -1;
		}
		return LevelRenderer.getLightColor(e.level(), p);
	}
}
