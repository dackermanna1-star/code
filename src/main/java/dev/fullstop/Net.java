package dev.fullstop;

import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.PlayerLookup;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.Vec3;

public final class Net {
	/** Effects are visible from very far away: a punch that parts the clouds should be seen from the next valley. */
	public static final double FX_RANGE = 384;

	private Net() {
	}

	// ------------------------------------------------------------ client -> server
	/** action: 0..5 = {@link Move}, then the constants below. */
	public record Input(int action, boolean down) implements CustomPacketPayload {
		public static final int TOGGLE = 100;
		public static final int SUPER_JUMP = 101;
		public static final Type<Input> TYPE = new Type<>(FullStop.id("input"));
		public static final StreamCodec<RegistryFriendlyByteBuf, Input> CODEC = StreamCodec.of(
			(b, p) -> b.writeByte(p.action).writeBoolean(p.down), b -> new Input(b.readByte(), b.readBoolean()));

		@Override
		public Type<Input> type() {
			return TYPE;
		}
	}

	// ------------------------------------------------------------ server -> client
	public record Effect(Fx fx, Vec3 pos, Vec3 dir, float power, int entity) implements CustomPacketPayload {
		public static final Type<Effect> TYPE = new Type<>(FullStop.id("effect"));
		public static final StreamCodec<RegistryFriendlyByteBuf, Effect> CODEC = StreamCodec.of((b, p) -> {
			b.writeByte(p.fx.ordinal());
			b.writeVec3(p.pos);
			writeDir(b, p.dir);
			b.writeFloat(p.power);
			b.writeVarInt(p.entity);
		}, b -> new Effect(Fx.ALL[b.readByte()], b.readVec3(), readDir(b), b.readFloat(), b.readVarInt()));

		@Override
		public Type<Effect> type() {
			return TYPE;
		}
	}

	public record Animate(int entity, Anim anim, float param) implements CustomPacketPayload {
		public static final Type<Animate> TYPE = new Type<>(FullStop.id("animate"));
		public static final StreamCodec<RegistryFriendlyByteBuf, Animate> CODEC = StreamCodec.of((b, p) -> {
			b.writeVarInt(p.entity);
			b.writeByte(p.anim.ordinal());
			b.writeFloat(p.param);
		}, b -> new Animate(b.readVarInt(), Anim.ALL[b.readByte()], b.readFloat()));

		@Override
		public Type<Animate> type() {
			return TYPE;
		}
	}

	/** Real blocks torn out of the world, so the client can throw them around as tumbling debris. */
	public record Debris(Vec3 origin, Vec3 dir, float power, int[] states, long[] at) implements CustomPacketPayload {
		public static final Type<Debris> TYPE = new Type<>(FullStop.id("debris"));
		public static final StreamCodec<RegistryFriendlyByteBuf, Debris> CODEC = StreamCodec.of((b, p) -> {
			b.writeVec3(p.origin);
			writeDir(b, p.dir);
			b.writeFloat(p.power);
			b.writeVarIntArray(p.states);
			b.writeLongArray(p.at);
		}, b -> new Debris(b.readVec3(), readDir(b), b.readFloat(), b.readVarIntArray(), b.readLongArray()));

		@Override
		public Type<Debris> type() {
			return TYPE;
		}
	}

	/** ticks == 0 means time has resumed. */
	public record Pause(Vec3 center, float radius, int ticks) implements CustomPacketPayload {
		public static final Type<Pause> TYPE = new Type<>(FullStop.id("pause"));
		public static final StreamCodec<RegistryFriendlyByteBuf, Pause> CODEC = StreamCodec.of((b, p) -> {
			b.writeVec3(p.center);
			b.writeFloat(p.radius);
			b.writeVarInt(p.ticks);
		}, b -> new Pause(b.readVec3(), b.readFloat(), b.readVarInt()));

		@Override
		public Type<Pause> type() {
			return TYPE;
		}
	}

	public record Cooldown(int move, int ticks) implements CustomPacketPayload {
		public static final Type<Cooldown> TYPE = new Type<>(FullStop.id("cooldown"));
		public static final StreamCodec<RegistryFriendlyByteBuf, Cooldown> CODEC = StreamCodec.of(
			(b, p) -> b.writeByte(p.move).writeShort(p.ticks), b -> new Cooldown(b.readByte(), b.readUnsignedShort()));

		@Override
		public Type<Cooldown> type() {
			return TYPE;
		}
	}

	private static void writeDir(RegistryFriendlyByteBuf b, Vec3 d) {
		b.writeFloat((float) d.x).writeFloat((float) d.y).writeFloat((float) d.z);
	}

	private static Vec3 readDir(RegistryFriendlyByteBuf b) {
		return new Vec3(b.readFloat(), b.readFloat(), b.readFloat());
	}

	static void init() {
		PayloadTypeRegistry.playC2S().register(Input.TYPE, Input.CODEC);
		PayloadTypeRegistry.playS2C().register(Effect.TYPE, Effect.CODEC);
		PayloadTypeRegistry.playS2C().register(Animate.TYPE, Animate.CODEC);
		PayloadTypeRegistry.playS2C().register(Debris.TYPE, Debris.CODEC);
		PayloadTypeRegistry.playS2C().register(Pause.TYPE, Pause.CODEC);
		PayloadTypeRegistry.playS2C().register(Cooldown.TYPE, Cooldown.CODEC);
		ServerPlayNetworking.registerGlobalReceiver(Input.TYPE, (p, ctx) -> HeroServer.input(ctx.player(), p));
	}

	public static void send(ServerPlayer player, CustomPacketPayload payload) {
		if (ServerPlayNetworking.canSend(player, payload.type())) ServerPlayNetworking.send(player, payload);
	}

	public static void around(ServerLevel level, Vec3 pos, double range, CustomPacketPayload payload) {
		for (ServerPlayer p : PlayerLookup.around(level, pos, range)) send(p, payload);
	}

	public static void fx(ServerLevel level, Fx fx, Vec3 pos, Vec3 dir, float power, Entity source) {
		around(level, pos, FX_RANGE, new Effect(fx, pos, dir, power, source == null ? 0 : source.getId()));
	}

	/** Sent to everyone who can see the player, and the player. */
	public static void animate(ServerPlayer player, Anim anim, float param) {
		Animate a = new Animate(player.getId(), anim, param);
		send(player, a);
		for (ServerPlayer p : PlayerLookup.tracking(player)) if (p != player) send(p, a);
	}
}
