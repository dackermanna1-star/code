package dev.ashlar.mixin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import dev.ashlar.config.AshlarConfig;
import dev.ashlar.draw.UiFont;
import dev.ashlar.screen.LayoutHolder;
import net.minecraft.client.gui.layouts.HeaderAndFooterLayout;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Remembers which layout belongs to which screen, so the header and footer strips can follow it. */
@Mixin(HeaderAndFooterLayout.class)
abstract class HeaderAndFooterLayoutMixin {
	@Inject(method = "<init>(Lnet/minecraft/client/gui/screens/Screen;II)V", at = @At("TAIL"))
	private void ashlar$register(Screen screen, int headerHeight, int footerHeight, CallbackInfo ci) {
		((LayoutHolder) screen).ashlar$setLayout((HeaderAndFooterLayout) (Object) this);
	}

	@ModifyVariable(method = "addTitleHeader", at = @At("HEAD"), argsOnly = true)
	private Component ashlar$enlargeTitle(Component title) {
		return AshlarConfig.STYLE_WIDGETS.on() ? Component.empty().append(title).withStyle(UiFont.style(UiFont.Role.DISPLAY)) : title;
	}
}
