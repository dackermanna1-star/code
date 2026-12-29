package dev.umbralight.network;

import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.item.ItemStack;

import dev.umbralight.Umbralight;
import dev.umbralight.item.FlashlightItem;
import dev.umbralight.item.UmbraItems;

/** Sent when a player presses a flashlight key. The server decides what happens to the held item. */
public record FlashlightActionPayload(boolean cycleMode) implements CustomPacketPayload {
	public static final Type<FlashlightActionPayload> TYPE = new Type<>(Umbralight.id("flashlight_action"));
	public static final StreamCodec<RegistryFriendlyByteBuf, FlashlightActionPayload> CODEC = StreamCodec.composite(
		ByteBufCodecs.BOOL, FlashlightActionPayload::cycleMode, FlashlightActionPayload::new
	);

	public static void register() {
		PayloadTypeRegistry.playC2S().register(TYPE, CODEC);
		ServerPlayNetworking.registerGlobalReceiver(TYPE, (payload, context) -> payload.apply(context.player()));
	}

	private void apply(ServerPlayer player) {
		if (player.isSpectator()) {
			return;
		}
		ItemStack stack = held(player);
		if (this.cycleMode) {
			FlashlightItem.cycleMode(player, stack);
		} else {
			FlashlightItem.toggle(player, stack);
		}
	}

	private static ItemStack held(ServerPlayer player) {
		ItemStack main = player.getItemInHand(InteractionHand.MAIN_HAND);
		return main.is(UmbraItems.FLASHLIGHT) ? main : player.getItemInHand(InteractionHand.OFF_HAND);
	}

	@Override
	public Type<FlashlightActionPayload> type() {
		return TYPE;
	}
}
