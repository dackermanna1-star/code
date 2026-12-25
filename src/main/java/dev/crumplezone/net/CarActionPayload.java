package dev.crumplezone.net;

import dev.crumplezone.CrumpleZone;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** A switch flicked by the driver, client to server. */
public record CarActionPayload(Action action) implements CustomPacketPayload {
	public enum Action {
		SHIFT_UP, SHIFT_DOWN, TRANSMISSION, ASSISTS, ENGINE, LIGHTS, LEFT, RIGHT, HAZARDS, RECOVER, SLOW_MOTION;

		static final Action[] VALUES = values();
	}

	public static final Type<CarActionPayload> TYPE = new Type<>(CrumpleZone.id("car_action"));
	public static final StreamCodec<ByteBuf, CarActionPayload> CODEC = ByteBufCodecs.BYTE
			.map(b -> new CarActionPayload(Action.VALUES[Math.floorMod(b, Action.VALUES.length)]), p -> (byte) p.action.ordinal());

	@Override
	public Type<? extends CustomPacketPayload> type() {
		return TYPE;
	}
}
