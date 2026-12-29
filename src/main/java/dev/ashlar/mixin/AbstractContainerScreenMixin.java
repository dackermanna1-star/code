package dev.ashlar.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.skin.ContainerSkin;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.inventory.MerchantScreen;
import net.minecraft.network.chat.Component;

/** The joint between container and inventory makes the "Inventory" caption redundant. */
@Mixin({AbstractContainerScreen.class, MerchantScreen.class})
abstract class AbstractContainerScreenMixin {
	@WrapOperation(method = "renderLabels", at = @At(value = "INVOKE",
			target = "Lnet/minecraft/client/gui/GuiGraphics;drawString(Lnet/minecraft/client/gui/Font;Lnet/minecraft/network/chat/Component;IIIZ)V"))
	private void ashlar$hideInventoryCaption(GuiGraphics graphics, Font font, Component text, int x, int y, int color, boolean shadow, Operation<Void> original) {
		boolean caption = text == ((AbstractContainerScreenLabels) this).ashlar$playerInventoryTitle();

		if (!caption || AshlarConfig.INVENTORY_LABEL.on() || !ContainerSkin.isSkinned((Screen) (Object) this)) {
			original.call(graphics, font, text, x, y, color, shadow);
		}
	}
}
