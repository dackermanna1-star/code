package dev.crumplezone.item;

import dev.crumplezone.world.CarEntity;
import dev.crumplezone.world.CarTool;
import dev.crumplezone.world.VehiclePhysics;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;

/** Beats a wreck back into shape, or packs it up when sneaking. */
public class WrenchItem extends Item implements CarTool {
	public WrenchItem(Properties p) {
		super(p);
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		if (level.isClientSide()) {
			return InteractionResult.SUCCESS;
		}
		if (!(level instanceof ServerLevel server)) {
			return InteractionResult.PASS;
		}
		CarEntity car = VehiclePhysics.of(server).aim(player.getEyePosition(), player.getEyePosition().add(player.getViewVector(1).scale(6)));
		if (car == null) {
			return InteractionResult.PASS;
		}
		ItemStack stack = player.getItemInHand(hand);
		if (player.isSecondaryUseActive() || car.isDebris()) {
			if (!car.getPassengers().isEmpty()) {
				player.displayClientMessage(Component.translatable("message.crumplezone.occupied"), true);
				return InteractionResult.FAIL;
			}
			if (!car.isDebris() && !player.hasInfiniteMaterials()) {
				player.getInventory().placeItemBackInInventory(CarItem.stack(car.modelId, car.color));
			}
			car.discard();
		} else {
			car.repair();
		}
		stack.hurtAndBreak(1, player, hand);
		return InteractionResult.SUCCESS_SERVER;
	}
}
