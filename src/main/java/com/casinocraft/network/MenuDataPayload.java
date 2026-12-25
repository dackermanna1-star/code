package com.casinocraft.network;

import com.casinocraft.CasinoCraft;
import com.casinocraft.menu.MenuData;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Server to client: the values described by {@link MenuData} for the open menu. */
public record MenuDataPayload(int containerId, long[] values) implements CustomPacketPayload {
	public static final Type<MenuDataPayload> TYPE = new Type<>(CasinoCraft.id("menu_data"));
	public static final StreamCodec<ByteBuf, MenuDataPayload> CODEC = StreamCodec.composite(
		ByteBufCodecs.VAR_INT, MenuDataPayload::containerId,
		ByteBufCodecs.LONG_ARRAY, MenuDataPayload::values,
		MenuDataPayload::new
	);

	@Override
	public Type<MenuDataPayload> type() {
		return TYPE;
	}
}
