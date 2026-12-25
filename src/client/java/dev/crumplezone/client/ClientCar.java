package dev.crumplezone.client;

import dev.crumplezone.client.mesh.Poser;
import dev.crumplezone.client.render.CarMeshes;
import dev.crumplezone.client.render.Lamps;
import dev.crumplezone.client.sound.CarSounds;
import dev.crumplezone.net.CarStatus;
import dev.crumplezone.net.CarWire;
import dev.crumplezone.physics.Lattice;
import dev.crumplezone.vehicle.VehicleCatalog;
import dev.crumplezone.vehicle.VehicleSpec;
import dev.crumplezone.world.CarEntity;
import dev.crumplezone.world.CarView;
import dev.crumplezone.world.Shell;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.core.BlockPos;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.MoverType;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix3f;
import org.joml.Quaternionf;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Everything the client knows about one vehicle: buffered motion, the moment on show, and its mesh. */
public final class ClientCar implements CarView {
	public final CarEntity entity;
	public VehicleCatalog.Model model;
	public Lattice lattice;
	private CarWire.Decoder decoder;
	private final List<CarWire.Frame> frames = new ArrayList<>();
	private final ArrayDeque<CarWire.Step> steps = new ArrayDeque<>();
	private CarStatus status = new CarStatus();
	public boolean[] nodeOn;
	public boolean[] broken;
	private double birth;
	private boolean born;

	// --- the moment on show ---
	private double sampled = Double.NaN;
	private final double[] pose = {0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1};
	public final Quaternionf rotation = new Quaternionf();
	private final Matrix3f matrix = new Matrix3f();
	/** Node positions in the vehicle's frame. */
	public float[] x;
	public float[] y;
	public float[] z;
	public float[] wheels;
	private CarWire.Frame shownA;
	private CarWire.Frame shownB;
	private float shownT;

	// --- mesh ---
	private final Poser[] posers = new Poser[CarMeshes.LEVELS];
	private final float[][] posedAt = new float[CarMeshes.LEVELS][];
	private final boolean[][] posedOn = new boolean[CarMeshes.LEVELS][];
	private float[] damage;

	// --- per tick ---
	private double[] wx;
	private double[] wy;
	private double[] wz;
	private Shell shell;
	private final boolean[] wheelOn = new boolean[CarStatus.WHEELS];
	private final double[] lastPose = new double[12];
	private double lastNow;
	private boolean moved;
	/** Velocity in blocks per second. */
	public Vec3 velocity = Vec3.ZERO;
	public final CarSounds sounds;
	public final CarEffects effects;
	public int blink;

	public ClientCar(CarEntity entity, int tick, byte[] data) {
		this.entity = entity;
		sounds = new CarSounds(this);
		effects = new CarEffects(this);
		restart(tick, data);
	}

	/** A full snapshot replaces everything known so far. */
	public void restart(int tick, byte[] data) {
		boolean fresh = decoder == null;
		decoder = new CarWire.Decoder(tick, data);
		if (model != decoder.model) {
			model = decoder.model;
			lattice = model.lattice();
			x = new float[lattice.nodes];
			y = new float[lattice.nodes];
			z = new float[lattice.nodes];
			wx = new double[lattice.nodes];
			wy = new double[lattice.nodes];
			wz = new double[lattice.nodes];
			damage = new float[lattice.nodes];
			shell = new Shell(lattice);
			wheels = new float[lattice.wheels.length * CarWire.WHEEL_FLOATS];
			Arrays.fill(posers, null);
			Arrays.fill(posedAt, null);
		}
		entity.modelId = model.spec().id;
		entity.model = model;
		entity.color = decoder.color;
		status = decoder.status;
		nodeOn = decoder.nodeOn;
		broken = decoder.broken;
		frames.clear();
		steps.clear();
		frames.add(decoder.first);
		sampled = Double.NaN;
		if (fresh) {
			birth = decoder.first.time - 1;
			sample(decoder.first.time);
			follow();
			System.arraycopy(pose, 0, lastPose, 0, 12);
		}
	}

	public void receive(int tick, byte[] data) {
		CarWire.Step s = decoder.tick(tick, data);
		CarWire.Frame last = frames.get(frames.size() - 1);
		if (!s.frames.isEmpty() && s.frames.get(0).time - last.time > 1.2) {
			// It was parked in between: it stood still until just now.
			CarWire.Frame hold = new CarWire.Frame();
			hold.x = last.x;
			hold.y = last.y;
			hold.z = last.z;
			hold.rotation.set(last.rotation);
			hold.nodes = last.nodes;
			hold.wheels = last.wheels;
			hold.time = tick;
			frames.add(hold);
		}
		frames.addAll(s.frames);
		steps.add(s);
	}

	/** Loose parts only appear once the playback reaches the moment they broke off. */
	public boolean visible() {
		return born || PlaybackClock.INSTANCE.now() >= birth;
	}

	// ----------------------------------------------------------------------------------------------- playback

	/** Shows the vehicle as it was at a server time. */
	public void sample(double t) {
		if (t == sampled) {
			return;
		}
		sampled = t;
		int n = frames.size();
		int hi = 0;
		while (hi < n - 1 && frames.get(hi).time < t) {
			hi++;
		}
		CarWire.Frame b = frames.get(hi);
		CarWire.Frame a = hi > 0 ? frames.get(hi - 1) : b;
		float k = a == b ? 1 : (float) Mth.clamp((t - a.time) / Math.max(1e-6, b.time - a.time), 0, 1);
		if (a == shownA && b == shownB && k == shownT) {
			return;
		}
		shownA = a;
		shownB = b;
		shownT = k;
		pose[0] = a.x + (b.x - a.x) * k;
		pose[1] = a.y + (b.y - a.y) * k;
		pose[2] = a.z + (b.z - a.z) * k;
		float s = a.rotation.dot(b.rotation) < 0 ? -k : k;
		rotation.set(a.rotation.x * (1 - k) + b.rotation.x * s, a.rotation.y * (1 - k) + b.rotation.y * s, a.rotation.z * (1 - k) + b.rotation.z * s, a.rotation.w * (1 - k) + b.rotation.w * s).normalize();
		rotation.get(matrix);
		pose[3] = matrix.m00;
		pose[4] = matrix.m01;
		pose[5] = matrix.m02;
		pose[6] = matrix.m10;
		pose[7] = matrix.m11;
		pose[8] = matrix.m12;
		pose[9] = matrix.m20;
		pose[10] = matrix.m21;
		pose[11] = matrix.m22;
		short[] p = a.nodes;
		short[] q = b.nodes;
		float k0 = (1 - k) / 1000;
		float k1 = k / 1000;
		for (int i = 0, o = 0; i < x.length; i++, o += 3) {
			x[i] = p[o] * k0 + q[o] * k1;
			y[i] = p[o + 1] * k0 + q[o + 1] * k1;
			z[i] = p[o + 2] * k0 + q[o + 2] * k1;
		}
		double seconds = (b.time - a.time) * 0.05 * status.pace;
		for (int o = 0; o < wheels.length; o += CarWire.WHEEL_FLOATS) {
			for (int c = 0; c < CarWire.WHEEL_FLOATS; c++) {
				wheels[o + c] = a.wheels[o + c] * (1 - k) + b.wheels[o + c] * k;
			}
			double expect = a.wheels[o + 3] + (a.wheels[o + 4] + b.wheels[o + 4]) * 0.5 * seconds;
			double to = b.wheels[o + 3] + Math.PI * 2 * Math.round((expect - b.wheels[o + 3]) / (Math.PI * 2));
			wheels[o + 3] = (float) (a.wheels[o + 3] + (to - a.wheels[o + 3]) * k);
		}
	}

	private void follow() {
		double x0 = Double.MAX_VALUE;
		double y0 = Double.MAX_VALUE;
		double z0 = Double.MAX_VALUE;
		double x1 = -Double.MAX_VALUE;
		double y1 = -Double.MAX_VALUE;
		double z1 = -Double.MAX_VALUE;
		for (int i = 0; i < x.length; i++) {
			if (!nodeOn[i]) {
				continue;
			}
			wx[i] = pose[0] + pose[3] * x[i] + pose[6] * y[i] + pose[9] * z[i];
			wy[i] = pose[1] + pose[4] * x[i] + pose[7] * y[i] + pose[10] * z[i];
			wz[i] = pose[2] + pose[5] * x[i] + pose[8] * y[i] + pose[11] * z[i];
			x0 = Math.min(x0, wx[i]);
			y0 = Math.min(y0, wy[i]);
			z0 = Math.min(z0, wz[i]);
			x1 = Math.max(x1, wx[i]);
			y1 = Math.max(y1, wy[i]);
			z1 = Math.max(z1, wz[i]);
		}
		for (int i = 0; i < lattice.wheels.length; i++) {
			wheelOn[i] = status.wheel(i, CarStatus.PRESENT);
			int h = lattice.wheels[i].hub;
			if (wheelOn[i] && nodeOn[h]) {
				double r = lattice.wheels[i].radius;
				x0 = Math.min(x0, wx[h] - r);
				y0 = Math.min(y0, wy[h] - r);
				z0 = Math.min(z0, wz[h] - r);
				x1 = Math.max(x1, wx[h] + r);
				y1 = Math.max(y1, wy[h] + r);
				z1 = Math.max(z1, wz[h] + r);
			}
		}
		if (x0 > x1) {
			x0 = x1 = pose[0];
			y0 = y1 = pose[1];
			z0 = z1 = pose[2];
		}
		entity.follow(pose, x0, y0, z0, x1, y1, z1);
		shell.update(wx, wy, wz, nodeOn, wheelOn, entity.getBoundingBox());
	}

	@Override
	public void tick() {
		double now = PlaybackClock.INSTANCE.advance();
		if (!born && now >= birth) {
			born = true;
		}
		while (!steps.isEmpty() && steps.peek().time <= now) {
			CarWire.Step s = steps.poll();
			status = s.status;
			for (int b : s.snapped) {
				broken[b] = true;
			}
			if (s.nodeOn != null) {
				nodeOn = s.nodeOn;
			}
			s.events.forEach(effects::event);
		}
		sample(now);
		while (frames.size() > 2 && frames.get(1).time < now - 0.5) {
			frames.remove(0);
		}
		follow();
		Vec3 step = new Vec3(pose[0] - lastPose[0], pose[1] - lastPose[1], pose[2] - lastPose[2]);
		moved = step.lengthSqr() > 1e-9;
		// After a hiccup several server ticks are replayed at once, so go by the server's time rather than this client's.
		double span = Mth.clamp(now - lastNow, 0.5, 40);
		lastNow = now;
		velocity = velocity.lerp(step.lengthSqr() > 400 * span ? Vec3.ZERO : step.scale(20 / span), 0.6);
		entity.setDeltaMovement(velocity.scale(1 / 20.0));
		blink++;
		LocalPlayer me = Minecraft.getInstance().player;
		if (me != null && me.getVehicle() != entity && !me.isSpectator() && visible()) {
			carry(me);
		}
		if (status.lights && brightness() < 0.75f && !debris()) {
			pool.trace(this);
		} else {
			pool.clear();
		}
		effects.tick();
		sounds.tick();
		// Frames in between move the pose on as well, so remember where this tick left it.
		System.arraycopy(pose, 0, lastPose, 0, 12);
	}

	/** Lets the local player stand on a moving car, and shoves them out of the way of a slow one. */
	private void carry(LocalPlayer me) {
		AABB box = me.getBoundingBox();
		if (!box.inflate(0.4).intersects(entity.getBoundingBox()) || me.getAbilities().flying) {
			return;
		}
		double top = shell.top(box);
		if (!Double.isNaN(top) && Math.abs(top - box.minY) < 0.35 && me.getDeltaMovement().y <= 0.1) {
			if (moved) {
				Vec3 p = me.position();
				double dx = p.x - lastPose[0];
				double dy = p.y - lastPose[1];
				double dz = p.z - lastPose[2];
				double lx = dx * lastPose[3] + dy * lastPose[4] + dz * lastPose[5];
				double ly = dx * lastPose[6] + dy * lastPose[7] + dz * lastPose[8];
				double lz = dx * lastPose[9] + dy * lastPose[10] + dz * lastPose[11];
				Vec3 to = entity.toWorld(lx, ly, lz);
				Vec3 d = to.subtract(p);
				if (d.lengthSqr() < 9) {
					me.move(MoverType.SHULKER_BOX, d);
				}
				float turn = Mth.wrapDegrees((float) Math.toDegrees(Math.atan2(-pose[9], pose[11]) - Math.atan2(-lastPose[9], lastPose[11])));
				if (Math.abs(turn) < 30) {
					me.setYRot(me.getYRot() + turn);
					me.yRotO += turn;
				}
			}
			top = shell.top(me.getBoundingBox());
			if (!Double.isNaN(top) && top > me.getY() && top - me.getY() < 0.35) {
				me.setPos(me.getX(), top, me.getZ());
			}
			me.setOnGround(true);
			me.fallDistance = 0;
			return;
		}
		if (shell.overlap(box) > 0.05) {
			Vec3 l = entity.toLocal(box.getCenter());
			double side = model.spec().halfWidth - Math.abs(l.x);
			double front = model.spec().zFront - l.z;
			double rear = l.z - model.spec().zRear;
			Vec3 out;
			if (nodeOn[lattice.cabinNodes[0]] && side < front && side < rear) {
				out = new Vec3(pose[3], 0, pose[5]).scale(Math.signum(l.x));
			} else if (nodeOn[lattice.cabinNodes[0]]) {
				out = new Vec3(pose[9], 0, pose[11]).scale(front < rear ? 1 : -1);
			} else {
				out = new Vec3(box.getCenter().x - pose[0], 0, box.getCenter().z - pose[2]);
			}
			out = out.lengthSqr() < 1e-6 ? new Vec3(1, 0, 0) : out.normalize();
			double v = Math.max(0, velocity.dot(out)) / 20;
			me.setDeltaMovement(me.getDeltaMovement().add(out.x * 0.08, 0, out.z * 0.08));
			me.move(MoverType.SHULKER_BOX, out.scale(Math.min(0.6, v + 0.05)));
		}
	}

	// --------------------------------------------------------------------------------------------------- mesh

	private float steeringWheel;
	private double steeredAt;

	/** Brings the mesh of one detail level up to date and returns it. */
	public Poser mesh(int level) {
		CarMeshes m = CarMeshes.of(model);
		Poser p = posers[level];
		if (p == null) {
			p = posers[level] = new Poser(m.body[level], m.skin[level], lattice);
			posedAt[level] = null;
		}
		float[] at = posedAt[level];
		float tolerance = level == 0 ? 0.0012f : level == 1 ? 0.004f : 0.012f;
		boolean stale = at == null || !Arrays.equals(posedOn[level], nodeOn);
		if (level == 0) {
			double now = PlaybackClock.time();
			steeringWheel += (status().steerAngle * 6 - steeringWheel) * (float) (1 - Math.exp(-Math.max(0, now - steeredAt) * 0.6));
			steeredAt = now;
			if (Math.abs(p.steer - steeringWheel) > 0.01f) {
				p.steer = steeringWheel;
				stale = true;
			}
		}
		if (!stale) {
			for (int i = 0, o = 0; i < x.length; i++, o += 3) {
				if (m.visible[i] && nodeOn[i] && (Math.abs(at[o] - x[i]) > tolerance || Math.abs(at[o + 1] - y[i]) > tolerance || Math.abs(at[o + 2] - z[i]) > tolerance)) {
					stale = true;
					break;
				}
			}
		}
		if (stale) {
			if (at == null) {
				at = posedAt[level] = new float[x.length * 3];
			}
			for (int i = 0, o = 0; i < x.length; i++, o += 3) {
				at[o] = x[i];
				at[o + 1] = y[i];
				at[o + 2] = z[i];
			}
			posedOn[level] = nodeOn.clone();
			Poser.nodeDamage(lattice, x, y, z, nodeOn, damage);
			p.pose(x, y, z, nodeOn, damage);
		}
		return p;
	}

	/** Smoothed light: two rows of {right, left} per station (rear, middle, front), block light then sky light, 0..240. */
	public final float[] light = new float[12];
	private boolean lit;
	/** What the headlights reach. */
	public final Lamps.Pool pool = new Lamps.Pool();
	/** Cosmetic grime, 0..1. */
	public float dirt;

	/** Samples the light around the car, easing between levels so that driving past a torch does not flicker. */
	public void lighting() {
		VehicleSpec s = model.spec();
		int best = 0;
		int[] raw = new int[6];
		for (int i = 0; i < 6; i++) {
			double lz = s.zRear + (s.zFront - s.zRear) * (0.05 + 0.45 * (i / 2));
			double lx = s.halfWidth * (i % 2 == 0 ? -1.05 : 1.05);
			double ly = debris() ? 0.3 : 0.9;
			int v = -1;
			for (int up = 0; up < 2 && v < 0; up++) {
				double hy = ly + up;
				BlockPos p = BlockPos.containing(pose[0] + pose[3] * lx + pose[6] * hy + pose[9] * lz, pose[1] + pose[4] * lx + pose[7] * hy + pose[10] * lz, pose[2] + pose[5] * lx + pose[8] * hy + pose[11] * lz);
				if (!entity.level().getBlockState(p).isSolidRender()) {
					v = LevelRenderer.getLightColor(entity.level(), p);
				}
			}
			raw[i] = v;
			if (v >= 0) {
				best = Math.max(best & 0xFFFF, v & 0xFFFF) | Math.max(best >> 16, v >> 16) << 16;
			}
		}
		float k = lit ? 0.12f : 1;
		lit = true;
		for (int i = 0; i < 6; i++) {
			int v = raw[i] < 0 ? best : raw[i];
			int o = i / 2 * 4 + i % 2;
			float block = Math.max(v & 0xFFFF, status.fire * 240);
			light[o] += (block - light[o]) * k;
			light[o + 2] += ((v >> 16) - light[o + 2]) * k;
		}
	}

	/** How well lit the surroundings are by the sky or by lamps, 0..1. */
	public float brightness() {
		float sky = 0;
		float block = 0;
		for (int i = 0; i < 3; i++) {
			sky = Math.max(sky, light[i * 4 + 2]);
			block = Math.max(block, light[i * 4]);
		}
		float day = 1 - ((ClientLevel) entity.level()).getSkyDarken() / 11f;
		return Math.max(sky / 240 * day, block / 240 * 0.6f);
	}

	// ---------------------------------------------------------------------------------------------- questions

	@Override
	public double[] pose() {
		return pose;
	}

	@Override
	public CarStatus status() {
		return status;
	}

	@Override
	public Shell shell() {
		return shell;
	}

	public boolean debris() {
		return !nodeOn[lattice.cabinNodes[0]];
	}

	/** Forward speed in m/s. */
	public double speed() {
		return velocity.x * pose[9] + velocity.y * pose[10] + velocity.z * pose[11];
	}

	public Vec3 node(int i) {
		return new Vec3(wx[i], wy[i], wz[i]);
	}

	@Override
	public void removed() {
		sounds.stop();
	}
}
