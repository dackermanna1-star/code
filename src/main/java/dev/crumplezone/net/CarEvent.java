package dev.crumplezone.net;

import net.minecraft.network.FriendlyByteBuf;

/** Something loud that happened to a car: where, how hard, and against what. */
public record CarEvent(Kind kind, float strength, double x, double y, double z, int surface) {
	public enum Kind {
		/** Bodywork meeting something solid; strength is the impulse in newton-seconds. */
		IMPACT,
		/** Bodywork dragging along something; strength is friction power, roughly. */
		SCRAPE,
		/** A tyre giving up. */
		BURST,
		/** Metal tearing; strength counts broken joints. */
		TEAR,
		/** The fuel tank going up. */
		EXPLOSION;

		static final Kind[] VALUES = values();
	}

	public void write(FriendlyByteBuf buf) {
		buf.writeByte(this.kind.ordinal());
		buf.writeFloat(this.strength);
		buf.writeDouble(this.x);
		buf.writeDouble(this.y);
		buf.writeDouble(this.z);
		buf.writeByte(this.surface);
	}

	public static CarEvent read(FriendlyByteBuf buf) {
		return new CarEvent(Kind.VALUES[Math.floorMod(buf.readByte(), Kind.VALUES.length)], buf.readFloat(), buf.readDouble(), buf.readDouble(), buf.readDouble(), buf.readByte());
	}
}
