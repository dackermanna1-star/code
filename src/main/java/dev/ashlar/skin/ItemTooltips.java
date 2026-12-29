package dev.ashlar.skin;

import java.util.List;
import java.util.Locale;

import dev.ashlar.config.AshlarConfig;
import net.fabricmc.fabric.api.client.item.v1.ItemTooltipCallback;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.Style;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;

/** Adds the two facts players look up most often: remaining durability and what food restores. */
public final class ItemTooltips {
	private static final int DETAIL = 0xA9A8A2;

	private ItemTooltips() {
	}

	public static void register() {
		ItemTooltipCallback.EVENT.register(ItemTooltips::append);
	}

	private static void append(ItemStack stack, Item.TooltipContext context, TooltipFlag flag, List<Component> lines) {
		if (!AshlarConfig.TOOLTIP_DETAILS.on() || lines.isEmpty()) {
			return;
		}

		int position = 1;
		FoodProperties food = stack.get(DataComponents.FOOD);

		if (food != null) {
			String saturation = String.format(Locale.ROOT, "%.1f", food.saturation());
			lines.add(position++, Component.translatable("ashlar.tooltip.food", food.nutrition(), saturation).withStyle(Style.EMPTY.withColor(DETAIL)));
		}

		// Advanced tooltips (F3+H) already contain this line.
		if (stack.isDamaged() && !flag.isAdvanced()) {
			int left = stack.getMaxDamage() - stack.getDamageValue();
			int color = ItemOverlays.durabilityColor(ItemOverlays.durability(stack)) & 0xFFFFFF;
			lines.add(position, Component.translatable("item.durability", Component.literal(Integer.toString(left)).withStyle(Style.EMPTY.withColor(color)), stack.getMaxDamage())
					.withStyle(Style.EMPTY.withColor(DETAIL)));
		}
	}
}
