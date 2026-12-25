package dev.crumplezone.net;

import net.minecraft.network.FriendlyByteBuf;

/** Dashboard and damage state, sent once per tick. */
public final class CarStatus {
	public static final int WHEELS = 4;

	public boolean running;
	public boolean dead;
	public boolean lights;
	public boolean horn;
	public boolean handbrake;
	public boolean manual;
	public boolean assists = true;
	public boolean occupied;
	public boolean braking;
	public boolean hazards;
	public boolean asleep;
	public int gear;
	public float rpm;
	/** Engine load, 0..1. */
	public float load;
	/** Steering input, -1..1, positive left. */
	public float steer;
	/** Road wheel angle in radians. */
	public float steerAngle;
	public float temperature = 70;
	public float coolant = 1;
	public float health = 1;
	public float fuelLeak;
	public float fire;
	public float flood;
	public float burnt;
	/** Largest acceleration the cabin felt this tick, g. */
	public float g;
	/** Simulated seconds per real second; below 1 in slow motion. */
	public float pace = 1;
	public byte[] latches = new byte[0];
	/** One of the {@code Fragile} states per window and lamp. */
	public byte[] glass = new byte[0];
	/** Entity id per seat, or 0. */
	public int[] seats = new int[0];
	public final byte[] wheelFlags = new byte[WHEELS];
	/** Sliding speed of each contact patch, m/s. */
	public final float[] slide = new float[WHEELS];
	/** Load on each contact patch, N. */
	public final float[] press = new float[WHEELS];
	public final byte[] surface = new byte[WHEELS];

	public static final int PRESENT = 1;
	public static final int DETACHED = 2;
	public static final int FLAT = 4;
	public static final int GROUNDED = 8;

	public boolean wheel(int i, int flag) {
		return (wheelFlags[i] & flag) != 0;
	}

	private static void unit(FriendlyByteBuf b, float v) {
		b.writeByte(Math.round(Math.max(0, Math.min(1, v)) * 255));
	}

	private static float unit(FriendlyByteBuf b) {
		return b.readUnsignedByte() / 255f;
	}

	public void write(FriendlyByteBuf b) {
		int f = (running ? 1 : 0) | (dead ? 2 : 0) | (lights ? 4 : 0) | (horn ? 8 : 0) | (handbrake ? 16 : 0) | (manual ? 32 : 0) | (assists ? 64 : 0)
				| (occupied ? 128 : 0) | (braking ? 256 : 0) | (hazards ? 512 : 0) | (asleep ? 1024 : 0);
		b.writeShort(f);
		b.writeByte(gear);
		b.writeShort((int) Math.min(65535, rpm * 4));
		unit(b, load);
		b.writeByte(Math.round(Math.max(-1, Math.min(1, steer)) * 127));
		b.writeByte(Math.round(Math.max(-1.2f, Math.min(1.2f, steerAngle)) * 100));
		b.writeByte(Math.round(Math.max(0, Math.min(255, temperature))));
		unit(b, coolant);
		unit(b, health);
		unit(b, fuelLeak);
		unit(b, fire);
		unit(b, flood);
		unit(b, burnt);
		b.writeByte(Math.round(Math.min(255, g)));
		unit(b, pace);
		b.writeByte(latches.length);
		b.writeBytes(latches);
		b.writeByte(glass.length);
		int bits = 0;
		for (int i = 0; i < glass.length; i++) {
			bits |= glass[i] << i * 2;
		}
		b.writeInt(bits);
		b.writeByte(seats.length);
		for (int s : seats) {
			b.writeVarInt(s);
		}
		for (int i = 0; i < WHEELS; i++) {
			b.writeByte(wheelFlags[i] | surface[i] << 4);
			b.writeByte(Math.round(Math.min(25.5f, slide[i]) * 10));
			b.writeByte(Math.round(Math.min(25500, press[i]) / 100));
		}
	}

	public void read(FriendlyByteBuf b) {
		int f = b.readUnsignedShort();
		running = (f & 1) != 0;
		dead = (f & 2) != 0;
		lights = (f & 4) != 0;
		horn = (f & 8) != 0;
		handbrake = (f & 16) != 0;
		manual = (f & 32) != 0;
		assists = (f & 64) != 0;
		occupied = (f & 128) != 0;
		braking = (f & 256) != 0;
		hazards = (f & 512) != 0;
		asleep = (f & 1024) != 0;
		gear = b.readByte();
		rpm = b.readUnsignedShort() / 4f;
		load = unit(b);
		steer = b.readByte() / 127f;
		steerAngle = b.readByte() / 100f;
		temperature = b.readUnsignedByte();
		coolant = unit(b);
		health = unit(b);
		fuelLeak = unit(b);
		fire = unit(b);
		flood = unit(b);
		burnt = unit(b);
		g = b.readUnsignedByte();
		pace = Math.max(1 / 255f, unit(b));
		latches = new byte[b.readUnsignedByte()];
		b.readBytes(latches);
		glass = new byte[b.readUnsignedByte()];
		int bits = b.readInt();
		for (int i = 0; i < glass.length; i++) {
			glass[i] = (byte) (bits >> i * 2 & 3);
		}
		seats = new int[b.readUnsignedByte()];
		for (int i = 0; i < seats.length; i++) {
			seats[i] = b.readVarInt();
		}
		for (int i = 0; i < WHEELS; i++) {
			int w = b.readUnsignedByte();
			wheelFlags[i] = (byte) (w & 15);
			surface[i] = (byte) (w >> 4);
			slide[i] = b.readUnsignedByte() / 10f;
			press[i] = b.readUnsignedByte() * 100f;
		}
	}
}
