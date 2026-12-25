package dev.crumplezone.client;

import java.util.ArrayList;
import java.util.List;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.crumplezone.car.CarSpec;
import dev.crumplezone.mesh.CarSkin;
import dev.crumplezone.mesh.Mat;
import dev.crumplezone.mesh.Mesh;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.Mth;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Light a car throws on its surroundings, and the shadow it stands in. */
final class CarLamps {
	private static final List<CarLamps> LIT = new ArrayList<>();
	private static final int FULL_BRIGHT = 0xf000f0;

	private final ClientCar car;
	/** Faces the beams fall on: corners as x, y, z times four, then the normal. */
	private final List<float[]> faces = new ArrayList<>();
	private BlockPos origin = BlockPos.ZERO;
	private Vec3 gatheredAt = Vec3.ZERO;
	private Vec3 gatheredTo = Vec3.ZERO;
	private int gatheredAge = -100;
	/** Lamp clusters still working: front left, front right, rear left, rear right. */
	private final boolean[] works = {true, true, true, true};
	private Vec3 lamp = Vec3.ZERO;
	private Vec3 ahead = new Vec3(0, 0, 1);
	private float beam, range;
	private final int[] lampVertex = new int[4];

	CarLamps(ClientCar car) {
		this.car = car;
		Mesh m = car.meshes.body.mesh;

		for (int i = 0; i < 4; i++) {
			boolean front = i < 2;
			double[] at = front ? car.meshes.headlamp : car.meshes.taillamp;
			double x = i % 2 == 0 ? at[0] : -at[0];
			double best = Double.MAX_VALUE;

			for (int q = 0; q < m.quadCount; q++) {
				if (m.material[q] == (front ? Mat.HEADLIGHT : Mat.TAILLIGHT).ordinal()) {
					int v = m.quads[q * 4];
					double d = Math.pow(m.x[v] - x, 2) + Math.pow(m.y[v] - at[1], 2) + Math.pow(m.z[v] - at[2], 2);

					if (d < best) {
						best = d;
						this.lampVertex[i] = v;
					}
				}
			}
		}
	}

	/** Extra block light from headlights at a point, for lighting up whoever stands in them. */
	static int lightAt(Level level, Vec3 p) {
		float best = 0;

		for (CarLamps l : LIT) {
			Vec3 d = p.subtract(l.lamp);
			double along = d.dot(l.ahead);

			if (along > 0.3 && along < l.range) {
				double off = d.subtract(l.ahead.scale(along)).length() / (along * 0.45 + 0.8);
				best = Math.max(best, (float) (l.beam * (1 - along / l.range) * (1 - Mth.clamp(off - 0.5, 0, 1))));
			}
		}

		return (int) (best * 15);
	}

	static void clear() {
		LIT.clear();
	}

	void remove() {
		LIT.remove(this);
	}

	/** Works out what is lit this frame. */
	void extract(CarPainter.Look k, float partial) {
		CarSkin.Pose p = this.car.pose;

		for (int i = 0; i < 4; i++) {
			this.works[i] = p.damage[this.lampVertex[i]] < 0.45f && !k.burnt;
		}

		LIT.remove(this);
		this.beam = 0;
		float power = Math.max(k.low, k.high) * ((this.works[0] ? 0.5f : 0) + (this.works[1] ? 0.5f : 0));

		if (power <= 0 || k.smallest > 0.08f) {
			return;
		}

		Vec3 left = this.car.vertex(this.lampVertex[0]);
		Vec3 right = this.car.vertex(this.lampVertex[1]);
		float[] r = this.car.shown.axes;
		this.lamp = this.works[0] && this.works[1] ? left.add(right).scale(0.5) : this.works[0] ? left : right;
		// Dipped beams point a little down the road.
		float dip = k.high > 0 ? 0.012f : 0.035f;
		this.ahead = new Vec3(r[6] - r[3] * dip, r[7] - r[4] * dip, r[8] - r[5] * dip).normalize();
		Level level = this.car.entity.level();
		BlockPos at = BlockPos.containing(this.lamp);
		float sky = level.getBrightness(LightLayer.SKY, at) / 15f * daylight(level, partial);
		float ambient = Math.max(sky, level.getBrightness(LightLayer.BLOCK, at) / 15f * 0.7f);
		this.beam = power * Mth.clamp(1.15f - ambient * 1.2f, 0, 1);
		this.range = k.high > 0 ? 42 : 27;

		if (this.beam > 0.05f) {
			LIT.add(this);
		}
	}

	private static float daylight(Level level, float partial) {
		return Mth.clamp(1 - level.getSkyDarken() / 11f, 0, 1);
	}

	// ---- Which faces the beams reach ------------------------------------------------------------------------------

	private void gather() {
		boolean own = Minecraft.getInstance().player != null && Minecraft.getInstance().player.getVehicle() == this.car.entity;
		double moved = this.gatheredAt.distanceTo(this.lamp) + this.gatheredTo.distanceTo(this.ahead) * 12;
		int since = this.car.age - this.gatheredAge;

		if (since < (own ? 1 : 3) || moved < 0.02 && since < 15) {
			return;
		}

		this.gatheredAge = this.car.age;
		this.gatheredAt = this.lamp;
		this.gatheredTo = this.ahead;
		this.faces.clear();
		this.origin = BlockPos.containing(this.lamp);
		Level level = this.car.entity.level();
		Vec3 side = new Vec3(this.ahead.z, 0, -this.ahead.x).normalize();
		BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
		BlockPos.MutableBlockPos next = new BlockPos.MutableBlockPos();
		double reach = this.range;
		Vec3 far = this.lamp.add(this.ahead.scale(reach));
		double spread = reach * 0.55 + 2;
		int minX = Mth.floor(Math.min(this.lamp.x, far.x - Math.abs(side.x) * spread));
		int maxX = Mth.floor(Math.max(this.lamp.x, far.x + Math.abs(side.x) * spread));
		int minZ = Mth.floor(Math.min(this.lamp.z, far.z - Math.abs(side.z) * spread));
		int maxZ = Mth.floor(Math.max(this.lamp.z, far.z + Math.abs(side.z) * spread));

		for (int x = minX; x <= maxX; x++) {
			for (int z = minZ; z <= maxZ; z++) {
				double dx = x + 0.5 - this.lamp.x;
				double dz = z + 0.5 - this.lamp.z;
				double flat = Math.sqrt(this.ahead.x * this.ahead.x + this.ahead.z * this.ahead.z) + 1e-6;
				double along = (dx * this.ahead.x + dz * this.ahead.z) / flat;
				double off = Math.abs(dx * side.x + dz * side.z);

				if (along < -0.3 || along > reach || off > 1.6 + along * 0.55) {
					continue;
				}

				double middle = this.lamp.y + this.ahead.y / flat * along;
				int lo = Mth.floor(middle - 1.3 - along * 0.13);
				int hi = Mth.floor(middle + 0.6 + along * 0.14);

				for (int y = lo; y <= hi && this.faces.size() < 1400; y++) {
					this.addBlock(level, pos.set(x, y, z), next);
				}
			}
		}
	}

	private void addBlock(Level level, BlockPos.MutableBlockPos pos, BlockPos.MutableBlockPos next) {
		BlockState state = level.getBlockState(pos);

		if (state.isAir()) {
			return;
		}

		VoxelShape shape = state.getCollisionShape(level, pos, CollisionContext.empty());

		if (shape.isEmpty()) {
			return;
		}

		boolean full = state.isCollisionShapeFullBlock(level, pos);
		List<AABB> boxes = full ? List.of(new AABB(0, 0, 0, 1, 1, 1)) : shape.toAabbs();

		if (boxes.size() > 6) {
			boxes = List.of(shape.bounds());
		}

		for (AABB b : boxes) {
			for (Direction d : Direction.values()) {
				double plane = switch (d) {
					case DOWN -> pos.getY() + b.minY;
					case UP -> pos.getY() + b.maxY;
					case NORTH -> pos.getZ() + b.minZ;
					case SOUTH -> pos.getZ() + b.maxZ;
					case WEST -> pos.getX() + b.minX;
					case EAST -> pos.getX() + b.maxX;
				};
				double from = d.getAxis() == Direction.Axis.X ? this.lamp.x : d.getAxis() == Direction.Axis.Y ? this.lamp.y : this.lamp.z;

				// Only faces turned towards the lamp.
				if ((from - plane) * d.getAxisDirection().getStep() < 0.02) {
					continue;
				}

				if (full && level.getBlockState(next.setWithOffset(pos, d)).isSolidRender()) {
					continue;
				}

				this.addFace(level, pos, b, d);
			}
		}
	}

	private void addFace(Level level, BlockPos pos, AABB b, Direction d) {
		double cx = pos.getX() + (b.minX + b.maxX) / 2 + d.getStepX() * b.getXsize() / 2;
		double cy = pos.getY() + (b.minY + b.maxY) / 2 + d.getStepY() * b.getYsize() / 2;
		double cz = pos.getZ() + (b.minZ + b.maxZ) / 2 + d.getStepZ() * b.getZsize() / 2;
		Vec3 just = new Vec3(cx + d.getStepX() * 0.04, cy + d.getStepY() * 0.04, cz + d.getStepZ() * 0.04);

		if (level.clip(new ClipContext(this.lamp, just, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, this.car.entity)).getType() != HitResult.Type.MISS) {
			return;
		}

		float x0 = (float) (pos.getX() - this.origin.getX() + b.minX);
		float x1 = (float) (pos.getX() - this.origin.getX() + b.maxX);
		float y0 = (float) (pos.getY() - this.origin.getY() + b.minY);
		float y1 = (float) (pos.getY() - this.origin.getY() + b.maxY);
		float z0 = (float) (pos.getZ() - this.origin.getZ() + b.minZ);
		float z1 = (float) (pos.getZ() - this.origin.getZ() + b.maxZ);
		float nx = d.getStepX();
		float ny = d.getStepY();
		float nz = d.getStepZ();
		this.faces.add(switch (d) {
			case UP -> new float[] {x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0, nx, ny, nz};
			case DOWN -> new float[] {x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, nx, ny, nz};
			case NORTH -> new float[] {x0, y0, z0, x0, y1, z0, x1, y1, z0, x1, y0, z0, nx, ny, nz};
			case SOUTH -> new float[] {x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, nx, ny, nz};
			case WEST -> new float[] {x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, nx, ny, nz};
			case EAST -> new float[] {x1, y0, z0, x1, y1, z0, x1, y1, z1, x1, y0, z1, nx, ny, nz};
		});
	}

	// ---- Drawing --------------------------------------------------------------------------------------------------

	void submit(PoseStack stack, SubmitNodeCollector collector, CarPainter.Look k) {
		if (k.smallest < 0.05f) {
			collector.order(1).submitCustomGeometry(stack, CarPipelines.DECAL, (pose, out) -> this.shadow(out, k));
		}

		if (this.beam > 0.05f) {
			this.gather();
			// Each pass can at most double the brightness, so it takes a few to light up the night.
			collector.order(1).submitCustomGeometry(stack, CarPipelines.BEAM, (pose, out) -> {
				for (int i = 0; i < 3; i++) {
					this.beams(out, k);
				}
			});
		}

		collector.order(3).submitCustomGeometry(stack, CarPipelines.GLOW, (pose, out) -> this.glows(out, k));
	}

	private void beams(VertexConsumer out, CarPainter.Look k) {
		double camX = this.car.shown.x - k.x;
		double camY = this.car.shown.y - k.y;
		double camZ = this.car.shown.z - k.z;
		float ox = (float) (this.origin.getX() - camX);
		float oy = (float) (this.origin.getY() - camY);
		float oz = (float) (this.origin.getZ() - camZ);
		float lx = (float) (this.lamp.x - camX);
		float ly = (float) (this.lamp.y - camY);
		float lz = (float) (this.lamp.z - camZ);
		float fx = (float) this.ahead.x;
		float fy = (float) this.ahead.y;
		float fz = (float) this.ahead.z;
		float[] r = this.car.shown.axes;
		// Right-handed lamp axes: left from the car, up perpendicular to both.
		float ux = fy * r[2] - fz * r[1];
		float uy = fz * r[0] - fx * r[2];
		float uz = fx * r[1] - fy * r[0];
		int colour = 0xff000000 | (int) (this.beam * 255) << 16 | (int) (this.beam * 247) << 8 | (int) (this.beam * 228);
		int high = k.high > 0 ? 1 : 0;

		for (float[] f : this.faces) {
			float nx = f[12] * r[0] + f[13] * r[1] + f[14] * r[2];
			float ny = f[12] * ux + f[13] * uy + f[14] * uz;
			float nz = f[12] * fx + f[13] * fy + f[14] * fz;

			for (int c = 0; c < 4; c++) {
				float x = f[c * 3] + ox;
				float y = f[c * 3 + 1] + oy;
				float z = f[c * 3 + 2] + oz;
				float dx = x - lx;
				float dy = y - ly;
				float dz = z - lz;
				int depth = Mth.clamp((int) ((dx * fx + dy * fy + dz * fz) * 512), -32767, 32767);
				out.addVertex(x, y, z, colour, dx * r[0] + dy * r[1] + dz * r[2], dx * ux + dy * uy + dz * uz, depth & 0xffff | high << 16, FULL_BRIGHT, nx, ny, nz);
			}
		}
	}

	private void shadow(VertexConsumer out, CarPainter.Look k) {
		CarSpec spec = this.car.model.spec;
		float[] r = this.car.shown.axes;
		float flat = Mth.sqrt(r[6] * r[6] + r[8] * r[8]);

		if (flat < 0.2f || Math.abs(r[4]) < 0.25f) {
			return;
		}

		double fx = r[6] / flat;
		double fz = r[8] / flat;
		double halfW = spec.width / 2 + 0.45;
		double halfL = (spec.front() - spec.back()) / 2 + 0.45;
		double middle = (spec.front() + spec.back()) / 2;
		Vec3 centre = this.car.point(0, 0.3, middle);
		double camX = this.car.shown.x - k.x;
		double camY = this.car.shown.y - k.y;
		double camZ = this.car.shown.z - k.z;
		double extentX = Math.abs(fx) * halfL + Math.abs(fz) * halfW;
		double extentZ = Math.abs(fz) * halfL + Math.abs(fx) * halfW;
		double cell = 0.5;
		Level level = this.car.entity.level();

		for (double x = Math.floor((centre.x - extentX) / cell) * cell; x < centre.x + extentX; x += cell) {
			for (double z = Math.floor((centre.z - extentZ) / cell) * cell; z < centre.z + extentZ; z += cell) {
				double mx = x + cell / 2 - centre.x;
				double mz = z + cell / 2 - centre.z;

				if (Math.abs(mx * fx + mz * fz) > halfL + 0.36 || Math.abs(mx * fz - mz * fx) > halfW + 0.36) {
					continue;
				}

				double top = Ground.below(level, x + cell / 2, centre.y + 0.55, z + cell / 2, 4);

				if (top == Ground.NONE) {
					continue;
				}

				float alpha = (float) Mth.clamp(1 - (centre.y - 0.3 - top) / 3.2, 0, 1) * 0.72f;

				if (alpha <= 0.02f) {
					continue;
				}

				for (int c = 0; c < 4; c++) {
					double px = x + (c == 1 || c == 2 ? cell : 0);
					double pz = z + (c >= 2 ? cell : 0);
					// Nudged inwards, so that the edge of one block does not read the height of the next.
					double y = Ground.below(level, Mth.lerp(0.002, px, x + cell / 2), top + 0.3, Mth.lerp(0.002, pz, z + cell / 2), 1);
					y = y == Ground.NONE || Math.abs(y - top) > 0.13 ? top : y;
					double rx = px - centre.x;
					double rz = pz - centre.z;
					float u = (float) ((rx * fz - rz * fx) / halfW * 0.5 + 0.5);
					float v = (float) ((rx * fx + rz * fz) / halfL * 0.5 + 0.5);
					Effects.point(out, (float) (px - camX), (float) (y + 0.004 - camY), (float) (pz - camZ), Effects.SHADOW, u, v, (int) (alpha * 255) << 24, FULL_BRIGHT);
				}
			}
		}
	}

	private void glows(VertexConsumer out, CarPainter.Look k) {
		float[] r = this.car.shown.axes;
		float dark = 1 - 0.75f * CarRenderer.Sun.strength * (k.light[1] >> 16 & 0xff) / 240f;
		float head = Math.max(k.low * 0.8f, k.high);

		for (int i = 0; i < 4; i++) {
			if (!this.works[i]) {
				continue;
			}

			boolean front = i < 2;
			Vec3 at = this.car.vertex(this.lampVertex[i]);
			float side = i % 2 == 0 ? 1 : -1;
			float blink = i % 2 == 0 ? k.left : k.right;
			double[] turn = front ? this.car.meshes.indicatorFront : this.car.meshes.indicatorRear;

			if (front && head > 0) {
				this.glow(out, k, at, r, 1, head * (0.35f + 0.65f * dark), 0xfff4dc, 1.5f, true);
			} else if (!front) {
				float level = Math.max(k.tail * 0.6f, k.stop);

				if (level > 0) {
					this.glow(out, k, at, r, -1, level * (0.3f + 0.6f * dark), 0xff1808, 0.62f, false);
				}

				if (k.reverse > 0) {
					this.glow(out, k, at, r, -1, 0.35f * dark, 0xffffff, 0.5f, false);
				}
			}

			if (blink > 0) {
				this.glow(out, k, this.car.point(side * turn[0], turn[1], turn[2]), r, front ? 1 : -1, 0.4f + 0.5f * dark, 0xff8a10, 0.5f, false);
			}
		}
	}

	/** A camera-facing flare, seen only from the side the lamp shines towards. */
	private void glow(VertexConsumer out, CarPainter.Look k, Vec3 at, float[] r, int way, float level, int rgb, float size, boolean flare) {
		float x = (float) (at.x - this.car.shown.x) + k.x;
		float y = (float) (at.y - this.car.shown.y) + k.y;
		float z = (float) (at.z - this.car.shown.z) + k.z;
		float d = Mth.sqrt(x * x + y * y + z * z) + 1e-4f;
		float facing = -(x * r[6] + y * r[7] + z * r[8]) / d * way;

		if (facing < 0.05f) {
			return;
		}

		float strength = level * (flare ? 0.25f * facing + 0.75f * (float) Math.pow(facing, 6) : facing);
		// Pulled towards the camera so that the lamp's own housing does not slice through it.
		float pull = Math.min(0.35f, d * 0.3f) / d;
		x -= x * pull;
		y -= y * pull;
		z -= z * pull;
		float half = size * (flare ? 0.35f + 0.65f * strength : 0.8f);
		int alpha = (int) (Mth.clamp(strength, 0, 1) * 255);
		Effects.billboard(out, x, y, z, half, 0, flare ? Effects.FLARE : Effects.GLOW, alpha << 24 | rgb, FULL_BRIGHT);
	}
}
