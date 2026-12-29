package dev.ashlar.mixin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.network.chat.Component;

@Mixin(AbstractContainerScreen.class)
interface AbstractContainerScreenLabels {
	@Accessor("playerInventoryTitle")
	Component ashlar$playerInventoryTitle();
}
