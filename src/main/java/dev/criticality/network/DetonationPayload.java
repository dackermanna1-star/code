package dev.criticality.network;

import dev.criticality.Criticality;
import dev.criticality.detonation.DetonationInfo;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Tells a client about a detonation, either as it happens or when the player arrives later. */
public record DetonationPayload(DetonationInfo info) implements CustomPacketPayload {
	public static final Type<DetonationPayload> TYPE = new Type<>(Criticality.id("detonation"));
	public static final StreamCodec<RegistryFriendlyByteBuf, DetonationPayload> CODEC = DetonationInfo.STREAM_CODEC.map(DetonationPayload::new, DetonationPayload::info);

	@Override
	public Type<DetonationPayload> type() {
		return TYPE;
	}
}
