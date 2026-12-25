package com.casinocraft.block;

import java.util.function.Consumer;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.component.TooltipDisplay;

public class MachineItem extends BlockItem {
	public MachineItem(MachineBlock block, Properties properties) {
		super(block, properties);
	}

	@Override
	public void appendHoverText(ItemStack stack, TooltipContext context, TooltipDisplay display, Consumer<Component> lines, TooltipFlag flag) {
		super.appendHoverText(stack, context, display, lines, flag);
		Footprint footprint = ((MachineBlock) this.getBlock()).footprint();
		String name = this.getBlock().getDescriptionId().substring("block.casinocraft.".length());
		lines.accept(Component.translatable("tooltip.casinocraft." + name).withStyle(ChatFormatting.GRAY));
		lines.accept(Component.translatable("tooltip.casinocraft.size", footprint.width(), footprint.height(), footprint.depth()).withStyle(ChatFormatting.DARK_GRAY));
	}
}
