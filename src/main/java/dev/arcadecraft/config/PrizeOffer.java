package dev.arcadecraft.config;

import java.util.List;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.world.item.ItemStack;

/** A prize on the redemption counter and its price in tickets. */
public record PrizeOffer(ItemStack prize, int cost) {
	public static final int MAX_OFFERS = 256;
	public static final StreamCodec<RegistryFriendlyByteBuf, PrizeOffer> STREAM_CODEC = StreamCodec.composite(
			ItemStack.STREAM_CODEC, PrizeOffer::prize,
			ByteBufCodecs.VAR_INT, PrizeOffer::cost,
			PrizeOffer::new);
	public static final StreamCodec<RegistryFriendlyByteBuf, List<PrizeOffer>> LIST_CODEC = STREAM_CODEC.apply(ByteBufCodecs.list(MAX_OFFERS));
}
