package dev.crumplezone.net;

import dev.crumplezone.CrumpleZone;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

public final class Payloads {
	private Payloads() {
	}

	/** Everything a client needs to show a vehicle, or one tick of its motion. */
	public record CarData(int entity, int tick, boolean full, byte[] data) implements CustomPacketPayload {
		public static final Type<CarData> TYPE = new Type<>(CrumpleZone.id("car"));
		public static final StreamCodec<RegistryFriendlyByteBuf, CarData> CODEC = CustomPacketPayload.codec((p, b) -> {
			b.writeVarInt(p.entity);
			b.writeVarInt(p.tick);
			b.writeBoolean(p.full);
			b.writeByteArray(p.data);
		}, b -> new CarData(b.readVarInt(), b.readVarInt(), b.readBoolean(), b.readByteArray()));

		@Override
		public Type<CarData> type() {
			return TYPE;
		}
	}

	/** Pedals and wheel, sent by the driver every tick something changes. */
	public record Drive(float throttle, float brake, float steer, boolean handbrake, boolean horn) implements CustomPacketPayload {
		public static final Type<Drive> TYPE = new Type<>(CrumpleZone.id("drive"));
		public static final StreamCodec<RegistryFriendlyByteBuf, Drive> CODEC = CustomPacketPayload.codec((p, b) -> {
			b.writeByte(Math.round(p.throttle * 127));
			b.writeByte(Math.round(p.brake * 127));
			b.writeByte(Math.round(p.steer * 127));
			b.writeByte((p.handbrake ? 1 : 0) | (p.horn ? 2 : 0));
		}, b -> {
			float t = Math.max(0, b.readByte() / 127f);
			float k = Math.max(0, b.readByte() / 127f);
			float s = Math.max(-1, b.readByte() / 127f);
			int f = b.readByte();
			return new Drive(t, k, s, (f & 1) != 0, (f & 2) != 0);
		});

		@Override
		public Type<Drive> type() {
			return TYPE;
		}
	}

	/** One-off things a rider can do. */
	public record Action(Kind kind) implements CustomPacketPayload {
		public enum Kind {
			ENGINE, LIGHTS, SHIFT_UP, SHIFT_DOWN, GEARBOX, ASSISTS, RECOVER, SEAT, HAZARDS
		}

		public static final Type<Action> TYPE = new Type<>(CrumpleZone.id("action"));
		public static final StreamCodec<RegistryFriendlyByteBuf, Action> CODEC = CustomPacketPayload.codec((p, b) -> b.writeEnum(p.kind), b -> new Action(b.readEnum(Kind.class)));

		@Override
		public Type<Action> type() {
			return TYPE;
		}
	}

	public static void register() {
		PayloadTypeRegistry.playS2C().register(CarData.TYPE, CarData.CODEC);
		PayloadTypeRegistry.playC2S().register(Drive.TYPE, Drive.CODEC);
		PayloadTypeRegistry.playC2S().register(Action.TYPE, Action.CODEC);
	}
}
