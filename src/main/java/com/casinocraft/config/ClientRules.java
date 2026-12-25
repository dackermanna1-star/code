package com.casinocraft.config;

import com.casinocraft.CasinoCraft;
import io.netty.buffer.ByteBuf;
import java.util.Arrays;
import java.util.List;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** The part of the server's rules that the interfaces display. Doubles as the packet that carries it. */
public record ClientRules(List<Integer> lineBets, long jackpotFullBet, List<Integer> chips, long maxBetPerSpot, int goldTokenValue)
	implements CustomPacketPayload {
	public static final Type<ClientRules> TYPE = new Type<>(CasinoCraft.id("rules"));
	public static final StreamCodec<ByteBuf, ClientRules> CODEC = StreamCodec.composite(
		ByteBufCodecs.VAR_INT.apply(ByteBufCodecs.list(16)), ClientRules::lineBets,
		ByteBufCodecs.VAR_LONG, ClientRules::jackpotFullBet,
		ByteBufCodecs.VAR_INT.apply(ByteBufCodecs.list(16)), ClientRules::chips,
		ByteBufCodecs.VAR_LONG, ClientRules::maxBetPerSpot,
		ByteBufCodecs.VAR_INT, ClientRules::goldTokenValue,
		ClientRules::new
	);

	public static ClientRules current() {
		CasinoConfig config = CasinoConfig.get();
		return new ClientRules(
			Arrays.stream(config.slots.lineBets).boxed().toList(),
			config.slots.jackpotFullBet,
			Arrays.stream(config.roulette.chips).boxed().toList(),
			config.roulette.maxBetPerSpot,
			config.coinPusher.goldTokenValue
		);
	}

	@Override
	public Type<ClientRules> type() {
		return TYPE;
	}
}
