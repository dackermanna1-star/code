package com.casinocraft.currency;

import java.util.function.Consumer;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.component.TooltipDisplay;

/** A coin or bill; shows its value in the tooltip. */
public class CurrencyItem extends Item {
	private final int value;

	public CurrencyItem(int value, Properties properties) {
		super(properties);
		this.value = value;
	}

	@Override
	public void appendHoverText(ItemStack stack, TooltipContext context, TooltipDisplay display, Consumer<Component> lines, TooltipFlag flag) {
		lines.accept(Component.translatable("tooltip.casinocraft.value", Money.text(this.value)).withStyle(ChatFormatting.GRAY));
		if (stack.getCount() > 1) {
			Component total = Money.text((long) this.value * stack.getCount());
			lines.accept(Component.translatable("tooltip.casinocraft.stack_value", total).withStyle(ChatFormatting.GRAY));
		}
	}
}
