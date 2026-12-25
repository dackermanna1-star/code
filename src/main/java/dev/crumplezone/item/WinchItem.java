package dev.crumplezone.item;

import dev.crumplezone.world.CarTool;
import dev.crumplezone.world.VehiclePhysics;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.Level;

/** Grabs a single node of a car and hauls on it; sneak and use to throw. */
public class WinchItem extends Item implements CarTool {
	public WinchItem(Properties p) {
		super(p);
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		if (level.isClientSide()) {
			return InteractionResult.SUCCESS;
		}
		if (!(level instanceof ServerLevel server) || !(player instanceof ServerPlayer sp)) {
			return InteractionResult.PASS;
		}
		VehiclePhysics physics = VehiclePhysics.of(server);
		if (player.isSecondaryUseActive() && physics.fling(sp)) {
			return InteractionResult.SUCCESS_SERVER;
		}
		if (physics.grab(sp)) {
			player.displayClientMessage(Component.translatable("message.crumplezone.grabbed"), true);
		}
		return InteractionResult.SUCCESS_SERVER;
	}
}
