package com.casinocraft.currency;

import com.casinocraft.registry.ModItems;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import org.jspecify.annotations.Nullable;

/** The coins and bills machines accept and pay out, smallest first. */
public enum Denomination {
	COIN(1, () -> ModItems.CASINO_COIN),
	BILL_5(5, () -> ModItems.CASINO_BILL_5),
	BILL_20(20, () -> ModItems.CASINO_BILL_20),
	BILL_100(100, () -> ModItems.CASINO_BILL_100);

	private static final Denomination[] VALUES = values();

	private final int value;
	private final Supplier<Item> item;

	Denomination(int value, Supplier<Item> item) {
		this.value = value;
		this.item = item;
	}

	public int value() {
		return this.value;
	}

	public Item item() {
		return this.item.get();
	}

	public static @Nullable Denomination byIndex(int index) {
		return index >= 0 && index < VALUES.length ? VALUES[index] : null;
	}

	public static @Nullable Denomination of(ItemStack stack) {
		for (Denomination denomination : VALUES) {
			if (stack.is(denomination.item())) {
				return denomination;
			}
		}
		return null;
	}

	/** How many pieces of this denomination the player carries. */
	public int count(Inventory inventory) {
		int count = 0;
		for (int slot = 0; slot < inventory.getContainerSize(); slot++) {
			ItemStack stack = inventory.getItem(slot);
			if (stack.is(this.item())) {
				count += stack.getCount();
			}
		}
		return count;
	}

	/** Removes up to {@code limit} pieces from the inventory and returns how many were taken. */
	public int take(Inventory inventory, int limit) {
		int taken = 0;
		for (int slot = 0; slot < inventory.getContainerSize() && taken < limit; slot++) {
			ItemStack stack = inventory.getItem(slot);
			if (stack.is(this.item())) {
				int amount = Math.min(stack.getCount(), limit - taken);
				stack.shrink(amount);
				taken += amount;
			}
		}
		if (taken > 0) {
			inventory.setChanged();
		}
		return taken;
	}

	/** Breaks an amount into as few pieces as possible, at most {@code maxStacks} stacks. */
	public static List<ItemStack> split(long amount, int maxStacks) {
		List<ItemStack> stacks = new ArrayList<>();
		for (int i = VALUES.length - 1; i >= 0; i--) {
			Denomination denomination = VALUES[i];
			long pieces = amount / denomination.value;
			while (pieces > 0 && stacks.size() < maxStacks) {
				ItemStack stack = new ItemStack(denomination.item());
				stack.setCount((int) Math.min(pieces, stack.getMaxStackSize()));
				pieces -= stack.getCount();
				amount -= (long) stack.getCount() * denomination.value;
				stacks.add(stack);
			}
		}
		return stacks;
	}

	/** Total value of the money in a list of stacks. */
	public static long valueOf(List<ItemStack> stacks) {
		long total = 0;
		for (ItemStack stack : stacks) {
			Denomination denomination = of(stack);
			if (denomination != null) {
				total += (long) denomination.value * stack.getCount();
			}
		}
		return total;
	}
}
