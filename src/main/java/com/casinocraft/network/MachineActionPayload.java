package com.casinocraft.network;

import com.casinocraft.CasinoCraft;
import com.casinocraft.menu.MachineAction;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Client to server: a button press in a machine's interface. */
public record MachineActionPayload(int containerId, int action, int a, int b) implements CustomPacketPayload {
	public static final Type<MachineActionPayload> TYPE = new Type<>(CasinoCraft.id("machine_action"));
	public static final StreamCodec<ByteBuf, MachineActionPayload> CODEC = StreamCodec.composite(
		ByteBufCodecs.VAR_INT, MachineActionPayload::containerId,
		ByteBufCodecs.VAR_INT, MachineActionPayload::action,
		ByteBufCodecs.VAR_INT, MachineActionPayload::a,
		ByteBufCodecs.VAR_INT, MachineActionPayload::b,
		MachineActionPayload::new
	);

	public MachineActionPayload(int containerId, MachineAction action, int a, int b) {
		this(containerId, action.ordinal(), a, b);
	}

	@Override
	public Type<MachineActionPayload> type() {
		return TYPE;
	}
}
