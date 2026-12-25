package com.casinocraft.block.entity;

import com.casinocraft.game.pusher.BodyKind;
import com.casinocraft.game.pusher.PusherBody;
import java.nio.ByteBuffer;
import java.util.function.Consumer;
import org.jspecify.annotations.Nullable;

/** Packs bodies into eleven bytes each. Used for both the save file and the network. */
public final class PusherFieldCodec {
	static final int BYTES_PER_BODY = 11;
	private static final double POSITION_SCALE = 16000;
	private static final double TILT_SCALE = 80;
	private static final byte REMOVED = -1;

	/** Decoded entry; {@code kind} is null when the body left the playfield. */
	public record Entry(int id, @Nullable BodyKind kind, double x, double y, double z, double tiltX, double tiltZ) {
		public PusherBody toBody() {
			PusherBody body = new PusherBody(this.id, this.kind, this.x, this.y, this.z);
			body.tiltX = this.tiltX;
			body.tiltZ = this.tiltZ;
			return body;
		}
	}

	private PusherFieldCodec() {
	}

	private static short position(double value) {
		return (short) Math.clamp(Math.round(value * POSITION_SCALE), Short.MIN_VALUE, Short.MAX_VALUE);
	}

	private static byte tilt(double value) {
		return (byte) Math.clamp(Math.round(value * TILT_SCALE), Byte.MIN_VALUE, Byte.MAX_VALUE);
	}

	/** Quantised position and tilt; two equal states look identical to clients. */
	static long state(PusherBody body) {
		return (position(body.x) & 0xFFFFL) << 48 | (position(body.y) & 0xFFFFL) << 32 | (position(body.z) & 0xFFFFL) << 16
			| (tilt(body.tiltX) & 0xFFL) << 8 | tilt(body.tiltZ) & 0xFFL;
	}

	static void write(ByteBuffer buffer, PusherBody body) {
		buffer.putShort((short) body.id).put((byte) body.kind.ordinal()).putLong(state(body));
	}

	static void writeRemoval(ByteBuffer buffer, int id) {
		buffer.putShort((short) id).put(REMOVED).putLong(0);
	}

	public static void read(byte[] data, Consumer<Entry> consumer) {
		ByteBuffer buffer = ByteBuffer.wrap(data);
		while (buffer.remaining() >= BYTES_PER_BODY) {
			int id = buffer.getShort() & 0xFFFF;
			byte kind = buffer.get();
			long state = buffer.getLong();
			consumer.accept(new Entry(id, kind == REMOVED ? null : BodyKind.byId(kind),
				(short) (state >> 48) / POSITION_SCALE, (short) (state >> 32) / POSITION_SCALE, (short) (state >> 16) / POSITION_SCALE,
				(byte) (state >> 8) / TILT_SCALE, (byte) state / TILT_SCALE));
		}
	}
}
