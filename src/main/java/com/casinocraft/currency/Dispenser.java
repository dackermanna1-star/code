package com.casinocraft.currency;

import java.util.List;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.RandomSource;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.phys.Vec3;

/** Throws money and prizes out of a payout tray towards the player who won them. */
public final class Dispenser {
	/** Upper bound of item entities per payout; larger amounts stay in the machine for the next one. */
	public static final int MAX_STACKS = 32;
	private static final double FLIGHT_TICKS = 11;

	private Dispenser() {
	}

	/** Pays as much of {@code amount} as fits into one payout and returns the coins actually dispensed. */
	public static long dispenseMoney(ServerLevel level, Vec3 tray, ServerPlayer player, long amount) {
		List<ItemStack> stacks = Denomination.split(amount, MAX_STACKS);
		long value = Denomination.valueOf(stacks);
		stacks.forEach(stack -> dispense(level, tray, player, stack));
		return value;
	}

	/** Hands over money and gems and returns whatever did not fit into this payout. */
	public static Winnings dispense(ServerLevel level, Vec3 tray, ServerPlayer player, Winnings winnings) {
		int emeralds = dispenseGems(level, tray, player, Items.EMERALD, winnings.emeralds());
		int diamonds = dispenseGems(level, tray, player, Items.DIAMOND, winnings.diamonds());
		long coins = dispenseMoney(level, tray, player, winnings.coins());
		return new Winnings(winnings.coins() - coins, winnings.emeralds() - emeralds, winnings.diamonds() - diamonds);
	}

	private static int dispenseGems(ServerLevel level, Vec3 tray, ServerPlayer player, Item item, int count) {
		int amount = Math.min(count, item.getDefaultMaxStackSize());
		if (amount > 0) {
			dispense(level, tray, player, new ItemStack(item, amount));
		}
		return amount;
	}

	/** Only {@code player} is able to pick the item up, so nobody can snatch somebody else's winnings. */
	public static void dispense(ServerLevel level, Vec3 tray, ServerPlayer player, ItemStack stack) {
		RandomSource random = level.getRandom();
		Vec3 path = player.position().subtract(tray);
		double spread = 0.02;
		double x = path.x / FLIGHT_TICKS + random.triangle(0, spread);
		double z = path.z / FLIGHT_TICKS + random.triangle(0, spread);
		// Compensates for the 0.04 blocks/tick² of gravity acting on item entities.
		double y = path.y / FLIGHT_TICKS + 0.02 * FLIGHT_TICKS + random.triangle(0, spread);
		ItemEntity entity = new ItemEntity(level, tray.x, tray.y, tray.z, stack, x, Math.clamp(y, 0.05, 0.6), z);
		entity.setTarget(player.getUUID());
		entity.setPickUpDelay(8);
		entity.setExtendedLifetime();
		level.addFreshEntity(entity);
	}
}
