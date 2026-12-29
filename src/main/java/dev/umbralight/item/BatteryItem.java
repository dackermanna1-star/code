package dev.umbralight.item;

import java.util.function.Consumer;

import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.component.TooltipDisplay;
import net.minecraft.world.item.context.UseOnContext;

/** A rechargeable cell. Right-click it onto a flashlight in the inventory to swap charges. */
public final class BatteryItem extends Item {
	public BatteryItem(Properties properties) {
		super(properties);
	}

	@Override
	public InteractionResult useOn(UseOnContext context) {
		return Recharging.useOnBlock(context);
	}

	@Override
	public boolean isBarVisible(ItemStack stack) {
		return true;
	}

	@Override
	public int getBarWidth(ItemStack stack) {
		return Charge.barWidth(stack);
	}

	@Override
	public int getBarColor(ItemStack stack) {
		return Charge.barColor(stack);
	}

	@Override
	public void appendHoverText(ItemStack stack, TooltipContext context, TooltipDisplay display, Consumer<Component> lines, TooltipFlag flag) {
		lines.accept(Component.translatable("item.umbralight.charge", Charge.percent(stack)).withStyle(ChatFormatting.GRAY));
		lines.accept(Component.translatable("item.umbralight.battery.hint").withStyle(ChatFormatting.DARK_GRAY));
	}
}
