package dev.crumplezone.net;

import dev.crumplezone.physics.CarSim;
import dev.crumplezone.physics.Drivetrain;
import dev.crumplezone.physics.Surface;
import dev.crumplezone.physics.Wheel;
import net.minecraft.network.FriendlyByteBuf;

/** Everything about a running car other than its shape: dials, lights, wheels and wear. */
public final class CarStatus {
	public static final int RUNNING = 1, LOW_BEAM = 2, HIGH_BEAM = 4, LEFT = 8, RIGHT = 16, HORN = 32, MANUAL = 64, ASSISTS = 128, SUBMERGED = 256,
			BURNT = 512, HANDBRAKE = 1024;

	public int flags;
	public float rpm, throttle, brake, steer, boost, speed;
	public int gear;
	public float temperature, health, coolant, fuelLeak, fire;
	public final float[] omega = new float[4];
	public final float[] slip = new float[4];
	public final float[] load = new float[4];
	/** Height of the tyre contact below the wheel centre; zero in the air. */
	public final float[] drop = new float[4];
	public final byte[] surface = new byte[4];
	public final boolean[] flat = new boolean[4];
	public final boolean[] detached = new boolean[4];

	public boolean is(int flag) {
		return (this.flags & flag) != 0;
	}

	public static CarStatus of(CarSim sim, int flags) {
		CarStatus s = new CarStatus();
		Drivetrain d = sim.drivetrain;
		s.flags = flags | (d.running ? RUNNING : 0) | (sim.submerged ? SUBMERGED : 0) | (sim.controls.manual ? MANUAL : 0)
				| (sim.controls.assists ? ASSISTS : 0) | (sim.controls.handbrake ? HANDBRAKE : 0);
		s.rpm = (float) d.rpm();
		s.throttle = (float) d.throttle;
		s.brake = (float) sim.brakePedal;
		s.steer = (float) sim.steer;
		s.boost = (float) d.boost;
		s.speed = (float) sim.speed;
		s.gear = d.gear;
		s.temperature = (float) d.temperature;
		s.health = (float) d.health;
		s.coolant = (float) d.coolant;
		s.fuelLeak = (float) sim.fuelLeak;
		s.fire = (float) sim.fire;

		for (int i = 0; i < 4; i++) {
			Wheel w = sim.wheels[i];
			s.omega[i] = (float) w.omega;
			s.slip[i] = w.grounded ? (float) Math.min(1, w.slip) : 0;
			s.load[i] = (float) Math.min(1, w.load / 16000);
			s.drop[i] = w.grounded ? (float) (w.cy - w.groundY) : 0;
			s.surface[i] = (byte) w.surface.ordinal();
			s.flat[i] = w.flat;
			s.detached[i] = w.detached;
		}

		return s;
	}

	public Surface surface(int wheel) {
		return Surface.byId(this.surface[wheel]);
	}

	public void write(FriendlyByteBuf buf) {
		buf.writeShort(this.flags);
		buf.writeShort(Math.round(this.rpm));
		unit(buf, this.throttle);
		unit(buf, this.brake);
		buf.writeShort(Math.round(this.steer * 10000));
		unit(buf, this.boost);
		buf.writeFloat(this.speed);
		buf.writeByte(this.gear);
		buf.writeByte(Math.min(255, Math.max(0, Math.round(this.temperature))));
		unit(buf, this.health);
		unit(buf, this.coolant);
		unit(buf, this.fuelLeak);
		unit(buf, this.fire);

		for (int i = 0; i < 4; i++) {
			buf.writeFloat(this.omega[i]);
			unit(buf, this.slip[i]);
			unit(buf, this.load[i]);
			unit(buf, this.drop[i]);
			buf.writeByte(this.surface[i] | (this.flat[i] ? 64 : 0) | (this.detached[i] ? 128 : 0));
		}
	}

	public static CarStatus read(FriendlyByteBuf buf) {
		CarStatus s = new CarStatus();
		s.flags = buf.readUnsignedShort();
		s.rpm = buf.readUnsignedShort();
		s.throttle = unit(buf);
		s.brake = unit(buf);
		s.steer = buf.readShort() / 10000f;
		s.boost = unit(buf);
		s.speed = buf.readFloat();
		s.gear = buf.readByte();
		s.temperature = buf.readUnsignedByte();
		s.health = unit(buf);
		s.coolant = unit(buf);
		s.fuelLeak = unit(buf);
		s.fire = unit(buf);

		for (int i = 0; i < 4; i++) {
			s.omega[i] = buf.readFloat();
			s.slip[i] = unit(buf);
			s.load[i] = unit(buf);
			s.drop[i] = unit(buf);
			int b = buf.readUnsignedByte();
			s.surface[i] = (byte) (b & 63);
			s.flat[i] = (b & 64) != 0;
			s.detached[i] = (b & 128) != 0;
		}

		return s;
	}

	private static void unit(FriendlyByteBuf buf, float v) {
		buf.writeByte(Math.round(Math.max(0, Math.min(1, v)) * 255));
	}

	private static float unit(FriendlyByteBuf buf) {
		return buf.readUnsignedByte() / 255f;
	}
}
