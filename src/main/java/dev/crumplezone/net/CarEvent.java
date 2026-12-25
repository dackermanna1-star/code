package dev.crumplezone.net;

import net.minecraft.network.FriendlyByteBuf;

/** Something loud or sparkly that happened at a point in the world. */
public record CarEvent(Kind kind, double x, double y, double z, float strength, int arg) {
	public enum Kind {
		/** Strength is the energy in kilojoules; arg is 1 for car against car. */
		IMPACT,
		/** Strength is the power in kilowatts. */
		SCRAPE,
		/** Arg is the window or lamp, times four, plus its new state. */
		GLASS,
		BURST,
		/** A panel came off; arg is the part. */
		TEAR,
		BACKFIRE,
		EXPLODE,
		SPLASH,
		/** Arg is the latch times two, plus one when it opened. */
		LATCH,
		START,
		STOP,
		SHIFT,
		REPAIR,
		SPRAY,
		THUMP
	}

	public void write(FriendlyByteBuf b, double ox, double oy, double oz) {
		b.writeByte(kind.ordinal());
		b.writeFloat((float) (x - ox));
		b.writeFloat((float) (y - oy));
		b.writeFloat((float) (z - oz));
		b.writeFloat(strength);
		b.writeVarInt(arg);
	}

	public static CarEvent read(FriendlyByteBuf b, double ox, double oy, double oz) {
		Kind k = Kind.values()[b.readUnsignedByte()];
		return new CarEvent(k, ox + b.readFloat(), oy + b.readFloat(), oz + b.readFloat(), b.readFloat(), b.readVarInt());
	}
}
