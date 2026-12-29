package dev.umbralight.item;

import net.minecraft.core.HolderLookup;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.crafting.CraftingBookCategory;
import net.minecraft.world.item.crafting.CraftingInput;
import net.minecraft.world.item.crafting.CustomRecipe;
import net.minecraft.world.item.crafting.RecipeSerializer;
import net.minecraft.world.level.Level;

/** One battery or flashlight plus redstone dust in any arrangement. Each piece of dust restores a quarter. */
public final class RechargeRecipe extends CustomRecipe {
	private static final int CHARGE_PER_DUST = Charge.CAPACITY / 4;

	public RechargeRecipe(CraftingBookCategory category) {
		super(category);
	}

	@Override
	public boolean matches(CraftingInput input, Level level) {
		ItemStack target = ItemStack.EMPTY;
		int dust = 0;
		for (ItemStack stack : input.items()) {
			if (stack.isEmpty()) {
				continue;
			}
			if (stack.is(Items.REDSTONE)) {
				dust++;
			} else if (Charge.isRechargeable(stack) && target.isEmpty()) {
				target = stack;
			} else {
				return false;
			}
		}
		// Refuse surplus dust instead of silently wasting it.
		return dust > 0 && !target.isEmpty() && Charge.get(target) + (dust - 1) * CHARGE_PER_DUST < Charge.CAPACITY;
	}

	@Override
	public ItemStack assemble(CraftingInput input, HolderLookup.Provider registries) {
		ItemStack result = ItemStack.EMPTY;
		int dust = 0;
		for (ItemStack stack : input.items()) {
			if (stack.is(Items.REDSTONE)) {
				dust++;
			} else if (Charge.isRechargeable(stack)) {
				result = stack.copyWithCount(1);
			}
		}
		if (!result.isEmpty()) {
			Charge.set(result, Charge.get(result) + dust * CHARGE_PER_DUST);
		}
		return result;
	}

	@Override
	public RecipeSerializer<RechargeRecipe> getSerializer() {
		return UmbraItems.RECHARGE_SERIALIZER;
	}
}
