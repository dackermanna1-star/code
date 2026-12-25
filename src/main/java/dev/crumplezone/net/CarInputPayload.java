package dev.crumplezone.net;

import dev.crumplezone.CrumpleZone;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** What the driver's hands and feet are doing, client to server, every tick. Axes run from -127 to 127. */
public record CarInputPayload(byte forward, byte backward, byte steer, byte flags) implements CustomPacketPayload {
	public static final int HANDBRAKE = 1, HORN = 2;
	public static final Type<CarInputPayload> TYPE = new Type<>(CrumpleZone.id("car_input"));
	public static final StreamCodec<ByteBuf, CarInputPayload> CODEC = StreamCodec.composite(ByteBufCodecs.BYTE, CarInputPayload::forward, ByteBufCodecs.BYTE,
			CarInputPayload::backward, ByteBufCodecs.BYTE, CarInputPayload::steer, ByteBufCodecs.BYTE, CarInputPayload::flags, CarInputPayload::new);

	public static CarInputPayload of(float forward, float backward, float steer, boolean handbrake, boolean horn) {
		return new CarInputPayload(pack(forward), pack(backward), pack(steer), (byte) ((handbrake ? HANDBRAKE : 0) | (horn ? HORN : 0)));
	}

	private static byte pack(float v) {
		return (byte) Math.round(Math.max(-1, Math.min(1, v)) * 127);
	}

	@Override
	public Type<? extends CustomPacketPayload> type() {
		return TYPE;
	}
}
